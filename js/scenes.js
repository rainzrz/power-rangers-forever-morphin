'use strict';
// Scenes: boot, title, story, controls, select, game, victory, gameover
(function () {
  const I = () => G.Input;
  const SC = G.scenes;

  function drawBackdrop(ctx, t, scroll, title) {
    if (G.R3.ok) { G.R3.req = { camX: 80 + (scroll || 0) % (G.Stage.L - G.W - 160), t, title }; return; }
    G.Stage.draw(ctx, (scroll || 0) % (G.Stage.L - G.W), t);
  }
  function dim(ctx, a) { ctx.fillStyle = `rgba(12,6,24,${a})`; ctx.fillRect(0, 0, G.W, G.H); }

  function drawFigure(ctx, def, pose, x, y, scale = 1, flip = false, flash = false) {
    const fr = def.frames[pose];
    if (!fr) return;
    const img = flash ? fr.f : fr.c;
    if (!fr.art) scale = Math.max(1, Math.floor(scale * G.UIK + 0.01)) / G.UIK; // pixel art: whole screen pixels per texel
    ctx.save();
    ctx.imageSmoothingEnabled = !!fr.art; ctx.imageSmoothingQuality = 'high';
    ctx.translate(Math.round(x), Math.round(y));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -Math.round(fr.ox) * scale, -Math.round(fr.oy) * scale, fr.w * scale, fr.h * scale);
    ctx.restore();
  }
  G.drawFigure = drawFigure;
  // a ranger effect / icon drawn centred at x, y
  const icon = (ctx, def, name, x, y, size, alpha = 1) => {
    const fr = def.frames[name]; if (!fr) return;
    const k = size / Math.max(fr.w, fr.h);
    ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = k * G.UIK < 1; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(fr.c, x - fr.w * k / 2, y - fr.h * k / 2, fr.w * k, fr.h * k); ctx.restore();
  };
  G.drawIcon = icon;
  // the dinosaur badge belongs to the red ranger; borrowed-art rangers get the blank one
  G.badgeOf = (def) => (def.mmpr ? 'badge' : 'badge_blank');
  // rangers locked in crystal (continue / game over)
  G.drawFrozen = (ctx, t) => {
    const ps = G.lastSquad || [];
    ps.forEach((p, i) => {
      const x = G.W / 2 + (i - (ps.length - 1) / 2) * 74, y = 208 + Math.sin(t * 0.04 + i) * 3;
      icon(ctx, p.def, (t >> 4) % 9 === i ? 'frozen_ranger_02' : 'frozen_ranger', x, y, 99);
    });
  };
  // draw an image at a logical size; painted (hi-res) images are filtered, pixel art stays nearest-neighbour
  G.drawArt = (ctx, img, x, y, w, h) => {
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = !!img._art; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, x, y, w, h);
    ctx.imageSmoothingEnabled = sm;
  };

  const artTitle = () => G.R3.ok && G.Art.ok && G.Art.bg.title;
  function logo(ctx, y, t) {
    // painted logo: shown as a crisp DOM image over the canvases (see main.js render)
    if (G.Art.ok && G.Art.cv.logo) { G.logoReq = { top: Math.max(4, y - 22), w: 0.7, bob: Math.sin(t * 0.05) * 2 }; return; }
    const bob = Math.round(Math.sin(t * 0.05) * 2);
    G.text(ctx, 'POWER RANGERS', G.W / 2, y + bob, { grad: ['#ffffff', '#fff27a', '#ff8a20', '#ff3060'], s: 5, a: 'c', ol: '#2a0a30', olw: 1, sh: '#8a1060' });
    // shine sweep
    const sx = ((t * 3) % 700) - 110;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.moveTo(sx, y - 6 + bob); ctx.lineTo(sx + 10, y - 6 + bob); ctx.lineTo(sx - 20, y + 48 + bob); ctx.lineTo(sx - 30, y + 48 + bob); ctx.fill();
    ctx.restore();
    G.text(ctx, '- FOREVER MORPHIN -', G.W / 2, y + 50 + bob, { c: '#80f0ff', s: 2, a: 'c', ol: '#1a0a40' });
  }

  // ---------------- Boot ----------------
  SC.boot = {
    enter() { this.t = 0; },
    update() {
      this.t++;
      if (I().devices.some((d) => d.p.confirm || d.p.jump || d.p.start || d.p.attack) || (this.clicked)) {
        G.Audio.init(); G.Audio.sfx('coin');
        G.transition(() => G.setScene('title'));
      }
    },
    draw(ctx) {
      // the background is art/title.gif, shown by main.js behind this canvas
      logo(ctx, 28, this.t);
      const g = ctx.createLinearGradient(0, 196, 0, G.H); g.addColorStop(0, 'rgba(12,6,24,0)'); g.addColorStop(0.5, 'rgba(12,6,24,0.75)'); g.addColorStop(1, 'rgba(12,6,24,0.85)');
      ctx.fillStyle = g; ctx.fillRect(0, 196, G.W, G.H - 196);
      if ((this.t >> 5) % 2 === 0) G.text(ctx, 'APERTE ENTER, J OU (A) NO CONTROLE', G.W / 2, 230, { c: '#ffffff', a: 'c', ol: '#1a0a14' });
      G.text(ctx, 'UM BEAT EM UP COOPERATIVO - ATE 6 JOGADORES', G.W / 2, 250, { c: '#f0b078', a: 'c', ol: '#1a0a14' });
    },
  };
  window.addEventListener('mousedown', () => { if (G.sceneName === 'boot') SC.boot.clicked = true; });

  // ---------------- Title ----------------
  SC.title = {
    items: ['INICIAR JOGO', 'CONTROLES', 'CONFIGURACOES'],
    enter() { this.t = 0; this.sel = 0; G.Audio.play('title', { fade: 0.6 }); },
    update() {
      this.t++;
      const up = I().any('up'), down = I().any('down');
      if (up) { this.sel = (this.sel + this.items.length - 1) % this.items.length; G.Audio.sfx('select'); }
      if (down) { this.sel = (this.sel + 1) % this.items.length; G.Audio.sfx('select'); }
      const m = I().mouse, over = m.row(G.W / 2 - 80, 123, 160, 16, this.items.length);
      if (over >= 0 && (m.moved || m.click) && over !== this.sel) { this.sel = over; if (!m.click) G.Audio.sfx('select'); }
      if (I().any('confirm') || (m.click && over >= 0)) {
        G.Audio.sfx('confirm');
        if (this.sel === 0) G.transition(() => G.setScene('story'));
        if (this.sel === 1) G.transition(() => G.setScene('controls'));
        if (this.sel === 2) G.transition(() => G.setScene('settings'));
      }
    },
    draw(ctx) {
      const painted = artTitle();
      drawBackdrop(ctx, this.t, this.t * 0.6, true);
      dim(ctx, painted ? 0.12 : 0.35);
      logo(ctx, 28, this.t);
      if (painted) { ctx.fillStyle = 'rgba(12,6,24,0.62)'; ctx.fillRect(G.W / 2 - 80, 122, 160, 54); }
      // heroes line-up (the painted title art already shows the squad)
      const hs = painted ? [] : G.HEROES.slice(0, 6);
      hs.forEach((h, i) => {
        const x = 72 + i * 67, y = 238 + (i % 2) * 8;
        ctx.fillStyle = 'rgba(20,8,30,0.45)'; ctx.beginPath(); ctx.ellipse(x, y, 14, 3.5, 0, 0, Math.PI * 2); ctx.fill();
        const cyc = (this.t + i * 70) % 420, n = G.animLen(h, 'taunt');
        const pose = cyc < n ? G.animPose(h, 'taunt', cyc) : G.animPose(h, 'idle', this.t + i * 9);
        drawFigure(ctx, h, pose, x, y, 1, i >= 3);
      });
      // menu
      this.items.forEach((it, i) => {
        const y = 128 + i * 16, on = i === this.sel;
        if (on) { ctx.fillStyle = 'rgba(255,64,128,0.35)'; ctx.fillRect(G.W / 2 - 70, y - 3, 140, 13); }
        G.text(ctx, (on ? '> ' : '  ') + it + (on ? ' <' : '  '), G.W / 2, y, { c: on ? '#fff27a' : '#ffffff', a: 'c', ol: '#120a1a' });
      });
      if (G.Audio.muted) G.text(ctx, 'SOM DESLIGADO', 4, G.H - 9, { c: '#c8b8e8', ol: '#120a1a' });
      G.text(ctx, 'MVP 2026', G.W - 4, G.H - 9, { c: '#c8b8e8', a: 'r', ol: '#120a1a' });
    },
  };

  // ---------------- Story ----------------
  SC.story = {
    enter() { this.t = 0; G.Audio.play('opening', { fade: 0.4 }); },
    update() {
      this.t++;
      if (I().any('confirm') || I().any('cancel') || I().mouse.click || I().mouse.right || this.t > 520) G.transition(() => G.setScene('select'));
    },
    draw(ctx) {
      ctx.fillStyle = '#0c0618'; ctx.fillRect(0, 0, G.W, G.H);
      // rift
      const cx = G.W / 2, cy = 80;
      for (let i = 0; i < 40; i++) {
        const a = i * 0.7 + this.t * 0.02, r = 10 + ((i * 13 + this.t) % 60);
        ctx.fillStyle = i % 3 ? '#8a2ad0' : '#ff3080';
        ctx.fillRect(Math.round(cx + Math.cos(a) * r * 1.6), Math.round(cy + Math.sin(a) * r * 0.5), 2, 2);
      }
      ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 1, cy - 20, 2, 40);
      drawFigure(ctx, G.BOSS, 'roar', cx, cy + 50, 0.9, false);
      G.TEXT.story.forEach((l, i) => {
        const start = 40 + i * 80;
        const n = Math.max(0, Math.floor((this.t - start) * 0.7));
        G.text(ctx, l.slice(0, n), G.W / 2, 160 + i * 16, { c: i === 3 ? '#fff27a' : '#ffffff', a: 'c' });
      });
      if ((this.t >> 5) % 2) G.text(ctx, 'APERTE START PARA PULAR', G.W / 2, 252, { c: '#8a7ab0', a: 'c' });
    },
  };

  // ---------------- Controls ----------------
  SC.controls = {
    enter() { this.t = 0; },
    update() { this.t++; if (I().any('confirm') || I().any('cancel') || I().mouse.click || I().mouse.right) { G.Audio.sfx('back'); G.transition(() => G.setScene('title')); } },
    draw(ctx) {
      drawBackdrop(ctx, this.t, 1400 + this.t * 0.4);
      dim(ctx, 0.75);
      G.text(ctx, 'CONTROLES', G.W / 2, 14, { grad: ['#ffffff', '#fff27a'], s: 3, a: 'c', ol: '#120a1a' });
      const rows = [
        ['', 'TECLADO 1', 'TECLADO 2', 'CONTROLE'],
        ['MOVER', 'W A S D', 'SETAS', 'D-PAD / ANALOG'],
        ['SOCO / COMBO', 'J', 'NUM1  OU  .', 'X  OU  Y'],
        ['PULO', 'K  OU  ESPACO', 'NUM2  OU  /', 'A'],
        ['ESPECIAL', 'L', 'NUM3  OU  ,', 'B'],
        ['CORRER (SEGURE)', 'SHIFT ESQ', 'SHIFT DIR', 'RB  OU  RT'],
        ['FORMA HUMANA', 'TAB', 'NUM5  OU  P', 'LB'],
        ['START / PAUSA', 'ENTER', 'NUM ENTER / NUM0', 'START'],
      ];
      rows.forEach((r, i) => {
        const y = 44 + i * 14;
        r.forEach((c, j) => G.text(ctx, c, [12, 120, 230, 360][j], y, { c: i === 0 ? '#80e8ff' : j === 0 ? '#fff27a' : '#ffffff' }));
      });
      const tips = [
        'SOCO X5 = COMBO   CORRER = SHIFT OU 2X LADO   CORRER + SOCO = VOADORA',
        'NO AR: SOCO = ESPADA   BAIXO + SOCO = MERGULHO   ESPECIAL = IMPACTO',
        'ESQUIVA = 2X CIMA OU BAIXO   AGARRAR = ANDE CONTRA O INIMIGO',
        'AGARRANDO: SOCO X3 OU PULO PARA ARREMESSAR (TRAS = INVERTE)',
        'ESPECIAL: 1 BARRA = FLAMEJANTE   2 BARRAS = SUPER',
        'QUEBRE CAIXAS E BARRIS.  START ENTRA NO MEIO DA PARTIDA',
      ];
      tips.forEach((t, i) => G.text(ctx, '* ' + t, 12, 162 + i * 13, { c: '#e0d0ff' }));
      G.text(ctx, 'CLIQUE OU APERTE QUALQUER BOTAO PARA VOLTAR', G.W / 2, 252, { c: '#8a7ab0', a: 'c' });
    },
  };

  // ---------------- Settings ----------------
  SC.settings = {
    enter() { this.t = 0; G.Settings.open(); },
    update() { this.t++; if (!G.fade.dir && G.Settings.update()) G.transition(() => G.setScene('title')); },
    draw(ctx) { drawBackdrop(ctx, this.t, 1400 + this.t * 0.4); dim(ctx, 0.75); G.Settings.draw(ctx); },
  };

  // ---------------- Victory ----------------
  SC.victory = {
    enter(players) { this.t = 0; this.ps = players || []; G.Audio.play('victory'); },
    update() {
      this.t++;
      if (this.t > 360 && !G.Audio.song) G.Audio.play('opening'); // after the fanfare: the Power Rangers theme
      if (this.t > 90 && (I().any('confirm') || I().mouse.click)) { G.Audio.sfx('confirm'); G.transition(() => G.setScene('title')); }
    },
    draw(ctx) {
      drawBackdrop(ctx, this.t, 2600);
      dim(ctx, 0.55);
      G.text(ctx, 'MISSAO CUMPRIDA!', G.W / 2, 14, { grad: ['#ffffff', '#fff27a', '#ff8a20'], s: 3, a: 'c', ol: '#120a1a' });
      G.TEXT.victory.forEach((l, i) => G.text(ctx, l, G.W / 2, 44 + i * 11, { c: '#80e8ff', a: 'c', ol: '#120a1a' }));
      const n = this.ps.length;
      // victory lap: the squad's bikes ride by
      const lap = (this.t % 420) * 4.2;
      this.ps.forEach((p, i) => { const b = p.def.frames.tb_bike; if (b) drawFigure(ctx, p.def, 'tb_bike', G.W + 120 - lap + i * 190, 118 + (i % 2) * 8 + Math.sin(this.t * 0.5 + i), 1); });
      const sorted = this.ps.slice().sort((a, b) => b.score - a.score);
      this.ps.forEach((p, i) => {
        const x = G.W / 2 + (i - (n - 1) / 2) * 72, y = 200;
        ctx.fillStyle = 'rgba(20,8,30,0.5)'; ctx.beginPath(); ctx.ellipse(x, y, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
        const tt = this.t - 20 - i * 12;
        drawFigure(ctx, p.def, G.animPose(p.def, tt < 0 ? 'idle' : 'win', Math.max(0, tt) % 480), x, y, 1.5, x > G.W / 2 + 10);
        G.text(ctx, 'P' + (p.slot + 1) + ' ' + p.def.name, x, y + 8, { c: p.def.color === '#3c3c4e' ? '#c0c0d8' : p.def.color, a: 'c', ol: '#120a1a' });
        G.text(ctx, String(p.score).padStart(6, '0'), x, y + 20, { c: '#ffffff', a: 'c', ol: '#120a1a' });
        if (sorted[0] === p && n > 1) G.text(ctx, 'MVP!', x, y - 116, { c: '#fff27a', a: 'c', s: 1, ol: '#c02040' });
      });
      if (this.t > 90 && (this.t >> 5) % 2) G.text(ctx, 'APERTE START', G.W / 2, 254, { c: '#ffffff', a: 'c', ol: '#120a1a' });
    },
  };

  // ---------------- Game over ----------------
  SC.gameover = {
    enter() { this.t = 0; G.Audio.play('gameover'); },
    update() { this.t++; if (this.t > 60 && (I().any('confirm') || I().mouse.click)) G.transition(() => G.setScene('title')); if (this.t > 600) G.transition(() => G.setScene('title')); },
    draw(ctx) {
      ctx.fillStyle = '#0c0618'; ctx.fillRect(0, 0, G.W, G.H);
      drawFigure(ctx, G.BOSS, 'roar', G.W / 2, 226, 1, false);
      G.drawFrozen(ctx, this.t);
      G.text(ctx, 'GAME OVER', G.W / 2, 50, { grad: ['#ffffff', '#ff3050'], s: 5, a: 'c', ol: '#120a1a' });
      G.text(ctx, 'GOLDAR DOMINOU NEON HARBOR...', G.W / 2, 100, { c: '#ffcc30', a: 'c' });
    },
  };
})();
