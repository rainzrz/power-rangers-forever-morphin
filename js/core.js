'use strict';
// Core namespace, constants and helpers
const G = {
  W: 480, H: 270,
  FLOOR_TOP: 172, FLOOR_BOT: 262,
  TICK: 1000 / 60,
  scenes: {}, scene: null, sceneName: '', frame: 0,
  debug: false,
};

G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
G.lerp = (a, b, t) => a + (b - a) * t;
G.rnd = (a, b) => a + Math.random() * (b - a);
G.rndi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
G.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
G.approach = (v, t, d) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));
G.sign = (v) => (v < 0 ? -1 : 1);
G.D2R = Math.PI / 180;

G.makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};

G.hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
G.rgbToHex = (r, g, b) =>
  '#' + [r, g, b].map((v) => G.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
// f < 1 darkens, f > 1 lightens (towards white), with slight hue shift for nicer pixel-art ramps
G.shade = (hex, f) => {
  const [r, g, b] = G.hexToRgb(hex);
  if (f <= 1) return G.rgbToHex(r * f * 0.95 + 4 * (1 - f), g * f * 0.92, b * f + 30 * (1 - f));
  const t = f - 1;
  return G.rgbToHex(r + (255 - r) * t, g + (255 - g) * t * 1.05, b + (255 - b) * t * 0.85);
};

G.setScene = (name, arg) => {
  if (G.scene && G.scene.exit) G.scene.exit();
  if (name !== 'game' && G.Audio && G.Audio.ambience) G.Audio.ambience(null);
  G.sceneName = name;
  G.scene = G.scenes[name];
  G.scene.enter && G.scene.enter(arg);
};

// Fade transitions
G.fade = { a: 0, dir: 0, cb: null, speed: 0.06 };
G.transition = (fn) => {
  if (G.fade.dir) return;
  G.fade.dir = 1;
  G.fade.cb = fn;
};
G.updateFade = () => {
  const f = G.fade;
  if (f.dir === 1) {
    f.a += f.speed;
    if (f.a >= 1) {
      f.a = 1;
      f.dir = -1;
      const cb = f.cb; f.cb = null;
      cb && cb();
    }
  } else if (f.dir === -1) {
    f.a -= f.speed;
    if (f.a <= 0) { f.a = 0; f.dir = 0; }
  }
};
