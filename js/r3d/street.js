'use strict';
// Street dressing for section A: vertical neon blade signs that light the street, sagging festoon lights
// (one InstancedMesh, swaying in the wind), a real 3D curb, road decals (crosswalk, manholes, drains, cracks,
// oil stains), manhole steam and dark foreground silhouettes for depth. Turn off with ?nostreet=1.
(function () {
  const R = G.R3;
  if (!R || !R.use || !window.THREE) return;

  const BLADES = [['BAR', '#ff3c8c'], ['HOTEL', '#3cd8ff'], ['SUSHI', '#ffb030'], ['OPEN', '#7cff6a'], ['KARAOKE', '#c060ff'], ['PIZZA', '#ff5a3c'], ['CLUB', '#ff40d0'], ['CAFE', '#40ffd0']];

  R.use({
    name: 'street',
    build(L) {
      const T = L.T, S = L.stat, A = L.A, BEG = S.BEG, road = S.roadZ, Z1 = S.Z1;
      this.signs = []; this.steam = []; this.wires = [];

      // ---- vertical blade signs on brackets in front of the facades ----
      const fac = S.facades.slice().sort((a, b) => a.x0 - b.x0);
      fac.forEach((f, i) => {
        if (i % 2 === 1 || f.x1 > A - 30) return;
        const [txt, col] = BLADES[(i / 2) % BLADES.length | 0];
        const s = 1.6, lw = 5 * s, lh = 7 * s, gap = 3 * s;
        const W = lw + 10, H = txt.length * (lh + gap) + 10;
        const cv = L.canvas(Math.ceil(W / s) * 2, Math.ceil(H / s) * 2, (x) => {
          x.scale(2 / s, 2 / s);
          x.fillStyle = '#140a1e'; x.fillRect(0, 0, W, H);
          x.strokeStyle = col; x.lineWidth = 2; x.strokeRect(2, 2, W - 4, H - 4);
          for (let k = 0; k < txt.length; k++) {
            const lc = G.textCanvas(txt[k], { c: G.shade(col, 1.7), ol: col });
            x.drawImage(lc, 5 - lc.pad * s, 6 + k * (lh + gap) - lc.pad * s, lc.width * s, lc.height * s);
          }
        });
        const glow = L.canvas(cv.width, cv.height, (x) => {
          const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), p = d.data;
          for (let j = 0; j < p.length; j += 4) { const lum = Math.max(p[j], p[j + 1], p[j + 2]); if (lum < 90) { p[j] = p[j + 1] = p[j + 2] = 0; } p[j + 3] = 255; }
          x.putImageData(d, 0, 0);
        });
        // perceived brightness differs a lot between hues (green vs violet): normalise so no sign dominates
        const cc = L.C(col), luma = 0.2126 * cc.r + 0.7152 * cc.g + 0.0722 * cc.b, norm = Math.min(1.2, Math.max(0.45, 0.32 / luma));
        const mat = new T.MeshStandardMaterial({ map: L.tex(cv), emissiveMap: L.tex(glow), emissive: L.C('#ffffff'), emissiveIntensity: 1.3 * L.GL * norm, roughness: 0.6 });
        const X = f.x1 - 4, Y = Math.max(70, f.top * 0.58), Z = 14;
        const face = new T.Mesh(new T.BoxGeometry(W, H, 3), [L.std('#140a1e'), L.std('#140a1e'), L.std('#140a1e'), L.std('#140a1e'), mat, L.std('#140a1e')]);
        face.position.set(X, Y, Z); face.castShadow = true; L.stageGroup.add(face);
        // brackets back to the wall
        const br = L.std('#2a2438', { roughness: 0.35, metalness: 0.7 });
        L.box(2, 2, Z - 1, br, X, Y + H / 2 - 6, Z / 2 - 0.5);
        L.box(2, 2, Z - 1, br, X, Y - H / 2 + 6, Z / 2 - 0.5);
        // additive halo behind the sign
        const halo = new T.Mesh(new T.PlaneGeometry(W + 26, H + 26), new T.MeshBasicMaterial({ map: L.BLOB_TEX, color: L.C(col).clone().multiplyScalar(0.9), transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false }));
        halo.position.set(X, Y, Z - 2); halo.layers.set(L.LAYER_BG); L.stageGroup.add(halo);
        const light = { x: X, y: Y, z: Z + 26, c: L.C(col), i: 1.1 * norm, r: 220 };
        S.lights.push(light);
        this.signs.push({ mat, halo, light, base: 1.3 * L.GL * norm, seed: Math.random() * 100, flick: i % 3 === 2 });
      });

      // ---- festoon lights: catenaries between anchor points, bulbs as a single InstancedMesh ----
      const anchors = [];
      for (let x = BEG + 40; x < A - 40; x += 150 + Math.random() * 60) anchors.push(x);
      const bulbs = [];
      const palette = ['#ffd27a', '#ff7ab0', '#7ad8ff', '#ffd27a', '#b48cff'];
      for (let i = 0; i + 1 < anchors.length; i++) {
        const xa = anchors[i], xb = anchors[i + 1], ya = 148 + (i % 2) * 8, yb = 148 + ((i + 1) % 2) * 8, sag = 16 + Math.random() * 10;
        const pts = [];
        for (let k = 0; k <= 24; k++) { const u = k / 24; pts.push({ u, x: xa + (xb - xa) * u, y: ya + (yb - ya) * u - sag * 4 * u * (1 - u) }); }
        const geo = new T.BufferGeometry().setFromPoints(pts.map((p) => new T.Vector3(p.x, p.y, 22)));
        const line = new T.Line(geo, new T.LineBasicMaterial({ color: L.C('#1a1024') }));
        L.stageGroup.add(line);
        this.wires.push({ line, pts, sag, seed: Math.random() * 6 });
        for (let k = 1; k < 24; k += 2) bulbs.push({ w: this.wires.length - 1, k, c: palette[(k + i) % palette.length] });
      }
      const bm = new T.MeshBasicMaterial({ color: 0xffffff });
      const inst = new T.InstancedMesh(new T.SphereGeometry(1.3, 6, 4), bm, bulbs.length);
      bulbs.forEach((b, j) => inst.setColorAt(j, L.C(b.c).clone().multiplyScalar(2.2 * L.GL)));
      inst.instanceColor.needsUpdate = true;
      inst.frustumCulled = false;
      L.stageGroup.add(inst);
      this.bulbs = bulbs; this.inst = inst; this.m4 = new T.Matrix4();
      // a few of the festoons feed the point-light pool
      for (let i = 1; i < anchors.length - 1; i += 2) S.lights.push({ x: anchors[i] + 60, y: 136, z: 40, c: L.C('#ffc890'), i: 0.7, r: 170 });

      // ---- 3D curb (catches the light, casts a thin shadow line on the road) ----
      const curb = L.std('#b8aec8', { roughness: 0.7 });
      L.box(A - BEG, 3, 7, curb, (A + BEG) / 2, 1.5, road + 3.5, { cast: true });
      L.box(A - BEG, 0.6, 2, L.std('#e8e0f0', { roughness: 0.5 }), (A + BEG) / 2, 3.2, road + 0.6, { cast: false });

      // ---- road decals: one transparent canvas laid just above the asphalt ----
      const DZ0 = road + 8, DZ1 = Z1, K = 2;
      const mh = [], dw = A - BEG, dh = DZ1 - DZ0;
      const dec = L.canvas(dw * K, dh * K, (x) => {
        x.imageSmoothingEnabled = true; x.scale(K, K);
        const X = (wx) => wx - BEG, Z = (wz) => wz - DZ0;
        // cracks
        x.strokeStyle = 'rgba(16,10,24,0.8)'; x.lineWidth = 0.8;
        for (let i = 0; i < dw / 60; i++) {
          let px = Math.random() * dw, pz = 6 + Math.random() * (dh - 12);
          x.beginPath(); x.moveTo(px, pz);
          for (let k = 0; k < 6; k++) { px += 3 + Math.random() * 8; pz += (Math.random() - 0.5) * 6; x.lineTo(px, pz); }
          x.stroke();
        }
        // oil stains
        for (let i = 0; i < dw / 160; i++) {
          const px = Math.random() * dw, pz = 20 + Math.random() * (dh - 40), r = 8 + Math.random() * 14;
          const g = x.createRadialGradient(px, pz, 1, px, pz, r);
          g.addColorStop(0, 'rgba(10,6,18,0.55)'); g.addColorStop(0.7, 'rgba(60,30,90,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = g; x.save(); x.translate(px, pz); x.scale(1.6, 0.6); x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.restore();
        }
        // patched asphalt rectangles
        for (let i = 0; i < dw / 400; i++) { const px = Math.random() * dw, pz = 10 + Math.random() * (dh - 40); x.fillStyle = 'rgba(30,24,44,0.55)'; x.fillRect(px, pz, 30 + Math.random() * 40, 14 + Math.random() * 12); }
        // drains along the curb
        for (let wx = BEG + 120; wx < A; wx += 230) { x.fillStyle = '#141018'; x.fillRect(X(wx), 1, 18, 5); x.fillStyle = '#4a4458'; for (let k = 1; k < 18; k += 3) x.fillRect(X(wx) + k, 1, 1, 5); }
        // crosswalk just before the dock gate
        const cw = A - 260;
        for (let zz = 6; zz < dh - 4; zz += 14) { x.fillStyle = 'rgba(230,226,240,0.82)'; x.fillRect(X(cw), zz, 54, 8); x.fillStyle = 'rgba(120,110,140,0.5)'; x.fillRect(X(cw), zz + 8, 54, 1); }
        // stop line + painted arrow
        x.fillStyle = 'rgba(230,226,240,0.8)'; x.fillRect(X(cw) - 14, 4, 4, dh - 8);
        // manholes
        for (let wx = BEG + 380; wx < A - 300; wx += 640) {
          const mz = 60 + Math.random() * 60; mh.push({ x: wx, z: DZ0 + mz });
          x.fillStyle = '#16121c'; x.beginPath(); x.ellipse(X(wx), mz, 13, 13, 0, 0, 7); x.fill();
          x.fillStyle = '#3a3448'; x.beginPath(); x.ellipse(X(wx), mz, 11, 11, 0, 0, 7); x.fill();
          x.fillStyle = '#26202e'; for (let k = -9; k <= 9; k += 3) x.fillRect(X(wx) - 9, mz + k, 18, 1.2);
          x.fillStyle = '#5a5268'; x.fillRect(X(wx) - 11, mz - 0.5, 22, 1);
        }
      });
      const dm = new T.MeshStandardMaterial({ map: L.tex(dec, { mip: true }), transparent: true, roughness: 0.55, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
      const dmesh = new T.Mesh(new T.PlaneGeometry(dw, dh), dm);
      dmesh.rotation.x = -Math.PI / 2; dmesh.position.set((A + BEG) / 2, 0.12, (DZ0 + DZ1) / 2); dmesh.receiveShadow = true; dmesh.renderOrder = 0.2;
      L.stageGroup.add(dmesh);
      this.manholes = mh;

      // ---- foreground silhouettes (near the lens, fast parallax, never cover the play band for long) ----
      const fg = new T.MeshBasicMaterial({ color: L.C('#0a0612'), fog: false });
      const rim = new T.MeshBasicMaterial({ color: L.C('#ff4aa0').clone().multiplyScalar(0.9), fog: false });
      const FZ = Z1 + 90;
      this.fg = [];
      for (let x = 380; x < S.END - 700; x += 760 + Math.random() * 300) {
        const g = new T.Group();
        const pole = new T.Mesh(new T.BoxGeometry(5, 420, 5), fg); pole.position.set(0, 210, 0); g.add(pole);
        const edge = new T.Mesh(new T.BoxGeometry(0.8, 420, 0.5), rim); edge.position.set(2.6, 210, 2.6); g.add(edge);
        const box = new T.Mesh(new T.BoxGeometry(14, 22, 8), fg); box.position.set(0, 40, 0); g.add(box);
        g.position.set(x, 0, FZ);
        L.stageGroup.add(g); this.fg.push(g);
      }
      // low hedges along the front edge
      const hedge = L.canvas(64, 24, (x) => {
        x.fillStyle = '#0c0816';
        for (let k = 0; k < 14; k++) { x.beginPath(); x.arc(4 + k * 4.4, 14 + Math.sin(k * 1.7) * 3, 6 + (k % 3), 0, 7); x.fill(); }
        x.fillRect(0, 16, 64, 8);
        x.fillStyle = 'rgba(255,90,170,0.55)';
        for (let k = 0; k < 14; k++) x.fillRect(2 + k * 4.4, 8 + Math.sin(k * 1.7) * 3 - (k % 3), 2, 1);
      });
      const hm = new T.MeshBasicMaterial({ map: L.tex(hedge), alphaTest: 0.5, fog: false });
      for (let x = 150; x < A; x += 520 + Math.random() * 200) {
        const m = new T.Mesh(new T.PlaneGeometry(110, 34), hm); m.position.set(x, 26, FZ - 20); L.stageGroup.add(m);
      }
    },
    update(L, t, camX) {
      // sign buzz / flicker
      for (const s of this.signs) {
        const on = !s.flick || ((t / 5 + s.seed) | 0) % 41 > 2;
        const k = on ? s.base * (0.9 + 0.1 * Math.sin(t * 0.13 + s.seed)) : 0.15 * s.base;
        s.mat.emissiveIntensity = k; s.halo.visible = on; s.light.on = on;
      }
      // wind sway of the festoons
      const near = Math.abs(camX + 240 - L.A / 2) < L.A;
      if (near) {
        for (const w of this.wires) {
          const pos = w.line.geometry.attributes.position;
          for (let k = 0; k < w.pts.length; k++) {
            const p = w.pts[k], s = Math.sin(p.u * Math.PI);
            const dy = Math.sin(t * 0.035 + w.seed) * 2.2 * s, dz = Math.sin(t * 0.027 + w.seed * 1.7) * 3 * s;
            pos.setXYZ(k, p.x, p.y + dy, 22 + dz); p.dy = dy; p.dz = dz;
          }
          pos.needsUpdate = true;
        }
        const m = this.m4;
        this.bulbs.forEach((b, j) => {
          const p = this.wires[b.w].pts[b.k];
          m.makeTranslation(p.x, p.y + (p.dy || 0) - 2, 22 + (p.dz || 0));
          this.inst.setMatrixAt(j, m);
        });
        this.inst.instanceMatrix.needsUpdate = true;
      }
      // manhole steam (stateless, soft round normal-blended points)
      const PN = L.PN(), PA = L.PA();
      for (const h of this.manholes) {
        if (Math.abs(h.x - camX - 240) > 420) continue;
        for (let i = 0; i < 14; i++) {
          const age = ((t * 0.45 + i * 9.3) % 130) / 130;
          const x = h.x + age * 18 + Math.sin(t * 0.02 + i) * 4 * age;
          const y = 2 + age * 70;
          L.emit(PN, x, y, h.z, 10 + age * 34, L.C('#e8d8f0'), (1 - age) * Math.min(1, age * 6) * 0.22, 1, 1);
        }
        L.emit(PA, h.x, 3, h.z, 26, L.C('#ff60b0'), 0.12, 0.6, 1);
      }
    },
  });
})();
