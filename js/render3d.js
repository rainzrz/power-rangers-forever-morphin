'use strict';
// three.js "HD-2D" renderer: real 3D lit stage + pixel-art sprite billboards + neon bloom / tilt-shift post.
// Game logic is untouched: world x = game x, world y (up) = game z (height), world z = (game y - FLOOR_TOP) * DZ.
(function () {
  const R = { ok: false, req: null, modules: [], hooks: {} };
  G.R3 = R;
  // visual modules (js/r3d/*.js) register here: { name, build(lib), update(lib, t, camX, dyn, req) }
  R.use = (m) => R.modules.push(m);
  if (!window.THREE) return;
  const T = window.THREE;
  const DBG = Object.fromEntries(new URLSearchParams(location.search));

  const DZ = +DBG.dz || 3.0;      // depth scale (bigger = lower camera, more sky)
  const BACK_Y = +DBG.by || 178;  // screen row where the back edge of the walkable floor lands
  const FT = G.FLOOR_TOP;
  const wz = (y) => (y - FT) * DZ;
  const FOV = 24, ASPECT = G.W / G.H;
  const MAXP = 9000;

  let renderer, scene, camera, composer, bloom, finalPass, cv;
  let sun, hemi, rim;
  const LIGHTS = [];
  const NL = +DBG.nl || 10;
  let stageGroup, entGroup;
  const stat = { lights: [], signs: [], screen: null, fountains: [], beacons: [], sea: null, motes: null, puddles: [], facades: [], palms: [], lamps: [] };
  let lib = null;
  const views = new Map();
  let stamp = 0;
  let PA, PN; // particle point clouds (additive / normal)
  let camPitch = 0.4, camOff = { y: 300, z: 700 };

  // ---------------- helpers ----------------
  const colCache = new Map();
  function C(hex) { let c = colCache.get(hex); if (!c) { c = new T.Color(hex); colCache.set(hex, c); } return c; }
  const texCache = new WeakMap();
  function tex(canvas, opt = {}) {
    let t = texCache.get(canvas);
    if (!t) {
      t = new T.CanvasTexture(canvas);
      t.colorSpace = opt.linear ? T.NoColorSpace : T.SRGBColorSpace;
      const smooth = canvas._art || opt.smooth;
      t.magFilter = smooth || canvas._px ? T.LinearFilter : T.NearestFilter;
      t.minFilter = canvas._px ? T.LinearFilter : opt.mip || smooth ? T.LinearMipmapLinearFilter : T.NearestFilter;
      t.generateMipmaps = !canvas._px && !!(opt.mip || smooth);
      if (opt.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
      t.anisotropy = opt.mip ? 4 : 1;
      texCache.set(canvas, t);
    }
    return t;
  }
  function canvas(w, h, fn) { const c = G.makeCanvas(w, h); const x = c.getContext('2d'); x.imageSmoothingEnabled = false; fn(x, c); return c; }
  function scaleUV(geo, sx, sy) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); return geo; }
  const P = () => G.Stage.paint;
  function box(w, h, d, mat, x, y, z, opt = {}) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = opt.cast !== false; m.receiveShadow = opt.recv !== false;
    stageGroup.add(m);
    return m;
  }
  const std = (hex, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: C(hex), roughness: 0.85, metalness: 0.05 }, o));
  const GL = 2.2; // extra HDR boost for emissive things so only they cross the bloom threshold
  const glowMat = (hex, k = 2.5, o = {}) => new T.MeshBasicMaterial(Object.assign({ color: C(hex).clone().multiplyScalar(k * GL) }, o));

  // ---- painted art pack (G.Art): null when an image is missing -> procedural fallback ----
  const ART = (k) => (G.Art && G.Art.ok && G.Art.cv[k]) || null;
  const ARTBG = (k) => (G.Art && G.Art.ok && G.Art.bg[k]) || null;
  const ARTTEX = (k) => (G.Art && G.Art.ok && G.Art.tex[k]) || null;
  // emissive mask of a painted image: only neon-saturated or near-white pixels glow (signs, lit windows, lamps)
  const glowCache = new WeakMap();
  function artGlow(c) {
    let g = glowCache.get(c);
    if (g) return g;
    g = G.makeCanvas(c.width, c.height); g._art = true;
    const src = c.getContext('2d').getImageData(0, 0, c.width, c.height), d = src.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      const k = (mx > 205 && mx - mn > 80) ? Math.min(1, (mx - 205) / 40) : (mn > 225 ? 0.8 : 0);
      d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; d[i + 3] = 255;
    }
    g.getContext('2d').putImageData(src, 0, 0);
    glowCache.set(c, g);
    return g;
  }
  // lit cut-out billboard of a painted object, bottom-centre anchored at (x, y0, z)
  function artSprite(c, x, y0, z, h, o = {}) {
    const w = h * c.width / c.height;
    const mat = new T.MeshLambertMaterial({ map: tex(c), alphaTest: 0.5, side: T.DoubleSide, emissiveMap: tex(c), emissive: C(o.emi || '#666666') });
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    m.position.set(x, y0 + h / 2, z); m.castShadow = o.cast !== false; m.receiveShadow = !!o.recv;
    (o.group || stageGroup).add(m);
    m.userData.w = w;
    return m;
  }
  function artPattern(ctx, img, tile) {
    const p = ctx.createPattern(img, 'repeat');
    if (p.setTransform) p.setTransform(new DOMMatrix().scale(tile / img.width));
    return p;
  }

  // ---------------- init ----------------
  R.init = () => {
    cv = document.getElementById('gl');
    renderer = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: true }); // preserve: the CRT filter (crt.js) copies the frame
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap; // (the soft kind is gone from three.js: it changed to this one at the first shadow, and every program was compiled again)
    renderer.shadowMap.autoUpdate = false; // (R.frame)
    renderer.toneMapping = T.NeutralToneMapping || T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(1);
    renderer.setSize(G.W * 2, G.H * 2, false);

    scene = new T.Scene();
    camera = new T.PerspectiveCamera(FOV, ASPECT, 20, 8000);
    scene.fog = new T.Fog(C('#5a2a6e'), 1400, 4200);
    scene.background = tex(buildSky());

    hemi = new T.HemisphereLight(C('#9a80ff'), C('#4a2040'), 1.25);
    scene.add(hemi);
    sun = new T.DirectionalLight(C('#ffc49a'), 2.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -760; sc.right = 760; sc.top = 520; sc.bottom = -520; sc.near = 10; sc.far = 2600;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6; sun.shadow.radius = 3;
    scene.add(sun); scene.add(sun.target);
    rim = new T.DirectionalLight(C('#ff4aa0'), 0.9);
    scene.add(rim); scene.add(rim.target);
    for (let i = 0; i < NL; i++) { const l = new T.PointLight(0xffffff, 0, 260, 1.1); l.position.set(0, -999, 0); scene.add(l); LIGHTS.push(l); }

    stageGroup = new T.Group(); scene.add(stageGroup);
    R.scene = scene; R.camera = camera; R.renderer = renderer;
    if (!DBG.debug) renderer.debug.checkShaderErrors = false; // asking for the log of a program makes the game wait for it
    entGroup = new T.Group(); scene.add(entGroup);
    buildStage();
    buildBackdrop();
    buildFx();
    PA = makePoints(true); PN = makePoints(false);
    scene.add(PA.pts); scene.add(PN.pts);
    solveCamera();
    R.prep({ camX: 0 });
    lib = makeLib();
    for (const m of R.modules) {
      if (DBG['no' + m.name]) { m.off = true; continue; }
      try { m.build(lib); } catch (e) { console.error(m.name, e); m.off = true; }
    }

    joinStage();

    composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(G.W * 2, G.H * 2, { type: T.HalfFloatType }));
    composer.addPass(new T.RenderPass(scene, camera));
    bloom = new T.UnrealBloomPass(new T.Vector2(G.W, G.H), DBG.bs !== undefined ? +DBG.bs : 0.42, 0.35, +DBG.bt || 2.4);
    composer.addPass(bloom);
    finalPass = new T.ShaderPass(FINAL_SHADER);
    finalPass.uniforms.tBloom.value = bloom.renderTargetsHorizontal[0].texture; // what the bloom pass added
    composer.addPass(finalPass);
    composer.addPass(new T.OutputPass());
    R.ok = true;
  };

  // Called while the menus are on: the programs and the pictures of the 3D stage are made ready little by little. Left for the
  // first moments of the fight, that work stopped the game (for seconds, on phones).
  R.warm = () => {
    if (!R.ok || R.warmed) return;
    R.warmed = true;
    try {
      const v = new FighterView(); v.mesh.visible = v.fmesh.visible = v.blob.visible = false; // stays: it keeps the programs alive
      pxSprite({ c: canvas(2, 2, () => {}), w: 2, h: 2, ox: 0, oy: 0 }, 0, -999, 0, 1, 0, 0, 0); PX.pool[0].visible = false; PX.n = 0;
      const old = renderer.getRenderTarget();
      renderer.setRenderTarget(composer.readBuffer); // the programs depend on where they draw to
      const ready = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(old);
      const T0 = new Set();
      scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'alphaMap']) if (m[k] && m[k] !== EMPTY) T0.add(m[k]); });
      const list = [...T0];
      const next = () => {
        if (!R.ok) return;
        const t = list.shift();
        if (t) { renderer.initTexture(t); setTimeout(next, 50); return; }
        if (R.busy) return; // the 3D picture is already on the screen
        const was = [stageGroup.visible, entGroup.visible]; // one whole frame behind the menu: shadows, glow, buffers
        stageGroup.visible = entGroup.visible = true;
        renderer.shadowMap.needsUpdate = true; composer.render(); if (R.mirror) R.mirror();
        [stageGroup.visible, entGroup.visible] = was;
      };
      ready.then(next, next);
    } catch (e) { console.error('warm', e); }
  };
  // 0: everything. 1 and up: smaller shadows, and the mirror of the floor drawn less often (main.js, slow devices)
  R.quality = (q) => {
    if (!R.ok || q === level) return;
    level = q;
    const s = q ? 1024 : 2048;
    if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    turn = 0;
  };
  let level = 0;

  // w, h: backing size in pixels (main.js makes it match the screen's own pixels); cssW, cssH: size on the page
  R.resize = (w, h, cssW, cssH) => {
    if (!R.ok) return;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    GRID.uRes.value.set(w, h); GRID.uS.value = Math.max(1, Math.round(h / G.H));
    finalPass.uniforms.uRes.value.set(w, h);
    const s = h / (2 * Math.tan((FOV / 2) * G.D2R));
    PA.mat.uniforms.uScale.value = s; PN.mat.uniforms.uScale.value = s;
  };

  // Find the camera pitch that keeps the old 2D floor band: front row (y=262) at screen 262, back row (y=172) at screen 172,
  // and the front row exactly 480 px wide so gameplay bounds still match the camera.
  function solveCamera() {
    const ta = Math.tan((FOV / 2) * G.D2R);
    const d = (G.W / 2) / (ta * ASPECT);
    const off = Math.atan(((262 - G.H / 2) / (G.H / 2)) * ta);
    const len = d / Math.cos(off);
    let best = 1e9;
    for (let p = 2; p < 70; p += 0.05) {
      const pr = p * G.D2R, beta = pr + off;
      const cy = Math.sin(beta) * len, cz = wz(262) + Math.cos(beta) * len;
      const ang = Math.atan(cy / cz) - pr; // angle of back row below the view axis
      const sy = G.H / 2 + (Math.tan(ang) / ta) * (G.H / 2);
      const err = Math.abs(sy - BACK_Y);
      if (err < best) { best = err; camPitch = pr; camOff = { y: cy, z: cz }; }
    }
  }

  // ---------------- painted backdrop (camera-attached quad, parallax + cross-fade between sections) ----------------
  // per image: S = image height in screen heights, top = screen y (0..1, from top) of the image's top edge
  const BG_LAYOUT = { street: { S: 1.0, top: -0.34 }, docks: { S: 0.86, top: -0.1 }, plaza: { S: 1.0, top: -0.32 }, title: { S: 1.0, top: 0 } };
  let BG = null;
  function buildBackdrop() {
    const names = ['street', 'docks', 'plaza', 'title'];
    if (!names.some((n) => ARTBG(n))) return;
    const blank = canvas(4, 4, (x) => { x.fillStyle = '#1a1030'; x.fillRect(0, 0, 4, 4); });
    const uni = { uRes: { value: new T.Vector2(16, 9) } };
    names.forEach((n, i) => {
      const c = ARTBG(n) || blank;
      const t = tex(c, { smooth: true });
      uni['t' + i] = { value: t };
      uni['p' + i] = { value: new T.Vector4(BG_LAYOUT[n].S, BG_LAYOUT[n].top, 0, 1) }; // S, top, u0, window width
      uni['a' + i] = { value: c.width / c.height };
    });
    uni.uW = { value: new T.Vector4(1, 0, 0, 0) };
    const mat = new T.ShaderMaterial({
      uniforms: uni, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D t0,t1,t2,t3; uniform vec4 p0,p1,p2,p3; uniform vec4 uW; varying vec2 vUv;
        vec3 smp(sampler2D t, vec4 p){
          float sy = 1.0 - vUv.y;
          float v = clamp((sy - p.y) / p.x, 0.002, 0.998);
          float u = p.z + vUv.x * p.w;
          return texture2D(t, vec2(u, 1.0 - v)).rgb;
        }
        void main(){
          vec3 c = vec3(0.);
          if (uW.x > 0.001) c += smp(t0, p0) * uW.x;
          if (uW.y > 0.001) c += smp(t1, p1) * uW.y;
          if (uW.z > 0.001) c += smp(t2, p2) * uW.z;
          if (uW.w > 0.001) c += smp(t3, p3) * uW.w;
          gl_FragColor = vec4(c * 0.92, 1.);
        }`,
    });
    const D = 7000, hh = 2 * D * Math.tan((FOV / 2) * G.D2R);
    const m = new T.Mesh(new T.PlaneGeometry(hh * ASPECT * 1.02, hh * 1.02), mat);
    m.position.set(0, 0, -D); m.renderOrder = -100; m.frustumCulled = false;
    m.layers.set(1); camera.layers.enable(1);
    camera.add(m); scene.add(camera);
    BG = { mat, uni, has: names.map((n) => !!ARTBG(n)) };
  }
  function updateBackdrop(camX, title) {
    if (!BG) return;
    const L3 = G.Stage.L3, A = L3.SEC_A, B = L3.SEC_B, cx = camX + 240, END = G.Stage.L;
    const ss = (a, b, v) => { const t = G.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    let w = title ? [0, 0, 0, 1] : [1 - ss(A - 160, A + 160, cx), ss(A - 160, A + 160, cx) * (1 - ss(B - 160, B + 160, cx)), ss(B - 160, B + 160, cx), 0];
    // sections without a painting borrow the nearest one that exists
    const NEAR = [[1, 2], [0, 2], [1, 0]];
    for (let i = 0; i < 3; i++) if (w[i] && !BG.has[i]) { const j = NEAR[i].find((n) => BG.has[n]); if (j !== undefined) w[j] += w[i]; w[i] = 0; }
    if (title && !BG.has[3]) w = [1, 0, 0, 0];
    BG.uni.uW.value.set(w[0], w[1], w[2], w[3]);
    const prog = [G.clamp((cx + 700) / (A + 700), 0, 1), G.clamp((cx - A) / (B - A), 0, 1), G.clamp((cx - B) / (END - B), 0, 1), 0.5];
    for (let i = 0; i < 4; i++) {
      const p = BG.uni['p' + i].value, asp = BG.uni['a' + i].value;
      const win = Math.min(1, ASPECT / (p.x * asp)); // visible fraction of the image width
      p.w = win; p.z = prog[i] * (1 - win);
    }
  }

  // ---------------- sky backdrop (screen space) ----------------
  function buildSky() {
    return canvas(G.W, G.H, (x) => {
      P().ditherVFast(x, 0, 0, G.W, G.H, ['#120a30', '#22124a', '#3a1a62', '#5a2276', '#86307e', '#b8447a', '#e2606e', '#ff8c5e', '#ffb86a']);
      for (let i = 0; i < 70; i++) P().rect(x, Math.random() < 0.3 ? '#ffffff' : '#b8a8e8', Math.random() * G.W, Math.random() * 70, 1, 1);
      const cx = 330, cy = 150, r = 52;
      for (let yy = -r; yy <= r; yy++) {
        const w = Math.floor(Math.sqrt(r * r - yy * yy));
        const tt = (yy + r) / (2 * r);
        const col = tt < 0.35 ? '#fff3a0' : tt < 0.6 ? '#ffd060' : tt < 0.8 ? '#ffa040' : '#ff7038';
        if (yy > 0 && (yy % 8) < Math.min(5, 1 + yy / 9)) continue;
        P().rect(x, col, cx - w, cy + yy, w * 2, 1);
      }
      for (let i = 0; i < 9; i++) {
        const X = Math.random() * G.W, Y = 50 + Math.random() * 110, Wd = 40 + Math.random() * 70;
        P().rect(x, '#e2608c', X, Y, Wd, 3); P().rect(x, '#ff8aa0', X + 6, Y - 2, Wd - 18, 2); P().rect(x, '#b04078', X + 4, Y + 3, Wd - 8, 1);
      }
    });
  }

  // ---------------- stage ----------------
  const LIT = { '#ffcf6a': 1.0, '#ffe070': 0.6, '#26304a': 0.35, '#2c3858': 0.35, '#3a4a70': 0.45, '#6a8ac0': 0.5, '#3a3a7a': 0.18, '#5a6aaa': 0.25, '#9ab0e8': 0.5, '#fff2b0': 1 };
  function emissiveFrom(src, table) {
    const c = G.makeCanvas(src.width, src.height), x = c.getContext('2d');
    const id = src.getContext('2d').getImageData(0, 0, src.width, src.height), d = id.data;
    const keys = Object.entries(table).map(([h, k]) => [G.hexToRgb(h), k]);
    for (let i = 0; i < d.length; i += 4) {
      let k = 0;
      for (const [rgb, kk] of keys) if (Math.abs(d[i] - rgb[0]) < 3 && Math.abs(d[i + 1] - rgb[1]) < 3 && Math.abs(d[i + 2] - rgb[2]) < 3) { k = kk; break; }
      d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; d[i + 3] = 255;
    }
    x.putImageData(id, 0, 0);
    return c;
  }

  function floorCanvas(x0, x1, z0, z1, painter, res = 1) {
    const c = G.makeCanvas((x1 - x0) * res, (z1 - z0) * res), x = c.getContext('2d');
    const rough = G.makeCanvas((x1 - x0) * res, (z1 - z0) * res), rx = rough.getContext('2d');
    const emi = G.makeCanvas((x1 - x0) * res, (z1 - z0) * res), ex = emi.getContext('2d');
    ex.fillStyle = '#000'; ex.fillRect(0, 0, emi.width, emi.height);
    for (const cx of [x, rx, ex]) { cx.scale(res, res); cx.imageSmoothingEnabled = true; }
    painter(x, rx, ex, (wx) => wx - x0, (wzz) => wzz - z0);
    const mat = new T.MeshStandardMaterial({
      map: tex(c, { mip: true }), roughnessMap: tex(rough, { mip: true, linear: true }), roughness: 1, metalness: 0,
      emissiveMap: tex(emi, { mip: true }), emissive: C('#ffffff'), emissiveIntensity: 1.4,
    });
    const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    m.receiveShadow = true;
    stageGroup.add(m);
  }
  const rr = (x, c, X, Y, W, H) => { x.fillStyle = c; x.fillRect(Math.round(X), Math.round(Y), Math.round(W), Math.round(H)); };

  function buildStage() {
    const L3 = G.Stage.L3, A = L3.SEC_A, B = L3.SEC_B, END = G.Stage.L + 700, BEG = -700;
    const rnd = Math.random;

    // ---- floors (painted at 1 texel per world unit) ----
    const Z0 = -190, Z1 = Math.ceil(wz(G.H + 14)), roadZ = Math.round(28 * DZ);
    Object.assign(stat, { Z0, Z1, roadZ, BEG, END });
    // puddles are shared with the wet-floor reflection module (js/r3d/wetfloor.js)
    // each puddle is a cluster of overlapping ellipses so the outline is irregular
    for (let i = 0; i < (A - BEG) / 70; i++) {
      const x = BEG + rnd() * (A - BEG), z = roadZ + 26 + rnd() * (Z1 - roadZ - 46), w = 14 + rnd() * 36, h = 4 + rnd() * 7;
      const parts = [{ x, z, w, h }];
      for (let k = 0; k < 2 + rnd() * 3; k++) parts.push({ x: x + (rnd() - 0.5) * w * 1.4, z: z + (rnd() - 0.5) * h * 1.2, w: w * (0.3 + rnd() * 0.5), h: h * (0.5 + rnd() * 0.6) });
      stat.puddles.push({ x, z, w, h, parts });
    }
    const tSide = ARTTEX('sidewalk'), tAsph = ARTTEX('asphalt'), tWood = ARTTEX('wood'), tPlaza = ARTTEX('plaza');
    floorCanvas(BEG, A, Z0, Z1, (x, rx, ex, X, Z) => {
      const w = A - BEG;
      rr(x, '#c88a98', 0, 0, w, Z(roadZ)); rr(rx, '#b4b4b4', 0, 0, w, Z(roadZ));
      if (tSide) { x.fillStyle = artPattern(x, tSide, 54); x.fillRect(0, 0, w, Z(roadZ)); x.fillStyle = 'rgba(200,120,170,0.18)'; x.fillRect(0, 0, w, Z(roadZ)); }
      for (let z = 0; !tSide && z < roadZ - Z0; z += 18) {
        rr(x, '#a86a80', 0, z, w, 1);
        const off = (z / 18) % 2 ? 12 : 0;
        for (let xx = off; xx < w; xx += 24) { rr(x, '#a86a80', xx, z, 1, 18); rr(x, '#dba4b0', xx + 2, z + 2, 12, 1); }
      }
      rr(x, '#d8d0e0', 0, Z(roadZ), w, 5); rr(x, '#6a6080', 0, Z(roadZ) + 5, w, 6);
      rr(x, '#4a4058', 0, Z(roadZ) + 11, w, Z1 - roadZ); rr(rx, '#9a9a9a', 0, Z(roadZ) + 11, w, Z1 - roadZ);
      if (tAsph) { x.fillStyle = artPattern(x, tAsph, 140); x.fillRect(0, Z(roadZ) + 11, w, Z1 - roadZ); }
      else for (let i = 0; i < w * 3; i++) rr(x, rnd() < 0.5 ? '#544a64' : '#40384e', rnd() * w, Z(roadZ) + 11 + rnd() * (Z1 - roadZ), 2, 1);
      const lane = Z(Math.round(63 * DZ));
      for (let xx = 10; xx < w; xx += 56) { rr(x, '#e8c040', xx, lane, 26, 5); rr(x, '#a88420', xx, lane + 5, 26, 1); rr(ex, '#3a2c08', xx, lane, 26, 5); }
      // puddles: glossy patches reflect the neon lights
      for (const pd of stat.puddles) {
        x.fillStyle = tAsph ? 'rgba(14,10,32,0.5)' : '#2a2450'; rx.fillStyle = '#202020';
        for (const c of [x, rx]) { c.beginPath(); for (const q of pd.parts) { c.moveTo(X(q.x) + q.w, Z(q.z)); c.ellipse(X(q.x), Z(q.z), q.w, q.h, 0, 0, 7); } c.fill(); }
      }
      for (let xx = 300; xx < w; xx += 520) { const mz = Z(roadZ) + 90; x.fillStyle = '#2e2838'; x.beginPath(); x.ellipse(xx, mz, 14, 10, 0, 0, 7); x.fill(); rr(x, '#5a5070', xx - 10, mz - 1, 20, 2); }
    }, tSide || tAsph ? 2 : 1);
    floorCanvas(A, B, Z0, Z1, (x, rx, ex, X, Z) => {
      const w = B - A, h = Z1 - Z0;
      rr(x, '#8a5a3e', 0, 0, w, h); rr(rx, tWood ? '#7a7a7a' : '#a0a0a0', 0, 0, w, h);
      if (tWood) { x.fillStyle = artPattern(x, tWood, 150); x.fillRect(0, 0, w, h); }
      for (let z = 0; !tWood && z < h; z += 14) {
        rr(x, '#5a3626', 0, z, w, 2); rr(x, '#a2704c', 0, z + 2, w, 1);
        if (rnd() < 0.25) rr(x, '#7a4e36', 0, z + 3, w, 11);
        for (let xx = rnd() * 60; xx < w; xx += 60 + rnd() * 70) { rr(x, '#5a3626', xx, z, 2, 14); rr(x, '#3a2418', xx + 5, z + 6, 2, 2); rr(x, '#3a2418', xx - 5, z + 6, 2, 2); }
      }
      rr(x, '#3a2418', 0, 0, w, 4);
    }, tWood ? 2 : 1);
    floorCanvas(B, END, Z0, Z1, (x, rx, ex, X, Z) => {
      const w = END - B, h = Z1 - Z0;
      rr(rx, '#8c8c8c', 0, 0, w, h);
      if (tPlaza) { x.fillStyle = artPattern(x, tPlaza, 96); x.fillRect(0, 0, w, h); }
      else for (let z = 0; z < h; z += 24)
        for (let xx = 0; xx < w; xx += 24) {
          const odd = (xx / 24 + z / 24) % 2;
          rr(x, odd ? '#b8a8c8' : '#a898bc', xx, z, 24, 24);
          rr(x, '#d8c8e8', xx, z, 24, 1); rr(x, '#887898', xx, z + 23, 24, 1);
        }
      // arena emblem
      const ex0 = X(ARENA_X), ez = Z(wz(218));
      const ring = (r0, r1, c, e) => { for (let r = r0; r < r1; r += 0.5) { x.strokeStyle = c; ex.strokeStyle = e; x.lineWidth = ex.lineWidth = 1; x.beginPath(); x.arc(ex0, ez, r, 0, 7); x.stroke(); ex.beginPath(); ex.arc(ex0, ez, r, 0, 7); ex.stroke(); } };
      ring(88, 96, '#ffd860', '#a07a10'); ring(80, 88, '#6a4ab0', '#1a1030'); ring(76, 80, '#ffd860', '#a07a10');
      x.fillStyle = '#ffd860'; ex.fillStyle = '#a07a10';
      for (const ctx of [x, ex]) {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? 26 : 66; ctx.lineTo(ex0 + Math.cos(a) * rad, ez + Math.sin(a) * rad); }
        ctx.closePath(); ctx.fill();
      }
      rr(x, '#3a2850', 0, 0, w, 3);
    });

    // ---- section A: shops (box buildings with painted pixel facades) ----
    const extra = [
      { x: -470, w: 140, h: 120, body: '#4a70c8', awn: ['#ffffff', '#e83050'], sign: { t: 'GAMES', c: '#ff5050' } },
      { x: -310, w: 150, h: 136, body: '#d05a9a', awn: ['#ffe070', '#8040e0'], sign: { t: 'HOTEL', c: '#40c8ff' } },
      { x: -152, w: 140, h: 112, body: '#3a9a70', awn: ['#ffffff', '#ff9020'], sign: { t: 'RAMEN', c: '#ffd040' } },
    ];
    const shopZ = -2, DEP = 90;
    const SHOP_ART = [['shop_ramen', '#ff6040'], ['shop_arcade', '#ff40c0'], ['shop_music', '#b060ff'], ['shop_24h', '#40e0ff']];
    extra.concat(L3.shops).forEach((sh, i) => {
      const sa = SHOP_ART[i % 4], art = ART(sa[0]);
      if (art) {
        const W = sh.w + 6, H = W * art.height / art.width;
        const mat = new T.MeshStandardMaterial({ map: tex(art), emissiveMap: tex(artGlow(art)), emissive: C('#ffffff'), emissiveIntensity: 0.95 * GL, alphaTest: 0.5, roughness: 0.85 });
        const f = new T.Mesh(new T.PlaneGeometry(W, H), mat);
        f.position.set(sh.x + sh.w / 2, H / 2, shopZ + 0.6); f.castShadow = true; f.receiveShadow = true; stageGroup.add(f);
        stat.facades.push({ x0: sh.x + sh.w / 2 - W / 2, x1: sh.x + sh.w / 2 + W / 2, top: H, z: shopZ, col: sa[1], mat, i });
        const body = std(G.shade(sh.body, 0.35));
        box(W - 6, H * 0.72, DEP, body, sh.x + sh.w / 2, H * 0.36, shopZ - DEP / 2);
        stat.lights.push({ x: sh.x + sh.w / 2, y: H * 0.42, z: shopZ + 30, c: C(sa[1]), i: 1.2, r: 210 });
        return;
      }
      const W = sh.w + 4, H = sh.h + 4;
      const face = canvas(W, H, (x) => { x.translate(-(sh.x - 2), -(FT - sh.h - 4)); P().shop(x, sh.x, sh.w, sh.h, sh.body, sh.awn, sh.sign); });
      const emi = emissiveFrom(face, LIT);
      const side = std(G.shade(sh.body, 0.55)), top = std(G.shade(sh.body, 0.35));
      const front = new T.MeshStandardMaterial({ map: tex(face), emissiveMap: tex(emi), emissive: C('#ffffff'), emissiveIntensity: 1.5, roughness: 0.8 });
      const m = new T.Mesh(new T.BoxGeometry(W, H, DEP), [side, side, top, top, front, side]);
      stat.facades.push({ x0: sh.x - 2, x1: sh.x - 2 + W, top: H, z: shopZ, col: sh.sign ? sh.sign.c : '#ff60c0', mat: front, i });
      m.position.set(sh.x - 2 + W / 2, H / 2, shopZ - DEP / 2);
      m.castShadow = m.receiveShadow = true;
      stageGroup.add(m);
      // rooftop details
      if (sh.w > 125) box(18, 14, 18, std('#5a5070'), sh.x + sh.w * 0.7, H + 7, shopZ - 50);
      box(W + 6, 4, 8, std(G.shade(sh.body, 0.45)), sh.x - 2 + W / 2, H - 2, shopZ + 2);
      // 3D awning
      const aw = canvas(sh.w - 4, 16, (x) => { for (let i = 0; i < sh.w; i += 8) { rr(x, sh.awn[0], i, 0, 4, 16); rr(x, sh.awn[1], i + 4, 0, 4, 16); } rr(x, G.shade(sh.awn[0], 0.6), 0, 14, sh.w, 2); });
      const am = new T.Mesh(new T.BoxGeometry(sh.w - 4, 1.5, 20), std('#ffffff', { map: tex(aw) }));
      am.position.set(sh.x + sh.w / 2, 42, shopZ + 9); am.rotation.x = 0.5; am.castShadow = true; am.receiveShadow = true;
      stageGroup.add(am);
      if (sh.sign) addSign(sh.sign.t, sh.sign.c, sh.x + sh.w / 2, 60, shopZ + 1.2, 1.5, rnd() < 0.35, sh.w - 18);
    });
    for (const p of L3.palms) {
      if (ART('palm')) { stat.palms.push(artSprite(ART('palm'), p.x, 0, 10, 118)); continue; }
      const c = canvas(84, 84, (x) => { x.translate(-(p.x - 42), -(p.y - 80)); P().palm(x, p.x, p.y); });
      sprite(c, p.x, 80 - 42, 10, 84, 84);
    }
    if (ART('bench')) for (const p of L3.palms) artSprite(ART('bench'), p.x + 58, 0, 6, 24);
    const lamps = L3.lamps.map((l) => l.x).concat([1450, 1760, 2080, 2380, 2720, 3180, 3700, 3980, -300]);
    for (const lx of lamps) { lamp(lx, 14); stat.lamps.push({ x: lx - (ART('lamp') ? 0 : 10), y: ART('lamp') ? 91 : 81, z: 15 }); }
    for (const hx of L3.hydrants) {
      if (ART('hydrant')) { artSprite(ART('hydrant'), hx + 3, 0, 18, 19); continue; }
      const m = new T.Mesh(new T.CylinderGeometry(3.5, 4, 12, 10), std('#e03040', { roughness: 0.4 }));
      m.position.set(hx + 3, 6, 18); m.castShadow = true; stageGroup.add(m);
      box(11, 3, 4, std('#c02030'), hx + 3, 8, 18);
    }
    // gates between sections
    for (const gx of [A, B]) {
      box(16, 190, 24, std('#3a3050'), gx, 95, -6);
      box(3, 170, 2, glowMat('#ff40c0', 2.2), gx, 95, 6.5, { cast: false });
      box(30, 10, 30, std('#5a5078'), gx, 195, -6);
    }

    // ---- section B: docks ----
    const sea = new T.Mesh(new T.PlaneGeometry(9000, SKY_Z + 190), SEA_MAT);
    sea.rotation.x = -Math.PI / 2; sea.position.set(G.Stage.L / 2, -10, -190 - (SKY_Z - 190) / 2 - 190);
    stageGroup.add(sea); stat.sea = sea;
    const sky = new T.Mesh(new T.PlaneGeometry(9000, 1400), SKY_MAT);
    sky.position.set(G.Stage.L / 2, 690, -SKY_Z);
    stageGroup.add(sky);
    const painted = !!(ARTBG('street') || ARTBG('docks') || ARTBG('plaza'));
    if (painted) { sea.visible = false; sky.visible = false; }
    box(B - A, 30, 6, std('#5a3626'), (A + B) / 2, -8, Z0 - 3, { cast: false });
    for (let px = A + 8; px < B; px += 40) box(3, 24, 3, std('#d8d0e0', { roughness: 0.4, metalness: 0.4 }), px, 12, -4);
    box(B - A, 3, 3, std('#d8d0e0', { roughness: 0.4, metalness: 0.4 }), (A + B) / 2, 23, -4);
    box(B - A, 2, 2, std('#d8d0e0', { roughness: 0.4, metalness: 0.4 }), (A + B) / 2, 12, -4);
    for (const bx of L3.bollards) {
      if (ART('bollard')) { artSprite(ART('bollard'), bx + 5, 0, 8, 13); continue; }
      const m = new T.Mesh(new T.CylinderGeometry(5, 6, 12, 10), std('#2a2438', { roughness: 0.5 }));
      m.position.set(bx + 5, 6, 8); m.castShadow = true; stageGroup.add(m);
    }
    const W7 = L3.warehouse;
    for (const ct of L3.containers) {
      if (ct.x + ct.w > W7.x - 10 && ct.x < W7.x + W7.w + 10) continue;
      const CA = ART({ '#d04040': 'cont_orange', '#3a70c0': 'cont_blue', '#e0a030': 'cont_orange', '#40a070': 'cont_green', '#a050c0': 'cont_purple' }[ct.col] || 'cont_blue');
      if (CA) {
        const fm = std('#ffffff', { map: tex(CA), roughness: 0.6, metalness: 0.25 }), em = std(G.shade(ct.col, 0.35), { roughness: 0.7 });
        const m = new T.Mesh(new T.BoxGeometry(ct.w, 28, 40), [em, em, em, em, fm, fm]);
        m.position.set(ct.x + ct.w / 2, 14 + ct.s * 28, -70 - (ct.s % 2) * 6);
        m.castShadow = m.receiveShadow = true; stageGroup.add(m);
        continue;
      }
      const rib = canvas(32, 28, (x) => { rr(x, ct.col, 0, 0, 32, 28); rr(x, G.shade(ct.col, 1.3), 0, 0, 32, 2); rr(x, G.shade(ct.col, 0.6), 0, 26, 32, 2); for (let k = 2; k < 32; k += 5) rr(x, G.shade(ct.col, 0.75), k, 3, 2, 22); });
      const t = tex(rib, { repeat: true });
      const geo = scaleUV(new T.BoxGeometry(ct.w, 28, 40), ct.w / 32, 1);
      const m = new T.Mesh(geo, std('#ffffff', { map: t, roughness: 0.6, metalness: 0.3 }));
      m.position.set(ct.x + ct.w / 2, 14 + ct.s * 28, -70 - (ct.s % 2) * 6);
      m.castShadow = m.receiveShadow = true; stageGroup.add(m);
    }
    if (ART('warehouse')) {
      const c = ART('warehouse'), PW = W7.w + 60, PH = PW * c.height / c.width;
      const mat = new T.MeshStandardMaterial({ map: tex(c), emissiveMap: tex(artGlow(c)), emissive: C('#ffffff'), emissiveIntensity: 1.1 * GL, alphaTest: 0.5, roughness: 0.75 });
      const f = new T.Mesh(new T.PlaneGeometry(PW, PH), mat);
      f.position.set(W7.x + W7.w / 2, PH / 2, -39); f.castShadow = f.receiveShadow = true; stageGroup.add(f);
      box(PW - 20, PH * 0.6, 140, std('#3a3a52'), W7.x + W7.w / 2, PH * 0.3, -40 - 71);
      for (const fx of [0.18, 0.82]) stat.lights.push({ x: W7.x + W7.w / 2 + (fx - 0.5) * PW, y: PH * 0.48, z: -10, c: C('#ffc070'), i: 1.3, r: 200 });
    } else {
      const face = canvas(W7.w, W7.h, (x) => {
        rr(x, '#6a6a8a', 0, 0, W7.w, W7.h); rr(x, '#8a8aa8', 0, 0, W7.w, 3);
        for (let k = 4; k < W7.w - 4; k += 6) rr(x, '#5a5a78', k, 4, 2, W7.h);
        rr(x, '#2a2438', 50, 42, 80, 60);
        for (let k = 44; k < W7.h; k += 5) rr(x, '#3e3654', 52, k, 76, 2);
        rr(x, '#ffcf6a', 20, 50, 12, 8); rr(x, '#ffcf6a', 148, 50, 12, 8);
      });
      const side = std('#4a4a68');
      const m = new T.Mesh(new T.BoxGeometry(W7.w, W7.h, 140), [side, side, std('#3a3a58'), side, new T.MeshStandardMaterial({ map: tex(face), emissiveMap: tex(emissiveFrom(face, LIT)), emissive: C('#fff'), emissiveIntensity: 1.5, roughness: 0.7 }), side]);
      m.position.set(W7.x + W7.w / 2, W7.h / 2, -40 - 70); m.castShadow = m.receiveShadow = true; stageGroup.add(m);
      const roof = new T.Mesh(new T.CylinderGeometry(70, 70, W7.w + 8, 3, 1), std('#4a4a68'));
      roof.rotation.z = Math.PI / 2; roof.rotation.y = 0; roof.position.set(W7.x + W7.w / 2, W7.h + 8, -110); roof.scale.set(1, 1, 0.35);
      stageGroup.add(roof);
      addSign('DOCK 7', '#ffd040', W7.x + 90, W7.h - 16, -39, 2, false, 120);
    }
    if (!ARTBG('docks')) for (const cx of L3.cranes) crane(cx, -760);
    // ---- section C: plaza ----
    {
      const X0 = B, w = END - B, H = 210, FZ = -80;
      const face = canvas(w, H, (x) => {
        rr(x, '#5a4a8a', 0, 0, w, H);
        for (let k = 0; k < w; k += 70) {
          for (let wy = 14; wy < H - 30; wy += 22) { const lit = rnd() < 0.45; rr(x, lit ? '#ffcf6a' : '#3a3a7a', k + 32, wy, 30, 14); rr(x, '#46386e', k + 32, wy + 14, 30, 2); }
        }
        rr(x, '#3a2e5e', 0, 0, w, 8); rr(x, '#9a8ad8', 0, 0, w, 1);
      });
      const side = std('#46386e');
      const m = new T.Mesh(new T.BoxGeometry(w, H, 160), [side, side, std('#3a2e5e'), side, new T.MeshStandardMaterial({ map: tex(face), emissiveMap: tex(emissiveFrom(face, LIT)), emissive: C('#fff'), emissiveIntensity: 1.3, roughness: 0.7 }), side]);
      m.position.set(X0 + w / 2, H / 2, FZ - 80); m.castShadow = m.receiveShadow = true; stageGroup.add(m);
      const pil = std('#6a5aa0', { roughness: 0.6 });
      for (let k = X0; k < END; k += 70) { box(22, H, 10, pil, k + 15, H / 2, FZ + 5); box(3, H, 1, std('#8a7ac8'), k + 5.5, H / 2, FZ + 10.6, { cast: false }); }
      box(w, 12, 20, std('#3a2e5e'), X0 + w / 2, H + 6, FZ);
      box(w, 2, 2, glowMat('#b080ff', 1.6), X0 + w / 2, H - 1, FZ + 11, { cast: false });
      // steps
      for (let i = 0; i < 4; i++) box(w, 16 - i * 4, 8, std(i % 2 ? '#b0a0c8' : '#c8b8e0', { roughness: 0.7 }), X0 + w / 2, (16 - i * 4) / 2, FZ + 4 + i * 8);
      // giant screen
      const S3 = { x: ARENA_X - 150, w: 300 };
      box(S3.w + 16, 100, 10, std('#1a1426', { roughness: 0.4 }), S3.x + S3.w / 2, 112, FZ + 14);
      const sc = canvas(S3.w, 84, () => {});
      const st = tex(sc);
      const scm = new T.Mesh(new T.PlaneGeometry(S3.w, 84), new T.MeshBasicMaterial({ map: st, color: C('#ffffff').clone().multiplyScalar(1.4 * GL) }));
      scm.position.set(S3.x + S3.w / 2, 112, FZ + 19.2); stageGroup.add(scm);
      stat.screen = { c: sc, t: st, x: S3.x + S3.w / 2, light: { x: S3.x + S3.w / 2, y: 110, z: FZ + 70, c: C('#60c0ff'), i: 1.6, r: 320 } };
      stat.lights.push(stat.screen.light);
      // fountains
      for (const fx of L3.fountains) {
        const z = FZ + 50;
        const bas = new T.Mesh(new T.CylinderGeometry(30, 32, 12, 24), std('#8a7ab0', { roughness: 0.6 })); bas.position.set(fx, 6, z); bas.castShadow = bas.receiveShadow = true; stageGroup.add(bas);
        const wat = new T.Mesh(new T.CircleGeometry(27, 24), new T.MeshStandardMaterial({ color: C('#3a8ad8'), emissive: C('#2a70c0'), emissiveIntensity: 0.8, roughness: 0.05, metalness: 0.2 }));
        wat.rotation.x = -Math.PI / 2; wat.position.set(fx, 11, z); stageGroup.add(wat);
        const col = new T.Mesh(new T.CylinderGeometry(4, 5, 46, 10), std('#8a7ab0')); col.position.set(fx, 30, z); col.castShadow = true; stageGroup.add(col);
        const bowl = new T.Mesh(new T.CylinderGeometry(14, 8, 6, 16), std('#c8b8e0')); bowl.position.set(fx, 54, z); bowl.castShadow = true; stageGroup.add(bowl);
        stat.fountains.push({ x: fx, z });
        stat.lights.push({ x: fx, y: 20, z: z + 40, c: C('#40a0ff'), i: 0.8, r: 200 });
      }
    }
    // ---- far skyline (fogged, with lit windows) ----
    const win = canvas(32, 32, (x) => {
      rr(x, '#000000', 0, 0, 32, 32);
      for (let wy = 2; wy < 32; wy += 6) for (let wx = 2; wx < 32; wx += 5) if (Math.random() < 0.3) rr(x, Math.random() < 0.7 ? '#ffcf6a' : '#8ad8ff', wx, wy, 2, 3);
    });
    const wt = tex(win, { repeat: true });
    for (const row of painted ? [] : [{ z: -760, h0: 70, h1: 230, c: '#2e1a52' }, { z: -1350, h0: 120, h1: 380, c: '#3a2060' }]) {
      for (let X = -1800; X < G.Stage.L + 1800;) {
        if (rnd() < 0.16) { X += 160 + rnd() * 260; continue; }
        const w = 70 + rnd() * 110, h = row.h0 + rnd() * (row.h1 - row.h0), d = 80 + rnd() * 80;
        const geo = scaleUV(new T.BoxGeometry(w, h, d), w / 48, h / 48);
        const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: C(row.c), emissiveMap: wt, emissive: C('#ffffff'), emissiveIntensity: 1.1 }));
        m.position.set(X + w / 2, h / 2 - 10, row.z - rnd() * 140);
        stageGroup.add(m);
        if (rnd() < 0.3) {
          box(3, 60, 3, std(row.c), X + w / 2, h + 20, m.position.z, { cast: false, recv: false });
          const b = box(6, 6, 6, glowMat('#ff2040', 3), X + w / 2, h + 52, m.position.z, { cast: false, recv: false });
          stat.beacons.push({ m: b, ph: rnd() * 6 });
        }
        X += w + rnd() * 30 - 8;
      }
    }
    // ambient floating motes
    stat.motes = Array.from({ length: 70 }, () => ({ x: rnd() * 900 - 200, y: 10 + rnd() * 200, z: -40 + rnd() * 260, ph: rnd() * 6, c: G.pick(['#ff60c0', '#60e0ff', '#fff27a']) }));
  }

  function sprite(c, x, y, z, w, h) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: tex(c), alphaTest: 0.5, side: T.DoubleSide, emissiveMap: tex(c), emissive: C('#555555') }));
    m.position.set(x, y, z); m.castShadow = true; stageGroup.add(m);
    return m;
  }
  function addSign(text, color, x, y, z, s, flick, maxW) {
    const tc = G.textCanvas(text, { c: G.shade(color, 1.6), ol: color });
    let sc = s;
    if (maxW && tc.width * sc > maxW) sc = maxW / tc.width;
    const mat = new T.MeshBasicMaterial({ map: tex(tc), transparent: true, alphaTest: 0.3, color: C('#ffffff').clone().multiplyScalar(2.4 * GL) });
    const m = new T.Mesh(new T.PlaneGeometry(tc.width * sc, tc.height * sc), mat);
    m.position.set(x, y, z); stageGroup.add(m);
    const halo = new T.Mesh(new T.PlaneGeometry(tc.width * sc + 14, tc.height * sc + 10), new T.MeshBasicMaterial({ color: C(color).clone().multiplyScalar(0.5), transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false }));
    halo.position.set(x, y, z - 0.4); stageGroup.add(halo);
    const L = { x, y, z: z + 26, c: C(color), i: 1.1, r: 200 };
    stat.lights.push(L);
    stat.signs.push({ mat, halo, flick, L, base: 1.45 * GL, seed: Math.random() * 100 });
  }
  function lamp(x, z) {
    const LA = ART('lamp');
    if (LA) {
      const m = artSprite(LA, x, 0, z, 100, { emi: '#555555' });
      const bulb = new T.Mesh(new T.PlaneGeometry(22, 22), new T.MeshBasicMaterial({ map: BLOB_TEX, color: C('#ffd890').clone().multiplyScalar(1.2), transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false }));
      bulb.position.set(x, 91, z + 1); bulb.layers.set(1); stageGroup.add(bulb); // layer 1: not mirrored by the wet floor
      const cone = new T.Mesh(new T.ConeGeometry(28, 84, 20, 1, true), new T.MeshBasicMaterial({ color: C('#ffd890'), transparent: true, opacity: 0.06, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      cone.position.set(x, 46, z); cone.layers.set(1); stageGroup.add(cone);
      stat.lights.push({ x, y: 84, z: z + 10, c: C('#ffd08a'), i: 1.6, r: 240 });
      return m;
    }
    const pole = std('#2a2438', { roughness: 0.4, metalness: 0.6 });
    const m = new T.Mesh(new T.CylinderGeometry(1.6, 2.2, 84, 8), pole); m.position.set(x, 42, z); m.castShadow = true; stageGroup.add(m);
    box(16, 3, 4, pole, x - 6, 84, z);
    box(9, 3, 6, glowMat('#fff2b0', 3.5), x - 10, 81.5, z, { cast: false });
    const cone = new T.Mesh(new T.ConeGeometry(26, 80, 20, 1, true), new T.MeshBasicMaterial({ color: C('#ffd890'), transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    cone.position.set(x - 10, 41, z); stageGroup.add(cone);
    stat.lights.push({ x: x - 10, y: 70, z: z + 8, c: C('#ffd08a'), i: 1.5, r: 230 });
  }
  function crane(x, z) {
    const m = std('#24163a', { roughness: 0.9 });
    box(14, 300, 14, m, x, 150, z, { cast: false }); box(14, 300, 14, m, x + 40, 150, z, { cast: false });
    box(300, 14, 16, m, x + 60, 300, z, { cast: false });
    box(3, 110, 3, m, x + 170, 240, z, { cast: false });
    box(22, 14, 10, m, x + 170, 180, z, { cast: false });
    for (let i = 0; i < 6; i++) box(4, 60, 4, m, x + 20, 30 + i * 50, z, { cast: false });
    const b = box(8, 8, 8, glowMat('#ff2040', 3), x + 2, 312, z, { cast: false });
    stat.beacons.push({ m: b, ph: Math.random() * 6 });
  }

  const SKY_Z = 2200;
  const ARENA_X = 3360; // centre of the boss arena (camera locks at 3120)
  // pixel-art sunset painted in a shader on a giant backdrop at the end of the sea (retro striped sun, dithered bands, stars)
  const SKY_MAT = new T.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uSun: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT; uniform float uSun; varying vec3 vW;
      vec3 band(int i){
        if(i<=0) return vec3(1.0,0.48,0.16); if(i==1) return vec3(1.0,0.26,0.12); if(i==2) return vec3(0.78,0.12,0.18);
        if(i==3) return vec3(0.52,0.05,0.2); if(i==4) return vec3(0.26,0.03,0.18); if(i==5) return vec3(0.12,0.02,0.13);
        return vec3(0.05,0.01,0.08);
      }
      void main(){
        vec2 q = floor(vec2(vW.x, vW.y + 10.) / 6.);
        float h = q.y * 6.;
        float t = clamp(h / 520., 0., 0.999) * 6.;
        int i = int(floor(t)); float f = fract(t);
        float dith = mod(q.x + q.y, 2.) * 0.5 + mod(floor(q.x*0.5) + floor(q.y*0.5), 2.) * 0.25;
        vec3 c = f > dith + 0.125 ? band(i+1) : band(i);
        float sx = (q.x*6. - uSun), sy = h - 95.;
        float r = length(vec2(sx, sy));
        if (r < 150.) {
          float tt = (sy + 150.) / 300.;
          bool cut = sy < 20. && mod(h, 24.) < clamp(5. + (20. - sy) / 14., 0., 16.);
          if (!cut) c = tt > 0.7 ? vec3(1.6,1.45,0.6) : tt > 0.45 ? vec3(1.5,0.95,0.25) : tt > 0.22 ? vec3(1.4,0.5,0.12) : vec3(1.2,0.22,0.12);
        } else c += vec3(0.5,0.15,0.05) * exp(-r/260.) ;
        float st = fract(sin(dot(q, vec2(12.9898,78.233))) * 43758.5453);
        if (h > 330. && st > 0.992) c = vec3(1.0) * (0.6 + 0.4*sin(uT*2. + st*100.));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const SEA_MAT = new T.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uSun: { value: 0 }, uFog: { value: new T.Color('#5a2a6e') } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT; uniform float uSun; uniform vec3 uFog; varying vec3 vW;
      void main(){
        float far = smoothstep(-200., -2200., vW.z);
        vec3 deep = vec3(0.02,0.03,0.14), mid = vec3(0.14,0.04,0.2), hor = vec3(0.7,0.2,0.18);
        vec3 c = mix(deep, mid, far); c = mix(c, hor, far*far);
        float w = sin(vW.x*0.045 + uT*1.1 + sin(vW.z*0.02+uT*0.3)*2.) * sin(vW.z*0.09 - uT*0.8 + vW.x*0.01);
        float s = smoothstep(0.78, 0.98, w);
        float col = exp(-pow((vW.x - uSun)/(140. + 260.*far), 2.));
        c += s * mix(vec3(0.25,0.35,0.9), vec3(1.4,0.8,0.35), col) * (0.5 + 1.2*col);
        c += col * vec3(0.5,0.18,0.08) * far;
        gl_FragColor = vec4(c, 1.);
      }`,
  });

  // ---------------- points (particles) ----------------
  const PV = `attribute float size; attribute vec4 col; attribute float shape; uniform float uScale; varying vec4 vC; varying float vS;
    void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = max(1., size*uScale/-mv.z); vC=col; vS=shape; }`;
  const PF = `varying vec4 vC; varying float vS;
    void main(){ vec2 d = gl_PointCoord-0.5; float a = vC.a;
      if (vS > 0.5) { float r = length(d)*2.; if (r > 1.) discard; if (vS > 1.5) a *= 1.; else a *= (1.-r)*(1.-r); }
      gl_FragColor = vec4(vC.rgb, a); }`;
  function makePoints(add) {
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(MAXP * 3), col = new Float32Array(MAXP * 4), size = new Float32Array(MAXP), shape = new Float32Array(MAXP);
    const at = (a, n) => { const b = new T.BufferAttribute(a, n); b.setUsage(T.DynamicDrawUsage); return b; };
    geo.setAttribute('position', at(pos, 3)); geo.setAttribute('col', at(col, 4)); geo.setAttribute('size', at(size, 1)); geo.setAttribute('shape', at(shape, 1));
    const mat = new T.ShaderMaterial({ uniforms: { uScale: { value: 600 } }, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = add ? 10 : 9;
    return { pts, geo, mat, pos, col, size, shape, n: 0, add };
  }
  function emit(Pc, x, y, z, s, c, a, k, shape) {
    if (Pc.n >= MAXP) return;
    const i = Pc.n++;
    Pc.pos[i * 3] = x; Pc.pos[i * 3 + 1] = y; Pc.pos[i * 3 + 2] = z;
    const kk = Pc.add ? k * GL : k;
    Pc.col[i * 4] = c.r * kk; Pc.col[i * 4 + 1] = c.g * kk; Pc.col[i * 4 + 2] = c.b * kk; Pc.col[i * 4 + 3] = a;
    Pc.size[i] = s; Pc.shape[i] = shape || 0;
  }
  function flushPoints(Pc) {
    const g = Pc.geo;
    if (Pc.n) for (const k of ['position', 'col', 'size', 'shape']) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, Pc.n * a.itemSize); a.needsUpdate = true; } // only the ones in use go to the graphics card
    g.setDrawRange(0, Pc.n);
  }

  function emitParticle(p, dyn) {
    const k = p.life / p.max, X = p.x, Y = p.z, Z = wz(p.y) + 3;
    switch (p.type) {
      case 'spark': {
        if (fxSprite('fx_spark', X, Y, Z + 2, 14 + (1 - k) * 26, Math.min(1, k * 1.6), p.r)) {
          if (k > 0.5) dyn.push({ x: X, y: Y, z: Z + 30, c: C(p.c), i: 2.2 * k, r: 160, pri: 2 });
          if (k > 0.55) fxSprite('fx_burst', X, Y, Z + 2.5, 10 + (1 - k) * 22, k * 0.7, -p.r, true, C(p.c));
          break;
        }
        const r = 4 + (1 - k) * 12, c = k > 0.5 ? C('#ffffff') : C(p.c);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + p.r, L = i % 2 ? r * 0.6 : r;
          for (let j = L * 0.4; j < L; j += 1.6) emit(PA, X + Math.cos(a) * j, Y - Math.sin(a) * j, Z, 2.2, c, 1, 2.2);
        }
        if (k > 0.6) { emit(PA, X, Y, Z + 0.5, 12, C('#ffffff'), 1, 2, 1); emit(PA, X, Y, Z + 0.6, 6, C(p.c), 1, 3, 0); }
        if (k > 0.5) dyn.push({ x: X, y: Y, z: Z + 30, c: C(p.c), i: 2.2 * k, r: 160, pri: 2 });
        break;
      }
      case 'dust': emit(PN, X - (1 - k) * 3, Y + 3 + (1 - k) * 4, Z, 8 + (1 - k) * 12, C('#e6d2e6'), k * 0.55, 1, 1); break;
      case 'fire': {
        const c = k > 0.7 ? '#fff3a0' : k > 0.4 ? '#ffb020' : '#e2283c';
        emit(PA, X, Y, Z, Math.max(2, 10 * k), C(c), 1, 2.5, 0);
        emit(PA, X, Y, Z, 16 * k, C('#ff6020'), 0.35, 1.2, 1);
        if (p.t % 4 === 0) dyn.push({ x: X, y: Y + 10, z: Z + 25, c: C('#ff7020'), i: 1.3 * k, r: 150, pri: 1.5 });
        break;
      }
      case 'zap': {
        const c = k > 0.5 ? C('#ffffff') : C('#fff27a');
        let px = X, py = Y + 12;
        for (let i = 0; i < 6; i++) { const nx = px + G.rnd(-3, 3), ny = py - 4; for (let s = 0; s <= 1; s += 0.25) emit(PA, G.lerp(px, nx, s), G.lerp(py, ny, s), Z, 1.8, c, 1, 2.6); px = nx; py = ny; }
        dyn.push({ x: X, y: Y + 10, z: Z + 30, c: C('#fff27a'), i: 2 * k, r: 170, pri: 1.8 });
        break;
      }
      case 'boom': {
        if (fxSprite('fx_boom', X, Y + 6, Z + 2, 26 + (1 - k) * 40, Math.min(1, k * 1.8), 0)) {
          if (k < 0.7) fxSprite('fx_dust', X + 4, Y + 10 + (1 - k) * 12, Z + 1, 20 + (1 - k) * 36, k * 0.8, 0, false);
          dyn.push({ x: X, y: Y, z: Z + 40, c: C('#ff9040'), i: 4 * k, r: 300, pri: 3 });
          break;
        }
        const r = 6 + (1 - k) * 22, rr2 = r * (k > 0.3 ? 1 : k * 3);
        const c = k > 0.6 ? '#ffffff' : k > 0.35 ? '#ffd040' : '#ff5030';
        emit(PA, X, Y, Z, rr2 * 2.4, C(c), 1, 2.4, 1);
        emit(PA, X, Y, Z, rr2 * 1.4, C(c), 1, 2.4, 2);
        if (k < 0.6) emit(PN, X + 3, Y + 4, Z + 1, r * 1.4, C('#3a1a2a'), 0.7 * k / 0.6, 1, 1);
        dyn.push({ x: X, y: Y, z: Z + 40, c: C('#ff9040'), i: 4 * k, r: 300, pri: 3 });
        break;
      }
      case 'ring': {
        const c = C(p.c), n = Math.max(24, Math.round(p.r * 1.2));
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; emit(PA, X + Math.cos(a) * p.r, Y + 1, wz(p.y) + Math.sin(a) * p.r * 0.8, 2.6, c, k, 2.2); }
        break;
      }
      case 'anim': {
        const f = p.cell();
        pxSprite(f, X, Y, Z, p.face, p.ax, p.ay, p.front);
        if (p.lc) dyn.push({ x: X, y: Y + 30, z: Z + 70, c: C(p.lc), i: p.li * 0.45 * Math.min(1, k * 1.5), r: 160 + p.li * 50, pri: 2 });
        break;
      }
      case 'debris': emit(PN, X, Y + 1, Z, 2.6, C(p.c), 1, 1, 0); break;
      case 'pixel': case 'drop': emit(PA, X, Y + 1, Z, 2.2, C(p.c), 1, 2, 0); break;
    }
  }

  // ---------------- entity views ----------------
  const PLANE = new T.PlaneGeometry(1, 1);
  const BLOB_TEX = tex(canvas(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), { linear: true });
  BLOB_TEX.minFilter = BLOB_TEX.magFilter = T.LinearFilter;
  const BLOB_MAT = new T.MeshBasicMaterial({ color: C('#10061a'), alphaMap: BLOB_TEX, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const BLOB_GEO = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const EMPTY = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); EMPTY.needsUpdate = true;

  function blob() { const b = new T.Mesh(BLOB_GEO, BLOB_MAT); b.renderOrder = 1; entGroup.add(b); return b; }

  // "sharp bilinear" sampling: every texel stays a solid square, only the 1-px seam between texels is filtered. Keeps the
  // pixel size uniform even where perspective makes the sprite 1.8 or 2.3 screen px per texel (plain nearest would
  // alternate 1- and 2-px columns, plain linear would blur).
  function sharpPixels(mat) {
    const SNIP = `vec2 tsz = vec2(textureSize(map, 0)); vec2 tp = vMapUv * tsz; vec2 fw = fwidth(tp); vec2 sUv = vMapUv;
      if (max(fw.x, fw.y) < 1.0) { vec2 seam = floor(tp + 0.5); tp = seam + clamp((tp - seam) / max(fw, vec2(1e-4)), -0.5, 0.5); sUv = tp / tsz; }`;
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <map_fragment>', `#ifdef USE_MAP\n ${SNIP}\n vec4 sampledDiffuseColor = texture2D(map, sUv, -0.5); diffuseColor *= sampledDiffuseColor;\n #endif`)
        .replace('#include <emissivemap_fragment>', '#ifdef USE_EMISSIVEMAP\n totalEmissiveRadiance *= texture2D(emissiveMap, sUv, -0.5).rgb;\n #endif');
    };
    mat.customProgramCacheKey = () => 'sharp-px';
  }

  // Pixel-perfect billboards. The 3D position only decides where the anchor (the feet) lands and what hides the sprite;
  // the sprite itself is drawn flat on the screen grid at a whole number of screen pixels per texel (GRID.uS), the same at
  // every depth, so a texel is always an exact N x N square and colours never mix. Light is sampled at one point per sprite
  // for the same reason. Alpha is written as -8 to tell the final pass "sprite here, do not filter".
  // The mirrored camera of the wet floor sits below ground and keeps the ordinary 3D transform.
  const GRID = { uRes: { value: new T.Vector2(960, 540) }, uS: { value: 2 } };
  function gridSprite(mat) {
    sharpPixels(mat);
    const u = { uAnchor: { value: new T.Vector3() }, uBox: { value: new T.Vector4() }, uDepthZ: { value: 0 } };
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => {
      prev(sh);
      Object.assign(sh.uniforms, u, { uGridRes: GRID.uRes, uGridS: GRID.uS });
      sh.vertexShader = 'uniform vec3 uAnchor; uniform vec4 uBox; uniform float uDepthZ, uGridS; uniform vec2 uGridRes;\n' + sh.vertexShader
        .replace('#include <project_vertex>', `#include <project_vertex>
          if (cameraPosition.y > 0.) {
            vec2 corner = uBox.xy + position.xy * uBox.zw;
            vec4 ac = projectionMatrix * viewMatrix * vec4(uAnchor, 1.);
            vec4 dc = projectionMatrix * viewMatrix * vec4(uAnchor.x, uAnchor.y + corner.y, uDepthZ, 1.);
            vec2 sp = floor((ac.xy / ac.w * 0.5 + 0.5) * uGridRes + 0.513) + corner * uGridS;
            gl_Position = vec4(sp / uGridRes * 2. - 1., dc.z / dc.w, 1.);
          }`)
        .replace('vViewPosition = - mvPosition.xyz;', 'vViewPosition = -(viewMatrix * vec4(uAnchor + vec3(0., 30., 0.), 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = KEEP_ALPHA;')
        .replace('KEEP_ALPHA', mat.transparent ? 'gl_FragColor.a' : '-8.');
    };
    mat.customProgramCacheKey = () => 'grid-px' + mat.transparent;
    return u;
  }
  // Place a sprite: anchor = ground column of its owner, (ox, oy) = anchor inside the frame, row = floor row for depth.
  // Parts drawn below the ground line are depth-tested as if they stood nearer, so the floor does not cut them.
  function placeSprite(mesh, u, x, y, z, w, h, ox, oy, face, front) {
    const cx = (w / 2 - ox) * face, cy = oy - h / 2, under = Math.max(0, h - oy - y);
    mesh.scale.set(w * face, h, 1);
    mesh.position.set(x + cx, y + cy, z + front);
    u.uAnchor.value.set(x, y, z); u.uBox.value.set(cx, cy, w * face, h);
    u.uDepthZ.value = z + front + under * DZ * 1.6;
  }

  // pixel-art effect sprites (ranger sheets): crisp cutouts, unlit, bright enough to bloom
  const PX = { pool: [], n: 0 };
  function pxSprite(f, x, y, z, face, ax, ay, front) {
    let m = PX.pool[PX.n];
    if (!m) {
      if (PX.n >= 64) return;
      m = new T.Mesh(PLANE, new T.MeshBasicMaterial({ map: EMPTY, alphaTest: 0.5, side: T.DoubleSide, color: C('#ffffff').clone().multiplyScalar(1.1) }));
      m.grid = gridSprite(m.material); m.frustumCulled = false; scene.add(m); PX.pool.push(m);
    }
    PX.n++;
    m.visible = true; m.material.map = tex(f.c);
    placeSprite(m, m.grid, x, y, z, f.w, f.h, f.ox + ax, f.oy + ay, face, front);
  }

  class FighterView {
    constructor() {
      this.mat = new T.MeshLambertMaterial({ map: EMPTY, emissiveMap: EMPTY, emissive: C('#9a9a9a'), alphaTest: 0.5, side: T.DoubleSide });
      this.grid = gridSprite(this.mat);
      this.mesh = new T.Mesh(PLANE, this.mat); this.mesh.castShadow = true;
      this.fmat = new T.MeshBasicMaterial({ map: EMPTY, transparent: true, forceSinglePass: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, color: C('#ffffff').clone().multiplyScalar(1.4) });
      this.fgrid = gridSprite(this.fmat);
      this.fmesh = new T.Mesh(PLANE, this.fmat); this.mesh.frustumCulled = this.fmesh.frustumCulled = false; this.fmesh.renderOrder = 5;
      this.blob = blob();
      entGroup.add(this.mesh); entGroup.add(this.fmesh);
      if (R.hooks.fighterMat) R.hooks.fighterMat(this.mat, this);
    }
    update(e) {
      const fr = e.def.frames[e.pose];
      const hidden = (e.inv > 0 && e.state !== 'attack' && e.state !== 'morph' && (G.frame >> 2) % 2 === 0) || (e.state === 'dying' && !e.def.anims.death && (G.frame >> 1) % 2 === 0) || !fr;
      const k = Math.max(0.4, 1 - e.z / 140), w = (e.state === 'down' ? 26 : 13) * e.def.build.s * k;
      this.blob.position.set(e.x, 0.4, wz(e.y)); this.blob.scale.set(w, 1, w * 0.62);
      this.mesh.visible = !hidden;
      if (hidden) { this.fmesh.visible = false; return; }
      let x = e.x; if (e.hitstop > 0 && e.flash > 0) x += (G.frame % 2 ? 1 : -1);
      const t = tex(fr.c);
      if (this.mat.map !== t) { this.mat.map = t; this.mat.emissiveMap = t; }
      const f = e.facing < 0 ? -1 : 1;
      const zz = wz(e.y) + 1 + (e.uid % 7) * 0.18;
      placeSprite(this.mesh, this.grid, x, e.z, zz, fr.w, fr.h, fr.ox, fr.oy, f, 0);
      if (R.hooks.fighterUpdate) R.hooks.fighterUpdate(this, e, fr, f);
      const glow = Math.max(e.tint || 0, e.flash > 2 ? 0.65 : 0);
      this.fmesh.visible = glow > 0;
      if (glow > 0) {
        const ft = tex(fr.f);
        if (this.fmat.map !== ft) this.fmat.map = ft;
        this.fmat.opacity = glow;
        placeSprite(this.fmesh, this.fgrid, x, e.z, zz, fr.w, fr.h, fr.ox, fr.oy, f, 0.3);
      }
    }
    dispose() { entGroup.remove(this.mesh, this.fmesh, this.blob); this.mat.dispose(); this.fmat.dispose(); }
  }

  class ItemView {
    constructor(it) {
      const ac = ART({ food: 'health', core: 'energy', coin: 'coin' }[it.type]);
      const c = ac || G.ITEM_ART[it.type];
      this.w = c.width * 1.6; this.h = c.height * 1.6;
      if (ac) { this.h = it.type === 'coin' ? 13 : 16; this.w = this.h * c.width / c.height; }
      this.mat = new T.MeshBasicMaterial({ map: tex(c), alphaTest: 0.5, side: T.DoubleSide, color: C('#ffffff').clone().multiplyScalar(1.35) });
      this.mesh = new T.Mesh(PLANE, this.mat); this.mesh.castShadow = true;
      this.blob = blob();
      entGroup.add(this.mesh);
      this.lc = C(it.type === 'food' ? '#ff6080' : it.type === 'core' ? '#60c0ff' : '#ffd040');
    }
    update(it, dyn) {
      const bob = it.z === 0 ? Math.sin(it.t * 0.12) * 2 + 3 : 0;
      const spin = it.type === 'food' ? 1 : Math.cos(it.t * 0.08);
      this.mesh.scale.set(this.w * (Math.abs(spin) < 0.15 ? 0.15 * Math.sign(spin || 1) : spin), this.h, 1);
      this.mesh.position.set(it.x, it.z + bob + this.h / 2, wz(it.y) + 1);
      this.blob.position.set(it.x, 0.4, wz(it.y)); this.blob.scale.set(7, 1, 4.5);
      dyn.push({ x: it.x, y: 14, z: wz(it.y) + 16, c: this.lc, i: 0.7, r: 80, pri: 0.5 });
    }
    dispose() { entGroup.remove(this.mesh, this.blob); this.mat.dispose(); }
  }

  class PropView {
    constructor(p) {
      const ac = ART(p.type === 'crate' ? 'crate' : 'barrel');
      if (ac) {
        const h = p.type === 'crate' ? 32 : 30, w = h * ac.width / ac.height;
        this.mat = new T.MeshLambertMaterial({ map: tex(ac), emissiveMap: tex(ac), emissive: C('#666666'), alphaTest: 0.5, side: T.DoubleSide });
        this.mesh = new T.Mesh(new T.PlaneGeometry(w, h), this.mat); this.oy = h / 2; this.art = true;
        this.mesh.castShadow = true; this.blob = blob(); entGroup.add(this.mesh);
        return;
      }
      const c = G.PROP_ART[p.type], t = tex(c);
      this.mat = new T.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: C('#ffffff'), emissiveIntensity: 0 });
      if (p.type === 'crate') this.mesh = new T.Mesh(new T.BoxGeometry(30, 30, 28), this.mat), this.oy = 15;
      else {
        this.mesh = new T.Mesh(new T.CylinderGeometry(11, 11, 24, 16), [this.mat, std('#b8bed0', { roughness: 0.4, metalness: 0.5 }), std('#902030')]);
        this.oy = 12;
      }
      this.mesh.castShadow = this.mesh.receiveShadow = true;
      this.blob = blob();
      entGroup.add(this.mesh);
    }
    update(p) {
      const j = p.shk ? (p.shk % 2 ? 1 : -1) : 0;
      this.mesh.position.set(p.x + j, this.oy, wz(p.y) - 6);
      if (this.art) { this.mat.emissive.setScalar(p.flash > 3 ? 1.6 : 0.4); }
      else { this.mesh.rotation.y = p.type === 'crate' ? 0.12 : 0; this.mat.emissiveIntensity = p.flash > 3 ? 0.6 : 0; }
      this.blob.position.set(p.x, 0.4, wz(p.y) - 6); this.blob.scale.set(20, 1, 16);
    }
    dispose() { entGroup.remove(this.mesh, this.blob); this.mat.dispose(); if (!this.art || this.mesh.geometry !== PLANE) this.mesh.geometry.dispose(); }
  }

  class ProjView {
    constructor() { this.blob = blob(); }
    update(p, dyn) {
      const f = p.cell(), z = wz(p.y) + 2, r = p.held ? 0.01 : p.type === 'axe' ? 6 : 12;
      pxSprite(f, p.x, p.z, z, p.facing, 0, 0, p.held ? 1 : 0);
      this.blob.position.set(p.x, 0.4, wz(p.y)); this.blob.scale.set(r, 1, r * 0.62);
      if (p.type === 'fireball') dyn.push({ x: p.x, y: p.z + 8, z: z + 16, c: C('#ff8030'), i: 1.8, r: 190, pri: 2.2 });
    }
    dispose() { entGroup.remove(this.blob); }
  }

  // ---------------- painted hit effects (billboards from items_fx.png) ----------------
  const FX = { pool: [], n: 0 };
  function buildFx() {
    if (!ART('fx_spark')) return;
    for (let i = 0; i < 48; i++) {
      const m = new T.Mesh(PLANE, new T.MeshBasicMaterial({ map: EMPTY, transparent: true, forceSinglePass: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
      m.renderOrder = 6; m.visible = false; m.frustumCulled = false; scene.add(m); FX.pool.push(m);
    }
  }
  function fxSprite(name, x, y, z, size, alpha, rot, add = true, tint = null) {
    const c = ART(name);
    if (!c || FX.n >= FX.pool.length) return false;
    const m = FX.pool[FX.n++], mat = m.material;
    const t = tex(c);
    if (mat.map !== t) { mat.map = t; mat.needsUpdate = true; }
    const blend = add ? T.AdditiveBlending : T.NormalBlending;
    if (mat.blending !== blend) { mat.blending = blend; mat.needsUpdate = true; }
    mat.opacity = alpha;
    mat.color.copy(tint || C('#ffffff')); if (add) mat.color.multiplyScalar(1.6);
    m.visible = true; m.position.set(x, y, z); m.rotation.set(0, 0, rot || 0);
    m.scale.set(size * c.width / c.height, size, 1);
    return true;
  }

  function view(obj, Cls) {
    let v = views.get(obj);
    if (!v) { v = new Cls(obj); views.set(obj, v); }
    v.stamp = stamp;
    return v;
  }

  // ---------------- post: tilt-shift + vignette + grade ----------------
  const FINAL_SHADER = {
    uniforms: { tDiffuse: { value: null }, tBloom: { value: null }, uRes: { value: new T.Vector2(960, 540) }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse, tBloom; uniform vec2 uRes; uniform float uT; varying vec2 vUv;
      void main(){
        vec2 uv = vUv; vec2 px = 1.0/uRes;
        float b = smoothstep(0.62, 1.0, uv.y) * 2.0 * (uRes.y/540.);
        vec4 src = texture2D(tDiffuse, uv); vec3 c = src.rgb;
        bool sprite = src.a < -0.5; // pixel-art characters: graded with the scene, never filtered
        if (sprite) c = max(c - texture2D(tBloom, uv).rgb, 0.); // take the glow that spilled over it back out
        else if (b > 0.05) {
          vec3 acc = c; float n = 1.;
          for (int i = 0; i < 12; i++) { float a = float(i)*2.39996; float r = sqrt(float(i)+0.5)/3.5*b; acc += texture2D(tDiffuse, uv + vec2(cos(a),sin(a))*r*px).rgb; n += 1.; }
          c = acc/n;
        }
        else {
          // gentle unsharp mask on the in-focus band keeps pixel edges crisp after bloom
          vec3 nb = texture2D(tDiffuse, uv + vec2(px.x,0.)).rgb + texture2D(tDiffuse, uv - vec2(px.x,0.)).rgb
                  + texture2D(tDiffuse, uv + vec2(0.,px.y)).rgb + texture2D(tDiffuse, uv - vec2(0.,px.y)).rgb;
          c = max(c + (c - nb*0.25) * 0.45, 0.);
        }
        vec2 q = uv - 0.5;
        float ca = dot(q,q)*1.2;
        if (!sprite) {
          c.r = mix(c.r, texture2D(tDiffuse, uv + q*px*ca*6.).r, 0.6);
          c.b = mix(c.b, texture2D(tDiffuse, uv - q*px*ca*6.).b, 0.6);
        }
        // colour grade (linear HDR in): split-tone dusk look -- violet shadows, peach highlights, mild S-curve
        float l = dot(c, vec3(0.2126,0.7152,0.0722));
        vec3 sh = vec3(0.55,0.42,1.0), hi = vec3(1.08,0.95,0.82);
        float w = smoothstep(0.0, 0.6, l);
        c *= mix(sh, hi, w) * 0.35 + 0.65;
        c += vec3(0.012,0.004,0.03) * (1.0 - w);           // lifted, coloured blacks
        c = mix(vec3(l), c, 1.16);                          // saturation
        c = c / (1.0 + c * 0.04);
        c *= 1.0 - smoothstep(0.35, 0.95, length(q*vec2(1.0,1.15)))*0.55;
        // fine film grain, animated, kept below one 8-bit step in the brights
        float gr = fract(sin(dot(floor(uv*uRes) + fract(uT*0.37)*91.7, vec2(12.9898,78.233))) * 43758.5453) - 0.5;
        if (!sprite) c += gr * 0.018 * (1.0 - smoothstep(0.2, 1.0, l));
        gl_FragColor = vec4(c, 1.);
      }`,
  };

  // ---------------- shared toolkit handed to the visual modules ----------------
  function makeLib() {
    const L3 = G.Stage.L3;
    return {
      T, R, C, tex, canvas, std, box, glowMat, artSprite, artGlow, ART, ARTBG, ARTTEX, scaleUV, rr,
      GL, DZ, FT, FOV, ASPECT, wz, BLOB_TEX, PLANE, emit, PA: () => PA, PN: () => PN,
      scene, camera, renderer, stageGroup, entGroup, stat, LAYER_BG: 1,
      A: L3.SEC_A, B: L3.SEC_B, L3, DBG,
      title: () => !!(R.req && R.req.title && BG && BG.has[3]),
    };
  }

  // The stage is made of hundreds of small boxes, and every one costs a draw in the picture, in the shadows and in the
  // mirror. The plain ones (one colour, no picture, never moving) are joined in a few pieces, by kind of surface and by
  // stretch of the street (what is out of sight is still skipped); the colour goes into the vertices.
  function joinStage() {
    if (DBG.nojoin) return;
    const moving = new Set(stat.beacons.map((b) => b.m)), bins = new Map(), gone = [], STRETCH = 480;
    const plain = (m) => /^Mesh(Standard|Lambert|Basic)Material$/.test(m.type) && !m.transparent && !m.alphaTest && !m.map && !m.emissiveMap && !m.alphaMap && !m.normalMap && !m.roughnessMap
      && !m.vertexColors && m.depthWrite && m.depthTest && !m.polygonOffset && !(m.emissive && m.emissive.getHex()) && !Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') && !Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey');
    stageGroup.updateMatrixWorld(true);
    stageGroup.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isReflector || moving.has(o) || !o.visible || o.renderOrder || o.layers.mask !== 1 || o.children.length || !o.geometry.attributes.normal || Object.prototype.hasOwnProperty.call(o, 'onBeforeRender')) return;
      const many = Array.isArray(o.material), M = [].concat(o.material), g = o.geometry, idx = g.index, all = idx ? idx.count : g.attributes.position.count;
      if (!M.some(plain)) return;
      const groups = many ? g.groups : [{ start: 0, count: all, materialIndex: 0 }], c = new T.Vector3().setFromMatrixPosition(o.matrixWorld), left = [];
      const nm = new T.Matrix3().getNormalMatrix(o.matrixWorld), v = new T.Vector3(), flip = o.matrixWorld.determinant() < 0;
      for (const G0 of groups) {
        const m = M[G0.materialIndex];
        if (!plain(m) || flip) { left.push(G0); continue; }
        const key = [m.type, m.roughness, m.metalness, m.side, m.fog, m.flatShading, m.toneMapped, o.castShadow, o.receiveShadow, Math.floor(c.x / STRETCH)].join('|');
        let b = bins.get(key);
        if (!b) bins.set(key, b = { m, cast: o.castShadow, recv: o.receiveShadow, pos: [], nor: [], col: [] });
        for (let i = G0.start; i < Math.min(all, G0.start + G0.count); i++) {
          const k = idx ? idx.getX(i) : i;
          v.fromBufferAttribute(g.attributes.position, k).applyMatrix4(o.matrixWorld); b.pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(g.attributes.normal, k).applyMatrix3(nm).normalize(); b.nor.push(v.x, v.y, v.z);
          b.col.push(m.color.r, m.color.g, m.color.b);
        }
      }
      if (!left.length) gone.push(o);
      else if (many) { // the sides with a picture stay: one mesh with only those
        const keep = [], used = [];
        for (const G0 of left) { const s = keep.length; for (let i = G0.start; i < Math.min(all, G0.start + G0.count); i++) keep.push(idx ? idx.getX(i) : i); used.push([s, keep.length - s, M[G0.materialIndex]]); }
        const ng = g.clone(); ng.clearGroups(); ng.setIndex(keep);
        if (used.every((u) => u[2] === used[0][2])) o.material = used[0][2]; else { o.material = used.map((u) => u[2]); used.forEach((u, i) => ng.addGroup(u[0], u[1], i)); }
        o.geometry = ng;
      }
    });
    for (const o of gone) o.parent.remove(o);
    for (const b of bins.values()) {
      const g = new T.BufferGeometry(), m = b.m.clone();
      for (const [n, a] of [['position', b.pos], ['normal', b.nor], ['color', b.col]]) g.setAttribute(n, new T.Float32BufferAttribute(a, 3));
      m.color.set('#ffffff'); m.vertexColors = true;
      const o = new T.Mesh(g, m); o.castShadow = b.cast; o.receiveShadow = b.recv; stageGroup.add(o);
    }
    stageGroup.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; for (const m of [].concat(o.material || [])) m.forceSinglePass = true; }); // nothing of the stage changes its place
  }

  // ---------------- per-frame ----------------
  let turn = 0;
  function updateStage(t, camX, dyn) {
    SEA_MAT.uniforms.uT.value = t / 60;
    SEA_MAT.uniforms.uSun.value = camX + 380;
    SKY_MAT.uniforms.uT.value = t / 60; SKY_MAT.uniforms.uSun.value = camX * 0.85 + 520;
    for (const s of stat.signs) {
      const on = !s.flick || ((t / 6 + s.seed) | 0) % 37 > 2;
      const k = on ? s.base * (0.92 + 0.08 * Math.sin(t * 0.1 + s.seed)) : 0.25;
      s.mat.color.setScalar(k); s.halo.visible = on; s.L.on = on;
    }
    for (const b of stat.beacons) b.m.visible = Math.sin(t * 0.06 + b.ph) > 0.3;
    if (stat.screen && Math.abs(stat.screen.x - (camX + 240)) < 700) {
      const sc = stat.screen, x = sc.c.getContext('2d'), w = sc.c.width, h = sc.c.height;
      const alert = G.scene && G.scene.bossActive;
      x.fillStyle = alert ? (((t / 15) | 0) % 2 ? '#3a0818' : '#200410') : '#101c3a'; x.fillRect(0, 0, w, h);
      for (let yy = 0; yy < h; yy += 3) { x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(0, yy, w, 1); }
      const msg = alert ? 'ALERTA! FENDA ABERTA! ALERTA! FENDA ABERTA! ' : 'NEON HARBOR PLAZA  *  POWER RANGERS PROTEGEM A CIDADE  *  ';
      const tw = G.textW(msg, 2), off = (t * 0.8) % (tw + 12);
      G.text(x, msg, w - off, 34, { c: alert ? '#ff4060' : '#60e0ff', s: 2 });
      G.text(x, msg, w - off + tw + 12, 34, { c: alert ? '#ff4060' : '#60e0ff', s: 2 });
      sc.t.needsUpdate = true;
      sc.light.c = alert ? C('#ff3050') : C('#60c0ff');
    }
    for (const f of stat.fountains) {
      if (Math.abs(f.x - camX - 240) > 700) continue;
      for (let i = 0; i < 28; i++) {
        const p = ((t * 0.8 + i * 9) % 30) / 30, a = i * 2.4;
        const r = p * 22;
        const h = 58 - p * p * 46 + Math.sin(p * Math.PI) * 14;
        emit(PA, f.x + Math.cos(a) * r, h, f.z + Math.sin(a) * r * 0.8, 2.2, C(i % 3 ? '#8ad8ff' : '#e8f8ff'), 1, 1.6, 0);
      }
    }
    for (const m of stat.motes) {
      const X = camX + ((m.x - camX * 0.15) % 900 + 900) % 900 - 210;
      emit(PA, X + Math.sin(t * 0.01 + m.ph) * 20, m.y + Math.sin(t * 0.017 + m.ph) * 12, m.z, 1.6, C(m.c), 0.6 + 0.4 * Math.sin(t * 0.05 + m.ph), 1.6, 1);
    }
  }

  function assignLights(camX, dyn) {
    const cx = camX + 240;
    const cand = [];
    for (const L of stat.lights) { if (L.on === false) continue; const d = Math.abs(L.x - cx); if (d < 520) cand.push({ L, s: 1 - d / 900 }); }
    for (const L of dyn) cand.push({ L, s: L.pri + 1 });
    cand.sort((a, b) => b.s - a.s);
    for (let i = 0; i < NL; i++) {
      const l = LIGHTS[i], c = cand[i];
      if (!c) { l.intensity = 0; continue; }
      l.position.set(c.L.x, c.L.y, c.L.z);
      l.color.copy(c.L.c);
      l.intensity = c.L.i * 380;
      l.distance = c.L.r || 240;
    }
  }

  R.frame = (req) => {
    if (!R.ok) return;
    R.busy = !!req;
    if (!req) { if (cv.style.visibility !== 'hidden') cv.style.visibility = 'hidden'; return; }
    if (cv.style.visibility !== 'visible') cv.style.visibility = 'visible';
    const t = req.t || 0, camX = req.camX || 0, gs = req.game;
    stamp++;
    PA.n = 0; PN.n = 0;
    FX.n = 0; PX.n = 0;
    const dyn = [];
    const cx = camX + 240;
    R.prep(req);
    sun.position.set(cx - 420, 700, 640); sun.target.position.set(cx, 0, 60); sun.target.updateMatrixWorld();
    rim.position.set(cx + 500, 300, -900); rim.target.position.set(cx, 0, 100); rim.target.updateMatrixWorld();
    updateStage(t, camX, dyn);
    for (const m of R.modules) if (!m.off && m.update) { try { m.update(lib, t, camX, dyn, req); } catch (e) { console.error(m.name, e); m.off = true; G.errors && G.errors.push(m.name + ': ' + String(e).slice(0, 200)); } }
    updateBackdrop(camX, !!req.title && !!BG && BG.has[3]);
    stageGroup.visible = !(req.title && BG && BG.has[3]);
    entGroup.visible = !!gs;
    if (gs) {
      for (const p of gs.props) view(p, PropView).update(p, dyn);
      for (const it of gs.items) view(it, ItemView).update(it, dyn);
      for (const p of gs.players) if (!p.out) view(p, FighterView).update(p, dyn);
      for (const e of gs.enemies) view(e, FighterView).update(e, dyn);
      for (const pr of gs.projectiles) view(pr, ProjView).update(pr, dyn);
      for (const p of gs.particles) emitParticle(p, dyn);
      if (gs.cutIn) { const p = gs.cutIn.p; dyn.push({ x: p.x, y: 70, z: wz(p.y) + 80, c: C(p.def.glowColor), i: 0.9, r: 320, pri: 4 }); }
      if (gs.boss && gs.boss.rage && gs.boss.state !== 'dying') dyn.push({ x: gs.boss.x, y: 70, z: wz(gs.boss.y) + 50, c: C('#ff2030'), i: 1.4 + Math.sin(t * 0.15) * 0.6, r: 340, pri: 1.2 });
      if (gs.flashT > 0) dyn.push({ x: cx, y: 120, z: 160, c: C(gs.flashC), i: gs.flashT / 3, r: 900, pri: 5 });
      for (const [k, v] of views) if (v.stamp !== stamp) { v.dispose(); views.delete(k); }
    } else if (views.size) { for (const v of views.values()) v.dispose(); views.clear(); }
    for (let i = FX.n; i < FX.pool.length; i++) FX.pool[i].visible = false;
    for (let i = PX.n; i < PX.pool.length; i++) PX.pool[i].visible = false;
    flushPoints(PA); flushPoints(PN);
    assignLights(camX, dyn);
    finalPass.uniforms.uT.value = t;
    // the shadows and the mirror of the wet floor take turns: each one is drawn in every second frame
    turn++;
    if (R.mirror && sun.shadow.map && (turn < 4 || turn % (level ? 4 : 2) === 1)) R.mirror(); // (not before there is a first shadow map)
    renderer.shadowMap.needsUpdate = !(turn & 1) || turn < 4;
    if (DBG.nopost) renderer.render(scene, camera); else composer.render();
    if (DBG.info) {
      const out = [];
      for (const [k, v] of views) if (v.mesh && k.def) out.push([k.def.id, k.state, k.inv, k.pose, !!k.def.frames[k.pose], G.frame, v.mesh.visible, v.mesh.position.toArray().map(Math.round), v.mesh.scale.toArray().map(Math.round), !!(v.mat && v.mat.map && v.mat.map.image)].join(' '));
      document.body.setAttribute('data-info', out.join(' | ') + ' cam ' + camera.position.toArray().map(Math.round) + ' pitch ' + camPitch.toFixed(3));
    }
  };

  R.prep = (req) => {
    const cx = (req.camX || 0) + 240;
    camera.position.set(cx + (req.shake ? req.shake[0] : 0), camOff.y + (req.shake ? req.shake[1] : 0), camOff.z);
    camera.rotation.set(-camPitch, 0, 0);
    camera.updateMatrixWorld();
  };
  R.project = (x, y, z) => {
    const v = new T.Vector3(x, z, wz(y)).project(camera);
    return { x: (v.x + 1) * G.W / 2, y: (1 - v.y) * G.H / 2 };
  };
  R.spriteScale = () => GRID.uS.value * G.H / GRID.uRes.value.y; // sprite size on screen, in 480x270 units
  R.wz = wz;
})();
