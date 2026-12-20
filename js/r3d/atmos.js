'use strict';
// Atmosphere: drifting pixel clouds over the painted sky, low ground mist, sunset light shafts, palms swaying in the
// wind (vertex bend), wind-blown leaves, moths around the street lamps. Turn off with ?noatmos=1.
(function () {
  const R = G.R3;
  if (!R || !R.use || !window.THREE) return;
  const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(h2(i), h2(i+vec2(1.,0.)), f.x), mix(h2(i+vec2(0.,1.)), h2(i+vec2(1.,1.)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;

  R.use({
    name: 'atmos',
    build(L) {
      const T = L.T, S = L.stat;
      this.u = { uT: { value: 0 }, uCam: { value: 0 } };

      // ---- cloud layer: camera-attached quad just in front of the painted backdrop (same layer, so not mirrored) ----
      const D = 6800, hh = 2 * D * Math.tan((L.FOV / 2) * G.D2R);
      const cm = new T.ShaderMaterial({
        uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, fog: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float uT, uCam; varying vec2 vUv; ${NOISE}
          void main(){
            vec2 px = floor(vUv * vec2(320., 180.));              // quantised to the 2x game pixel grid
            float sy = 1. - vUv.y;
            float band = smoothstep(0.0, 0.08, sy) * (1. - smoothstep(0.30, 0.55, sy));
            vec2 p = vec2(px.x * 0.012 + uCam * 0.00045 + uT * 0.004, px.y * 0.05);
            float c = fbm(p) + 0.35 * fbm(p * 2.7 - uT * 0.006);
            c = smoothstep(0.62, 0.95, c) * band;
            c = floor(c * 4.) / 4.;                               // 4-step cel shading
            if (c < 0.01) discard;
            float lit = fbm(p + vec2(0.04, 0.12));                // top edge catches the sun
            vec3 col = mix(vec3(0.42, 0.16, 0.42), vec3(1.0, 0.55, 0.45), smoothstep(0.55, 0.8, lit) * (0.4 + 0.6 * (1. - sy * 2.)));
            gl_FragColor = vec4(col, c * 0.55);
          }`,
      });
      const cq = new T.Mesh(new T.PlaneGeometry(hh * L.ASPECT * 1.02, hh * 1.02), cm);
      cq.position.set(0, 0, -D); cq.renderOrder = -99; cq.frustumCulled = false; cq.layers.set(L.LAYER_BG);
      L.camera.add(cq);
      this.clouds = cq;

      // ---- ground mist: a thin animated sheet hugging the floor ----
      const x0 = S.BEG, x1 = S.END;
      const mm = new T.ShaderMaterial({
        uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: `uniform float uT; varying vec3 vW; ${NOISE}
          void main(){
            vec2 p = floor(vW.xz / 3.) * 3.;
            float n = fbm(p * 0.006 + vec2(uT * 0.02, uT * 0.006));
            float back = 1. - smoothstep(-120., 220., vW.z);       // denser towards the buildings
            float a = smoothstep(0.42, 0.85, n) * (0.25 + 0.75 * back);
            gl_FragColor = vec4(vec3(0.55, 0.32, 0.7) * a * 0.32, 1.);
          }`,
      });
      const mist = new T.Mesh(new T.PlaneGeometry(x1 - x0, S.Z1 - S.Z0), mm);
      mist.rotation.x = -Math.PI / 2; mist.position.set((x0 + x1) / 2, 4, (S.Z0 + S.Z1) / 2); mist.renderOrder = 8;
      L.stageGroup.add(mist);

      // ---- sunset light shafts slanting through the gaps between buildings ----
      const shaftTex = L.tex(L.canvas(32, 128, (x) => {
        const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0, 0, 32, 128);
        const h = x.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
        x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 32, 128);
      }), { smooth: true });
      this.shafts = [];
      const fac = S.facades.slice().sort((a, b) => a.x0 - b.x0);
      for (let i = 0; i + 1 < fac.length; i++) {
        if (i % 2) continue;
        const X = (fac[i].x1 + fac[i + 1].x0) / 2;
        const m = new T.Mesh(new T.PlaneGeometry(46, 260), new T.MeshBasicMaterial({ map: shaftTex, color: L.C('#ffa070').clone().multiplyScalar(0.6), transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
        m.position.set(X + 40, 110, 8); m.rotation.z = -0.42; m.renderOrder = 7; m.layers.set(L.LAYER_BG);
        L.stageGroup.add(m); this.shafts.push({ m, seed: Math.random() * 6 });
      }

      // ---- palms sway: bend the billboard's top in the vertex shader ----
      const sway = this.u;
      for (const p of S.palms) {
        const mat = p.material;
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.uT = sway.uT;
          sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
            `#include <begin_vertex>
             float hgt = clamp(uv.y, 0., 1.); hgt = hgt * hgt * hgt;
             float ph = modelMatrix[3].x * 0.013;
             transformed.x += (sin(uT * 0.9 + ph) * 3.2 + sin(uT * 2.3 + ph * 1.7) * 1.1 + 2.0) * hgt;
             transformed.y -= abs(sin(uT * 0.9 + ph)) * 1.2 * hgt;`);
        };
        mat.customProgramCacheKey = () => 'palm-sway';
        mat.needsUpdate = true;
      }
      // leaves shed by the palms
      this.leaves = [];
      for (const p of S.palms) for (let i = 0; i < 6; i++) this.leaves.push({ x: p.position.x, y: 95 + Math.random() * 20, z: 10 + Math.random() * 30, ph: Math.random() * 400, c: Math.random() < 0.5 ? '#3a8a40' : '#a8b040' });
      // moths around the lamp heads
      this.moths = [];
      for (const l of S.lamps) for (let i = 0; i < 4; i++) this.moths.push({ l, ph: Math.random() * 6, r: 5 + Math.random() * 7, sp: 0.06 + Math.random() * 0.05 });
    },
    update(L, t, camX) {
      const sec = t / 60;
      this.u.uT.value = sec; this.u.uCam.value = camX;
      this.clouds.visible = !L.title();
      for (const s of this.shafts) s.m.material.opacity = 0.08 + 0.04 * Math.sin(t * 0.012 + s.seed);
      const PN = L.PN(), PA = L.PA(), cx = camX + 240;
      // leaves: stateless loop, each one drifts with the wind for ~5 s then respawns at its palm
      for (const lf of this.leaves) {
        if (Math.abs(lf.x - cx) > 520) continue;
        const age = ((t + lf.ph) % 320) / 320;
        const x = lf.x + age * 170 + Math.sin(t * 0.05 + lf.ph) * 8;
        const y = lf.y - age * lf.y + Math.sin(t * 0.09 + lf.ph) * 4;
        if (y < 1) continue;
        L.emit(PN, x, y, lf.z + age * 20, 2.6, L.C(lf.c), Math.min(1, (1 - age) * 4), 0.9, 0);
      }
      for (const m of this.moths) {
        if (Math.abs(m.l.x - cx) > 520) continue;
        const a = t * m.sp + m.ph;
        L.emit(PA, m.l.x + Math.cos(a) * m.r, m.l.y - 4 + Math.sin(a * 1.7) * m.r * 0.5, m.l.z + Math.sin(a) * m.r, 1.4, L.C('#fff2c0'), 0.9, 1.4, 0);
      }
    },
  });
})();
