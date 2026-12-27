'use strict';
// Wet floor: planar reflection (three.js Reflector, examples/jsm, MIT) rendered at low resolution for a pixel-art look,
// composited additively through a wetness mask: R = film of water (streaky, blurred neon), G = puddles (sharp mirror).
// Turn off with ?nowetfloor=1.
(function () {
  const R = G.R3;
  if (!R || !R.use || !window.THREE || !THREE.Reflector) return;

  const SHADER = {
    name: 'WetFloor',
    uniforms: {
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
      tMask: { value: null }, uRect: { value: new THREE.Vector4() }, uT: { value: 0 }, uTexel: { value: new THREE.Vector2(1 / 480, 1 / 270) },
    },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vW;
      void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse, tMask; uniform vec4 uRect; uniform float uT; uniform vec2 uTexel;
      varying vec4 vUv; varying vec2 vW;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h2(i), h2(i+vec2(1.,0.)), f.x), mix(h2(i+vec2(0.,1.)), h2(i+vec2(1.,1.)), f.x), f.y); }
      void main(){
        vec2 mu = (vW - uRect.xy) / uRect.zw;
        vec4 m = texture2D(tMask, vec2(mu.x, 1. - mu.y));
        float wet = m.r, pud = m.g;
        if (wet + pud < 0.01) discard;
        vec2 pw = floor(vW / 2.) * 2.;                       // 2-unit pixel grid: ripples stay chunky
        float rip = n2(pw * 0.07 + vec2(uT * 0.5, uT * 0.17)) + 0.5 * n2(pw * 0.19 - vec2(uT * 0.3, 0.)) - 0.75;
        float grain = n2(pw * 0.33);
        vec4 uv = vUv;
        uv.x += rip * mix(4., 1.2, pud) * uTexel.x * uv.w;
        // anisotropic streak: wet asphalt stretches light sources vertically
        vec3 c = vec3(0.); float tw = 0.;
        float len = mix(10., 2., pud);
        for (int i = 0; i < 8; i++) {
          float fi = float(i);
          float o = (fi - 2.) * len / 7.;
          float wgt = 1. - abs(fi - 2.) / 7.;
          c += texture2DProj(tDiffuse, uv + vec4(0., o * uTexel.y * uv.w, 0., 0.)).rgb * wgt; tw += wgt;
        }
        c /= tw;
        // fresnel-ish: farther (higher on screen) floor reflects more
        float k = wet * (0.2 + 0.6 * grain * grain) + pud * 0.7;
        // bright meniscus where the puddle edge meets the asphalt
        float edge = pud * (1. - pud) * 4.;
        // posterize a touch so the reflection reads as pixel art rather than a photo
        c = floor(c * 24. + 0.5) / 24.;
        gl_FragColor = vec4(c * k * color + edge * vec3(0.05, 0.03, 0.08), 1.);
      }`,
  };

  R.use({
    name: 'wetfloor',
    build(L) {
      const T = L.T, S = L.stat;
      const x0 = S.BEG, x1 = S.END, z0 = S.Z0, z1 = S.Z1, A = L.A, B = L.B, road = S.roadZ;
      const K = 0.5; // mask texels per world unit
      const mask = L.canvas(Math.ceil((x1 - x0) * K), Math.ceil((z1 - z0) * K), (x) => {
        x.imageSmoothingEnabled = true;
        x.fillStyle = '#000'; x.fillRect(0, 0, x.canvas.width, x.canvas.height);
        x.scale(K, K); x.translate(-x0, -z0);
        const f = (c, X, Z, W, H) => { x.fillStyle = c; x.fillRect(X, Z, W, H); };
        // base film of water per surface
        f('rgb(26,0,0)', x0, z0, A - x0, road);            // sidewalk
        f('rgb(64,0,0)', x0, road + 8, A - x0, z1 - road); // road
        f('rgb(30,0,0)', A, z0, B - A, z1 - z0);           // dock planks
        f('rgb(70,0,0)', B, z0, x1 - B, z1 - z0);          // polished plaza
        // streaky wetter patches along the road (tyre tracks / run-off)
        x.globalCompositeOperation = 'lighter';
        for (let i = 0; i < (A - x0) / 22; i++) {
          const X = x0 + Math.random() * (A - x0), Z = road + 12 + Math.random() * (z1 - road - 16), W = 30 + Math.random() * 90;
          const g = x.createRadialGradient(X, Z, 1, X, Z, W * 0.5);
          g.addColorStop(0, 'rgba(60,0,0,0.8)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = g; x.save(); x.translate(X, Z); x.scale(1, 0.25); x.translate(-X, -Z); x.fillRect(X - W, Z - W, W * 2, W * 2); x.restore();
        }
        // puddles: full mirror, same positions as the dark puddles painted in the floor texture
        x.filter = 'blur(1px)';
        for (const p of S.puddles) {
          x.fillStyle = 'rgb(0,255,0)';
          x.beginPath(); for (const q of p.parts) { x.moveTo(q.x + q.w, q.z); x.ellipse(q.x, q.z, q.w, q.h, 0, 0, 7); } x.fill();
        }
        x.filter = 'none';
        // puddles near the plaza fountains
        for (const fx of L.L3.fountains || []) { x.fillStyle = 'rgb(0,140,0)'; x.beginPath(); x.ellipse(fx, -30, 60, 14, 0, 0, 7); x.fill(); }
        x.globalCompositeOperation = 'source-over';
      });
      const mt = L.tex(mask, { linear: true, smooth: true });
      const geo = new T.PlaneGeometry(x1 - x0, z1 - z0);
      const rw = +L.DBG.rw || 480, rh = Math.round(rw * 9 / 16);
      const refl = new T.Reflector(geo, { textureWidth: rw, textureHeight: rh, clipBias: 0.003, color: new T.Color(1.0, 0.92, 1.05), shader: SHADER, multisample: 0 });
      refl.rotation.x = -Math.PI / 2;
      refl.position.set((x0 + x1) / 2, 0.25, (z0 + z1) / 2);
      refl.renderOrder = 0.5;
      const mat = refl.material;
      mat.transparent = true; mat.depthWrite = false; mat.blending = T.AdditiveBlending;
      mat.uniforms.tMask.value = mt;
      mat.uniforms.uRect.value.set(x0, z0, x1 - x0, z1 - z0);
      mat.uniforms.uTexel.value.set(1 / rw, 1 / rh);
      const rt = refl.getRenderTarget().texture;
      rt.magFilter = T.NearestFilter; // chunky reflection texels
      // the painted backdrop is a camera-attached quad: keep it out of the mirror
      const rc = refl.getReflectionCamera(L.camera);
      rc.layers.disable(L.LAYER_BG);
      L.stageGroup.add(refl);
      this.refl = refl;
      // Drawn by R.frame before the picture and not in the middle of it: a render inside another one has its own set of
      // lights, and three.js would check the program of every material again, twice in each frame.
      const mirror = refl.onBeforeRender;
      refl.onBeforeRender = () => {};
      R.mirror = () => { if (L.stageGroup.visible) mirror.call(refl, L.renderer, L.scene, L.camera); };
    },
    update(L, t) {
      this.refl.material.uniforms.uT.value = t / 60;
    },
  });
})();
