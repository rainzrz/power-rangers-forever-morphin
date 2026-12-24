// Tiny zero-dependency static server: node server.js  ->  http://localhost:8080
const http = require('http'), fs = require('fs'), path = require('path'), { pipeline } = require('stream'), { execFile } = require('child_process');
const root = __dirname, port = +process.env.PORT || 8080;
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.json': 'application/json',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};

// ---------- sprites edited since the last pack: rebuild art/rangers.js when the game page is opened ----------
const ART = [path.join(root, 'art', 'Rangers'), path.join(root, 'art', 'Menu')], PACK = path.join(root, 'art', 'rangers.js');
const stamp = (f) => { try { const s = fs.statSync(f); return Math.max(s.mtimeMs, s.ctimeMs); } catch { return 0; } };
function newest(dir) {
  let list, t = 0;
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return 0; }
  const panel = (n) => /^_?painel\./i.test(n), sheet = list.some((e) => e.name === '_folha.png'); // painted on a sheet: no other image of the folder counts
  try { t = fs.statSync(dir).mtimeMs; } catch { return 0; } // something was added or removed
  for (const e of list) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'Convidados') t = Math.max(t, newest(f)); } // guests: tools/pack_cast.py, by hand
    else if (panel(e.name) || (sheet ? e.name === '_folha.png' : /\.(png|jpe?g|webp)$/i.test(e.name))) t = Math.max(t, stamp(f));
  }
  return t;
}
let busy = false, done = 0, notice = ''; // done: newest art already handled (a failed version is not retried until it is saved again)
function checkArt() { // true while the sprites are being packed
  if (busy) return true;
  const t = Math.max(...ART.map(newest));
  if (t <= Math.max(done, stamp(PACK))) return false;
  busy = true;
  console.log('Sprites alterados: atualizando...');
  execFile('python', [path.join('tools', 'pack_rangers.py')], { cwd: root }, (err, out, errOut) => {
    busy = false; done = t;
    const warn = out.split(/\r?\n/).filter((l) => l.startsWith('!!')).join('\n');
    notice = err ? 'Nao consegui atualizar os sprites:\n' + (err.code === 'ENOENT' ? 'Python nao encontrado' : errOut.trim().split(/\r?\n/).pop()) : warn && 'Sprites atualizados, com avisos:\n' + warn;
    console.log(out + (notice || 'Sprites atualizados.'));
  });
  return true;
}
const WAIT = '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="1"><title>Atualizando...</title><body style="background:#15112a;color:#f0b840;font:bold 22px monospace;display:grid;place-items:center;height:95vh">ATUALIZANDO OS SPRITES...</body>';

// ---------- the themes dropped in art/Soundtracks/Temas: their list, made again whenever the game asks for it ----------
const THEMES_DIR = path.join(root, 'art', 'Soundtracks', 'Temas'), THEMES_JS = path.join(root, 'art', 'Soundtracks', 'temas.js');
function themesJs() {
  let list = [];
  try { list = fs.readdirSync(THEMES_DIR).filter((f) => /\.(mp3|ogg|wav|m4a)$/i.test(f)).sort(); } catch {}
  const js = '// made by server.js from the files in art/Soundtracks/Temas (the soundtrack of the phases)\nG.THEMES = ' + JSON.stringify(list, null, 1) + ';\n';
  try { if (fs.readFileSync(THEMES_JS, 'utf8') !== js) fs.writeFileSync(THEMES_JS, js); } catch { try { fs.writeFileSync(THEMES_JS, js); } catch {} } // kept on disk too: opened as a file it has the last list
  return js;
}

let lan = () => false; // rooms for LAN play (tools/lan.js)
const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (lan(url, req, res)) return undefined;
  if (url === '/art/Soundtracks/temas.js') { res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); return res.end(themesJs()); }
  const file = path.normalize(path.join(root, url === '/' ? 'index.html' : url));
  if (!file.startsWith(root) || /[\\/]\./.test(file.slice(root.length))) { res.writeHead(403); return res.end(); }
  if (file === path.join(root, 'index.html')) {
    const wait = checkArt();
    if (wait || notice) {
      const body = wait ? WAIT : fs.readFileSync(file, 'utf8') + '<script>alert(' + JSON.stringify(notice).replace(/</g, '\\u003c') + ')</script>';
      if (!wait) notice = '';
      res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      return res.end(body);
    }
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
    const mime = types[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      const start = m && m[1] ? parseInt(m[1], 10) : 0;
      const end = m && m[2] ? Math.min(parseInt(m[2], 10), st.size - 1) : st.size - 1;
      if (start >= st.size || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` });
        return res.end();
      }
      res.writeHead(206, {
        'Content-Type': mime,
        'Content-Range': `bytes ${start}-${end}/${st.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
      });
      return pipeline(fs.createReadStream(file, { start, end }), res, () => {});
    }
    res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache', 'Content-Length': st.size, 'Accept-Ranges': 'bytes' });
    pipeline(fs.createReadStream(file), res, () => {}); // closes the file if the browser drops the connection
  });
});
lan = require('./tools/lan.js')(server, port);
server.listen(port, () => console.log('Power Rangers: Forever Morphin rodando em http://localhost:' + port));
