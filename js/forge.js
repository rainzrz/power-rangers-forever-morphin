'use strict';
// The forge: weapons drawn by code as lit pixel art. A model stores for every pixel its material and which way it faces, and is
// lit again in every frame from a few hand-picked tones, so light runs over the steel while the pixels stay crisp. Plain canvas:
// it works on phones and from file://.
//   G.Forge.weapon(def, tier) -> { name, tier, model, paint(t), icon() }     tier 0 plain, 1 awakened, 2 legendary
// The shape comes from the body of the ranger (def.body), the colours from the ranger (def.color, def.glowColor).
//
// The Model class and its ramps come from dotta-experiments (skills/dotta-experiments/assets/starter/src/flat/forge.js):
//   MIT License. Copyright (c) 2026 aimrdy
//   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation
//   files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy,
//   modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software
//   is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be
//   included in all copies or substantial portions of the Software.
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
//   OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
//   LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
//   IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
(function () {
  const R = (s) => s.split(' ').map((c) => G.hexToRgb('#' + c));
  const RAMP = { // dark to light, the hue shifts on the way
    steel: R('1d1830 3a3154 5f5680 8f86ad bdb4d3 e4dcef fffafd'), silver: R('10182e 222f52 40547f 6b84ad 9fb8d6 d2e4f2 ffffff'),
    gold: R('2e1520 5e2c25 96522a cc8433 f0b84d ffe08a fff8d6'), basalt: R('0d0a11 18141e 27212e 3a313f 534753 74656b 9c8b86'),
    leather: R('16070b 2b0d12 48161a 6d2420 93392a b8583a d98356'),
  };
  const LIT = new Set(), SHINY = new Set(['steel', 'gold', 'silver', 'basalt']), names = Object.keys(RAMP);
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), INK = [18, 9, 28], WHITE = [255, 255, 255];
  // the armour colour of a ranger and its glowing twin as ramps of seven tones
  function ramps(def) {
    const a = 'a' + def.color, l = 'l' + def.glowColor, c = G.hexToRgb(def.color), g = G.hexToRgb(def.glowColor);
    if (!RAMP[a]) { RAMP[a] = [mix(INK, c, 0.18), mix(INK, c, 0.4), mix(INK, c, 0.7), c, mix(c, WHITE, 0.24), mix(c, WHITE, 0.52), mix(c, WHITE, 0.86)]; names.push(a); SHINY.add(a); }
    if (!RAMP[l]) { RAMP[l] = [mix(INK, c, 0.6), c, mix(c, g, 0.5), g, mix(g, WHITE, 0.35), mix(g, WHITE, 0.65), WHITE]; names.push(l); LIT.add(l); }
    return [a, l];
  }
  const clamp = G.clamp;
  const hash = (x) => { let h = Math.imul(x | 0, 374761393); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function blur(src, w, h, r) { // three box passes come close to a round blur
    let a = src, b = new Float32Array(w * h);
    for (let n = 0; n < 3; n++) for (const [len, other, s, o] of [[w, h, 1, w], [h, w, w, 1]]) {
      for (let j = 0; j < other; j++) {
        const at = (i) => (i < 0 || i >= len ? 0 : a[j * o + i * s]);
        let sum = 0; for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < len; i++) { b[j * o + i * s] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
      }
      [a, b] = [b, a === src ? new Float32Array(w * h) : a];
    }
    return a;
  }

  class Model {
    // x from -left to right, y from -down to up; the middle of the guard is 0,0 and up is up
    constructor(left, right, up, down) {
      const w = (this.w = left + right + 1), h = (this.h = up + down + 1), n = w * h;
      this.left = left; this.up = up;
      this.mat = new Uint8Array(n); this.nx = new Float32Array(n); this.ny = new Float32Array(n); this.b = new Float32Array(n); this.part = new Uint8Array(n);
      this.now = 0;
    }
    next() { this.now++; return this; } // a new part gets a dark line against the ones behind it
    set(x, y, m, nx = 0, ny = 0, b = 0) {
      const i = Math.round(x) + this.left, j = this.up - Math.round(y);
      if (i < 0 || j < 0 || i >= this.w || j >= this.h) return;
      const k = j * this.w + i;
      this.mat[k] = names.indexOf(m) + 1; this.nx[k] = nx; this.ny[k] = ny; this.b[k] = b; this.part[k] = this.now;
    }
    each(x0, x1, y0, y1, fn) { for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) { const p = fn(x, y); if (p) this.set(x, y, ...p); } return this; }
    // a plate with slanted rims: every side of the outline becomes a facet. body(x, y, d) can paint a pixel d away from the rim itself
    plate(pts, bevel, m, { flat = 0, tilt = 0.8, ridge = 0.2, body = null } = {}) {
      let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
      const turn = area > 0 ? 1 : -1;
      const sides = pts.map((p, i) => { const q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l; return { p, q, l, tx, ty, nx: ty * turn, ny: -tx * turn }; });
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      return this.each(Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1, (x, y) => {
        let inside = false;
        for (const { p, q } of sides) if (p[1] > y !== q[1] > y && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) inside = !inside;
        if (!inside) return null;
        let d = 1e9, d2 = 1e9, s = null;
        for (const e of sides) {
          const a = clamp((x - e.p[0]) * e.tx + (y - e.p[1]) * e.ty, 0, e.l), v = Math.hypot(x - e.p[0] - e.tx * a, y - e.p[1] - e.ty * a), other = !s || s.nx * e.nx + s.ny * e.ny < 0.96;
          if (v < d - 1e-6) { if (other) d2 = d; d = v; s = e; } else if (v < d2 && other) d2 = v;
        }
        const own = body && body(x, y, d);
        if (own) return own;
        if (d > bevel) return [m, 0, 0, flat];
        return [m, s.nx * tilt, s.ny * tilt, d2 - d < 0.9 && d > 1.2 ? ridge : 0];
      });
    }
    ball(cx, cy, r, m, b = 0) { return this.each(cx - r, cx + r, cy - r, cy + r, (x, y) => { const u = (x - cx) / r, v = (y - cy) / r; return u * u + v * v > 1.02 ? null : [m, u * 0.9, v * 0.9, b]; }); }
    // a round bar standing up; band(y): another material at that height
    rod(cx, r, y0, y1, m, band) { return this.each(cx - r, cx + r, y0, y1, (x, y) => { const u = (x - cx) / (r + 0.6); return [(band && band(y, x - cx)) || m, u, 0, 0.1 - Math.abs(u) * 0.12]; }); }

    // done shaping: outlines, glow, shadow
    finish(tint, halo) {
      const { w, h, mat, part } = this, edge = (this.edge = new Uint8Array(w * h)), lit = new Float32Array(w * h);
      this.list = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i, near = [i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, j ? k - w : -1, j < h - 1 ? k + w : -1].filter((n) => n >= 0);
        if (!mat[k]) { const n = near.find((q) => mat[q]); if (n !== undefined) { edge[k] = mat[n]; this.list.push(k); } continue; }
        this.list.push(k);
        if (LIT.has(names[mat[k] - 1])) lit[k] = 1;
        else if (near.some((q) => mat[q] && part[q] > part[k])) this.b[k] -= 0.34; // in the shade of the part in front
      }
      this.warm = blur(lit, w, h, 2); this.tint = G.hexToRgb(tint);
      this.cv = G.makeCanvas(w, h); this.g = this.cv.getContext('2d'); this.img = this.g.createImageData(w, h);
      const pad = (this.pad = 20), W = w + pad * 2, H = h + pad * 2, big = new Float32Array(W * H);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) big[(j + pad) * W + i + pad] = lit[j * w + i];
      const soft = blur(big, W, H, 6), g = (this.halo = G.makeCanvas(W, H)).getContext('2d'), im = g.createImageData(W, H);
      for (let k = 0; k < W * H; k++) { im.data.set(this.tint, k * 4); im.data[k * 4 + 3] = Math.min(255, soft[k] * halo * 255 + hash(k) * 0.9); }
      g.putImageData(im, 0, 0);
      return this;
    }
    // light: where it comes from; glint: height of the gleam that runs up the blade; heat(x, y): 0..1 for the glowing materials
    paint(light, glint, heat) {
      const { w, mat, nx, ny, b, edge, img, warm, tint } = this, d = img.data;
      for (const k of this.list) {
        const i = k % w, x = i - this.left, y = this.up - ((k / w) | 0), o = k * 4;
        let c;
        if (edge[k]) c = RAMP[names[edge[k] - 1]][0].map((v) => v * 0.62);
        else {
          const name = names[mat[k] - 1];
          if (LIT.has(name)) c = RAMP[name][clamp(Math.floor((heat(x, y) + b[k]) * 7), 0, 6)];
          else {
            let v = 0.44 + (nx[k] * light[0] + ny[k] * light[1]) * 0.52 + b[k];
            if (SHINY.has(name)) { const s = Math.abs(y + x * 0.7 - glint); if (s < 9) v += s < 4 ? 0.36 : 0.16; }
            c = RAMP[name][clamp(Math.floor(v * 7), 0, 6)];
            const q = Math.round(warm[k] * 5) / 5; // the glow colours what is close to it, in clear steps
            if (q > 0) c = c.map((v2, n) => v2 + tint[n] * q * 0.5);
          }
        }
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
      this.g.putImageData(img, 0, 0);
    }
  }

  // ---------- the weapons. Each: what a blade is made of (B), the armour colour (A), the glowing one (L), the tier (n) ----------
  const flip = (pts) => pts.map(([x, y]) => [-x, y]), at = (pts, dx, dy, k = 1) => pts.map(([x, y]) => [x * k + dx, y * k + dy]);
  // a blade: plain steel; awakened: its core glows between y0 and y1; legendary: dark stone with a burning edge and runes
  const blade = (n, L, cx, y0, y1) => (x, y, d) => {
    const u = Math.abs(x - cx), in01 = y > y0 && y < y1;
    if (n === 2 && d < 1.7) return [L, 0, 0, 0.12];
    if (n === 2 && in01 && ((u < 1 && (y - y0) % 14 < 9) || (u < 3 && Math.abs((y - y0) % 14 - 4) === u))) return [L, 0, 0, 0];
    if (n === 1 && in01 && u < 1.5) return [L, 0, 0, u < 1 ? 0.16 : -0.1];
    if (n === 0 && in01 && u < 1.5) return ['steel', x < cx ? 0.7 : -0.7, 0, -0.2]; // the groove
    return null;
  };
  const wrap = (a, b) => (y, x) => ((((y + x) % 6) + 6) % 6 < 2 ? a : b);
  const SHAPES = {
    RED: { // broad sword
      names: ['ESPADA DE PODER', 'ESPADA FLAMEJANTE', 'ESPADA DO REI TIRANO'], size: [25, 25, 88, 34],
      make(M, n, B, A, L) {
        M.next().plate([[-8, 4], [-9, 56], [-7, 72], [0, 87], [7, 72], [9, 56], [8, 4]], 4, B, { body: blade(n, L, 0, 12, 66) });
        if (n) for (const f of [(p) => p, flip]) M.next().plate(f([[6, 8], [16, 14], [19, 30], [11, 22], [8, 24]]), 2, n === 2 ? 'gold' : A);
        M.next().rod(0, 3, -25, -3, 'leather', wrap('gold', 0));
        M.next().plate([[-20, 2], [-24, 12], [-13, 8], [0, 11], [13, 8], [24, 12], [20, 2], [8, -4], [-8, -4]], 2, 'gold');
        M.next().plate([[-13, 2], [-10, 6], [10, 6], [13, 2], [6, -1], [-6, -1]], 2, A);
        M.next().ball(0, 3, 4, n ? L : A, 0.1);
        M.next().ball(0, -28, 5, 'gold'); M.next().ball(0, -28, 2, A, 0.15);
      },
    },
    BLUE: { // lance with a head at both ends
      names: ['LANCA DE PODER', 'LANCA TROVAO', 'LANCA DA TEMPESTADE'], size: [19, 19, 72, 52],
      make(M, n, B, A, L) {
        M.next().rod(0, 2, -34, 46, 'silver', (y) => (y % 16 === 0 || y % 16 === 1 ? 'gold' : Math.abs(y - 4) < 13 ? 'leather' : 0));
        const head = (dy, s, k) => {
          const P = (pts) => pts.map(([x, y]) => [x * k, dy + y * s * k]), lo = dy + 4 * s, hi = dy + 22 * s * k;
          for (const f of [(p) => p, flip]) M.next().plate(P(f([[2, 0], [9, 1], [15, 9], [16, 26], [10, 15], [4, 9]])), 2, n === 2 ? B : A, { body: n === 2 ? (x, y, d) => (d < 1.3 ? [L, 0, 0, 0] : null) : null });
          M.next().plate(P([[-4, 0], [-6, 12], [0, 31], [6, 12], [4, 0]]), 3, B, { body: blade(n, L, 0, Math.min(lo, hi), Math.max(lo, hi)) });
          M.next().plate(P([[-7, -3], [-8, 3], [8, 3], [7, -3]]), 2, 'gold');
          M.next().ball(0, dy, 2.4, n ? L : A, 0.12);
        };
        head(40, 1, 1); head(-29, -1, 0.7);
        if (n) M.next().rod(0, 3, 24, 27, L);
      },
    },
    YELLOW: { // a pair of curved daggers
      names: ['ADAGAS DE PODER', 'ADAGAS DO VENTO', 'ADAGAS DO FURACAO'], size: [32, 32, 62, 48],
      make(M, n, B, A, L) {
        for (const [f, cx, dy] of [[flip, -15, -14], [(p) => p, 15, 0]]) {
          const P = (pts) => at(f(pts), cx, dy);
          M.next().plate(P([[-5, 6], [-7, 26], [-4, 44], [5, 60], [6, 42], [7, 24], [5, 6]]), 3, B, { body: blade(n, L, cx, dy + 12, dy + 42) });
          if (n === 2) M.next().plate(P([[5, 12], [14, 20], [15, 32], [8, 24]]), 2, 'gold');
          M.next().rod(cx, 2.4, dy - 20, dy, 'leather', wrap(A, 0));
          M.next().plate(P([[-12, 8], [-8, 1], [8, 1], [12, 8], [6, 7], [0, 10], [-6, 7]]), 2, 'gold');
          M.next().ball(cx, dy + 4, 2.8, n ? L : A, 0.1);
          M.next().plate(P([[-5, -20], [0, -16], [5, -20], [0, -29]]), 2, 'gold');
        }
      },
    },
    PINK: { // bow with wings, the arrow on the string
      names: ['ARCO DE PODER', 'ARCO ESTELAR', 'ARCO DAS MIL FLECHAS'], size: [32, 28, 60, 60],
      make(M, n, B, A, L) {
        const cx = (y) => -15 + 27 * Math.pow(Math.abs(y) / 57, 1.7);
        M.next().each(12, 12, -55, 55, () => [n ? L : 'silver', 0, 0, 0.3]); // the string
        M.next().each(-24, 22, -1, 1, (x, y) => [x > 15 ? A : 'silver', 0, y * 0.6, 0.1]); // the arrow
        for (const y of [-1, 1]) M.next().plate([[14, 0], [18, y * 5], [25, y * 5], [21, 0]], 1, A);
        M.next().plate([[-22, -5], [-31, 0], [-22, 5], [-19, 0]], 2, n ? L : 'silver');
        M.next().each(-22, 20, -58, 58, (x, y) => { // the limbs, thinner to the ends
          const u = (x - cx(y)) / (5.4 - Math.abs(y) / 57 * 3.2); if (Math.abs(u) > 1) return null;
          if (n && Math.abs(u) < (n === 2 ? 0.42 : 0.3) && Math.abs(y) > 12 && Math.abs(y) < 52) return [L, 0, 0, 0.05];
          return [n === 2 ? 'basalt' : u < -0.35 ? 'silver' : A, u * 0.9, y * 0.004, 0.05];
        });
        for (const s of [1, -1]) {
          M.next().plate([[-12, s * 8], [-24, s * 15], [-27, s * 31], [-18, s * 24], [-14, s * 30], [-9, s * 18]], 2, n === 2 ? 'gold' : A);
          M.next().ball(12, s * 56, 2.6, 'gold');
        }
        M.next().rod(-15, 4, -9, 9, 'leather', wrap('gold', 0));
        M.next().ball(-15, 0, 3.4, n ? L : A, 0.12);
      },
    },
    BLACK: { // axe with a barrel in the shaft
      names: ['MACHADO DE PODER', 'MACHADO GELIDO', 'MACHADO GLACIAL'], size: [32, 24, 70, 52],
      make(M, n, B, A, L) {
        M.next().rod(0, 3, -44, 60, A, (y) => (y < -8 && y > -32 ? 'leather' : ((y % 20) + 20) % 20 < 2 ? 'gold' : 0));
        M.next().plate([[2, 22], [13, 18], [20, 36], [13, 54], [2, 48]], 3, n === 2 ? 'gold' : A);
        M.next().plate([[-2, 20], [-14, 8], [-25, 16], [-30, 36], [-25, 56], [-14, 65], [-2, 50]], 6, B, {
          body: (x, y, d) => {
            const r = Math.hypot(x - 2, y - 36);
            if (n === 2 && d < 1.7 && x < -8) return [L, 0, 0, 0.12];
            if (n && Math.abs(r - 16) < 1.1) return [L, 0, 0, 0.05];
            if (n === 2 && Math.abs(r - 22) < 1.1 && y % 4 < 2) return [L, 0, 0, 0];
            return !n && Math.abs(r - 16) < 1 ? ['steel', 0.6, 0, -0.2] : null;
          },
        });
        M.next().plate([[-6, 18], [-7, 52], [7, 52], [6, 18]], 2, 'gold');
        M.next().ball(0, 35, 5, n ? L : A, 0.08);
        M.next().plate([[-5, 58], [-6, 67], [6, 67], [5, 58]], 2, 'gold');
        M.next().plate([[-5, -42], [0, -39], [5, -42], [0, -51]], 2, 'gold');
        if (n) for (const s of [-1, 1]) M.next().plate([[s * 4, 56], [s * 12, 60], [s * 9, 69], [s * 5, 63]], 2, n === 2 ? L : 'silver');
      },
    },
    GREEN: { // the dagger that is also a flute
      names: ['ADAGA DO DRAGAO', 'ADAGA ESMERALDA', 'ADAGA DO DRAGONZORD'], size: [22, 22, 72, 50],
      make(M, n, B, A, L) {
        M.next().plate([[-6, 8], [-7, 44], [0, 71], [7, 44], [6, 8]], 4, n === 2 ? B : 'gold', { body: n ? blade(n, L, 0, 14, 54) : null });
        if (n) for (const f of [(p) => p, flip]) M.next().plate(f([[5, 10], [15, 20], [16, 34], [9, 24]]), 2, n === 2 ? L : A);
        M.next().plate([[-6, -38], [-8, 4], [8, 4], [6, -38]], 4, 'silver', { flat: 0.16 });
        M.next().plate([[-4, -34], [-5, 0], [5, 0], [4, -34]], 1, A);
        for (const y of [-8, -17, -26]) M.next().ball(0, y, 3, n ? L : 'gold', 0.1); // the keys
        M.next().plate([[-13, 3], [-19, 14], [-8, 11], [0, 15], [8, 11], [19, 14], [13, 3], [0, -1]], 2, 'gold');
        M.next().ball(0, 7, 3, n ? L : A, 0.1);
        M.next().plate([[-9, -37], [-5, -43], [0, -49], [5, -43], [9, -37], [0, -34]], 2, 'gold');
      },
    },
  };

  const made = new Map();
  const F = (G.Forge = { has: (def) => !!SHAPES[def.body], names: (def) => (SHAPES[def.body] || { names: [] }).names,
    ramps: (def) => { const [a, l] = ramps(def); return ['steel', 'gold', 'silver', 'basalt', 'leather', a, l].map((k) => RAMP[k]); } }); // (js/forge3d.js)
  F.weapon = (def, n) => {
    const S = SHAPES[def.body];
    if (!S) return null;
    const key = def.body + def.color + n;
    if (made.has(key)) return made.get(key);
    const [A, L] = ramps(def), m = new Model(...S.size);
    S.make(m, n, ['steel', 'silver', 'basalt'][n], A, L);
    m.finish(def.glowColor, [0, 0.8, 1.3][n]);
    const W = { name: S.names[n], tier: n, model: m, still: null,
      paint(t) { // the light swings slowly, a gleam runs up every three seconds, what glows flickers upwards
        const a = Math.sin(t * 0.02) * 0.5 - 0.7;
        m.paint([Math.sin(a), Math.cos(a)], -m.h + (t % 190) * 3.2, (x, y) => 0.5 + 0.22 * Math.sin(y * 0.16 - t * 0.11) + 0.12 * Math.sin(x * 0.7 + y * 0.31 + t * 0.07));
        return m.cv;
      },
      icon() { // one still picture (lists, the special's band)
        if (!W.still) { W.still = G.makeCanvas(m.w, m.h); W.still.getContext('2d').drawImage(W.paint(0), 0, 0); }
        return W.still;
      },
      // the live one centred on x, y, with its halo; k: size
      draw(ctx, x, y, t, k = 1) {
        k = Math.max(1, Math.floor(k * G.UIK + 0.01)) / G.UIK; // whole screen pixels
        const px = Math.round(x - m.w * k / 2), py = Math.round(y - m.h * k / 2 + Math.sin(t * 0.035) * 2);
        ctx.imageSmoothingEnabled = false;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 0.07);
        ctx.drawImage(m.halo, px - m.pad * k, py - m.pad * k, m.halo.width * k, m.halo.height * k); ctx.restore();
        ctx.drawImage(W.paint(t), px, py, m.w * k, m.h * k);
      },
    };
    made.set(key, W);
    return W;
  };
})();
