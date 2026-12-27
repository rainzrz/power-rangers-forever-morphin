'use strict';
// The weapons of js/forge.js as real 3D objects, drawn as pixel art: they turn, they can be dragged round and looked at from
// close by. Every weapon is built from true parts (blade, guard, grip, gems). The materials do not write colours but a tone,
// the ramp it belongs to and the part it is; a second pass looks the colour up in seven hand-picked tones and draws the
// outlines between the parts. The way it works, the metal and the lights that run over it come from dotta-experiments
// (skills/dotta-experiments, MIT License, Copyright (c) 2026 aimrdy: the notice is in js/forge.js), moved from WebGPU to the
// WebGL three.js the game already has, so it also runs on phones. Without WebGL the flat drawing of forge.js stays.
//   G.Forge3D.ok()   .draw(ctx, def, tier, x, y, w, h, t, pose, o)   .warm(def, tier)
(function () {
  const T = window.THREE, F3 = (G.Forge3D = { ok: () => false, draw: () => false, warm() {} });
  if (!T) return;
  const ID = { steel: 0, gold: 1, silver: 2, basalt: 3, leather: 4, A: 5, L: 6 }, KIND = { matte: 0, metal: 1, blade: 2, wrap: 3, glow: 4, gem: 5, burn: 6 };

  // ---------- building ----------
  class Build {
    constructor() { this.pos = []; this.nor = []; this.tone = []; this.aux = []; this.part = 0; }
    next() { this.part++; return this; }
    tri(a, b, c, ramp, kind, ua, ub, uc, na, nb, nc) {
      let n = null;
      if (!na) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-9) return; n = n.map((q) => q / l); }
      for (const [p, u, m] of [[a, ua, na], [b, ub, nb], [c, uc, nc]]) { this.pos.push(...p); this.nor.push(...(m || n)); this.tone.push(ID[ramp], KIND[kind], this.part % 60 + 1); this.aux.push(...u); }
    }
    quad(a, b, c, d, r, k, ua, ub, uc, ud, na, nb, nc, nd) { this.tri(a, b, c, r, k, ua, ub, uc, na, nb, nc); this.tri(a, c, d, r, k, ua, uc, ud, na, nc, nd); }
    // a ready geometry of three, moved to x, y, z
    geo(g, ramp, kind, x = 0, y = 0, z = 0, aux = null) {
      g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const q = [p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z];
        this.pos.push(...q); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.tone.push(ID[ramp], KIND[kind], this.part % 60 + 1); this.aux.push(...(aux ? aux(p.getX(i), p.getY(i), p.getZ(i)) : [1, q[1], 0]));
      }
      return this;
    }
    // a plate cut out along pts, thickest inside, with slanted rims. aux.x: 0 on the rim .. 1 on the flat
    plate(pts, thick, bevel, ramp, kind = 'metal', z = 0) {
      const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
      return this.geo(new T.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: true, bevelThickness: thick, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -0.2), ramp, kind, 0, 0, z, (x, y, q) => [Math.min(1, Math.abs(q) / (thick + 0.2)), y, 0]);
    }
    // a blade through sections [y, centre x, half width, thickness]: two ground faces, two ridges, a groove. aux: distance from the edge 0..1, height, 1 = has a groove
    blade(S, ramp, kind = 'blade') {
      const U = [[-1, 0], [-0.5, 0.86], [-0.17, 1], [0, 0.62], [0.17, 1], [0.5, 0.86], [1, 0]], ring = U.concat(U.slice(1, -1).reverse().map(([u, k]) => [u, -k]));
      const at = ([y, cx, w, d]) => ring.map(([u, k]) => [[cx + u * w, y, k * d], [1 - Math.abs(u), y, 1]]);
      for (let i = 0; i + 1 < S.length; i++) { const A = at(S[i]), B = at(S[i + 1]); for (let k = 0; k < ring.length; k++) { const m = (k + 1) % ring.length; this.quad(A[k][0], B[k][0], B[m][0], A[m][0], ramp, kind, A[k][1], B[k][1], B[m][1], A[m][1]); } }
      return this;
    }
    // a bar along a path in the picture plane: [x, y, half width, half depth]. aux: round it, along it
    bar(S, ramp, kind = 'metal', seg = 10) {
      const R = S.map(([x, y, w, d], i) => {
        const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
        return Array.from({ length: seg + 1 }, (_, k) => { const t = k / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [[x + nx * c * w, y + ny * c * w, s * d], [1, y, k / seg], [nx * c, ny * c, s]]; });
      });
      for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < seg; k++) { const a = R[i][k], b = R[i][k + 1], c = R[i + 1][k + 1], d = R[i + 1][k]; this.quad(a[0], b[0], c[0], d[0], ramp, kind, a[1], b[1], c[1], d[1], a[2], b[2], c[2], d[2]); }
      for (const [r, f] of [[R[0], 1], [R[R.length - 1], 0]]) { const m = r.slice(0, -1).reduce((o, q) => o.map((v, i) => v + q[0][i] / seg), [0, 0, 0]); for (let k = 0; k < seg; k++) { const a = r[f ? k + 1 : k], b = r[f ? k : k + 1]; this.tri(m, a[0], b[0], ramp, kind === 'wrap' ? 'matte' : kind, a[1], a[1], a[1]); } }
      return this;
    }
    rod(x, y0, y1, r0, r1, ramp, kind) { return this.bar([[x, y0, r0, r0], [x, y1, r1, r1]], ramp, kind, 12); }
    ring(x, y, r, tube, ramp, kind = 'metal') { return this.next().geo(new T.TorusGeometry(r, tube, 6, 18).rotateX(Math.PI / 2), ramp, kind, x, y, 0); }
    ball(x, y, z, r, ramp, kind = 'metal') { return this.next().geo(new T.SphereGeometry(r, 12, 9), ramp, kind, x, y, z); }
    gem(x, y, z, w, h, d, ramp, kind = 'gem') { const g = new T.OctahedronGeometry(1, 0).scale(w, h, d); g.computeVertexNormals(); return this.next().geo(g, ramp, kind, x, y, z); }
    mesh() {
      const g = new T.BufferGeometry();
      for (const [n, a] of [['position', this.pos], ['normal', this.nor], ['tone', this.tone], ['aux', this.aux]]) g.setAttribute(n, new T.Float32BufferAttribute(a, 3));
      return g;
    }
  }
  const flip = (p) => p.map(([x, y]) => [-x, y]).reverse(), both = (M, p, fn) => { M.next(); fn(p); M.next(); fn(flip(p)); };
  const curve = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));

  // n: 0 plain steel, 1 awakened (a glowing core), 2 legendary (dark stone, burning edge, runes). B: what the blade is made of
  const SHAPES = {
    RED: { box: [58, -40, 92], make(M, n, B, K) { // broad sword
      M.next().blade([[3, 0, 9, 3], [20, 0, 8.6, 3], [52, 0, 9.6, 2.8], [66, 0, 10, 2.5], [76, 0, 7, 1.9], [84, 0, 3.4, 1.1], [90, 0, 0.1, 0.1]], B, K);
      if (n) M.next().blade([[8, 0, 1.4, 3.3], [58, 0, 1.4, 3.2], [68, 0, 0.1, 2.4]], 'L', 'glow');
      if (n === 2) for (const y of [18, 30, 42, 54]) for (const s of [-1, 1]) M.gem(s * 4.6, y, 0, 1.1, 2.6, 3.2, 'L', 'glow');
      for (const s of [1, -1]) M.next().plate([[8, 5], [18, 5], [27, 14], [21, 13], [14, 10], [8, 11]].map(([x, y]) => [x * s, y]), 3, 1.6, 'gold');
      if (n) for (const s of [1, -1]) { M.next().plate([[8, 9], [16, 14], [19, 32], [12, 23], [8, 25]].map(([x, y]) => [x * s, y]), 1.8, 1.4, n === 2 ? 'gold' : 'A'); if (n === 2) M.next().plate([[16, 12], [25, 18], [28, 36], [21, 26]].map(([x, y]) => [x * s, y]), 1.4, 1.3, 'L', 'burn'); }
      M.next().plate([[-17, 3], [-14, 9], [-6, 10], [0, 14], [6, 10], [14, 9], [17, 3], [8, -3], [-8, -3]], 4.6, 1.8, 'gold');
      M.next().plate([[-11, 3], [-9, 7], [9, 7], [11, 3], [6, -1], [-6, -1]], 5.6, 1, 'A', 'matte');
      for (const z of [5.6, -5.6]) M.gem(0, 3.4, z, 4, 4.6, 2.4, n ? 'L' : 'A');
      M.next().rod(0, -26, -3, 3.3, 3.8, 'leather', 'wrap'); M.ring(0, -4.4, 4, 1.1, 'gold'); M.ring(0, -25.5, 3.6, 1.1, 'gold');
      M.ball(0, -31, 0, 5.4, 'gold'); for (const z of [4.6, -4.6]) M.gem(0, -31, z, 2.4, 2.4, 1.6, n ? 'L' : 'A'); M.gem(0, -37, 0, 2, 4, 2, 'gold', 'metal');
    } },
    BLUE: { box: [40, -56, 78], make(M, n, B, K) { // lance with a head at both ends
      M.next().rod(0, -34, 42, 2.1, 2.1, 'silver', 'metal'); M.next().rod(0, -9, 17, 2.8, 2.8, 'leather', 'wrap');
      for (const y of [-26, -10, 18, 32]) M.ring(0, y, 2.7, 0.9, 'gold');
      const head = (y0, s, k) => {
        const Y = (y) => y0 + y * s * k, S = [[-1, 0, 4.4 * k, 2.4 * k], [10, 0, 6.4 * k, 2.3 * k], [20, 0, 4 * k, 1.7 * k], [33, 0, 0.1, 0.1]].map(([y, ...r]) => [Y(y), ...r]);
        M.next().blade(s > 0 ? S : S.reverse(), B, K);
        if (n) { const C = [[1, 0, 1.1, 2.7 * k], [18, 0, 0.9, 2.1 * k], [23, 0, 0.1, 1.2]].map(([y, ...r]) => [Y(y), ...r]); M.next().blade(s > 0 ? C : C.reverse(), 'L', 'glow'); }
        for (const f of [1, -1]) {
          const horn = curve(9, (q) => [f * k * (3 + 13 * Math.sin(q * 1.75)), Y(1 + 27 * q * q + 3 * q), k * (3.2 * (1 - q) + 0.1), k * (2.8 * (1 - q) + 0.1)]);
          M.next().bar(horn, n === 2 ? 'gold' : 'A', n === 2 ? 'metal' : 'matte', 9);
        }
        M.next().rod(0, Y(s > 0 ? -5 : 2), Y(s > 0 ? 2 : -5), 4.6 * k, 4.6 * k, 'gold', 'metal'); for (const z of [4.6 * k, -4.6 * k]) M.gem(0, Y(-1), z, 2.6 * k, 2.6 * k, 1.8 * k, n ? 'L' : 'A');
      };
      head(43, 1, 1); head(-33, -1, 0.68);
      if (n) M.ring(0, 25, 4.4, 1, 'L', 'glow'); if (n === 2) { M.ring(0, 52, 15, 0.8, 'L', 'glow'); M.ring(0, 57, 19, 0.6, 'L', 'glow'); }
    } },
    YELLOW: { box: [80, -46, 52], make(M, n, B, K) { // a pair of curved daggers
      for (const [f, cx, dy, z] of [[-1, -15, -8, -3], [1, 15, 0, 3]]) {
        const from = M.pos.length, X = (x) => cx + f * x;
        M.next().blade(curve(9, (q) => [dy + 4 + 48 * q, X(-3 * Math.sin(q * 2.6) + 9 * q * q * q), 6.6 * Math.pow(1 - q, 0.42) + 0.05, 2.2 * Math.pow(1 - q, 0.5) + 0.05]), B, K);
        if (n) M.next().blade(curve(7, (q) => [dy + 9 + 30 * q, X(-3 * Math.sin((q * 0.62 + 0.1) * 2.6) + 9 * Math.pow(q * 0.62 + 0.1, 3)), 1.1 * (1 - q) + 0.1, 2.6 - q * 0.8]), 'L', 'glow');
        const P = (p) => { p = p.map(([x, y]) => [X(x), dy + y]); return f < 0 ? p.reverse() : p; };
        if (n === 2) { M.next().plate(P([[6, 12], [15, 19], [17, 33], [9, 24]]), 1.4, 1.2, 'gold'); M.next().plate(P([[6, 25], [13, 32], [14, 43], [8, 35]]), 1.2, 1.1, 'L', 'burn'); }
        M.next().plate(P([[-13, 9], [-8, 0], [8, 0], [13, 9], [6, 6], [0, 9], [-6, 6]]), 3.4, 1.4, 'gold');
        for (const q of [3.6, -3.6]) M.gem(cx, dy + 3.6, q, 2.6, 2.8, 1.8, n ? 'L' : 'A');
        M.next().rod(cx, dy - 21, dy + 0.5, 2.7, 3, 'leather', 'wrap'); M.ring(cx, dy - 1, 3.2, 0.9, 'gold');
        M.ring(cx, dy - 21, 3.2, 1, 'gold'); M.next().plate(P([[-5, -21], [5, -21], [3, -28], [0, -34], [-3, -28]]), 2.6, 1.4, 'gold');
        for (let i = from + 2; i < M.pos.length; i += 3) M.pos[i] += z;
      }
    } },
    PINK: { box: [70, -62, 62], make(M, n, B, K) { // bow with wings, the arrow on the string
      const cx = (y) => -16 + 30 * Math.pow(Math.abs(y) / 57, 1.7);
      for (const s of [1, -1]) {
        M.next().bar(curve(14, (q) => { const y = s * (6 + 51 * q); return [cx(y), y, 4.6 - 3 * q, 3.4 - 2 * q]; }), n === 2 ? 'basalt' : 'A', n === 2 ? 'metal' : 'matte');
        if (n) M.next().bar(curve(10, (q) => { const y = s * (13 + 38 * q); return [cx(y), y, 1.4 - 0.7 * q, 4.1 - 2 * q]; }), 'L', 'glow', 8);
        M.next().bar(curve(8, (q) => { const y = s * (9 + 44 * q); return [cx(y) - 4.6 + 2.8 * q, y, 1.2 - 0.5 * q, 1.6 - 0.7 * q]; }), n === 2 ? 'gold' : 'silver', 'metal', 6);
        for (const [k, z] of n === 2 ? [[1, 4], [1, -4], [0.72, 7], [0.72, -7]] : [[1, 3], [1, -3]]) {
          const w = [[-12, 8], [-22, 13], [-31, 33], [-23, 27], [-22, 36], [-17, 27], [-14, 31], [-9, 17]].map(([x, y]) => [-12 + (x + 12) * k, s * (8 + (y - 8) * k)]);
          M.next().plate(s > 0 ? w.reverse() : w, 1, 1.1, n === 2 && k < 1 ? 'L' : n === 2 ? 'gold' : n ? 'silver' : 'A', n === 2 && k < 1 ? 'burn' : n ? 'metal' : 'matte', z);
        }
        M.ball(cx(57), s * 57, 0, 2.6, 'gold');
      }
      M.next().rod(-16, -9, 9, 4.2, 4.2, 'leather', 'wrap'); M.ring(-16, 9, 4.6, 1, 'gold'); M.ring(-16, -9, 4.6, 1, 'gold');
      for (const z of [4.6, -4.6]) M.gem(-16, 0, z, 3.2, 4.4, 2, n ? 'L' : 'A');
      M.next().bar([[13.6, -56, 0.55, 0.55], [18, 0, 0.55, 0.55], [13.6, 56, 0.55, 0.55]], n ? 'L' : 'silver', n ? 'glow' : 'metal', 6);
      M.next().bar([[-26, 0, 0.9, 0.9], [20, 0, 0.9, 0.9]], 'silver', 'metal', 8); // the arrow lies across
      M.gem(-31, 0, 0, 7, 3.4, 2, n ? 'L' : 'silver', n ? 'glow' : 'metal');
      for (const y of [1, -1]) M.next().plate(y > 0 ? [[10, 0.6], [22, 0.6], [25, 5], [14, 5]] : [[14, -5], [25, -5], [22, -0.6], [10, -0.6]], 0.6, 0.8, 'A', 'matte');
    } },
    BLACK: { box: [66, -56, 76], make(M, n, B, K) { // axe with a barrel in the shaft
      M.next().rod(0, -46, 62, 3, 3.2, n === 2 ? 'basalt' : 'silver', 'metal'); M.next().rod(0, -34, -8, 3.8, 3.8, 'leather', 'wrap');
      for (const y of [-35, -7, 6, 14]) M.ring(0, y, 3.9, 1, 'gold');
      // the head: a half moon that opens towards the edge, forged flat and ground in a wide bevel. Columns from the shaft to the edge
      const col = (q) => { const s = q * 2 - 1, e = [-31 + 13 * s * s + 1.5 * s, 36 + 29 * s], r = [-2, 36 + 11 * s], P = (k) => { const bend = 1 - 0.5 * Math.sin(k * Math.PI) * s * s; return [r[0] + (e[0] - r[0]) * k, 36 + (r[1] + (e[1] - r[1]) * k - 36) * bend]; }; return [[0, 3.6, 1], [0.34, 3.1, 0.8], [0.66, 2.6, 0.45], [0.69, 2.2, 0.4], [1, 0, 0]].map(([k, d, x]) => [...P(k), d, x]); };
      M.next(); const C = curve(16, col);
      for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) for (const z of [1, -1]) {
        const v = [C[i][k], C[i + 1][k], C[i + 1][k + 1], C[i][k + 1]], a = v.map((q) => [q[0], q[1], q[2] * z]), u = v.map((q) => [q[3], q[1], 0]);
        M.quad(...a, B, K, ...u);
      }
      for (const i of [0, 16]) for (let k = 0; k < 4; k++) { const f = (q, z) => [q[0], q[1], q[2] * z], p = C[i][k], q = C[i][k + 1]; M.quad(f(p, 1), f(q, 1), f(q, -1), f(p, -1), B, 'metal', [1, p[1], 0], [1, q[1], 0], [1, q[1], 0], [1, p[1], 0]); }
      if (n) M.next().bar(curve(10, (q) => { const c = col(0.1 + q * 0.8)[1]; return [c[0] - 2, c[1], 0.9, 3.5]; }), 'L', 'glow', 8); // through the metal, seen on both faces
      M.next().plate([[2, 24], [13, 20], [23, 37], [13, 52], [2, 48]], 2.8, 2.6, n === 2 ? 'gold' : 'A', n === 2 ? 'metal' : 'matte');
      M.next().plate([[-6, 18], [6, 18], [8, 35], [6, 54], [-6, 54], [-8, 35]], 5, 1.6, 'gold');
      for (const z of [5.4, -5.4]) M.gem(0, 36, z, 4.4, 6.4, 2.6, n ? 'L' : 'A');
      M.next().rod(0, 60, 70, 4.6, 5, 'gold', 'metal'); M.next().rod(0, 70, 71, 3.4, 3.4, n ? 'L' : 'basalt', n ? 'glow' : 'matte');
      M.gem(0, -50, 0, 3.6, 6, 3.6, 'gold', 'metal');
      if (n === 2) for (const [x, y, z, k] of [[-20, 63, 0, 1], [-11, 67, 1, 0.8], [-29, 53, -1, 0.8], [17, 56, 0, 0.8], [25, 44, 0, 0.7], [-24, 9, 0, 0.8]]) M.gem(x, y, z, 2.6 * k, 7 * k, 2.6 * k, 'L', 'burn');
    } },
    GREEN: { box: [50, -52, 76], make(M, n, B, K) { // the dagger that is also a flute
      M.next().blade([[6, 0, 6.6, 3], [30, 0, 7.6, 2.8], [46, 0, 7.4, 2.4], [60, 0, 4.4, 1.6], [74, 0, 0.1, 0.1]], n === 2 ? B : 'gold', n === 2 ? K : 'blade');
      if (n) M.next().blade([[12, 0, 1.3, 3.2], [44, 0, 1.2, 2.8], [54, 0, 0.1, 2]], 'L', 'glow');
      if (n) for (const s of [1, -1]) for (const [y, k] of n === 2 ? [[10, 1], [24, 0.8], [36, 0.6]] : [[10, 1]]) { const p = [[6, 0], [14, 9], [16, 23], [9, 14], [6, 15]].map(([x, q]) => [s * (6 + (x - 6) * k), y + q * k]); M.next().plate(s > 0 ? p : p.reverse(), 1.5, 1.2, n === 2 ? 'L' : 'A', n === 2 ? 'burn' : 'matte'); }
      M.next().rod(0, -40, 4, 5, 6, 'silver', 'metal');
      for (const y of [-38, -3]) M.ring(0, y, 5.9, 1.2, 'gold');
      M.next().plate([[-3.4, -33], [3.4, -33], [4, -7], [-4, -7]], 6.3, 0.8, 'A', 'matte');
      for (const y of [-11, -19.5, -28]) for (const z of [6.6, -6.6]) M.next().geo(new T.CylinderGeometry(2.3, 2.6, 1.6, 10).rotateX(Math.PI / 2), n ? 'L' : 'gold', n ? 'glow' : 'metal', 0, y, z);
      M.next().plate([[-13, 3], [0, -1], [13, 3], [20, 15], [9, 11], [0, 15], [-9, 11], [-20, 15]], 4.6, 1.8, 'gold');
      for (const z of [5, -5]) M.gem(0, 7, z, 3.2, 4, 2.2, n ? 'L' : 'A');
      for (const s of [1, -1]) { const p = [[4, -38], [10, -36], [12, -45], [4, -44]].map(([x, y]) => [x * s, y]); M.next().plate(s > 0 ? p : p.reverse(), 2, 1, 'gold'); }
      M.gem(0, -45, 0, 4, 6, 4, 'gold', 'metal');
    } },
  };

  // ---------- drawing ----------
  const VS = `in vec3 tone; in vec3 aux; out vec3 vN, vW, vA, vL; flat out vec3 vT;
    void main() { vT = tone; vA = aux; vL = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FS = `precision highp float; in vec3 vN, vW, vA, vL; flat in vec3 vT; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
    uniform float t; uniform vec3 sweep;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(vec3(-0.5, 0.74, 0.62)); if (dot(N, V) < 0.0) N = -N;
      float day = max(dot(N, L), 0.0), ramp = vT.x, k = vT.y, v;
      vec3 R = reflect(-V, N);
      // what polished metal sees of the room: light from above, one large lamp and a narrow strip
      float metal = R.y * 0.2 + 0.3 + smoothstep(0.5, 0.86, dot(R, L)) * 0.42 + smoothstep(0.16, 0.05, abs(R.x + R.y * 0.35 - 0.42)) * 0.2 + sin(R.x * 7.0 + R.y * 3.0) * 0.07 + day * 0.16;
      float matte = day * 0.56 + 0.24 + N.y * 0.07 + max(dot(N, V), 0.0) * 0.07;
      // the light that runs up the metal: a glint ahead, a bright core, a tail that thins out
      float x = vL.y + vL.x * 0.45 + vL.z * 0.3 - sweep.x, glow = (x > 0.0 ? smoothstep(3.5, 0.0, x) : smoothstep(1.0, 0.0, -x / sweep.y)) * sweep.z, core = smoothstep(1.3, 0.7, abs(x + 0.4)) * sweep.z, lead = smoothstep(0.5, 0.25, abs(x - 4.0)) * sweep.z;
      if (k < 0.5) v = matte + glow * 0.1 + core * 0.14;
      else if (k < 1.5) v = metal + glow * glow * 0.24 * (metal * 1.3 + 0.15) + core * 0.36 * (metal * 0.9 + 0.35) + lead * 0.16;
      else if (k < 2.5) {
        float d = vA.x, y = vL.y, calm = metal / (metal * 0.75 + 0.62), grain = ns(vec2(d * 9.0, y * 0.22)) - 0.5, wave = 0.2 + 0.05 * sin(y * 0.43) + 0.04 * sin(y * 0.97 + 1.0);
        v = calm * 0.8 + step(0.14, grain) * 0.075 - step(grain, -0.2) * 0.075;
        if (d < wave) v = calm * 0.4 + 0.42;                 // the hardened edge
        if (abs(d - wave) < 0.025) v = calm * 0.3 + 0.24;
        if (vA.z > 0.5 && d > 0.84) v -= 0.22;               // the groove
        v += pow(glow, 1.4) * 0.34 * (0.7 + step(0.02, grain) * 0.4) + core * 0.3 + lead * 0.2;
        if (d < 0.07) v = 1.0;                                // a hair of light on the edge itself
        if (ramp > 2.5 && ramp < 3.5 && d < 0.2) { ramp = 6.0; v = 0.62 + 0.3 * sin(y * 0.3 - t * 0.14) * ns(vec2(y * 0.2, t * 0.05)) + (0.2 - d) * 1.6; } // legendary: it burns
      } else if (k < 3.5) { float q = fract(vL.y * 0.2 + vA.z * 2.0), p = fract(vL.y * 0.2 - vA.z * 2.0); v = matte * 0.8 + step(0.55, q) * 0.12; if (q < 0.16 || p < 0.16) { ramp = 1.0; v = matte * 0.7 + 0.08; } } // the braid
      else if (k < 4.5) v = 0.66 + 0.2 * sin(vL.y * 0.16 - t * 0.11) + 0.1 * sin(vL.x * 0.7 + vL.y * 0.31 + t * 0.07) + core * 0.3 + dot(N, V) * 0.08;
      else if (k < 5.5) v = 0.24 + day * 0.4 + smoothstep(0.7, 0.95, dot(R, L)) * 0.5 + (1.0 - max(dot(N, V), 0.0)) * 0.22 + glow * 0.25;
      else v = 0.42 + ns(vec2(vL.x * 0.25, vL.y * 0.16 - t * 0.07)) * 0.5 + (1.0 - vA.x) * 0.25 + core * 0.2;
      o0 = vec4(clamp(v, 0.0, 1.0), (ramp + 0.5) / 8.0, vT.z / 64.0, 1.0); o1 = vec4(N * 0.5 + 0.5, k > 3.5 && ramp > 5.5 ? 1.0 : ramp > 5.5 ? 0.8 : 0.0);
    }`;
  const PFS = `precision highp float; out vec4 o; uniform sampler2D a, b, z, pal; uniform vec2 size, nf; uniform vec3 tint; uniform float halo;
    float dist(vec2 p) { float d = texture(z, p).r; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
    void main() {
      vec2 at = gl_FragCoord.xy / size, px = 1.0 / size, D[4]; D[0] = vec2(1, 0); D[1] = vec2(-1, 0); D[2] = vec2(0, 1); D[3] = vec2(0, -1);
      vec4 c = texture(a, at); float warm = 0.0;
      if (halo > 0.0) for (int i = 0; i < 26; i++) { float r = sqrt((float(i) + 0.5) / 26.0), w = 2.39996 * float(i); warm += texture(b, at + vec2(cos(w), sin(w)) * r * 15.0 * (size.y / 376.0) * px).a * (1.0 - r * 0.8); }
      warm = warm / 26.0 * halo;
      if (c.a > 0.5) {
        vec4 n = texture(b, at); vec3 N = n.xyz * 2.0 - 1.0; float d = dist(at), behind = 0.0, edge = 0.0, v = c.r;
        for (int i = 0; i < 4; i++) {
          vec2 q = at + D[i] * px; vec4 e = texture(a, q); if (e.a < 0.5) continue; vec3 M = texture(b, q).xyz * 2.0 - 1.0; float g = d - dist(q);
          if (g > 2.2 || (abs(e.b - c.b) > 0.008 && g > 0.05)) behind = 1.0;
          if (dot(N, M) < 0.86 && abs(g) < 1.5 && dot(N - M, vec3(-0.5, 0.74, 0.62)) > 0.05) edge = 1.0;
        }
        if (n.a < 0.9) v += edge * (1.0 - behind) * 0.13 - behind * 0.3; else v -= behind * 0.12;
        vec3 s = texture(pal, vec2((clamp(floor(v * 7.0), 0.0, 6.0) + 0.5) / 8.0, c.g)).rgb;
        if (n.a < 0.5) s += tint * floor(min(warm, 1.0) * 6.0) / 6.0 * 0.45; // the glow colours what is close to it, in clear steps
        o = vec4(min(s, 1.0), 1.0); return;
      }
      for (int i = 0; i < 4; i++) { vec4 e = texture(a, at + D[i] * px); if (e.a > 0.5) { o = vec4(texture(pal, vec2(7.5 / 8.0, e.g)).rgb, 1.0); return; } }
      float g = clamp(warm * 0.85, 0.0, 0.8); o = vec4(tint * g, g * 0.55); // the halo (premultiplied: it adds light)
    }`;
  const made = new Map();
  let R = null, dead = false, lost = 0, rt, cam, scene, mesh, mat, post, quad;
  function start() {
    if (R || dead) return !dead;
    try {
      const cv = document.createElement('canvas');
      R = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
      cv.addEventListener('webglcontextlost', () => { R = null; made.clear(); dead = ++lost > 6; }); // phones take it away in the background: made again at the next drawing
      R.setPixelRatio(1); R.setClearColor(0, 0); R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = true;
      rt = new T.WebGLRenderTarget(8, 8, { count: 2, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: new T.DepthTexture(8, 8) });
      mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, side: T.DoubleSide, uniforms: { t: { value: 0 }, sweep: { value: new T.Vector3() } } });
      scene = new T.Scene(); mesh = new T.Mesh(new T.BufferGeometry(), mat); mesh.frustumCulled = false; scene.add(mesh);
      cam = new T.PerspectiveCamera(16, 1, 1, 2000);
      post = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: PFS, depthTest: false, depthWrite: false, blending: T.NoBlending,
        uniforms: { a: { value: rt.textures[0] }, b: { value: rt.textures[1] }, z: { value: rt.depthTexture }, pal: { value: null }, size: { value: new T.Vector2() }, nf: { value: new T.Vector2() }, tint: { value: new T.Vector3() }, halo: { value: 0 } } });
      quad = new T.Scene(); const q = new T.Mesh(new T.PlaneGeometry(2, 2), post); q.frustumCulled = false; quad.add(q);
    } catch (e) { dead = true; R = null; }
    return !dead;
  }
  F3.ok = () => start();
  F3.has = (def) => !!SHAPES[def.body];

  function model(def, n) {
    const key = def.body + def.color + def.glowColor + n;
    if (made.has(key)) return made.get(key);
    if (made.size > 11) { const [k, old] = made.entries().next().value; old.geo.dispose(); old.pal.dispose(); made.delete(k); }
    const S = SHAPES[def.body], M = new Build();
    S.make(M, n, ['steel', 'silver', 'basalt'][n], 'blade');
    const rows = G.Forge.ramps(def), data = new Uint8Array(8 * 8 * 4);
    rows.forEach((r, j) => { for (let i = 0; i < 8; i++) data.set([...(i < 7 ? r[i] : r[0].map((v) => v * 0.6)).map((v) => Math.round(v)), 255], (j * 8 + i) * 4); });
    const pal = new T.DataTexture(data, 8, 8); pal.needsUpdate = true;
    const o = { geo: M.mesh(), pal, box: S.box, tint: G.hexToRgb(def.glowColor).map((v) => v / 255), halo: [0, 1.5, 2.3][n], n };
    made.set(key, o);
    return o;
  }

  // what floats round it: [colour from, how it moves], by the ranger's element
  const AIR = { RED: 'ember', BLUE: 'spark', YELLOW: 'wind', PINK: 'petal', BLACK: 'snow', GREEN: 'shard' };
  const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  function air(ctx, def, n, x, y, w, h, t, front, px) {
    const kind = AIR[def.body], N = [5, 12, 22][n];
    for (let i = 0; i < N; i++) {
      if ((i % 3 === 0) !== front) continue;
      const life = 160 + rnd(i, 1) * 160, q = ((t + rnd(i, 2) * life) % life) / life, a = Math.sin(q * Math.PI), r = w * 0.44;
      let u = (rnd(i, 3) * 2 - 1) * r, v;
      if (kind === 'ember') { v = h * (0.42 - q * 0.9); u = u * 0.6 + Math.sin(q * 9 + i) * 5; }
      else if (kind === 'snow') { v = h * (q * 0.9 - 0.45); u += Math.sin(q * 6 + i) * 6; }
      else if (kind === 'petal') { v = h * (q * 0.8 - 0.4); u = r * (1 - q * 2) + Math.sin(q * 7 + i) * 8; }
      else if (kind === 'wind') { v = h * (rnd(i, 4) - 0.5) * 0.9 + Math.sin(q * 5) * 8; u = r * (q * 2.4 - 1.2); }
      else { v = h * (rnd(i, 4) - 0.5) * 0.9; if (kind === 'shard') { const g = q * 3 + i; u = Math.cos(g) * r * (0.4 + rnd(i, 3) * 0.6); v += Math.sin(g) * 6; } }
      const X = Math.round((x + w / 2 + u) / px) * px, Y = Math.round((y + h / 2 + v) / px) * px;
      ctx.globalAlpha = a * (front ? 0.95 : 0.6); ctx.fillStyle = i % 4 ? def.glowColor : '#ffffff';
      if (kind === 'spark') { if ((t + i * 13) % 40 < 7) { let sx = X, sy = Y; for (let k = 0; k < 5; k++) { ctx.fillRect(sx, sy, px, px * 2); sx += (rnd(i + k, t >> 2) > 0.5 ? 1 : -1) * px; sy += px * 2; } } }
      else if (kind === 'wind') ctx.fillRect(X, Y, px * (4 + 8 * a), px);
      else if (kind === 'petal') { ctx.fillStyle = i % 4 ? def.color : def.glowColor; const s = Math.abs(Math.sin(t * 0.06 + i)); ctx.fillRect(X, Y, px * (1 + Math.round(2 * s)), px * 2); ctx.fillRect(X + px, Y - px, px, px); }
      else if (kind === 'shard') { ctx.fillRect(X, Y - px, px, px * 3); ctx.fillRect(X - px, Y, px * 3, px); }
      else if (kind === 'snow' && i % 2) { ctx.fillRect(X - px, Y, px * 3, px); ctx.fillRect(X, Y - px, px, px * 3); }
      else ctx.fillRect(X, Y, px * (i % 3 ? 1 : 2), px * (i % 3 ? 1 : 2));
    }
    ctx.globalAlpha = 1;
  }

  const ROUND = 230; // ticks between two lights over the metal
  const v3 = new T.Vector3(), qa = new T.Quaternion(), qb = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), Y1 = new T.Vector3(0, 1, 0), X1 = new T.Vector3(1, 0, 0);
  // the pose of a weapon left alone: leaning a little, turning round its own length
  F3.idle = (t, lean = -0.32) => qa.setFromAxisAngle(Z, lean + Math.sin(t * 0.013) * 0.05).clone().multiply(qb.setFromAxisAngle(X1, 0.16 + Math.sin(t * 0.017) * 0.08)).multiply(new T.Quaternion().setFromAxisAngle(Y1, 0.45 + t * 0.014 - 0.36 * Math.sin(0.9 + t * 0.028))); // slower while it shows a face, quicker past the thin side
  // draws the weapon into the box x, y, w, h (game pixels). pose: a quaternion. o: { zoom, shadow, air: false, fine, px, py }
  F3.draw = (ctx, def, n, x, y, w, h, t, pose, o = {}) => {
    if (!F3.has(def) || !start()) return false;
    const m = model(def, n), fine = o.fine || Math.max(1, Math.min(2, Math.floor(G.UIK || 1))), W = Math.round(w * fine), H = Math.round(h * fine); // art pixels: two in a game pixel where the screen has them
    if (R.domElement.width !== W || R.domElement.height !== H) { R.setSize(W, H, false); rt.setSize(W, H); }
    const [across, lo, hi] = m.box, mid = (lo + hi) / 2, tall = (o.wide ? Math.max((hi - lo) * 1.1 * h / w, across * 1.05) : Math.max((hi - lo) * 1.12, across * 1.05 * h / w, (hi - lo) * 0.42 * h / w)) / (o.zoom || 1);
    cam.aspect = W / H; const dist = tall / 2 / Math.tan(cam.fov * Math.PI / 360); cam.near = Math.max(1, dist - 110); cam.far = dist + 110; cam.position.set(o.px || 0, o.py || 0, dist); cam.updateProjectionMatrix();
    mesh.geometry = m.geo; mesh.quaternion.copy(pose); mesh.position.set(0, -mid, 0).applyQuaternion(pose); mesh.position.y += Math.sin(t * 0.035) * 1.2;
    const c = (t % ROUND) / 70, run = c < 1 ? Math.pow(c, 1.9) : 1.2;
    mat.uniforms.t.value = t; mat.uniforms.sweep.value.set(lo - 14 + run * (hi - lo + 40), 12 + run * 34, c < 1.15 ? 1 : 0);
    const u = post.uniforms; u.pal.value = m.pal; u.size.value.set(W, H); u.nf.value.set(cam.near, cam.far); u.tint.value.set(...m.tint); u.halo.value = m.halo * (0.85 + 0.15 * Math.sin(t * 0.07));
    R.setRenderTarget(rt); R.render(scene, cam); R.setRenderTarget(null); R.render(quad, cam);
    const px = 1 / fine;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    if (o.air !== false) air(ctx, def, n, x, y, w, h, t, false, px);
    if (o.alpha) ctx.globalAlpha = o.alpha;
    ctx.drawImage(R.domElement, x, y, w, h); ctx.globalAlpha = 1;
    if (o.air !== false) air(ctx, def, n, x, y, w, h, t, true, px);
    // a four-pointed star where the light leaves the tip
    const s = (t % ROUND) - 62;
    if (s > 0 && s < 26) {
      v3.set(def.body === 'YELLOW' ? 20 : def.body === 'PINK' ? 14 : def.body === 'BLACK' ? -20 : 0, hi - 4, 0).applyQuaternion(pose).add(mesh.position).project(cam);
      const X = Math.round((x + (v3.x * 0.5 + 0.5) * w) / px) * px, Y = Math.round((y + (0.5 - v3.y * 0.5) * h) / px) * px, r = Math.round(Math.sin(s / 26 * Math.PI) * 7) * px;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(X - r, Y, 2 * r + px, px); ctx.fillRect(X, Y - r, px, 2 * r + px); const k = Math.round(r / px / 3) * px; ctx.fillRect(X - k, Y - k, 2 * k + px, 2 * k + px);
    }
    ctx.restore();
    return true;
  };
  // builds it and compiles the shaders before it is needed (a special in the middle of a fight)
  const small = G.makeCanvas(8, 8);
  F3.warm = (def, n) => { try { if (F3.has(def)) F3.draw(small.getContext('2d'), def, n, 0, 0, 8, 8, 0, F3.idle(0), { air: false, fine: 1 }); } catch (e) { dead = true; R = null; } };
})();
