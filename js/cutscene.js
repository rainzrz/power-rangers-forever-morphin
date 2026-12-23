'use strict';
// Cutscenes: a list of steps, each drawn by its own function for so many ticks, with an optional caption (and the face of
// who speaks). Confirm / start / a click skips to the next step. Used by the story (story.js): the arrival in the TMNT
// world (the TMNT introduction animation) and the series moment "make my monster grow!" -> the Megazord rises.
(function () {
  const W = G.W, H = G.H;
  const CS = G.Cutscene = {};
  const ready = (im) => im && (im.width || im.naturalWidth);

  // caption at the bottom: a dark band, the face on the left, the lines typed out
  function caption(ctx, step, t) {
    if (!step.lines) return;
    const y = H - 58, face = step.who;
    ctx.fillStyle = 'rgba(8,4,20,0.82)'; ctx.fillRect(0, y, W, 58);
    ctx.fillStyle = step.color || '#ffcc30'; ctx.fillRect(0, y, W, 2);
    let x = 14;
    if (face && ready(face)) {
      const k = Math.min(52 / face.height, 70 / face.width);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(face, 8, y - 14, face.width * k, face.height * k);
      x = 8 + face.width * k + 10;
    }
    const n = Math.floor(t * 1.2); // typed out
    let left = n;
    step.lines.forEach((L, i) => {
      const s = L.slice(0, Math.max(0, left)); left -= L.length;
      G.text(ctx, s, x, y + 12 + i * 14, { c: i === 0 && step.name ? '#fff27a' : '#f2f0fa', ol: '#0e081c' });
    });
  }

  G.scenes.cutscene = {
    // o: { steps: [{ dur, draw(ctx, t, step), lines, who, sfx, music, enter() }], then() }
    enter(o) { this.o = o; this.i = -1; this.next(); },
    next() {
      this.i++; this.t = 0;
      const s = this.o.steps[this.i];
      if (!s) { const then = this.o.then; this.o.steps = []; G.transition(then); return; }
      if (s.music) G.Audio.play(s.music, { fade: 0.6 });
      if (s.sfx) G.Audio.sfx(s.sfx);
      if (s.enter) s.enter();
    },
    update() {
      const s = this.o.steps[this.i];
      if (!s) return;
      this.t++;
      const I = G.Input, skip = I.any('confirm') || I.any('start') || I.mouse.click;
      if (this.t >= s.dur || (skip && this.t > 10)) this.next();
    },
    draw(ctx) {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const s = this.o.steps[this.i];
      if (!s) return;
      ctx.save(); s.draw(ctx, this.t, s); ctx.restore();
      caption(ctx, s, this.t);
      G.text(ctx, 'ENTER: PULAR', W - 4, 4, { c: '#8a7ab0', a: 'r', ol: '#000' });
    },
  };

  // ---------- step helpers ----------
  // a picture sequence (frames: [img, ...]) at one frame every `every` ticks, played `loops` times
  CS.anim = (frames, every, loops, o) => Object.assign({
    dur: frames.length * every * loops,
    draw(ctx, t) { const f = frames[Math.min(frames.length - 1, Math.floor(t / every) % frames.length)]; if (ready(f)) { ctx.imageSmoothingEnabled = false; ctx.drawImage(f, 0, 0, W, H); } },
  }, o);
  // a cast frame (CastFrame) with its feet at (x, y), scaled by s
  CS.figure = (ctx, f, x, y, s, flip) => {
    if (!f) return;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(f.c, -f.ox * s, -f.oy * s, f.w * s, f.h * s);
    ctx.restore();
  };
  // white flash and screen lightning, t = ticks
  CS.lightning = (ctx, t, every = 34) => {
    const k = t % every;
    if (k < 6) { ctx.fillStyle = `rgba(255,255,255,${0.7 - k * 0.11})`; ctx.fillRect(0, 0, W, H); }
    if (k < 10) {
      ctx.strokeStyle = '#e8f0ff'; ctx.lineWidth = 2; ctx.beginPath();
      let x = 60 + ((t * 97) % 360), y = 0; ctx.moveTo(x, y);
      while (y < H * 0.7) { y += 18; x += ((t * 13 + y * 7) % 31) - 15; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  };
  // light rays from a point
  CS.rays = (ctx, x, y, t, color) => {
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = color;
    for (let i = 0; i < 12; i++) {
      const a = t * 0.02 + i * Math.PI / 6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 600, y + Math.sin(a) * 600); ctx.lineTo(x + Math.cos(a + 0.18) * 600, y + Math.sin(a + 0.18) * 600); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };
})();
