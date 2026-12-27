// Atmosphere of a picture stage: weather and particles, lights in the dark, light shafts, fog, a colour grade,
// silhouettes passing in front (parallax) and lightning. One per phase, from its `amb` (js/story.js).
(() => {
  const A = G.Ambience = {};
  const rnd = (a, b) => a + Math.random() * (b - a);
  let lightCv = null;
  const lightCanvas = () => {
    if (!lightCv || lightCv.width !== G.W) lightCv = G.makeCanvas(G.W, G.H);
    return lightCv;
  };
  const rgba = (hex, a) => {
    let h = typeof hex === 'string' && hex[0] === '#' ? hex.slice(1) : 'ffffff';
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h.slice(0, 6), 16) || 0;
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
  };

  // kinds of particles: how they are born, move and are drawn (screen space; `d` = depth, how much the camera moves them)
  const KINDS = {
    rain: {
      born: (p, top) => { p.x = rnd(-20, G.W + 40); p.y = top ? rnd(-G.H, G.H) : rnd(-40, -5); p.d = rnd(0.6, 1.4); p.vx = -1.6 * p.d; p.vy = 7 * p.d; p.l = 6 + 6 * p.d; },
      move: (p) => { p.x += p.vx; p.y += p.vy; if (p.y > G.FLOOR_TOP + (p.d - 0.6) * 110 + 20) { p.splash = 6; return false; } return true; },
      draw: (ctx, p, S) => { ctx.strokeStyle = rgba(S.rainC || '#a8c0ff', 0.25 + 0.25 * p.d); ctx.lineWidth = p.d > 1 ? 1.2 : 0.8; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * p.l / p.vy, p.y - p.l); ctx.stroke(); },
    },
    snow: {
      born: (p, top) => { p.x = rnd(0, G.W); p.y = top ? rnd(0, G.H) : -4; p.d = rnd(0.5, 1.3); p.vy = 0.5 * p.d; p.ph = rnd(0, 6); },
      move: (p, t) => { p.y += p.vy; p.x += Math.sin(t * 0.03 + p.ph) * 0.4; return p.y < G.H; },
      draw: (ctx, p) => { ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.3 * p.d})`; ctx.fillRect(p.x, p.y, p.d > 1 ? 2 : 1, p.d > 1 ? 2 : 1); },
    },
    embers: {
      born: (p, top) => { p.x = rnd(0, G.W); p.y = top ? rnd(0, G.H) : G.H + 4; p.d = rnd(0.5, 1.4); p.vy = -rnd(0.3, 1) * p.d; p.ph = rnd(0, 6); p.life = rnd(160, 320); },
      move: (p, t) => { p.y += p.vy; p.x += Math.sin(t * 0.05 + p.ph) * 0.5; return --p.life > 0 && p.y > -4; },
      draw: (ctx, p, S, t) => {
        const f = 0.6 + 0.4 * Math.sin(t * 0.2 + p.ph), r = 1.5 + 2.5 * p.d;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.5);
        g.addColorStop(0, rgba(S.emberC || '#ffb040', 0.9 * f)); g.addColorStop(1, rgba(S.emberC || '#ff5010', 0));
        ctx.fillStyle = g; ctx.fillRect(p.x - r * 2.5, p.y - r * 2.5, r * 5, r * 5);
      },
      glow: true,
    },
    dust: {
      born: (p) => { p.x = rnd(0, G.W); p.y = rnd(20, G.H - 20); p.d = rnd(0.4, 1.2); p.vx = rnd(-0.15, 0.15); p.vy = rnd(-0.12, 0.05); p.ph = rnd(0, 6); p.life = rnd(300, 700); },
      move: (p, t) => { p.x += p.vx + Math.sin(t * 0.01 + p.ph) * 0.1; p.y += p.vy; return --p.life > 0; },
      draw: (ctx, p, S, t) => { const a = Math.min(1, p.life / 60) * (0.25 + 0.25 * Math.sin(t * 0.04 + p.ph)) + 0.1; ctx.fillStyle = rgba(S.dustC || '#fff2d0', a); ctx.fillRect(p.x, p.y, p.d > 0.9 ? 2 : 1, p.d > 0.9 ? 2 : 1); },
      glow: true,
    },
    leaves: {
      born: (p, top) => { p.x = top ? rnd(0, G.W) : G.W + 10; p.y = top ? rnd(0, G.H) : rnd(-20, G.H * 0.6); p.d = rnd(0.6, 1.4); p.vx = -rnd(0.6, 1.6) * p.d; p.vy = rnd(0.2, 0.6); p.ph = rnd(0, 6); p.c = ['#5a8a30', '#8aa040', '#c08a30', '#a05a20'][(Math.random() * 4) | 0]; },
      move: (p, t) => { p.x += p.vx; p.y += p.vy + Math.sin(t * 0.06 + p.ph) * 0.6; return p.x > -10 && p.y < G.H; },
      draw: (ctx, p, S, t) => { const w = Math.max(1, Math.abs(Math.sin(t * 0.08 + p.ph)) * 4 * p.d); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, w, 2 * p.d); },
    },
    bubbles: {
      born: (p, top) => { p.x = rnd(0, G.W); p.y = top ? rnd(G.FLOOR_TOP, G.H) : G.H + 2; p.d = rnd(0.6, 1.3); p.vy = -rnd(0.2, 0.5); p.ph = rnd(0, 6); p.life = rnd(60, 200); },
      move: (p, t) => { p.y += p.vy; p.x += Math.sin(t * 0.08 + p.ph) * 0.2; return --p.life > 0; },
      draw: (ctx, p, S) => { ctx.strokeStyle = rgba(S.bubbleC || '#a0ffa0', 0.5); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(p.x, p.y, 1 + p.d, 0, Math.PI * 2); ctx.stroke(); },
    },
    fireflies: {
      born: (p) => { p.x = rnd(0, G.W); p.y = rnd(40, G.FLOOR_BOT); p.d = rnd(0.6, 1.2); p.ph = rnd(0, 6); p.vx = rnd(-0.3, 0.3); p.vy = rnd(-0.2, 0.2); p.life = rnd(300, 600); },
      move: (p, t) => { p.x += p.vx + Math.sin(t * 0.02 + p.ph) * 0.3; p.y += p.vy + Math.cos(t * 0.03 + p.ph) * 0.2; return --p.life > 0; },
      draw: (ctx, p, S, t) => {
        const f = Math.max(0, Math.sin(t * 0.05 + p.ph)), r = 6;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, rgba(S.flyC || '#c0ff60', 0.8 * f)); g.addColorStop(1, rgba(S.flyC || '#c0ff60', 0));
        ctx.fillStyle = g; ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      },
      glow: true,
    },
  };

  // silhouettes passing in front, faster than the stage (parallax), at the bottom and the top of the screen
  const FG = {
    pillars(ctx, x, h, c) { ctx.fillStyle = c; ctx.fillRect(x, 0, 18, G.H); ctx.fillRect(x - 4, 0, 26, 10); ctx.fillRect(x - 4, G.H - 14, 26, 14); },
    pipes(ctx, x, h, c) { ctx.fillStyle = c; ctx.fillRect(x, 0, 12, G.H); ctx.fillRect(x - 3, 40 + h * 60, 18, 6); ctx.fillRect(x - 3, 160 + h * 40, 18, 6); ctx.fillRect(x + 12, 18 + h * 30, 50, 7); },
    lamps(ctx, x, h, c) { ctx.fillStyle = c; ctx.fillRect(x, 30, 5, G.H); ctx.fillRect(x - 14, 28, 24, 4); ctx.fillRect(x - 16, 32, 8, 3); },
    foliage(ctx, x, h, c) { ctx.fillStyle = c; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.ellipse(x + i * 9 - 27, G.H - 6 - ((i * 37) % 17) - h * 10, 16, 26 + ((i * 13) % 12), (i - 3) * 0.2, 0, Math.PI * 2); ctx.fill(); } },
    chains(ctx, x, h, c) { ctx.strokeStyle = c; ctx.lineWidth = 3; const L = 60 + h * 90; for (let y = 0; y < L; y += 7) { ctx.strokeRect(x - 2 + ((y / 7) % 2) * 1, y, 5, 8); } ctx.fillStyle = c; ctx.fillRect(x - 6, L, 14, 10); },
    rails(ctx, x, h, c) { ctx.fillStyle = c; ctx.fillRect(x, G.H - 40, 6, 40); ctx.fillRect(x - 40, G.H - 40, 90, 4); ctx.fillRect(x - 40, G.H - 24, 90, 3); },
    tubes(ctx, x, h, c, t, S) { ctx.fillStyle = c; ctx.fillRect(x, 0, 30, G.H); ctx.fillStyle = rgba(S.tubeC || '#40ff90', 0.35 + 0.15 * Math.sin(t * 0.05 + x)); ctx.fillRect(x + 6, 30, 18, G.H - 70); ctx.fillStyle = c; ctx.fillRect(x + 6, 60 + h * 40, 18, 3); },
  };

  let reflCv = null, bloomCv = null, tiltCv = null;
  const reflCanvas = () => { if (!reflCv || reflCv.width !== G.W) reflCv = G.makeCanvas(G.W, G.H); return reflCv; };
  const BLOOM_K = 4; // the bloom works on a quarter-size copy of the frame
  const bloomCanvas = () => { if (!bloomCv || bloomCv.width !== G.W / BLOOM_K) bloomCv = G.makeCanvas(G.W / BLOOM_K, G.H / BLOOM_K); return bloomCv; };
  const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // the core look of the game on every picture stage too (like the 3D Neon Harbor): puddles that mirror the place, the
  // fighters and the lights; bloom on everything bright; the far top a little out of focus (tilt-shift). A phase can turn
  // one off (puddles: false, bloom: 0, tilt: false) or make the whole floor wet (wet: true, in the rain).
  const CORE = { puddles: true, bloom: 0.26, tilt: true };
  // the short lights of hits, explosions, fire: a glow where it happened and its pool on the floor below
  A.flashes = (ctx, camX, lights, boost = 1) => {
    if (!lights || !lights.length) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const many = 1 / Math.sqrt(Math.max(1, lights.length / 3)); // a crowd of explosions does not burn the screen white
    for (const l of lights) {
      const k = l.life / l.max, a = Math.min(1, k * 1.4) * Math.min(1.25, boost) * many, x = l.x - camX, y = l.y - l.z, r = l.r * (0.8 + 0.2 * k);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(l.c, 0.36 * a)); g.addColorStop(0.3, rgba(l.c, 0.14 * a)); g.addColorStop(1, rgba(l.c, 0));
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      // the pool of light on the ground under it, flattened (lower the brighter the closer it is to the ground)
      const fy = l.y, fr = r * 1.1, fa = 0.35 * a * Math.max(0.3, 1 - l.z / 120);
      ctx.save(); ctx.translate(x, fy); ctx.scale(1, 0.3);
      const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, fr);
      fg.addColorStop(0, rgba(l.c, fa)); fg.addColorStop(1, rgba(l.c, 0));
      ctx.fillStyle = fg; ctx.fillRect(-fr, -fr, fr * 2, fr * 2);
      ctx.restore();
    }
    ctx.restore();
  };

  A.make = (S) => {
    if (!S) return null;
    S = Object.assign({}, CORE, S);
    const P = [], splashes = [];
    let lastCam = null, flash = 0, nextBolt = 200;
    for (const k in KINDS) if (S[k]) for (let i = 0; i < S[k]; i++) { const p = { k }; KINDS[k].born(p, true); P.push(p); }
    const amb = {
      spec: S,
      update(camX, t, sc) {
        const dc = lastCam === null ? 0 : camX - lastCam; lastCam = camX;
        for (let i = 0; i < P.length; i++) {
          const p = P[i], K = KINDS[p.k];
          p.x -= dc * (p.d || 1);
          if (p.x < -30) p.x += G.W + 60; else if (p.x > G.W + 30) p.x -= G.W + 60;
          if (!K.move(p, t)) { if (p.splash) { splashes.push({ x: p.x, y: p.y, t: 6 }); p.splash = 0; } K.born(p, false); }
        }
        for (let i = splashes.length - 1; i >= 0; i--) { splashes[i].x -= dc; if (--splashes[i].t <= 0) splashes.splice(i, 1); }
        if (S.storm && --nextBolt <= 0) { flash = 14; nextBolt = G.rndi(240, 700); G.Audio && G.Audio.sfx && setTimeout(() => G.Audio.sfx('thunder'), 300); }
        if (flash > 0) flash--;
      },
      // wet ground: the fighters, people and things upside down under their feet, rippling; the lights as streaks on the floor
      reflect(ctx, camX, ents, t, dyn) {
        const pud = S.wet ? null : S.puddles ? puddlesOn(camX) : [];
        if (pud && !pud.length) return;
        const R = reflCanvas(), x = R.getContext('2d');
        x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, G.W, G.H);
        // the place itself (walls, signs, sky) mirrored around the foot of the wall
        x.save(); x.globalAlpha = 0.7; x.translate(0, 2 * (S.wall || 124)); x.scale(1, -1); // wall: where the wall meets the floor in the picture
        x.drawImage(ctx.canvas, 0, 0, G.W, G.H);
        x.restore();
        for (const e of ents) {
          if (!e.draw || e.remove || e.out) continue;
          const sy = Math.round(e.y);
          x.save(); x.translate(0, 2 * sy); x.scale(1, -1);
          try { e.draw(x, camX); } catch (err) { /* a drawing that needs the scene: no reflection */ }
          x.restore();
        }
        // fade with the distance from the feet: only the upper part of each body shows (a puddle, not a mirror)
        x.globalCompositeOperation = 'destination-in';
        const g = x.createLinearGradient(0, G.FLOOR_TOP - 10, 0, G.H);
        g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
        x.fillStyle = g; x.fillRect(0, 0, G.W, G.H);
        const path = (c) => { c.beginPath(); for (const q of pud) { c.moveTo(q.x + q.rx, q.y); c.ellipse(q.x, q.y, q.rx, q.ry, 0, 0, Math.PI * 2); } }; // (without moveTo a line joins them all, and the shape changed as puddles came and went)
        if (pud) { path(x); x.fillStyle = '#000'; x.fill(); } // only inside the puddles
        x.globalCompositeOperation = 'source-over';
        if (pud) { // the water: a little darker and cooler than the ground, a bright rim on its far edge
          ctx.save(); path(ctx); ctx.fillStyle = 'rgba(8,14,34,0.32)'; ctx.fill();
          ctx.strokeStyle = 'rgba(200,220,255,0.12)'; ctx.lineWidth = 1;
          for (const q of pud) { ctx.beginPath(); ctx.ellipse(q.x, q.y, q.rx, q.ry, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); }
          ctx.restore();
        }
        // drawn in thin rows shifted by a ripple
        const y0 = G.FLOOR_TOP - 16;
        ctx.save(); if (pud) { path(ctx); ctx.clip(); } ctx.globalAlpha = S.wetA || (pud ? 0.85 : 0.55);
        for (let y = y0; y < G.H; y += 2) {
          const off = Math.sin(y * 0.35 + t * 0.12) * (0.6 + (y - y0) * 0.012) + Math.sin(y * 0.09 - t * 0.05) * 0.8;
          ctx.drawImage(R, 0, y, G.W, 2, Math.round(off), y, G.W, 2);
        }
        ctx.restore();
        // the lights mirrored as long wavering streaks (in the puddles only, when the floor is dry)
        ctx.save(); if (pud) { path(ctx); ctx.clip(); } ctx.globalCompositeOperation = 'lighter';
        const streak = (lx, c, a, w) => {
          const sg = ctx.createLinearGradient(0, G.FLOOR_TOP, 0, G.H);
          sg.addColorStop(0, rgba(c, a)); sg.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = sg;
          for (let y = G.FLOOR_TOP; y < G.H; y += 3) { const ww = w * (0.6 + 0.4 * Math.sin(y * 0.7 + t * 0.2)); ctx.fillRect(lx - ww / 2 + Math.sin(y * 0.3 + t * 0.1) * 2, y, ww, 2); }
        };
        for (const l of lightsOn(camX, t)) streak(l.x, l.c, 0.35 * l.f, 10 + l.r * 0.08);
        for (const l of dyn || []) streak(l.x - camX, l.c, 0.5 * l.life / l.max, 8 + l.r * 0.1);
        ctx.restore();
      },
      // behind the fighters: light shafts and the low fog
      back(ctx, camX, t) {
        if (S.tilt) { // the top of the place a little out of focus, sharper toward the floor
          if (!tiltCv || tiltCv.width !== G.W / 2) tiltCv = G.makeCanvas(G.W / 2, G.H / 2);
          const b = tiltCv.getContext('2d'), top = Math.round(G.FLOOR_TOP * 0.55);
          b.clearRect(0, 0, tiltCv.width, tiltCv.height); b.drawImage(ctx.canvas, 0, 0, tiltCv.width, tiltCv.height);
          ctx.save(); ctx.imageSmoothingEnabled = true;
          for (let i = 0; i < 4; i++) { // fading bands: the blur thins out toward the floor
            const y = Math.round(top * i / 4), h = Math.round(top / 4) + 1;
            ctx.globalAlpha = 0.75 * (1 - i / 4);
            ctx.drawImage(tiltCv, 0, y / 2, tiltCv.width, h / 2, 0, y, G.W, h);
          }
          ctx.restore();
        }
        if (S.shafts) {
          const sh = S.shafts, every = sh.every || 260;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let wx = Math.floor((camX * 0.9) / every) * every - every; wx < camX * 0.9 + G.W + every; wx += every) {
            const x = wx - camX * 0.9, a = (sh.a || 0.1) * (0.75 + 0.25 * Math.sin(t * 0.015 + wx));
            const g = ctx.createLinearGradient(0, 0, 0, G.H);
            g.addColorStop(0, rgba(sh.c || '#fff0c0', a)); g.addColorStop(1, rgba(sh.c || '#fff0c0', 0));
            ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 40, 0); ctx.lineTo(x + 130, G.H); ctx.lineTo(x + 50, G.H); ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        }
        if (S.fog) {
          const f = S.fog;
          for (let i = 0; i < 3; i++) {
            const y = G.FLOOR_TOP - 30 + i * 30, off = ((t * (0.2 + i * 0.15) + camX * (0.3 + i * 0.2)) % 320);
            for (let x = -off - 160; x < G.W + 160; x += 320) {
              const g = ctx.createRadialGradient(x + 160, y, 10, x + 160, y, 170);
              g.addColorStop(0, rgba(f.c || '#c0c8e0', (f.a || 0.12))); g.addColorStop(1, rgba(f.c || '#c0c8e0', 0));
              ctx.fillStyle = g; ctx.fillRect(x, y - 60, 320, 120);
            }
          }
        }
      },
      // in front of the fighters: weather, silhouettes, the dark with its lights, the grade, lightning, vignette
      front(ctx, camX, t, sc) {
        for (const p of P) if (!KINDS[p.k].glow) KINDS[p.k].draw(ctx, p, S, t);
        ctx.fillStyle = rgba(S.rainC || '#a8c0ff', 0.4);
        for (const s of splashes) { ctx.fillRect(s.x - (6 - s.t), s.y, 1, 1); ctx.fillRect(s.x + (6 - s.t), s.y, 1, 1); ctx.fillRect(s.x, s.y - (6 - s.t) * 0.5, 1, 1); }
        // the dark, with holes where the lights are (and a little around the fighters, so they stay readable)
        if (S.dark) {
          const L = lightCanvas(), x = L.getContext('2d');
          x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, G.W, G.H);
          x.fillStyle = rgba(S.darkC || '#080418', S.dark); x.fillRect(0, 0, G.W, G.H);
          x.globalCompositeOperation = 'destination-out';
          const hole = (hx, hy, r, a) => { const g = x.createRadialGradient(hx, hy, 0, hx, hy, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(hx - r, hy - r, r * 2, r * 2); };
          for (const l of lightsOn(camX, t)) hole(l.x, l.y, l.r * 1.2, 0.9 * l.f);
          if (sc && sc.lights) for (const l of sc.lights) hole(l.x - camX, l.y - l.z, l.r * 1.4, Math.min(1, 1.2 * l.life / l.max));
          if (sc) for (const e of [].concat(sc.players || [], sc.enemies || [])) if (!e.out && !e.remove) hole(e.x - camX, e.y - (e.hh || 40) * 0.6, 60, 0.55);
          if (flash) { x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, G.W, G.H); }
          ctx.drawImage(L, 0, 0);
        }
        // the lights themselves: coloured, added
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const l of lightsOn(camX, t)) {
          const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
          g.addColorStop(0, rgba(l.c, 0.45 * l.f)); g.addColorStop(0.35, rgba(l.c, 0.16 * l.f)); g.addColorStop(1, rgba(l.c, 0));
          ctx.fillStyle = g; ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
          if (l.cone) { const cg = ctx.createLinearGradient(0, l.y, 0, G.FLOOR_BOT); cg.addColorStop(0, rgba(l.c, 0.18 * l.f)); cg.addColorStop(1, rgba(l.c, 0)); ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(l.x - 6, l.y); ctx.lineTo(l.x + 6, l.y); ctx.lineTo(l.x + 60, G.FLOOR_BOT); ctx.lineTo(l.x - 60, G.FLOOR_BOT); ctx.closePath(); ctx.fill(); }
        }
        for (const p of P) if (KINDS[p.k].glow) KINDS[p.k].draw(ctx, p, S, t);
        ctx.restore();
        if (sc && sc.lights) A.flashes(ctx, camX, sc.lights, 1 + (S.dark || 0));
        // silhouettes in front (they move faster than the stage)
        if (S.fg) {
          const every = S.fgEvery || 420, k = 1.5, c = S.fgC || '#06030c';
          for (let wx = Math.floor((camX * k) / every) * every - every; wx < camX * k + G.W + every; wx += every) {
            const h = ((wx / every) * 0.618) % 1, x = Math.round(wx - camX * k + h * 120);
            if (x > -120 && x < G.W + 120) FG[S.fg](ctx, x, Math.abs(h), c, t, S);
          }
        }
        if (S.bloom) { // bloom: what is bright glows over its surroundings
          const B = bloomCanvas(), b = B.getContext('2d');
          b.globalCompositeOperation = 'copy'; b.filter = 'brightness(0.55) contrast(5.5)';
          b.drawImage(ctx.canvas, 0, 0, B.width, B.height);
          b.filter = 'none'; b.globalCompositeOperation = 'source-over';
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = S.bloom; ctx.imageSmoothingEnabled = true;
          ctx.filter = 'blur(3px)'; ctx.drawImage(B, 0, 0, G.W, G.H);
          ctx.filter = 'blur(8px)'; ctx.globalAlpha = S.bloom * 0.6; ctx.drawImage(B, 0, 0, G.W, G.H);
          ctx.restore();
        }
        if (S.grade) { ctx.save(); ctx.globalCompositeOperation = S.gradeMode || 'soft-light'; ctx.fillStyle = rgba(S.grade, S.gradeA || 0.3); ctx.fillRect(0, 0, G.W, G.H); ctx.restore(); }
        if (flash) { ctx.fillStyle = `rgba(220,230,255,${(flash / 14) * 0.55})`; ctx.fillRect(0, 0, G.W, G.H); }
        // vignette
        const v = ctx.createRadialGradient(G.W / 2, G.H / 2, G.H * 0.45, G.W / 2, G.H / 2, G.W * 0.62);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${S.vignette == null ? 0.45 : S.vignette})`);
        ctx.fillStyle = v; ctx.fillRect(0, 0, G.W, G.H);
      },
    };
    // puddles: fixed in the stage (they scroll with it), some stretches dry
    const puddlesOn = (camX) => {
      const out = [], every = 230, span = G.FLOOR_BOT - G.FLOOR_TOP - 24;
      for (let k = Math.floor((camX - 160) / every); k * every < camX + G.W + 160; k++) {
        if (hash(k) < 0.35) continue;
        const rx = Math.round(34 + hash(k + 0.3) * 56), ry = 5 + rx * 0.09, wx = Math.round(k * every + hash(k + 0.1) * 120), y = Math.round(G.FLOOR_TOP + 14 + hash(k + 0.2) * span);
        if (amb.top && [-rx, -rx / 2, 0, rx / 2, rx].some((d) => amb.top(wx + d) > y - ry)) continue; // there is a wall there
        out.push({ x: wx - camX, y, rx, ry });
      }
      return out;
    };
    // the lights of the stage repeat every `every` pixels of the stage (lamps, windows, screens), some flicker
    const lightsOn = (camX, t) => {
      const out = [];
      for (const l of S.lights || []) {
        const every = l.every || 400;
        for (let wx = Math.floor((camX - l.r) / every) * every + (l.x || 0); wx < camX + G.W + l.r; wx += every) {
          const n = Math.round(wx / every), fl = l.flick ? (Math.sin(t * 0.3 + n * 7) > 0.85 ? 0.35 : 1) * (0.9 + 0.1 * Math.sin(t * 0.11 + n)) : 1;
          out.push({ x: wx - camX, y: l.y, r: l.r, c: l.c, f: fl * (l.pulse ? 0.7 + 0.3 * Math.sin(t * l.pulse + n) : 1), cone: l.cone });
        }
      }
      return out;
    };
    return amb;
  };
})();
