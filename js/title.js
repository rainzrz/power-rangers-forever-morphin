'use strict';
// Main menu: a tilted band with a sky and mountains, a big character on the left (changes every few seconds) and the options on the right.
// Art: art/Menu/Fundos/*.jpg (backgrounds taking turns; tools/make_menu_bgs.py), art/Menu/fundo.png (background) and art/Menu/Personagens/*.png (one picture each, transparent, any size: fitted to the
// screen height, from the left edge; a full-screen picture also works). Listed in art/menu.js by tools/pack_rangers.py (F5).
// Until there is art, the background is drawn here and the characters are the rangers' sprites.
(function () {
  const I = () => G.Input;
  const W = G.W, H = G.H;
  const ITEMS = ['MODO HISTORIA', 'CONQUISTAS', 'JOGAR EM REDE', 'MODOS BONUS', 'CONTROLES', 'OPCOES'];
  const GO = ['saves', 'achievements', 'online', 'bonus', 'controls', 'settings'];
  const HOLD = 360, SLIDE = 24; // ticks one character stays / slides in
  const RX = 456, Y0 = 56, STEP = 25, S = 2; // options: right edge, first line, line gap, letter scale

  // ---- band: two sloped edges, violet border, dark outside ----
  const top = (x) => 8 + x * 0.034, bot = (x) => 232 + x * 0.034;
  function band(ctx, o = 0) { ctx.beginPath(); ctx.moveTo(-1, top(-1) - o); ctx.lineTo(W + 1, top(W + 1) - o); ctx.lineTo(W + 1, bot(W + 1) + o); ctx.lineTo(-1, bot(-1) + o); ctx.closePath(); }

  // ---- the Android app updates itself (tools/android, Updater.java): '' nothing, '0'..'99' downloading, 'ok' ready to start again ----
  const APP = window.AndroidApp, NEW = { x: 4, y: H - 30, w: 190, h: 18 };
  let upd = '';

  // ---- art from art/Menu (or nothing) ----
  const M = G.MENU || { bg: null, chars: [], bgs: [] };
  const img = (src) => { const im = new Image(); im.src = src; return im; };
  const bgImg = M.bg && img(M.bg), charImgs = M.chars.map(img);
  // backgrounds that take turns (art/Menu/Fundos); null = the drawn sky, only when there are none
  const bgList = (M.bgs || []).length ? M.bgs.map(img) : [null];
  let bgNow = 0, bgPrev = -1, bgFade = 1;
  G.UI.nextMenuBg = () => { if (bgList.length < 2) return; bgPrev = bgNow; bgNow = (bgNow + 1) % bgList.length; bgFade = 0; };
  const ready = (im) => im && im.complete && im.naturalWidth > 0;

  // ---- drawn background: sky, clouds, two rows of mountains ----
  let sky = null;
  function drawnSky() {
    if (sky) return sky;
    const c = sky = G.makeCanvas(W + 160, H), g = c.getContext('2d');
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#5f8fc8'); grad.addColorStop(0.55, '#7fb0dc'); grad.addColorStop(1, '#a8c8e0');
    g.fillStyle = grad; g.fillRect(0, 0, c.width, H);
    for (let i = 0; i < 260; i++) { // cloud band near the top
      const x = rnd() * c.width, y = 18 + rnd() * 40 + Math.sin(x * 0.02) * 6, w = 6 + rnd() * 26;
      g.fillStyle = rnd() < 0.5 ? '#e8eef4' : rnd() < 0.5 ? '#c4d2e0' : '#a8b8cc'; g.fillRect(Math.round(x), Math.round(y), Math.round(w), 2 + Math.round(rnd() * 3));
    }
    const ridge = (base, amp, col, dark, step) => {
      let y = base;
      for (let x = 0; x < c.width; x += step) {
        y = Math.max(base - amp, Math.min(base + amp * 0.3, y + (rnd() - 0.5) * amp * 0.5));
        g.fillStyle = col; g.fillRect(x, Math.round(y), step, H - Math.round(y));
        g.fillStyle = dark; g.fillRect(x, Math.round(y), step, 2);
      }
    };
    ridge(150, 36, '#8a7ab0', '#a898c8', 3); // far, purple
    ridge(178, 34, '#9a4a38', '#c07050', 2); // rocks
    ridge(206, 24, '#7a3426', '#a85a40', 2);
    for (let i = 0; i < 140; i++) { g.fillStyle = rnd() < 0.5 ? '#5a2018' : '#b86a48'; g.fillRect(Math.round(rnd() * c.width), Math.round(185 + rnd() * 85), 2 + Math.round(rnd() * 6), 1); }
    return sky;
  }

  // the same background behind the save screens
  function oneBg(ctx, i, t) {
    const im = i >= 0 ? bgList[i] : null;
    if (im && ready(im)) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, 0, 0, W, H); ctx.imageSmoothingEnabled = false; return; }
    if (ready(bgImg)) { ctx.imageSmoothingEnabled = true; ctx.drawImage(bgImg, 0, 0, W, H); ctx.imageSmoothingEnabled = false; } else ctx.drawImage(drawnSky(), -Math.round((t * 0.05) % 160), 0);
  }
  G.UI.menuBg = (ctx, t) => {
    if (bgFade < 1 && bgPrev >= 0) { bgFade = Math.min(1, bgFade + 1 / 30); oneBg(ctx, bgPrev, t); ctx.globalAlpha = bgFade; oneBg(ctx, bgNow, t); ctx.globalAlpha = 1; }
    else oneBg(ctx, bgNow, t);
  };

  // characters: the painted pictures, or the rangers and the boss
  const cast = () => charImgs.length ? charImgs : G.HEROES.concat(G.BOSS ? [G.BOSS] : []);
  function drawChar(ctx, who, x, t) {
    if (who instanceof Image) {
      if (!ready(who)) return;
      // pixel art: a whole number of screen pixels per picture pixel (no smoothing), as big as fits the height, feet at the bottom
      const U = G.UIK || 1, n = Math.max(1, Math.floor(H * U / who.naturalHeight)), k = n / U;
      const w = who.naturalWidth * k, h = who.naturalHeight * k, px = Math.round(x * U) / U, py = Math.round((H - h) * U) / U;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(who, px, py, w, h);
      return;
    }
    const pose = who.frames.win ? 'win' : 'roar';
    G.drawFigure(ctx, who, pose, 120 + x, 300 + Math.round(Math.sin(t * 0.04) * 2), 4.5, false);
  }

  G.scenes.title = {
    items: ITEMS,
    enter() {
      this.t = 0; this.sel = 0; this.who = 0; this.since = 0;
      const q = +new URLSearchParams(location.search).get('menu'); // test hook: ?scene=title&menu=N opens on character N and background N
      if (q) { this.who = q; for (let i = 0; i < q; i++) G.UI.nextMenuBg(); }
      G.Audio.play('title', { fade: 0.6 }); },
    rowAt(m) { // option under the mouse
      for (let i = 0; i < ITEMS.length; i++) if (m.over(RX - G.textW(ITEMS[i], S) - 8, Y0 + i * STEP - 4, G.textW(ITEMS[i], S) + 16, STEP - 2)) return i;
      return -1;
    },
    update() {
      this.t++; this.since++;
      if (APP && this.t % 60 === 1) upd = APP.update();
      if (upd === 'ok' && I().mouse.click && I().mouse.over(NEW.x, NEW.y, NEW.w, NEW.h)) { upd = ''; G.Audio.sfx('confirm'); APP.restart(); return; }
      if (this.since >= HOLD) { this.since = 0; this.who = (this.who + 1) % cast().length; G.UI.nextMenuBg(); }
      const n = ITEMS.length;
      if (I().any('up')) { this.sel = (this.sel + n - 1) % n; G.Audio.sfx('select'); }
      if (I().any('down')) { this.sel = (this.sel + 1) % n; G.Audio.sfx('select'); }
      const m = I().mouse, over = this.rowAt(m);
      if (over >= 0) m.hot = true;
      if (over >= 0 && (m.moved || m.click) && over !== this.sel) { this.sel = over; if (!m.click) G.Audio.sfx('select'); }
      if (I().any('confirm') || (m.click && over >= 0)) {
        G.Audio.sfx('confirm');
        const to = GO[this.sel];
        G.transition(() => G.setScene(to));
      }
    },
    draw(ctx) {
      ctx.fillStyle = '#2a1450'; ctx.fillRect(0, 0, W, H);
      ctx.save(); band(ctx, 5); ctx.fillStyle = '#7a34d0'; ctx.fill(); ctx.restore(); // violet border
      ctx.save(); band(ctx, 2); ctx.fillStyle = '#4a1c8a'; ctx.fill(); ctx.restore();
      ctx.save(); band(ctx); ctx.clip();
      G.UI.menuBg(ctx, this.t);
      const L = cast(), e = Math.min(1, this.since / SLIDE), k = 1 - Math.pow(1 - e, 3); // slide in from the left
      ctx.globalAlpha = k;
      drawChar(ctx, L[this.who % L.length], Math.round(-60 * (1 - k)), this.t);
      ctx.globalAlpha = 1;
      // dark contrast scrim behind the right-side menu options
      const sc = ctx.createLinearGradient(185, 0, W, 0);
      sc.addColorStop(0, 'rgba(10,6,24,0)');
      sc.addColorStop(0.27, 'rgba(10,6,24,0.78)');
      sc.addColorStop(1, 'rgba(10,6,24,0.92)');
      ctx.fillStyle = sc;
      ctx.fillRect(185, 0, W - 185, H);
      ctx.restore();
      // options, right-aligned; the chosen one is gold with a sleek highlight bar
      ITEMS.forEach((it, i) => {
        const on = i === this.sel, y = Y0 + i * STEP, tw = G.textW(it, S);
        if (on) {
          const bx = RX - tw - 14, bw = tw + 22;
          ctx.fillStyle = 'rgba(110,52,200,0.42)';
          ctx.fillRect(bx, y - 3, bw, 20);
          ctx.fillStyle = '#ffd040';
          ctx.fillRect(bx + bw - 2, y - 3, 2, 20);
        }
        G.text(ctx, it, RX - (on ? 4 : 0), y, on
          ? { grad: ['#fff48a', '#f2ae20'], s: S, a: 'r', ol: '#1a0e08', ol1: true }
          : { c: '#f2f0fa', s: S, a: 'r', ol: '#0e081c', ol1: true });
      });
      if (upd === 'ok') {
        ctx.fillStyle = '#140a24'; ctx.fillRect(NEW.x, NEW.y, NEW.w, NEW.h);
        ctx.strokeStyle = '#ffd040'; ctx.lineWidth = 1; ctx.strokeRect(NEW.x + 0.5, NEW.y + 0.5, NEW.w - 1, NEW.h - 1);
        G.text(ctx, 'VERSAO NOVA: TOQUE AQUI', NEW.x + NEW.w / 2, NEW.y + 6, { c: '#fff48a', a: 'c', ol: '#1a0e08' });
      } else if (upd) G.text(ctx, 'BAIXANDO VERSAO NOVA: ' + upd + '%', 4, H - 21, { c: '#c8b8e8', ol: '#120a1a' });
      if (G.Audio.muted) G.text(ctx, 'SOM DESLIGADO', 4, H - 9, { c: '#c8b8e8', ol: '#120a1a' });
      G.text(ctx, 'MVP 2026', W - 4, H - 9, { c: '#c8b8e8', a: 'r', ol: '#120a1a' });
    },
  };
})();
