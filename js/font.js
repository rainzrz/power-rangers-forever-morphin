'use strict';
// 5x7 bitmap pixel font with cached rendering (outline / shadow / gradient support)
(function () {
  const GL = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
    D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
    G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
    J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
    P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
    S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 17, 10, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31],
    3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
    6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
    9: [14, 17, 17, 15, 1, 2, 12],
    '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4], '.': [0, 0, 0, 0, 0, 12, 12],
    ',': [0, 0, 0, 0, 12, 4, 8], ':': [0, 12, 12, 0, 12, 12, 0], '-': [0, 0, 0, 31, 0, 0, 0],
    '+': [0, 4, 4, 31, 4, 4, 0], '/': [0, 1, 2, 4, 8, 16, 0], "'": [4, 4, 8, 0, 0, 0, 0],
    '"': [10, 10, 0, 0, 0, 0, 0], '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8],
    '>': [8, 4, 2, 1, 2, 4, 8], '<': [2, 4, 8, 16, 8, 4, 2], '%': [24, 25, 2, 4, 8, 19, 3],
    '*': [0, 4, 21, 14, 21, 4, 0], '=': [0, 0, 31, 0, 31, 0, 0], '#': [10, 10, 31, 10, 31, 10, 10],
    _: [0, 0, 0, 0, 0, 0, 31], ' ': [0, 0, 0, 0, 0, 0, 0],
    '^': [4, 10, 17, 0, 0, 0, 0], '~': [0, 0, 8, 21, 2, 0, 0],
    'Á': [4, 8, 14, 17, 31, 17, 17], 'À': [8, 4, 14, 17, 31, 17, 17], 'Â': [4, 10, 14, 17, 31, 17, 17], 'Ã': [10, 20, 14, 17, 31, 17, 17],
    'É': [4, 8, 31, 16, 30, 16, 31], 'Ê': [4, 10, 31, 16, 30, 16, 31],
    'Í': [4, 8, 14, 4, 4, 4, 14],
    'Ó': [4, 8, 14, 17, 17, 17, 14], 'Ô': [4, 10, 14, 17, 17, 17, 14], 'Õ': [10, 20, 14, 17, 17, 17, 14],
    'Ú': [4, 8, 17, 17, 17, 17, 14],
    'Ç': [14, 17, 16, 16, 17, 14, 4],
  };
  const cache = new Map();

  function mask(str) {
    const w = Math.max(1, str.length * 6 - 1);
    const c = G.makeCanvas(w, 7);
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    for (let i = 0; i < str.length; i++) {
      const g = GL[str[i]] || GL['?'];
      for (let r = 0; r < 7; r++)
        for (let b = 0; b < 5; b++) if (g[r] & (16 >> b)) x.fillRect(i * 6 + b, r, 1, 1);
    }
    return c;
  }

  // opts: c (color), s (scale), ol (outline color), sh (shadow color), grad [top,bottom], ol1 (1px outline/shadow)
  function build(str, o) {
    const s = o.s || 1;
    const m = mask(str);
    const step = o.ol1 ? 1 : s;
    const pad = o.ol || o.sh ? (o.ol1 ? 2 : 2 * s) : 0;
    const w = m.width * s + pad * 2, h = 7 * s + pad * 2;
    const fill = G.makeCanvas(m.width * s, 7 * s);
    const fx = fill.getContext('2d');
    fx.imageSmoothingEnabled = false;
    fx.drawImage(m, 0, 0, m.width * s, 7 * s);
    fx.globalCompositeOperation = 'source-in';
    if (o.grad) {
      const gr = fx.createLinearGradient(0, 0, 0, 7 * s);
      o.grad.forEach((col, i) => gr.addColorStop(i / (o.grad.length - 1), col));
      fx.fillStyle = gr;
    } else fx.fillStyle = o.c || '#fff';
    fx.fillRect(0, 0, fill.width, fill.height);
    const out = G.makeCanvas(w, h);
    const ox = out.getContext('2d');
    ox.imageSmoothingEnabled = false;
    const tint = (col) => {
      const t = G.makeCanvas(fill.width, fill.height);
      const tx = t.getContext('2d');
      tx.imageSmoothingEnabled = false;
      tx.drawImage(m, 0, 0, fill.width, fill.height);
      tx.globalCompositeOperation = 'source-in';
      tx.fillStyle = col;
      tx.fillRect(0, 0, t.width, t.height);
      return t;
    };
    const p = pad;
    if (o.sh) ox.drawImage(tint(o.sh), p + step, p + step);
    if (o.ol) {
      const t = tint(o.ol);
      const k = o.olw || 1;
      for (let dy = -k; dy <= k; dy++)
        for (let dx = -k; dx <= k; dx++) if (dx || dy) ox.drawImage(t, p + dx * step, p + dy * step);
      if (o.sh) ox.drawImage(tint(o.sh), p + step, p + (k + 1) * step);
    }
    ox.drawImage(fill, p, p);
    out.pad = p;
    return out;
  }

  G.textCanvas = (str, o = {}) => {
    str = String(str).toUpperCase();
    const key = str + '|' + (o.c || '') + '|' + (o.s || 1) + '|' + (o.ol || '') + '|' + (o.sh || '') + '|' + (o.grad || '') + '|' + (o.olw || '') + '|' + (o.ol1 ? 1 : 0);
    let c = cache.get(key);
    if (!c) {
      c = build(str, o);
      if (cache.size > 800) cache.clear();
      cache.set(key, c);
    }
    return c;
  };

  // align: 'l' | 'c' | 'r'
  G.text = (ctx, str, x, y, o = {}) => {
    const c = G.textCanvas(str, o);
    let dx = x - c.pad;
    if (o.a === 'c') dx = x - (c.width - c.pad * 2) / 2 - c.pad;
    else if (o.a === 'r') dx = x - (c.width - c.pad * 2) - c.pad;
    ctx.drawImage(c, Math.round(dx), Math.round(y - c.pad));
    return c.width - c.pad * 2;
  };
  G.textW = (str, s = 1) => (String(str).length * 6 - 1) * s;

  // crisp native-HiDPI sans-serif UI text (rendered directly on the G.UIK-scaled canvas)
  G.uiText = (ctx, str, x, y, o = {}) => {
    const size = o.size || 8;
    ctx.save();
    ctx.font = (o.bold ? '700 ' : o.weight ? o.weight + ' ' : '') + size + 'px "Segoe UI", system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = o.a === 'c' ? 'center' : o.a === 'r' ? 'right' : 'left';
    const tx = Math.round(x * 2) / 2, ty = Math.round(y * 2) / 2;
    if (o.ol) {
      ctx.lineWidth = o.olw || 2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = o.ol;
      if (o.maxW) ctx.strokeText(str, tx, ty, o.maxW);
      else ctx.strokeText(str, tx, ty);
    }
    ctx.fillStyle = o.c || '#ffffff';
    if (o.maxW) ctx.fillText(str, tx, ty, o.maxW);
    else ctx.fillText(str, tx, ty);
    const w = ctx.measureText(str).width;
    ctx.restore();
    return o.maxW ? Math.min(w, o.maxW) : w;
  };
})();
