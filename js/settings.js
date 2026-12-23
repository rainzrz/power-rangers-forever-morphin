'use strict';
// Settings: volumes, mute, fullscreen, rumble. One panel, opened from the title menu and from the pause menu.
(function () {
  const KEY = 'novasquad.settings';
  const A = G.Audio, I = G.Input;
  const S = { rumble: true, crt: true, crtPower: 50, crtMove: 40, bots: true, sel: 0, hold: 0 }; // crtPower / crtMove: 0..100, the CRT filter (crt.js) // bots: the computer fills the free windows of the select screen
  G.Settings = S;

  S.save = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ vol: A.vol, muted: A.muted, rumble: S.rumble, crt: S.crt, crtPower: S.crtPower, crtMove: S.crtMove, bots: S.bots })); } catch (_) { /* storage blocked */ }
  };
  try {
    const o = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const k in A.vol) if (o.vol && Number.isFinite(o.vol[k])) A.vol[k] = G.clamp(Math.round(o.vol[k]), 0, 100);
    A.muted = !!o.muted;
    S.rumble = o.rumble !== false;
    S.crt = o.crt !== false;
    for (const k of ['crtPower', 'crtMove']) if (Number.isFinite(o[k])) S[k] = G.clamp(Math.round(o[k]), 0, 100);
    S.bots = o.bots !== false;
  } catch (_) { /* no saved settings */ }

  const ROWS = [
    { label: 'VOLUME GERAL', vol: 'master' },
    { label: 'MUSICA', vol: 'music' },
    { label: 'EFEITOS', vol: 'sfx' },
    { label: 'MUDO (M)', get: () => A.muted, toggle: () => A.toggleMute() },
    { label: 'TELA CHEIA (F2)', get: () => !!document.fullscreenElement, toggle: () => I.toggleFullscreen() },
    { label: 'FILTRO CRT', get: () => S.crt, toggle: () => G.showCrt(S.crt = !S.crt) },
    { label: 'FORCA DO CRT', num: 'crtPower' },
    { label: 'MOVIMENTO DO CRT', num: 'crtMove' },
    { label: 'VIBRACAO', get: () => S.rumble, toggle: () => { S.rumble = !S.rumble; const d = I.lastDevice; if (S.rumble) I.rumble(d, 0.7, 200); } },
    { label: 'RESTAURAR PADRAO', act: () => { A.setVolume('master', 100); A.setVolume('music', 50); A.setVolume('sfx', 50); if (A.muted) A.toggleMute(); S.rumble = true; S.crtPower = 50; S.crtMove = 40; G.showCrt(S.crt = true); } },
  ];

  // panel like the other menus: labels end at CX, values start after it
  const BOX = { x: 52, y: 6, w: 376, h: 258 }, CX = 276, ROW_Y = 48, ROW_H = 19;
  S.open = () => { S.sel = 0; S.hold = 0; };
  // the 0..100 rows: a volume, or a number of the settings (the CRT filter)
  const valOf = (r) => (r.vol ? A.vol[r.vol] : S[r.num]);
  function change(r, v) {
    v = G.clamp(v, 0, 100);
    if (v === valOf(r)) return;
    if (r.vol) A.setVolume(r.vol, v); else S[r.num] = v;
    S.save();
    if (r.vol !== 'music') A.sfx('hit');
  }
  // returns true when the player leaves the panel
  S.update = () => {
    const M = I.mouse, U = G.UI;
    if (U.hit(S.backR)) M.hot = true;
    if (I.any('cancel') || M.right || (M.click && U.hit(S.backR))) { A.sfx('back'); return true; }
    const n = ROWS.length;
    if (I.any('up')) { S.sel = (S.sel + n - 1) % n; A.sfx('select'); }
    if (I.any('down')) { S.sel = (S.sel + 1) % n; A.sfx('select'); }
    const over = M.row(BOX.x + 16, ROW_Y - 5, BOX.w - 32, ROW_H, n);
    if (over >= 0) M.hot = true;
    if (over >= 0 && (M.moved || M.click) && over !== S.sel) { S.sel = over; if (!M.click) A.sfx('select'); }
    const r = ROWS[S.sel], click = M.click && over >= 0;
    const held = (b) => I.devices.some((d) => d.s[b]);
    const dir = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    if (r.vol || r.num) {
      if (click && M.x > CX) change(r, valOf(r) + (M.x < CX + 26 ? -10 : 10)); // left arrow / right arrow
      if (M.wheel && over === S.sel) change(r, valOf(r) - Math.sign(M.wheel) * 10);
      // one step per press, then auto-repeat while held
      S.hold = dir ? S.hold + 1 : 0;
      if (dir && (S.hold === 1 || (S.hold > 20 && S.hold % 6 === 0))) change(r, Math.round(valOf(r) / 10) * 10 + dir * 10);
      return false;
    }
    if (I.any('confirm') || click || (r.toggle && (I.any('left') || I.any('right')))) { (r.toggle || r.act)(); S.save(); A.sfx('confirm'); }
    return false;
  };
  S.draw = (ctx) => {
    const U = G.UI;
    U.box(ctx, BOX.x, BOX.y, BOX.w, BOX.h);
    U.title(ctx, 'OPCOES', BOX.y + 12);
    ROWS.forEach((r, i) => {
      const y = ROW_Y + i * ROW_H, on = i === S.sel, st = (a) => Object.assign({ a }, on ? U.GOLD : U.WHITE);
      if (on) U.brush(ctx, G.W / 2, y - 3, 330);
      if (!r.vol && !r.num && !r.get) { G.text(ctx, r.label, G.W / 2, y, st('c')); return; }
      G.text(ctx, r.label + ':', CX - 6, y, st('r'));
      if (r.vol || r.num) {
        const v = Math.round(valOf(r) / 10), c = (r.vol && A.muted) || (r.num && !S.crt) ? '#8a7aa8' : on ? '#fff48a' : '#f2f0fa';
        if (on) G.text(ctx, '<', CX + 10, y, { c, s: 2, ol: '#0e081c', ol1: true });
        G.text(ctx, String(v), CX + 34, y, { c, s: 2, a: 'c', ol: '#0e081c', ol1: true });
        if (on) G.text(ctx, '>', CX + 48, y, { c, s: 2, ol: '#0e081c', ol1: true });
      } else { // check box
        ctx.fillStyle = '#140a24'; ctx.fillRect(CX + 9, y - 2, 15, 15);
        ctx.fillStyle = on ? '#fff27a' : '#ecebf4'; ctx.fillRect(CX + 10, y - 1, 13, 13);
        ctx.fillStyle = '#140a24'; ctx.fillRect(CX + 12, y + 1, 9, 9);
        if (r.get()) { ctx.fillStyle = '#ffd030'; for (let k = 0; k < 4; k++) ctx.fillRect(CX + 12 + k, y + 5 + k, 2, 2); for (let k = 0; k < 7; k++) ctx.fillRect(CX + 15 + k, y + 8 - k * 1.4, 2, 2); }
      }
    });
    U.hint(ctx, BOX.x + 18, BOX.y + BOX.h - 22, '< >', 'AJUSTAR');
    S.backR = U.hint(ctx, BOX.x + BOX.w - 18, BOX.y + BOX.h - 22, 'ESC', 'VOLTAR', true);
  };
})();
