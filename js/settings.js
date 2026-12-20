'use strict';
// Settings: volumes, mute, fullscreen, rumble. One panel, opened from the title menu and from the pause menu.
(function () {
  const KEY = 'novasquad.settings';
  const A = G.Audio, I = G.Input;
  const S = { rumble: true, crt: true, sel: 0, hold: 0 };
  G.Settings = S;

  S.save = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ vol: A.vol, muted: A.muted, rumble: S.rumble, crt: S.crt })); } catch (_) { /* storage blocked */ }
  };
  try {
    const o = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const k in A.vol) if (o.vol && Number.isFinite(o.vol[k])) A.vol[k] = G.clamp(Math.round(o.vol[k]), 0, 100);
    A.muted = !!o.muted;
    S.rumble = o.rumble !== false;
    S.crt = o.crt !== false;
  } catch (_) { /* no saved settings */ }

  const ROWS = [
    { label: 'VOLUME GERAL', vol: 'master' },
    { label: 'MUSICA', vol: 'music' },
    { label: 'EFEITOS', vol: 'sfx' },
    { label: 'MUDO (M)', get: () => A.muted, toggle: () => A.toggleMute() },
    { label: 'TELA CHEIA (F2)', get: () => !!document.fullscreenElement, toggle: () => I.toggleFullscreen() },
    { label: 'FILTRO CRT', get: () => S.crt, toggle: () => G.showCrt(S.crt = !S.crt) },
    { label: 'VIBRACAO DO CONTROLE', get: () => S.rumble, toggle: () => { S.rumble = !S.rumble; const d = I.lastDevice; if (S.rumble) I.rumble(d, 0.7, 200); } },
    { label: 'RESTAURAR PADRAO', act: () => { A.setVolume('master', 100); A.setVolume('music', 50); A.setVolume('sfx', 50); if (A.muted) A.toggleMute(); S.rumble = true; G.showCrt(S.crt = true); } },
    { label: 'VOLTAR', back: true },
  ];

  const ROW_Y = 62, ROW_H = 20, BAR_X = 228, BAR_W = 120;
  S.open = () => { S.sel = 0; S.hold = 0; S.drag = null; };
  function change(r, v) {
    v = G.clamp(v, 0, 100);
    if (v === A.vol[r.vol]) return;
    A.setVolume(r.vol, v); S.save();
    if (r.vol !== 'music') A.sfx('hit');
  }
  // returns true when the player leaves the panel
  S.update = () => {
    const M = I.mouse;
    if (S.drag) {
      if (M.down) { change(S.drag, Math.round((M.x - BAR_X) / BAR_W * 20) * 5); M.hot = true; return false; }
      S.drag = null;
    }
    if (I.any('cancel') || M.right) { A.sfx('back'); return true; }
    const n = ROWS.length;
    if (I.any('up')) { S.sel = (S.sel + n - 1) % n; A.sfx('select'); }
    if (I.any('down')) { S.sel = (S.sel + 1) % n; A.sfx('select'); }
    const over = M.row(76, ROW_Y - 7, 328, ROW_H, n);
    if (over >= 0 && (M.moved || M.click) && over !== S.sel) { S.sel = over; if (!M.click) A.sfx('select'); }
    const r = ROWS[S.sel], click = M.click && over >= 0;
    const held = (b) => I.devices.some((d) => d.s[b]);
    const dir = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    if (r.vol) {
      if (click && M.x >= BAR_X - 8 && M.x < BAR_X + BAR_W + 8) { S.drag = r; change(r, Math.round((M.x - BAR_X) / BAR_W * 20) * 5); return false; }
      if (M.wheel && over === S.sel) change(r, A.vol[r.vol] - M.wheel * 5);
      // one step per press, then auto-repeat while held
      S.hold = dir ? S.hold + 1 : 0;
      if (dir && (S.hold === 1 || (S.hold > 20 && S.hold % 5 === 0))) change(r, A.vol[r.vol] + dir * 5);
      return false;
    }
    const ok = I.any('confirm') || click;
    if (r.back) { if (ok) { A.sfx('back'); return true; } return false; }
    if (ok || (r.toggle && (I.any('left') || I.any('right')))) { (r.toggle || r.act)(); S.save(); A.sfx('confirm'); }
    return false;
  };
  S.draw = (ctx) => {
    G.text(ctx, 'CONFIGURACOES', G.W / 2, 18, { grad: ['#ffffff', '#fff27a'], s: 3, a: 'c', ol: '#120a1a' });
    ROWS.forEach((r, i) => {
      const y = ROW_Y + i * ROW_H, on = i === S.sel, c = on ? '#fff27a' : '#ffffff';
      if (on) { ctx.fillStyle = 'rgba(255,64,128,0.35)'; ctx.fillRect(76, y - 5, 328, 17); }
      if (!r.vol && !r.get) { G.text(ctx, r.label, G.W / 2, y, { c, a: 'c', ol: '#120a1a' }); return; }
      G.text(ctx, r.label, 88, y, { c, ol: '#120a1a' });
      if (r.vol) {
        const v = A.vol[r.vol], off = A.muted || v === 0;
        for (let k = 0; k < 20; k++) { ctx.fillStyle = k * 5 < v ? (off ? '#6a5a80' : on ? '#ff4080' : '#80e8ff') : '#2a1a40'; ctx.fillRect(BAR_X + k * 6, y - 1, 5, 9); }
        G.text(ctx, v + '%', 392, y, { c, a: 'r', ol: '#120a1a' });
      } else G.text(ctx, r.get() ? 'SIM' : 'NAO', 392, y, { c: r.get() ? '#80ff90' : '#c8b8e8', a: 'r', ol: '#120a1a' });
    });
    G.text(ctx, 'MOUSE OU SETAS: ESCOLHER E AJUSTAR   ESC: VOLTAR', G.W / 2, 252, { c: '#8a7ab0', a: 'c' });
  };
})();
