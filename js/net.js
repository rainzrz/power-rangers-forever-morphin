'use strict';
// LAN play: every device runs the whole match by itself and only the buttons travel (lockstep). A tick runs when the
// buttons of everybody for that tick have arrived, so all of them see the same match. What keeps them equal:
//   - during a tick Math.random is a generator with the same seed on every device (drawing and sound use the real one)
//   - what loads (seasons, phases) goes on at the same tick everywhere: G.sync(promise) waits until all have loaded it
//   - now and then the devices compare a checksum of the match; if it differs the scene starts again for all of them
// The room is kept by the server of one of the devices: tools/lan.js (PC, start.bat) or LanServer.java (Android app); it only
// passes the messages on. The rooms screen is here too (scene 'online').
(function () {
  const BTN = ['left', 'right', 'up', 'down', 'attack', 'jump', 'special', 'start', 'back', 'run', 'morph', 'block'];
  const CONFIRM = 1 << 12, CANCEL = 1 << 13, CHECK = 30, MAX = 6, FIRST = 3;
  const I = G.Input, M = I.mouse, app = window.AndroidLan || null, q = new URLSearchParams(location.search);
  const N = G.Net = { on: false, me: null, id: -1, peers: [], room: null, opt: { versus: false, bots: true }, rtt: 10, desyncs: 0, t: 0 };
  const realRandom = Math.random;
  const now = () => performance.now();

  // ---------- the shared generator ----------
  let rs = 1;
  const rand = () => { rs = (rs + 0x6D2B79F5) | 0; let x = Math.imul(rs ^ (rs >>> 15), 1 | rs); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  // sound uses random numbers of its own, and not the same ones on every device
  for (const k of ['sfx', 'play', 'theme', 'stop', 'preload', 'init', 'setPaused']) {
    const f = G.Audio[k];
    if (typeof f === 'function') G.Audio[k] = function (...a) { const r = Math.random; Math.random = realRandom; try { return f.apply(G.Audio, a); } finally { Math.random = r; } };
  }

  // ---------- things that load: the same tick for everybody ----------
  let bars = [], barN = 0, barDone = 0;
  class Later { // a small promise that settles inside a tick
    constructor() { this.st = 0; this.v = undefined; this.cbs = []; }
    settle(st, v) { if (this.st) return; this.st = st; this.v = v; this.cbs.splice(0).forEach((f) => f()); }
    then(ok, bad) {
      const out = new Later(), run = () => {
        const f = this.st === 1 ? ok : bad;
        if (!f) { out.settle(this.st, this.v); return; }
        try { out.settle(1, f(this.v)); } catch (e) { out.settle(2, e); }
      };
      if (this.st) run(); else this.cbs.push(run);
      return out;
    }
    catch(bad) { return this.then(null, bad); }
  }
  G.sync = (p) => {
    if (!N.on) return p;
    const b = { id: ++barN, L: new Later(), done: 0, v: null };
    bars.push(b);
    const end = (st) => (v) => { b.done = st; b.v = v; while (bars.some((x) => x.id === barDone + 1 && x.done)) barDone++; };
    Promise.resolve(p).then(end(1), end(2));
    return b.L;
  };

  // ---------- the match ----------
  let match = 0, seed = 0, sceneN = 0, sent = -1, sums = {}, lastGame = null, before = null, held = null, stallAt = 0, avg = 17, lastSum = '';
  const peer = (id) => N.peers.find((p) => p.id === id);
  function mkDev(id) {
    const d = { id: 'net' + id, name: 'REDE ' + (id + 1), type: 'net', s: {}, p: {}, connected: true, index: -1, bits: 0, gone: false };
    BTN.forEach((b) => { d.s[b] = false; d.p[b] = false; });
    d.p.confirm = d.p.cancel = false;
    return d;
  }
  function begin(m) {
    if (N.on) finish(true);
    match = m.d.match; seed = m.d.seed; N.opt = { versus: !!m.d.versus, bots: m.d.bots !== false };
    N.t = 0; sceneN = 0; sent = -1; sums = {}; bars = []; barN = barDone = 0; lastGame = null; held = null; stallAt = 0; lastSum = ''; N.desyncs = 0;
    N.peers = m.ids.slice().sort((a, b) => a - b).map((id) => ({ id, name: ((N.room.list.find((p) => p[0] === id) || [])[1]) || 'P' + (id + 1), dev: mkDev(id), fr: new Map(), left: false }));
    // nobody can have sent the buttons of the first ticks: nothing is pressed in them
    for (const p of N.peers) for (let i = 0; i < FIRST; i++) p.fr.set(i, { bits: 0, bar: 0, mouse: null, sum: null });
    sent = FIRST - 1;
    N.me = peer(N.id).dev;
    before = { devices: I.devices, byId: I.byId, bots: G.Settings.bots, save: G.Save.cur };
    I.devices = N.peers.map((p) => p.dev); I.byId = {}; I.devices.forEach((d) => { I.byId[d.id] = d; }); I.byId.kb1 = N.me;
    G.Settings.bots = N.opt.bots; G.Save.cur = -1; // nobody's save, so nobody's options
    Object.assign(G.fade, { a: 0, dir: 0, cb: null }); G.frame = 0; G.resetUid(); G.scenes.select.kept = null;
    let r = seed; const T = (G.THEMES || []).slice(); // the same songs in the same order
    for (let i = T.length - 1; i > 0; i--) { r = Math.imul(r ^ 0x5bd1e995, 0x27d4eb2f) >>> 0; const j = r % (i + 1); [T[i], T[j]] = [T[j], T[i]]; }
    G.themeOrder = T; G.themeI = 0;
    N.on = true;
    G.setScene('select', { versus: N.opt.versus });
  }
  function finish(quiet) { // back to what this device had
    if (!N.on) return;
    N.on = false; Math.random = realRandom;
    I.devices = before.devices; I.byId = before.byId; G.Settings.bots = before.bots; G.Save.cur = before.save;
    M.click = M.right = M.moved = false; M.wheel = 0;
    G.scenes.select.kept = null; G.themeOrder = null; bars = [];
    G.Audio.setPaused(false);
    if (!quiet && N.room && N.room.host) send({ k: 'end' });
  }
  const setScene = G.setScene;
  G.setScene = (name, arg) => {
    if (N.on) {
      if (name === 'title' || name === 'bonus') { finish(); return setScene('online'); } // the match is over: the room again
      rs = (Math.imul(seed ^ ++sceneN, 0x9E3779B1) ^ match) | 0; // what each device had already prepared does not count
      if (name === 'game') lastGame = arg;
    }
    return setScene(name, arg);
  };

  const wait = () => N.peers.filter((p) => !p.left && !p.fr.has(N.t));
  N.canTick = () => {
    if (!wait().length) { stallAt = 0; return true; }
    if (!stallAt) stallAt = now();
    if (now() - stallAt > 4000) { // stuck for long: this device may leave
      I.readLocal();
      if (M.click || M.right || I.local.some((d) => d.p.cancel)) { N.leave(); setScene('online'); }
    }
    return false;
  };
  N.beat = (ms) => { avg += (Math.min(ms, 250) - avg) * 0.05; N.alive(); }; // each frame drawn

  // the buttons of this device, all its keyboards and controllers together
  function sample() {
    I.readLocal();
    let bits = 0;
    for (const d of I.local) {
      BTN.forEach((b, i) => { if (d.s[b]) bits |= 1 << i; });
      if (d.s.attack || d.s.start || (d.type === 'gp' && d.s.jump)) bits |= CONFIRM;
      if (d.s.back || (d.type === 'gp' && d.s.special)) bits |= CANCEL;
    }
    const f = (M.click ? 1 : 0) | (M.right ? 2 : 0) | (M.moved ? 4 : 0);
    if (f || M.wheel) { const o = held || { f: 0, w: 0 }; held = { x: Math.round(M.x), y: Math.round(M.y), f: o.f | f, w: M.wheel || o.w }; }
    return bits;
  }
  // Input.update() of a tick in a match
  N.input = () => {
    const bits = sample(), mine = { x: M.x, y: M.y };
    // how far ahead the buttons are sent: enough for the trip and for the time a frame takes here
    const lead = G.clamp(Math.ceil(N.rtt / 16.7) + Math.ceil(avg / 16.7) + 1, 3, 20);
    while (sent < N.t + lead) {
      sent++;
      const ms = held ? [held.x, held.y, held.f, held.w].join() : ''; held = null;
      const line = ['F', match, N.id, sent, bits, barDone, ms, lastSum].join('|'); lastSum = '';
      frame(line); raw(line);
    }
    // everybody's buttons for this tick
    Object.assign(M, { x: -1, y: -1, click: false, right: false, moved: false, wheel: 0 });
    Math.random = rand; // until N.end()
    let ready = Infinity, clicked = false, differ = false;
    for (const p of N.peers) {
      const d = p.dev, f = p.fr.get(N.t);
      p.fr.delete(N.t);
      if (!f) { if (!d.gone) gone(d); }
      const b = f ? f.bits : 0, old = d.bits; d.bits = b;
      BTN.forEach((n, i) => { const v = !!(b & (1 << i)); d.p[n] = v && !(old & (1 << i)); d.s[n] = v; });
      d.p.confirm = !!(b & CONFIRM) && !(old & CONFIRM); d.p.cancel = !!(b & CANCEL) && !(old & CANCEL);
      if (!f) continue;
      ready = Math.min(ready, f.bar);
      if (f.mouse && !clicked) { // one mouse a tick, and it is the "keyboard 1" of its owner
        const [x, y, k, w] = f.mouse;
        Object.assign(M, { x, y, click: !!(k & 1), right: !!(k & 2), moved: !!(k & 4), wheel: w }); I.byId.kb1 = d; clicked = !!(k & 3);
      }
      if (f.sum) { const [st, v] = f.sum; if (sums[st] === undefined) sums[st] = v; else if (sums[st] !== v) differ = true; }
    }
    N.mine = mine;
    if (differ) { again(); return; }
    while (bars.length && bars[0].id <= ready && bars[0].done) { const b = bars.shift(); b.L.settle(b.done, b.v); if (!N.on) return; }
  };
  // the end of the tick
  N.end = () => {
    Math.random = realRandom;
    if (!N.on) return;
    Object.assign(M, { x: N.mine.x, y: N.mine.y, click: false, right: false, moved: false, wheel: 0 }); I.byId.kb1 = N.me; // what is drawn is for the player here
    if (N.t % CHECK === 0) { lastSum = N.t + ',' + checksum(); delete sums[N.t - CHECK * 20]; }
    N.t++;
  };
  function checksum() {
    let h = rs ^ barN;
    const add = (v) => { h = Math.imul(h ^ (typeof v === 'number' ? Math.round(v * 1000) : v ? String(v).length + String(v).charCodeAt(0) * 31 : 7), 16777619); };
    const s = G.scene; add(G.sceneName); add(sceneN); add(G.fade.dir);
    if (G.sceneName === 'game') {
      add(s.camX); add(s.waveI); add(s.state); add(s.paused ? 1 : 0);
      for (const e of [].concat(s.players, s.enemies)) { add(e.x); add(e.y); add(e.z); add(e.hp); add(e.state); add(e.meter || 0); }
      for (const e of s.projectiles) { add(e.x); add(e.z); }
    } else if (G.sceneName === 'select') for (const c of s.cols) { add(c.kind); add(c.team); add(c.cursor || 0); add(c.skin || 0); add(c.locked ? 1 : 0); }
    return h >>> 0;
  }
  // the matches are not equal any more: the scene from its start, for everybody
  function again() {
    N.desyncs++; sums = {}; lastSum = ''; bars = [];
    console.warn('LAN: out of sync at tick', N.t, 'time', N.desyncs);
    sceneN = 1000 * N.desyncs; barN = barDone = 0; G.resetUid();
    Object.assign(G.fade, { a: 0, dir: 0, cb: null });
    if (N.desyncs > 4) { finish(); setScene('online'); G.scene.say('AS PARTIDAS FICARAM DIFERENTES. COMECE DE NOVO'); return; }
    G.Audio.setPaused(false);
    if (lastGame) G.setScene('game', lastGame); else G.setScene('select', { versus: N.opt.versus });
    if (G.sceneName === 'game') G.scene.banner = { title: 'SINCRONIZANDO', sub: 'A FASE RECOMECA PARA TODOS', t: 0, dur: 150 };
  }
  // somebody left: the computer goes on with their ranger
  function gone(d) {
    d.gone = true; d.connected = false;
    const s = G.scene;
    if (G.sceneName === 'select') s.cols.forEach((c, i) => { if (c.dev === d) s.cols[i] = s.makeEmpty(i, c.team); });
    if (G.sceneName !== 'game') return;
    for (const p of s.players) if (p.dev === d) { p.dev = G.Bot.dev(p.slot); p.brain = G.Bot.brain(); }
    s.updateTokens();
    if (s.state === 'play' && s.humans().length && s.humans().every((p) => p.out)) s.onPlayerOut();
  }
  function frame(line) {
    const a = line.split('|');
    if (!N.on || +a[1] !== match) return;
    const p = peer(+a[2]); if (!p) return;
    p.fr.set(+a[3], { bits: +a[4], bar: +a[5], mouse: a[6] ? a[6].split(',').map(Number) : null, sum: a[7] ? a[7].split(',') : null });
  }

  // drawn over everything during a match: who the others are waiting for
  N.draw = (ctx) => {
    if (!N.on || !stallAt || now() - stallAt < 700) return;
    const who = wait().map((p) => p.name).join(', '), long = now() - stallAt > 4000;
    ctx.fillStyle = 'rgba(8,4,16,0.75)'; ctx.fillRect(0, 112, G.W, long ? 46 : 32);
    G.text(ctx, ('ESPERANDO ' + who).slice(0, 60), G.W / 2, 124, { c: '#fff27a', a: 'c', ol: '#120a1a' });
    if (long) G.text(ctx, 'TOQUE NA TELA OU APERTE ESC PARA SAIR', G.W / 2, 140, { c: '#ffffff', a: 'c', ol: '#120a1a' });
  };

  // ---------- the connection ----------
  let ws = null, info = null, version = '', lastBeat = 0;
  const raw = (s) => { if (ws && ws.readyState === 1) ws.send(s); };
  const send = (o) => raw(JSON.stringify(o));
  N.alive = () => { if (now() - lastBeat > 1000) { lastBeat = now(); raw('P|' + Math.round(lastBeat)); } };
  setInterval(() => { if (!N.on) N.alive(); }, 2000); // in the room it stays alive even with the page hidden; in a match it does not

  // the same game on both sides? a checksum of its code and lists
  async function codeVersion() {
    if (version) return version;
    const list = [...document.scripts].map((s) => s.getAttribute('src')).filter((s) => s && (/^js\//.test(s) || /^art\/(rangers|enemies|elenco)\.js/.test(s)));
    let h = 2166136261;
    for (const t of await Promise.all(list.map((s) => fetch(s).then((r) => r.text())))) for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); if (c !== 13) h = Math.imul(h ^ c, 16777619); }
    return (version = (h >>> 0).toString(16));
  }
  // {name, ip, port} of this device's server, or null when there is none (opened as a file, the site)
  async function getInfo() {
    if (info) return info;
    if (app) { const r = JSON.parse(app.start()); return (info = r.port ? r : null); }
    try { const r = await fetch('/lan/info'); if (r.ok) info = await r.json(); } catch (_) { /* no server */ }
    return info;
  }
  const finds = {};
  window.lanFound = (k, list) => { if (finds[k]) { finds[k](list); delete finds[k]; } };
  N.find = async () => {
    if (!await getInfo()) return [];
    if (app) return new Promise((res) => { const k = 'f' + Math.round(now()); finds[k] = res; app.find(k); });
    try { return await (await fetch('/lan/find')).json(); } catch (_) { return []; }
  };
  // addr null: a room on this device
  N.connect = async (addr) => {
    N.leave();
    const inf = await getInfo();
    if (!inf) throw new Error('SEM SERVIDOR');
    const ver = await codeVersion();
    const base = app ? '127.0.0.1:' + inf.port : location.host;
    const url = 'ws://' + (addr ? (app ? base + '/lan?to=' + addr : addr + '/lan') : base + '/lan');
    return new Promise((res, rej) => {
      const s = new WebSocket(url), late = setTimeout(() => { rej(new Error('NAO CONSEGUI CONECTAR')); s.close(); }, 6000);
      let inside = false;
      s.onopen = () => { ws = s; send({ k: 'hello', host: !addr, name: inf.name, ver }); };
      s.onmessage = (e) => {
        const d = e.data;
        if (d[0] === 'F') return frame(d);
        if (d[0] === 'P') { const r = now() - +d.slice(2); N.rtt += (r - N.rtt) * (r > N.rtt ? 0.5 : 0.1); return undefined; }
        const m = JSON.parse(d);
        if (m.k === 'welcome') { clearTimeout(late); inside = true; N.id = m.id; N.room = { host: !addr, list: [], ip: inf.ip, port: inf.port }; res(); }
        else if (m.k === 'err') { clearTimeout(late); rej(new Error(m.why)); s.close(); }
        else if (m.k === 'peers' && N.room) { N.room.list = m.list; if (N.room.host) N.options(); }
        else if (m.k === 'opt') N.opt = { versus: m.versus, bots: m.bots };
        else if (m.k === 'go') begin(m);
        else if (m.k === 'left' && N.on) { const p = peer(m.id); if (p) p.left = true; }
        return undefined;
      };
      s.onclose = () => {
        clearTimeout(late);
        if (ws !== s) { rej(new Error('NAO CONSEGUI CONECTAR')); return; }
        ws = null; N.room = null;
        if (!inside) { rej(new Error('NAO CONSEGUI CONECTAR')); return; }
        const playing = N.on; finish(true);
        if (playing) { Object.assign(G.fade, { a: 0, dir: 0, cb: null }); setScene('online'); }
        if (G.sceneName === 'online') G.scene.say('A SALA FOI FECHADA OU A CONEXAO CAIU');
      };
    });
  };
  N.leave = () => { finish(true); const s = ws; ws = null; N.room = null; if (s) s.close(); };
  N.options = () => send({ k: 'opt', versus: N.opt.versus, bots: N.opt.bots });
  N.start = () => send({ k: 'start', d: { seed: Math.floor(realRandom() * 2 ** 31), match: Math.floor(realRandom() * 2 ** 30), versus: N.opt.versus, bots: N.opt.bots } });
  N.info = getInfo;

  // ---------- typing an address (the keyboard of a phone needs a real text box) ----------
  function askAddress(done) {
    const w = document.createElement('div');
    w.style.cssText = 'position:fixed;inset:0;z-index:20;background:rgba(8,4,16,.88);display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:8vh;gap:14px;font:bold 18px Arial,sans-serif;color:#fff27a';
    w.innerHTML = '<div>ENDEREÇO DA SALA</div><input inputmode="decimal" autocomplete="off" placeholder="192.168.0.10" style="font:bold 24px monospace;text-align:center;width:15em;max-width:80vw;padding:8px;background:#16102c;color:#fff;border:2px solid #7c52d8;border-radius:6px;user-select:text;-webkit-user-select:text"><div><button>ENTRAR</button> <button>VOLTAR</button></div>';
    const box = w.querySelector('input'), [ok, no] = w.querySelectorAll('button');
    for (const b of [ok, no]) b.style.cssText = 'font:bold 18px Arial,sans-serif;padding:10px 22px;background:#3a2278;color:#fff;border:2px solid #ffd040;border-radius:6px';
    const end = (v) => { w.remove(); done(v); };
    for (const ev of ['keydown', 'keyup', 'mousedown', 'mouseup', 'touchstart', 'touchend']) w.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Enter') end(box.value); if (ev === 'keydown' && e.key === 'Escape') end(null); });
    ok.onclick = () => end(box.value); no.onclick = () => end(null);
    document.body.appendChild(w); box.focus();
  }

  // ---------- the rooms screen ----------
  const W = G.W, H = G.H, U = G.UI, Y0 = 62, STEP = 22, SMALL = { c: '#b8a8d8', a: 'c', ol: '#0e081c' };
  const ERR = { busy: 'JA EXISTE UMA SALA NESTE APARELHO', none: 'ESSA SALA NAO EXISTE MAIS', running: 'A PARTIDA JA COMECOU', version: 'VERSOES DIFERENTES: ATUALIZE O JOGO NOS DOIS', full: 'A SALA ESTA CHEIA' };
  const clean = (s) => String(s).normalize('NFD').replace(/[^\x20-\x7e]/g, '').toUpperCase().slice(0, 20);
  G.scenes.online = {
    enter() { this.t = 0; this.sel = 0; this.view = N.room ? 'room' : 'menu'; this.busy = ''; this.msg = ''; this.msgT = 0; this.rooms = []; this.typing = false; this.info = undefined; getInfo().then((i) => { this.info = i; }); G.Audio.play('title', { fade: 0.6 }); },
    say(s) { this.msg = s; this.msgT = 260; this.busy = ''; this.view = N.room ? 'room' : 'menu'; this.sel = 0; },
    go(view) { this.view = view; this.sel = 0; this.t = 0; },
    items() {
      if (this.view === 'room') {
        if (!N.room) { this.view = 'menu'; return this.items(); }
        return N.room.host ? [{ label: 'COMECAR', f: () => N.start() },
          { label: 'MODO: ' + (N.opt.versus ? 'VERSUS' : 'HISTORIA'), f: () => { N.opt.versus = !N.opt.versus; N.options(); } },
          { label: 'BOTS: ' + (N.opt.bots ? 'SIM' : 'NAO'), f: () => { N.opt.bots = !N.opt.bots; N.options(); } }] : [];
      }
      if (this.view === 'find') return this.rooms.map((r) => ({ label: clean(r.name) + '  ' + r.players + '/' + MAX, f: () => this.join(r.ip + ':' + r.port) })).concat({ label: 'DIGITAR ENDERECO', f: () => this.type() });
      return [{ label: 'CRIAR SALA', f: () => this.join(null) }, { label: 'ENTRAR EM UMA SALA', f: () => { this.go('find'); this.look(); } }];
    },
    async look() {
      if (this.looking) return;
      this.looking = true;
      const L = await N.find();
      this.looking = false;
      this.rooms = L.slice(0, 4);
    },
    type() { this.typing = true; askAddress((v) => { setTimeout(() => { this.typing = false; }, 150); v = (v || '').trim().replace(/^\w+:\/\//, '').replace(/\/.*$/, ''); if (v) this.join(/:\d+$/.test(v) ? v : v + ':8080'); }); },
    join(addr) {
      if (this.info === null) { this.say(''); return; }
      this.busy = addr ? 'ENTRANDO...' : 'CRIANDO A SALA...';
      N.connect(addr).then(() => { this.busy = ''; this.go('room'); G.Audio.sfx('coin'); }, (e) => this.say(ERR[e.message] || e.message));
    },
    back() {
      G.Audio.sfx('back');
      if (this.view === 'menu') { G.transition(() => setScene('title')); return; }
      if (this.view === 'room') N.leave();
      this.go('menu');
    },
    update() {
      this.t++; if (this.msgT > 0) this.msgT--;
      if (G.fade.dir || this.typing || this.busy) return;
      if (this.view === 'find' && this.t % 150 === 0) this.look();
      const L = this.items(), n = L.length;
      this.sel = Math.min(this.sel, Math.max(0, n - 1));
      if (n && I.any('up')) { this.sel = (this.sel + n - 1) % n; G.Audio.sfx('select'); }
      if (n && I.any('down')) { this.sel = (this.sel + 1) % n; G.Audio.sfx('select'); }
      const over = n ? M.row(W / 2 - 130, Y0 - 5, 260, STEP, n) : -1;
      if (over >= 0 || U.hit(this.backR)) M.hot = true;
      if (over >= 0 && (M.moved || M.click)) this.sel = over;
      if (I.any('cancel') || M.right || (M.click && U.hit(this.backR))) { this.back(); return; }
      if (n && (I.any('confirm') || (M.click && over >= 0))) { G.Audio.sfx('confirm'); L[this.sel].f(); }
    },
    draw(ctx) {
      U.menuBg ? U.menuBg(ctx, this.t) : U.backdrop(ctx, this.t);
      ctx.fillStyle = 'rgba(10,6,24,0.45)'; ctx.fillRect(0, 0, W, H);
      U.box(ctx, 8, 6, W - 16, H - 12);
      U.title(ctx, this.view === 'room' ? 'SALA' : this.view === 'find' ? 'SALAS NA REDE' : 'JOGAR EM REDE', 20);
      const L = this.items();
      L.forEach((it, i) => { const on = i === this.sel, y = Y0 + i * STEP; if (on) U.brush(ctx, W / 2, y - 3, 270); G.text(ctx, it.label, W / 2, y, Object.assign({}, on ? U.GOLD : U.WHITE, { a: 'c' })); });
      const y1 = Y0 + L.length * STEP + 8, line = (s, i, o) => G.text(ctx, s, W / 2, y1 + i * 13, o || SMALL);
      if (this.view === 'menu') {
        if (this.info === null) {
          line('ESTA PAGINA NAO CONSEGUE JOGAR EM REDE.', 0, { c: '#ff9080', a: 'c', ol: '#0e081c' });
          line('NO PC: ABRA O JOGO PELO START.BAT', 1); line('NO CELULAR: USE O APP (APK)', 2); line('OU ABRA O ENDERECO QUE APARECE NA SALA DE OUTRO APARELHO', 3);
        } else { line('TODOS NO MESMO WI-FI, CADA UM NA SUA TELA. ATE 6 APARELHOS', 0); line('UM CRIA A SALA, OS OUTROS ENTRAM', 1); }
      } else if (this.view === 'find') {
        line(this.rooms.length ? 'ESCOLHA A SALA' : 'PROCURANDO' + '.'.repeat(1 + ((this.t >> 5) % 3)), 0);
        if (!this.rooms.length && this.t > 400) line('NADA AINDA? CONFIRA SE OS DOIS ESTAO NO MESMO WI-FI', 1);
      } else if (N.room) {
        const R = N.room;
        if (!R.host) { line('MODO: ' + (N.opt.versus ? 'VERSUS' : 'HISTORIA') + '   BOTS: ' + (N.opt.bots ? 'SIM' : 'NAO'), 0); line('ESPERANDO QUEM CRIOU A SALA COMECAR' + '.'.repeat((this.t >> 5) % 4), 1, { c: '#fff27a', a: 'c', ol: '#0e081c' }); }
        for (let i = 0; i < MAX; i++) {
          const p = R.list[i], x = i % 2 ? W / 2 + 4 : W / 2 - 204, y = 144 + (i >> 1) * 19;
          ctx.fillStyle = p ? '#2c1858' : '#0e081c'; ctx.fillRect(x, y, 200, 16);
          G.text(ctx, p ? clean(p[1]) + (p[0] === N.id ? ' (VOCE)' : '') : '-', x + 8, y + 5, { c: p ? '#ffffff' : '#584490', ol: '#0e081c' });
        }
        if (R.host && R.ip) G.text(ctx, 'SEM O APP? NO NAVEGADOR: ' + R.ip + ':' + R.port, W / 2, 208, { c: '#80e8ff', a: 'c', ol: '#0e081c' });
      }
      this.backR = U.hint(ctx, W - 30, H - 28, 'ESC', this.view === 'room' ? 'SAIR DA SALA' : 'VOLTAR', true);
      if (L.length) U.hint(ctx, 32, H - 28, 'ENTER', 'ESCOLHER');
      if (this.busy) U.toast(ctx, this.busy, 30);
      if (this.msg && this.msgT > 0) { ctx.fillStyle = '#140a24'; ctx.fillRect(20, 222, W - 40, 16); G.text(ctx, this.msg, W / 2, 226, { c: '#ff9080', a: 'c', ol: '#0e081c' }); }
    },
  };

  // test hooks: &lan=host:N makes a room and starts when N are in, &lan=join:ADDR enters one (&lanvs=1: versus)
  const hook = (q.get('lan') || '').split(/:(.*)/);
  if (hook[0]) {
    N.opt.versus = !!q.get('lanvs');
    const go = () => (G.sceneName === 'online' ? N.connect(hook[0] === 'host' ? null : hook[1]).then(() => { G.scene.view = 'room'; }, (e) => { console.warn('lan', e.message); setTimeout(go, 700); }) : setTimeout(go, 200));
    go();
    if (hook[0] === 'host') { const t = setInterval(() => { if (N.room && N.room.list.length >= +hook[1]) { clearInterval(t); N.start(); } }, 200); }
  }
})();
