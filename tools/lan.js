// LAN play, the PC side (used by server.js, no dependencies): keeps one room and passes the messages of its players on.
//   GET /lan/info   this device: {name, ip, port}        GET /lan/find   rooms on the network: [{name, ip, port, players}]
//   WebSocket /lan  hello {host, name, ver} -> welcome {id} or err {why}; then peers, opt, start -> go, end, left; F... = buttons
//                   (sent on to the others as they are), P... = echo
// Rooms are found with a UDP question on port 8081. The Android app has the same thing in LanServer.java: keep them equal.
const crypto = require('crypto'), dgram = require('dgram'), os = require('os');
const ASK = 'forever-morphin?', UDP = 8081, MAX = 6, ROOM_MS = 90000, PLAY_MS = 25000;

module.exports = (server, port) => {
  const name = os.hostname().slice(0, 20);
  let room = null; // {ver, running, peers: [{id, name, sock, seen}]}; peers[0] made it

  // ---------- WebSocket ----------
  const write = (sock, op, data) => {
    if (sock.destroyed) return;
    const b = Buffer.from(data), n = b.length;
    const h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : null;
    if (h) sock.write(Buffer.concat([h, b]));
  };
  const send = (sock, o) => write(sock, 1, typeof o === 'string' ? o : JSON.stringify(o));
  const all = (o, but) => { if (room) for (const p of room.peers) if (p.sock !== but) send(p.sock, o); };
  const list = () => all({ k: 'peers', list: room.peers.map((p) => [p.id, p.name]) });

  function message(sock, text) {
    const me = room && room.peers.find((p) => p.sock === sock);
    if (me) me.seen = Date.now();
    if (text[0] === 'P') return send(sock, text);
    if (text[0] === 'F') return me && all(text, sock);
    let m; try { m = JSON.parse(text); } catch { return undefined; }
    if (m.k === 'hello' && !me) {
      const why = m.host ? (room ? 'busy' : '') : !room ? 'none' : room.running ? 'running' : room.ver !== m.ver ? 'version' : room.peers.length >= MAX ? 'full' : '';
      if (why) return send(sock, { k: 'err', why });
      if (m.host) room = { ver: m.ver, running: false, peers: [] };
      let id = 0; while (room.peers.some((p) => p.id === id)) id++;
      room.peers.push({ id, name: String(m.name || 'CONVIDADO').slice(0, 20), sock, seen: Date.now() });
      send(sock, { k: 'welcome', id });
      return list();
    }
    if (!me || me !== room.peers[0]) return undefined; // the rest is for who made the room
    if (m.k === 'opt') all(m, sock);
    else if (m.k === 'start') { room.running = true; for (const p of room.peers) p.seen = Date.now(); all({ k: 'go', ids: room.peers.map((p) => p.id), d: m.d }); }
    else if (m.k === 'end') { room.running = false; list(); }
    return undefined;
  }
  function closed(sock) {
    const i = room ? room.peers.findIndex((p) => p.sock === sock) : -1;
    if (i < 0) return;
    if (i === 0) { const r = room; room = null; for (const p of r.peers) p.sock.destroy(); return; }
    const [p] = room.peers.splice(i, 1);
    if (room.running) all({ k: 'left', id: p.id });
    list();
  }
  setInterval(() => { // a phone that switched off or walked away never says goodbye
    if (room) for (const p of room.peers.slice()) if (Date.now() - p.seen > (room.running ? PLAY_MS : ROOM_MS)) p.sock.destroy();
  }, 1000).unref();

  server.on('upgrade', (req, sock) => {
    const key = req.headers['sec-websocket-key'];
    if (req.url.split('?')[0] !== '/lan' || !key) { sock.destroy(); return; }
    sock.setNoDelay(true);
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
    let buf = Buffer.alloc(0);
    sock.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        if (buf.length < 2) return;
        const op = buf[0] & 15; let n = buf[1] & 127, o = 2;
        if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; }
        if (n === 127 || n > 16384 || !(buf[1] & 128)) { sock.destroy(); return; } // nothing of ours is that big
        if (buf.length < o + 4 + n) return;
        const mask = buf.subarray(o, o + 4), body = Buffer.from(buf.subarray(o + 4, o + 4 + n));
        for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
        buf = buf.subarray(o + 4 + n);
        if (op === 1) message(sock, body.toString());
        else if (op === 8) { write(sock, 8, body); sock.end(); return; } else if (op === 9) write(sock, 10, body);
      }
    });
    sock.on('error', () => {}); sock.on('close', () => closed(sock));
  });

  // ---------- finding rooms ----------
  const udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  udp.on('message', (m, r) => { if (m.toString() === ASK && room && !room.running) udp.send(JSON.stringify({ name: room.peers[0].name, port, players: room.peers.length }), r.port, r.address); });
  udp.on('error', (e) => console.log('Sala na rede: outros aparelhos podem precisar digitar o endereco (' + e.code + ')'));
  udp.bind(UDP);
  const nets = () => Object.values(os.networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal);
  // the broadcast address and also each address of the network one by one: some routers do not pass a broadcast on
  function targets() {
    const T = new Set(['255.255.255.255']);
    for (const n of nets()) { const p = n.address.split('.').slice(0, 3).join('.'); for (let i = 1; i < 256; i++) T.add(p + '.' + i); }
    return T;
  }
  function find(done) {
    const s = dgram.createSocket('udp4'), found = new Map();
    s.on('message', (m, r) => { try { const o = JSON.parse(m); found.set(o.name + o.port, { name: String(o.name), ip: r.address, port: +o.port, players: +o.players }); } catch { /* not ours */ } });
    s.on('error', () => {});
    s.bind(0, () => { s.setBroadcast(true); for (const t of targets()) s.send(ASK, UDP, t, () => {}); });
    setTimeout(() => { s.close(); done([...found.values()]); }, 900);
  }
  // the address the others can reach: the one the PC would use to go out (nothing is sent)
  function ip(done) {
    const s = dgram.createSocket('udp4'), other = () => (nets().find((n) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(n.address)) || nets()[0] || {}).address || '';
    s.on('error', () => { try { s.close(); } catch { /* closed */ } done(other()); });
    s.connect(53, '192.0.2.1', () => { const a = s.address().address; s.close(); done(a && a !== '0.0.0.0' ? a : other()); });
  }
  return (url, req, res) => { // true: it was for the LAN
    const json = (o) => { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (url === '/lan/find') { find(json); return true; }
    if (url !== '/lan/info') return false;
    const here = /^(::1|(::ffff:)?127\.)/.test(req.socket.remoteAddress || '');
    ip((a) => json({ name: here ? name : 'CONVIDADO', ip: a, port }));
    return true;
  };
};
