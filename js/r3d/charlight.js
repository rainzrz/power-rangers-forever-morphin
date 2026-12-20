'use strict';
// Character integration: neon rim light on the sprite silhouette. The rim is found in texture space (alpha of the
// neighbouring texel towards the light) and tinted by the two nearest scene lights, so a fighter walking past a pink
// sign gets a pink edge on that side. Models, animations and controls are untouched. Turn off with ?nocharlight=1.
(function () {
  const R = G.R3;
  if (!R || !R.use || !window.THREE) return;
  const T = THREE;
  let enabled = false, lights = null;
  const tmpA = new T.Color(), tmpB = new T.Color();
  const BASE_A = new T.Color('#ff4aa0'), BASE_B = new T.Color('#50c8ff');

  function patch(mat, view) {
    const u = {
      uTexel: { value: new T.Vector2(1 / 64, 1 / 64) }, uDir: { value: 1 },
      uRimA: { value: new T.Color(0, 0, 0) }, uRimB: { value: new T.Color(0, 0, 0) },
    };
    view.rim = u;
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      Object.assign(sh.uniforms, u);
      sh.fragmentShader = 'uniform vec2 uTexel; uniform float uDir; uniform vec3 uRimA, uRimB;\n' + sh.fragmentShader.replace('#include <aomap_fragment>',
        `#include <aomap_fragment>
         #ifdef USE_MAP
         {
           float aS = texture2D(map, vMapUv + vec2(uDir * uTexel.x, 0.)).a;
           float aO = texture2D(map, vMapUv - vec2(uDir * uTexel.x, 0.)).a;
           float aU = texture2D(map, vMapUv + vec2(0., uTexel.y)).a;
           float side = 1. - step(0.5, aS), other = 1. - step(0.5, aO), top = 1. - step(0.5, aU);
           totalEmissiveRadiance += (uRimA * max(side, top * 0.6) + uRimB * other * 0.7) * step(0.5, diffuseColor.a);
         }
         #endif`);
    };
    const key = mat.customProgramCacheKey;
    mat.customProgramCacheKey = () => key() + '+fighter-rim';
    mat.needsUpdate = true;
  }

  function update(view, e, fr, facing) {
    const u = view.rim;
    if (!u || e.def.ranger || e.def.sheet) return; // ranger and enemy sheets have their own drawn outline: the rim would paint over it
    const k = fr.c.width / fr.w; // texels per world unit
    const px = Math.max(1, Math.round(k * 0.7));
    u.uTexel.value.set(px / fr.c.width, px / fr.c.height);
    // two strongest nearby lights (static list from the stage + module lights)
    let a = null, b = null, sa = 0, sb = 0;
    for (const L of lights) {
      if (L.on === false) continue;
      const dx = L.x - e.x;
      if (dx > 260 || dx < -260) continue;
      const s = L.i * (1 - Math.abs(dx) / 260);
      if (s > sa) { b = a; sb = sa; a = L; sa = s; } else if (s > sb) { b = L; sb = s; }
    }
    const side = a ? Math.sign(a.x - e.x) || 1 : 1;
    u.uDir.value = side * facing;
    tmpA.copy(a ? a.c : BASE_A).multiplyScalar(0.25 + Math.min(1, sa) * 0.75);
    tmpB.copy(b ? b.c : BASE_B).multiplyScalar(0.15 + Math.min(1, sb) * 0.45);
    u.uRimA.value.copy(tmpA); u.uRimB.value.copy(tmpB);
  }

  R.use({
    name: 'charlight',
    build(L) { enabled = true; lights = L.stat.lights; },
  });
  R.hooks.fighterMat = (mat, view) => { if (!G.R3.DBG_noRim) patch(mat, view); };
  R.hooks.fighterUpdate = (view, e, fr, f) => { if (enabled) update(view, e, fr, f); };
})();
