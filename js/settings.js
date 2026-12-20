'use strict';
// Settings: volumes, mute, fullscreen, rumble. One panel, opened from the title menu and from the pause menu.
(function () {
  const KEY = 'novasquad.settings';
  const A = G.Audio, I = G.Input;
  const S = { rumble: true, sel: 0, hold: 0 };
  G.Settings = S;

  S.save = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ vol: A.vol, muted: A.muted, rumble: S.rumble })); } catch (_) { /* storage blocked */ }
  };
  try {
    const o = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const k in A.vol) if (o.vol && Number.isFinite(o.vol[k])) A.vol[k] = G.clamp(Math.round(o.vol[k]), 0, 100);
    A.muted = !!o.muted;
    S.rumble = o.rumble !== false;
  } catch (_) { /* no saved settings */ }

  const ROWS = [
    { label: 'VOLUME GERAL', vol: 'master' },
    { label: 'MUSICA', vol: 'music' },
    { label: 'EFEITOS', vol: 'sfx' },
    { label: 'MUDO (M)', get: () => A.muted, toggle: () => A.toggleMute() },
    { label: 'TELA CHEIA (F2)', get: () => !!document.fullscreenElement, toggle: () => I.toggleFullscreen() },
    { label: 'VIBRACAO DO CONTROLE', get: () => S.rumble, toggle: () => { S.rumble = !S.rumble; const d = I.lastDevice; if (S.rumble) I.rumble(d, 0.7, 200); } },
    { label: 'RESTAURAR PADRAO', act: () => { A.setVolume('master', 100); A.setVolume('music', 50); A.setVolume('sfx', 50); if (A.muted) A.toggleMute(); S.rumble = true; } },
    { label: 'VOLTAR', back: true },
  ];

  S.open = () => { S.sel = 0; S.hold = 0; };
  // returns true when the player leaves the panel
  S.update = () => {
    if (I.any('cancel')) { A.sfx('back'); return true; }
    const n = ROWS.length;
    if (I.any('up')) { S.sel = (S.sel + n - 1) % n; A.sfx('select'); }
    if (I.any('down')) { S.sel = (S.sel + 1) % n; A.sfx('select'); }
    const r = ROWS[S.sel];
    const held = (b) => I.devices.some((d) => d.s[b]);
    const dir = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    if (r.vol) {
      // one step per press, then auto-repeat while held
      S.hold = dir ? S.hold + 1 : 0;
      if (dir && (S.hold === 1 || (S.hold > 20 && S.hold % 5 === 0))) {
        const v = G.clamp(A.vol[r.vol] + dir * 5, 0, 100);
        if (v !== A.vol[r.vol]) { A.setVolume(r.vol, v); S.save(); if (r.vol !== 'music') A.sfx('hit'); }
      }
      return false;
    }
    const ok = I.any('confirm');
    if (r.back) { if (ok) { A.sfx('back'); return true; } return false; }
    if (ok || (r.toggle && (I.any('left') || I.any('right')))) { (r.toggle || r.act)(); S.save(); A.sfx('confirm'); }
    return false;
  };
  S.draw = (ctx) => {
    G.text(ctx, 'CONFIGURACOES', G.W / 2, 18, { grad: ['#ffffff', '#fff27a'], s: 3, a: 'c', ol: '#120a1a' });
    ROWS.forEach((r, i) => {
      const y = 62 + i * 21, on = i === S.sel, c = on ? '#fff27a' : '#ffffff';
      if (on) { ctx.fillStyle = 'rgba(255,64,128,0.35)'; ctx.fillRect(76, y - 5, 328, 17); }
      if (!r.vol && !r.get) { G.text(ctx, r.label, G.W / 2, y, { c, a: 'c', ol: '#120a1a' }); return; }
      G.text(ctx, r.label, 88, y, { c, ol: '#120a1a' });
      if (r.vol) {
        const v = A.vol[r.vol], off = A.muted || v === 0;
        for (let k = 0; k < 20; k++) { ctx.fillStyle = k * 5 < v ? (off ? '#6a5a80' : on ? '#ff4080' : '#80e8ff') : '#2a1a40'; ctx.fillRect(228 + k * 6, y - 1, 5, 9); }
        G.text(ctx, v + '%', 392, y, { c, a: 'r', ol: '#120a1a' });
      } else G.text(ctx, r.get() ? 'SIM' : 'NAO', 392, y, { c: r.get() ? '#80ff90' : '#c8b8e8', a: 'r', ol: '#120a1a' });
    });
    G.text(ctx, 'CIMA/BAIXO: ESCOLHER   ESQUERDA/DIREITA: AJUSTAR   ESC: VOLTAR', G.W / 2, 252, { c: '#8a7ab0', a: 'c' });
  };
})();
