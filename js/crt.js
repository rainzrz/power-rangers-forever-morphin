'use strict';
// CRT filter: every frame the layers of the screen (3D canvas, opening animation, 2D canvas, logo) are put together in one
// picture and drawn through the CRT shader (vendor/crt/CRTShader.js, MIT) on a canvas over everything. Strength and motion
// come from the options (G.Settings.crtPower / crtMove, 0..100). Without WebGL the old still overlay of main.js is used.
(function () {
  const R = G.CRT = { ok: false, on: false };
  let cv, gl, prog, tex, U = {}, scene, sx, W = 0, H = 0;
  const MAXW = 1600; // the picture is put together at most this wide (the canvas is scaled up by CSS): keeps 4K screens fast

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  R.init = () => {
    try {
      const wrap = document.getElementById('wrap');
      cv = document.createElement('canvas'); cv.id = 'crtgl';
      cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none';
      wrap.appendChild(cv);
      gl = cv.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false });
      if (!gl || !window.CRTShader) return;
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, CRTShader.vertexShader));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, CRTShader.fragmentShader));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      for (const n of ['tDiffuse', 'scanlineIntensity', 'scanlineCount', 'time', 'yOffset', 'brightness', 'contrast', 'saturation', 'bloomIntensity', 'bloomThreshold', 'rgbShift', 'adaptiveIntensity', 'vignetteStrength', 'curvature', 'flickerStrength', 'roll', 'wobble', 'grain']) U[n] = gl.getUniformLocation(prog, n);
      scene = document.createElement('canvas'); sx = scene.getContext('2d');
      R.ok = true;
    } catch (e) { console.error('CRT', e); R.ok = false; }
  };
  // w x h: real screen pixels of the game area
  R.resize = (w, h) => {
    if (!R.ok) return;
    const k = Math.min(1, MAXW / w);
    W = Math.round(w * k); H = Math.round(h * k);
    cv.width = W; cv.height = H; scene.width = W; scene.height = H;
    gl.viewport(0, 0, W, H);
  };
  R.show = (on) => { R.on = on && R.ok; if (cv) cv.style.display = R.on ? 'block' : 'none'; return R.on; };

  const shown = (el) => el && el.style.display !== 'none' && getComputedStyle(el).display !== 'none';
  // the layers, back to front, as the browser shows them
  function compose() {
    sx.fillStyle = '#000'; sx.fillRect(0, 0, W, H);
    sx.imageSmoothingEnabled = false;
    const glc = document.getElementById('gl'), intro = document.getElementById('intro'), game = document.getElementById('game'), logo = document.getElementById('logo');
    if (G.R3.ok && shown(glc)) { sx.imageSmoothingEnabled = W % glc.width > 0; sx.drawImage(glc, 0, 0, W, H); sx.imageSmoothingEnabled = false; } // (smaller 3D picture: main.js)
    if (shown(intro) && intro.complete && intro.naturalWidth) { sx.imageSmoothingEnabled = true; sx.drawImage(intro, 0, 0, W, H); sx.imageSmoothingEnabled = false; }
    sx.drawImage(game, 0, 0, W, H);
    if (shown(logo) && logo.complete && logo.naturalWidth) {
      const lw = parseFloat(logo.style.width) / 100 * W, lh = lw * logo.naturalHeight / logo.naturalWidth;
      sx.save(); sx.globalAlpha = parseFloat(logo.style.opacity || '1'); sx.imageSmoothingEnabled = true;
      sx.drawImage(logo, parseFloat(logo.style.left) / 100 * W, parseFloat(logo.style.top) / 100 * H, lw, lh);
      sx.restore();
    }
  }
  // called at the end of each render
  R.frame = () => {
    if (!R.on || !W) return;
    compose();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene); } catch (e) {
      // opened as a file (file://): pictures loaded from files cannot be read back, so no shader; the still overlay instead
      R.ok = false; G.showCrt(G.Settings.crt); return;
    }
    const p = G.Settings.crtPower / 100, m = G.Settings.crtMove / 100, t = performance.now() / 1000;
    const set = (n, v) => gl.uniform1f(U[n], v);
    gl.uniform1i(U.tDiffuse, 0);
    set('scanlineCount', G.H); // one dark line between two lines of game pixels
    set('scanlineIntensity', 0.08 + 0.5 * p);
    set('adaptiveIntensity', 0.4);
    set('curvature', 0.02 + 0.12 * p); // gentle: menus and HUD stay straight enough to read
    set('vignetteStrength', 0.15 + 0.45 * p);
    set('rgbShift', 0.2 + 2.2 * p);
    set('bloomIntensity', 0.1 + 0.4 * p);
    set('bloomThreshold', 0.5);
    set('brightness', 1.04 + 0.28 * p); // the dark lines take light away: give it back
    set('contrast', 1.03 + 0.06 * p);
    set('saturation', 1.05 + 0.1 * p);
    set('flickerStrength', 0.004 + 0.03 * m * p);
    set('time', t);
    set('yOffset', m * t * 0.0025); // the lines crawl down slowly
    set('roll', m);
    set('wobble', m * (0.4 + p));
    set('grain', 0.012 + 0.07 * m * p);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
})();
