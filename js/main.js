'use strict';
// Boot + fixed-timestep main loop + canvas scaling
(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = G.W; canvas.height = G.H;
  ctx.imageSmoothingEnabled = false;
  G.ctx = ctx;
  G.UIK = 1; // UI canvas backing pixels per logical pixel (all drawing code keeps using the 480x270 coordinates)

  // Light CRT look: a still picture over everything (scanlines, faint RGB columns, darker rounded corners), so it costs nothing per frame
  const crt = document.getElementById('crt'), CRT = { line: 0.16, rgb: 0.02, edge: 0.22 }; // strengths, 0..1
  function drawCrt(w, h) { // w x h = real screen pixels
    if (!crt) return;
    crt.width = w; crt.height = h;
    const g = crt.getContext('2d'), p = Math.round(h / G.H); // one scanline per game pixel
    if (p >= 2) {
      const t = document.createElement('canvas'); t.width = 3; t.height = p;
      const k = t.getContext('2d');
      ['#ff0000', '#00ff00', '#0000ff'].forEach((c, x) => { k.globalAlpha = CRT.rgb; k.fillStyle = c; k.fillRect(x, 0, 1, p); });
      k.fillStyle = '#000000';
      for (let y = 0; y < p; y++) { k.globalAlpha = CRT.line * Math.pow((1 - Math.cos((y + 0.5) / p * 2 * Math.PI + Math.PI)) / 2, 1.5); k.fillRect(0, y, 3, 1); } // dark between two lines
      g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, w, h);
    }
    const v = g.createRadialGradient(w / 2, h / 2, h * 0.55, w / 2, h / 2, Math.hypot(w, h) / 2);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${CRT.edge})`);
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.fillStyle = '#07030e'; g.beginPath(); g.rect(0, 0, w, h); g.roundRect(0, 0, w, h, h * 0.018); g.fill('evenodd');
  }
  // the moving CRT shader (crt.js) when there is WebGL; this still overlay otherwise
  G.CRT.init();
  G.showCrt = (on) => { const sh = G.CRT.show(on); if (crt) crt.style.display = on && !sh ? 'block' : 'none'; };
  G.showCrt(G.Settings.crt);

  // Phones: the 3D picture and the CRT filter are made at the same, smaller size (some Android drivers cut one WebGL canvas
  // at the size of the other), 3 pixels per game pixel. Everywhere: if a match runs slowly the 3D picture goes down to 2
  // pixels per game pixel, then the CRT shader gives place to the still overlay, then 1 pixel. The step found is kept for
  // some days, so the next match starts with it. ?level=N: a fixed step.
  const phone = /Android|iPhone|iPad/i.test(navigator.userAgent), LOW = 3, LKEY = 'novasquad.graficos', fixed = new URLSearchParams(location.search).get('level');
  let level = 0, slowT = 0, slowN = 0;
  try { const o = JSON.parse(localStorage.getItem(LKEY)); if (o && Date.now() - o.at < 3 * 864e5) level = G.clamp(o.level | 0, 0, LOW); } catch (_) { /* nothing kept */ }
  if (fixed !== null) level = G.clamp(+fixed || 0, 0, LOW);
  if (level > 1) { G.CRT.ok = false; G.showCrt(G.Settings.crt); }
  function watchSpeed(ms) {
    if (fixed !== null || level >= LOW || G.sceneName !== 'game' || G.scene.paused || G.scene.t < 90 || document.hidden) { slowT = slowN = 0; return; }
    if (ms > 200) return; // a single stop (something loading) says nothing about the speed
    slowT += ms; slowN++;
    if (slowT < 2000) return;
    const fps = slowN * 1000 / slowT;
    slowT = slowN = 0;
    if (fps >= (level ? 42 : 48)) return;
    if (++level === 2) { G.CRT.ok = false; G.showCrt(G.Settings.crt); }
    try { localStorage.setItem(LKEY, JSON.stringify({ level, at: Date.now() })); } catch (_) { /* storage blocked */ }
    resize();
  }
  G.graphicsLevel = () => level;

  function resize() {
    // Everything is measured in the screen's own pixels (not CSS pixels): if the canvas is even a fraction of a pixel off,
    // the browser resamples the whole picture and the pixel art turns soft.
    const dpr = window.devicePixelRatio || 1;
    const ww = Math.round(window.innerWidth * dpr), wh = Math.round(window.innerHeight * dpr);
    const fit = Math.min(ww / G.W, wh / G.H);
    const int = Math.floor(fit);
    const s = int >= 1 && int / fit > 0.86 ? int : fit;
    const div = Math.max(1, Math.ceil(G.H * s / 1500)); // 4K: render at exactly half size, each pixel doubled
    const bw = Math.floor(G.W * s / div), bh = Math.floor(G.H * s / div);
    const w = bw * div / dpr, h = bh * div / dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    // integer scale >= the screen size: pixel fonts stay crisp, painted sprites/portraits keep their full detail
    const K = Math.min(4, Math.max(1, Math.ceil(bw / G.W - 0.05)));
    if (K !== G.UIK || canvas.width !== G.W * K) { G.UIK = K; canvas.width = G.W * K; canvas.height = G.H * K; }
    const wrap = document.getElementById('wrap');
    wrap.style.width = w + 'px'; wrap.style.height = h + 'px';
    wrap.style.left = Math.floor((ww - bw * div) / 2) / dpr + 'px'; wrap.style.top = Math.floor((wh - bh * div) / 2) / dpr + 'px';
    const most = level > 2 ? 1 : level ? 2 : phone ? 3 : 9, rw = Math.min(bw, G.W * most), rh = rw === bw ? bh : Math.round(rw * bh / bw);
    if (G.R3.ok) { G.R3.quality(level); G.R3.resize(rw, rh, w, h); }
    drawCrt(bw * div, bh * div);
    if (phone) G.CRT.resize(rw, rh); else G.CRT.resize(bw * div, bh * div);
  }
  window.addEventListener('resize', resize);

  // Decode the painted art pack first (data URLs, fast), then build everything
  Promise.all([G.Art.load().catch((e) => console.error(e)), G.Rangers.load(), G.Enemies.load()]).then(boot, (e) => {
    ctx.fillStyle = '#0c0618'; ctx.fillRect(0, 0, G.W, G.H);
    G.text(ctx, String(e.message).toUpperCase(), G.W / 2, 130, { c: '#ff6060', a: 'c' });
    console.error(e);
  });
  function boot() {
  const t0 = performance.now();
  G.Stage.build();
  const q0 = new URLSearchParams(location.search);
  if (!q0.get('2d')) {
    try { G.R3.init && G.R3.init(); } catch (e) { console.error(e); G.R3.ok = false; }
  }
  resize();
  console.log('assets built in', Math.round(performance.now() - t0), 'ms', G.R3.ok ? '(3D)' : '(2D)');

  const q = new URLSearchParams(location.search);
  if (q.get('debug')) G.debug = true;
  // ?squad=N: fake squad so the victory / game over screens can be opened directly
  const squad = G.lastSquad = G.HEROES.slice(0, +q.get('squad') || 0).map((def, slot) => ({ def, slot, score: 1000 * (slot + 1) }));
  const testSel = [{ slot: 0, dev: G.Input.byId.kb1, hero: G.HEROES[+q.get('h') || 0] }].concat(q.get('p2') ? [{ slot: 1, dev: G.Input.byId.kb2, hero: G.HEROES[+q.get('h2') || 1] }] : [])
    .concat([1, 2, 3, 4, 5].slice(0, +q.get('cpu') || 0).map((k) => ({ slot: k + (q.get('p2') ? 1 : 0), bot: true, hero: G.HEROES[k % G.HEROES.length] }))); // &cpu=N: N bots
  if (q.get('vs')) { testSel.versus = true; testSel.forEach((s, i) => { s.side = i % 2; s.slot = s.side * 3 + (i >> 1); }); } // &vs=1: versus, alternating teams
  // &guest=<cast id>: the first player is that guest (story mode with a guest); &chapter=N: start on story phase N
  const guest = (q.get('guest') && q.get('scene') === 'game' ? G.Cast.hero(q.get('guest')).then((d) => { testSel[0].hero = d; }) : Promise.resolve())
    .then(() => (+q.get('chapter') && q.get('scene') === 'game' ? G.Story.prep(+q.get('chapter')).then((prep) => { testSel.chapter = +q.get('chapter'); testSel.prep = prep; }) : null))
    // &zord=N: the zord battle of phase N; &cut=N: its giant cutscene; &cut=tmnt: the TMNT introduction
    .then(() => (q.get('zord') && q.get('scene') === 'game' ? G.Story.prepZord(+q.get('zord')).then((zp) => {
      const ground = testSel.map((s) => Object.assign({}, s, { carry: { lives: 3, score: 0, meter: 0 } }));
      testSel.length = 1; testSel[0] = { slot: 0, dev: G.Input.byId.kb1, hero: zp.zord }; testSel.chapter = +q.get('zord'); testSel.prep = zp; testSel.zord = ground;
    }) : null))
    .then(() => {
      const cut = q.get('cut');
      if (cut === 'tmnt') return G.Story.tmntIntro().then((steps) => { G.cutTest = steps; });
      if (cut) return G.Story.prepZord(+cut).then((zp) => { G.cutTest = G.Story.giantSteps(+cut, zp, G.HEROES[0], G.BOSS); });
      return null;
    }); // &chapter=N: story phase N (0 = the first)
  guest.then(() => G.cutTest ? G.setScene('cutscene', { steps: G.cutTest, then: () => G.setScene('title') }) : G.setScene(G.scenes[q.get('scene')] ? q.get('scene') : 'boot', q.get('scene') === 'game' || q.get('scene') === 'phases' ? testSel
    : q.get('scene') === 'select' && q.get('vs') ? { versus: true } : q.get('scene') === 'victory' ? squad : undefined));

  if (q.get('meter') && G.sceneName === 'game') for (const p of G.scene.players) p.meter = +q.get('meter');
  // ---- dev/test hooks: ?bot=1 makes keyboard players play by themselves, ?sim=N fast-forwards N ticks
  G.errors = [];
  window.addEventListener('error', (e) => G.errors.push(String(e.message) + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  const bot = q.get('bot');
  function botTick() {
    const k = G.Input.keys;
    const sc = G.scene;
    for (const code of ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyJ', 'KeyK', 'KeyL', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Period', 'Slash', 'Comma']) k[code] = false;
    if (G.sceneName !== 'game') return;
    const maps = { kb1: ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyJ', 'KeyK', 'KeyL'], kb2: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Period', 'Slash', 'Comma'] };
    for (const p of sc.players) {
      const m = maps[p.dev === G.Net.me && G.Net.on ? 'kb1' : p.dev.id];
      if (!m || p.out) continue;
      const foes = sc.enemies.filter((e) => e.state !== 'dying' && !e.entering).concat(sc.props);
      let t = null, bd = 1e9;
      for (const e of foes) { const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 2; if (d < bd) { bd = d; t = e; } }
      if (p.hp < 60 && sc.items.length) t = sc.items[0];
      if (!t || bd > 400) { k[m[1]] = true; if (p.y < 205) k[m[3]] = true; continue; }
      const dx = t.x - p.x, dy = t.y - p.y;
      // now and then: run in, jump attacks, dodge, walk into a grab (exercises the whole move list)
      p.bot = p.bot || { m: '', t: 0 };
      (window.SEEN = window.SEEN || {})[p.anim + (p.atk ? ':' + p.atk.name : '')] = 1;
      if (--p.bot.t < 0) { p.bot.m = G.pick(['', '', 'run', 'air', 'dive', 'smash', 'dodge', 'grab', 'grab']); p.bot.t = G.rndi(30, 90); p.bot.s = p.bot.t; }
      const el = p.bot.s - p.bot.t, fw = m[dx > 0 ? 1 : 0];
      if (p.state === 'grab') { if (p.uid % 2 ? el % 12 < 3 : p.bot.s % 2) k[m[p.uid % 2 ? 4 : 5]] = true; else if (el % 12 < 3) k[m[4]] = true; continue; }
      if (p.bot.m === 'run' && Math.abs(dx) > 50 || p.state === 'run') { k[fw] = p.state === 'run' || el % 8 < 4; if (p.state === 'run' && Math.abs(dx) < 50) k[m[4]] = true; continue; }
      if (p.bot.m === 'dodge' && el < 16) { k[m[2]] = el % 8 < 4; continue; }
      if (p.bot.m === 'grab' && Math.abs(dy) < 6) { k[fw] = true; continue; }
      if (['air', 'dive', 'smash'].includes(p.bot.m) && Math.abs(dx) < 70) {
        if (p.state === 'jump') { if (p.vz < 1) { k[m[3]] = p.bot.m === 'dive'; k[m[p.bot.m === 'smash' ? 6 : 4]] = true; } } else if (el % 10 < 3) k[m[5]] = true;
        continue;
      }
      const want = dx > 0 ? -24 : 24;
      if (Math.abs(dx + want) > 6) k[dx + want > 0 ? m[1] : m[0]] = true;
      if (Math.abs(dy) > 4) k[dy > 0 ? m[3] : m[2]] = true;
      if (Math.abs(dx) < 40 && Math.abs(dy) < 10) {
        if (Math.abs(dx) > 2 && Math.sign(dx) !== p.facing) k[dx > 0 ? m[1] : m[0]] = true;
        if (p.meter >= 50 && Math.random() < 0.06) k[m[6]] = true;
        else if (G.frame % 9 < 4) k[m[4]] = true;
      }
    }
  }
  // ?keys=tick:Code[:hold],... presses a key for `hold` (default 3) ticks at the given tick (scripted tests)
  const script = (q.get('keys') || '').split(',').filter(Boolean).map((s) => s.split(':'));
  let tickN = 0;
  function scriptTick() {
    for (const [t, code, hold] of script) {
      if (+t === tickN) G.Input.keys[code] = true;
      if (+t + (+hold || 3) === tickN) G.Input.keys[code] = false;
    }
    tickN++;
  }
  let last = performance.now(), last0 = last, acc = 0;
  function tick() {
    if (bot) botTick();
    if (script.length) scriptTick();
    G.Touch && G.Touch.update();
    try {
      G.Input.update();
      G.scene.update();
      G.Achievements && G.Achievements.updateToast();
      G.updateFade();
      G.frame++;
    } finally { G.Net.end(); }
  }
  function render() {
    ctx.setTransform(G.UIK, 0, 0, G.UIK, 0, 0);
    ctx.imageSmoothingEnabled = false;
    G.R3.req = null;
    G.logoReq = null;
    ctx.clearRect(0, 0, G.W, G.H);
    G.scene.draw(ctx);
    showLogo(G.logoReq);
    if (introEl) introEl.style.display = G.sceneName === 'boot' ? 'block' : 'none'; // animated background of the opening screen (art/title.gif)
    if (G.R3.ok) { try { G.R3.frame(G.R3.req); } catch (e) { G.errors.push(String(e.stack || e).slice(0, 300)); G.R3.ok = false; } }
    G.Achievements && G.Achievements.drawToast(ctx);
    G.Net.draw(ctx);
    if (G.fade.a > 0) { ctx.fillStyle = `rgba(8,4,16,${G.fade.a})`; ctx.fillRect(0, 0, G.W, G.H); }
    if (G.errors.length) G.errors.slice(-4).forEach((e, i) => G.text(ctx, e.slice(0, 78), 2, 60 + i * 9, { c: '#ff4040', ol: '#000' }));
    G.CRT.frame();
  }
  // painted logo as a DOM <img> between the WebGL and HUD canvases (stays crisp at any window size)
  const logoEl = document.getElementById('logo'), introEl = document.getElementById('intro');
  let logoOn = false;
  function showLogo(r) {
    if (!logoEl) return;
    if (!r) { if (logoOn) { logoEl.style.display = 'none'; logoOn = false; } return; }
    if (!logoEl.src && G.ARTPACK && G.ARTPACK.obj.logo) logoEl.src = G.ARTPACK.obj.logo.img;
    logoEl.style.width = (r.w * 100) + '%';
    logoEl.style.left = ((1 - r.w) * 50) + '%';
    logoEl.style.top = ((r.top + r.bob) / G.H * 100) + '%';
    logoEl.style.opacity = String(1 - G.fade.a);
    if (!logoOn) { logoEl.style.display = 'block'; logoOn = true; }
  }
  // The next frame is asked for first and an error ends only its own frame: one mistake must not freeze the game.
  function loop(now) {
    requestAnimationFrame(loop);
    try { step(now); } catch (e) {
      const m = String(e.stack || e).slice(0, 300);
      if (!G.errors.includes(m)) { G.errors.push(m); console.error(e); }
    }
  }
  function step(now) {
    watchSpeed(now - last);
    const lan = G.Net.on, most = lan ? 15 : 5; // LAN: a slow device draws less instead of holding everybody back
    acc += Math.min(lan ? 250 : 100, now - last);
    last = now;
    G.Net.beat(now - last0); last0 = now;
    let n = 0;
    while (acc >= G.TICK && n < most) {
      if (G.Net.on && !G.Net.canTick()) { acc = Math.min(acc, G.TICK * 3); break; } // LAN: the buttons of somebody are still on their way
      tick(); acc -= G.TICK; n++;
    }
    if (n === most) acc = 0;
    render();
  }
  // test hooks for automated screenshots
  const every = +q.get('every') || 0; // also render every N simulated ticks (exercises the renderer in tests)
  const stop = q.get('stop') && q.get('stop').split(':'); // &stop=throw:12 / &stop=c4:2: end the sim when that move lands
  G.simulate = (ticks) => { for (let i = 0; i < ticks; i++) { tick(); if (stop && (G.scene.players || []).concat(G.scene.enemies || []).some((p) => stop[0] === (p.atk ? p.atk.name : p.state) && (p.atk ? p.atk.fi : p.grab ? p.grab.t : 0) >= +stop[1] && (!p.atk || p.atk.count || p.team === 'enemy'))) break; if (every && i % every === 0) render(); } render(); };
  // &songend=1: each theme is ended after a moment (tests that the next one comes); the songs heard go in the report
  if (q.get('songend')) { window.SONGS = []; setInterval(() => { const n = G.Audio.songName; if (n && window.SONGS[window.SONGS.length - 1] !== n) window.SONGS.push(n); const b = G.Audio.bgm; if (b && b.el && !b.el.paused && !b.ended && n.startsWith('theme:') && (b.endT = (b.endT || 0) + 1) > 2) { b.el.pause(); b.ended = true; G.Audio.song = null; } }, 500); } // the end: as its 'ended' event does
  if (q.get('seen')) { const set = G.setScene, trail = window.TRAIL = []; G.setScene = (n, a) => { trail.push(n + (n === 'game' && a && a.chapter != null ? a.chapter + (a.zord ? 'z' : '') : '')); return set(n, a); }; }
  guest.then(() => { // (after a guest of &guest= is loaded)
    const sim = +q.get('sim') || 0;
    if (sim) { try { G.simulate(sim); } catch (e) { G.errors.push(String(e.stack || e).slice(0, 300)); render(); } }
    // &then=N: N more ticks once what the sim started loading has loaded (the next phase, the zord battle, cutscenes)
    const more = +q.get('then') || 0;
    if (more) return setTimeout(function step(k) { try { G.simulate(Math.min(600, more - k)); } catch (e) { G.errors.push(String(e.stack || e).slice(0, 300)); } if (k + 600 < more) setTimeout(step, 150, k + 600); else report(); }, 400, 0);
    report();
  });
  function report() {
    setTimeout(() => { G.R3.warm && G.R3.warm(); }, 600); // while the opening is on
    if (q.get('seen') && window.SEEN) { // ?bot=1&seen=1: list every animation:move the bots went through
      const el = document.createElement('pre');
      el.style.cssText = 'position:fixed;left:0;top:0;margin:0;color:#fff;background:#000;font:13px monospace;white-space:pre-wrap;width:940px;z-index:9';
      el.textContent = Object.keys(window.SEEN).sort().join('   ') + '\nERRORS: ' + G.errors.join(' / ') + '\nSCORE ' + (G.scene.players || []).map((p) => p.score + ' lives ' + p.lives).join(', ') + ' wave ' + G.scene.waveI + ' scene ' + G.sceneName + ' TRAIL ' + (window.TRAIL || []).join('>') + ' SONG ' + G.Audio.songName + (window.SONGS ? ' SONGS ' + window.SONGS.join(' > ') : '');
      document.body.appendChild(el);
    }
    if (q.get('freeze')) { const still = () => { render(); requestAnimationFrame(still); }; still(); return; }
    requestAnimationFrame(loop);
  }
  }
})();
