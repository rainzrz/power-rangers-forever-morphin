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
  G.badgeOf = (def) => (def.own ? 'badge' : 'badge_blank');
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
    if (G.Art.ok && G.Art.cv.logo) { G.logoReq = { top: Math.max(4, y - 22), w: 0.52, bob: Math.sin(t * 0.05) * 2 }; return; }
    const bob = Math.round(Math.sin(t * 0.05) * 2);
    G.text(ctx, 'NOVA SQUAD', G.W / 2, y + bob, { grad: ['#ffffff', '#fff27a', '#ff8a20', '#ff3060'], s: 6, a: 'c', ol: '#2a0a30', olw: 1, sh: '#8a1060' });
    // shine sweep
    const sx = ((t * 3) % 700) - 110;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.moveTo(sx, y - 6 + bob); ctx.lineTo(sx + 10, y - 6 + bob); ctx.lineTo(sx - 20, y + 48 + bob); ctx.lineTo(sx - 30, y + 48 + bob); ctx.fill();
    ctx.restore();
    G.text(ctx, '- NEON RUMBLE -', G.W / 2, y + 50 + bob, { c: '#80f0ff', s: 2, a: 'c', ol: '#1a0a40' });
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
      if (artTitle()) { drawBackdrop(ctx, this.t, 0, true); dim(ctx, 0.5); } else { ctx.fillStyle = '#0c0618'; ctx.fillRect(0, 0, G.W, G.H); }
      logo(ctx, 70, this.t);
      if ((this.t >> 5) % 2 === 0) G.text(ctx, 'APERTE ENTER, J OU (A) NO CONTROLE', G.W / 2, 170, { c: '#ffffff', a: 'c' });
      G.text(ctx, 'UM BEAT EM UP COOPERATIVO ORIGINAL - ATE 6 JOGADORES', G.W / 2, 240, { c: '#8a7ab0', a: 'c' });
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
      const hs = painted ? [] : G.HEROES;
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

  // ---------------- Character select ----------------
  const skinsOf = (h) => h.skins || [h];
  const CARD = { w: 74, h: 104, y: 28, gap: 4 }, BACK = { x: 8, y: 6, w: 58, h: 14 };
  const cardX = (i) => Math.round((G.W - 6 * CARD.w - 5 * CARD.gap) / 2 + i * (CARD.w + CARD.gap));
  SC.select = {
    enter() {
      this.t = 0;
      this.slots = []; // {dev, cursor, locked}
      this.count = -1;
      this.focus = 0;
      G.Audio.play('select', { fade: 0.6 });
      G.Audio.preload('stage1');
    },
    lockedBy(i) { return this.slots.find((s) => s.locked && s.cursor === i); },
    freeIndex(from, dir) {
      for (let k = 0; k < 6; k++) {
        const i = (from + dir * k + 60) % 6;
        if (!this.lockedBy(i)) return i;
      }
      return from;
    },
    lock(s) {
      s.locked = true; s.lockT = 0; G.Audio.sfx('morph'); this.focus = s.cursor; this.focusSkin = s.skin;
      // push other unlocked cursors off this hero
      for (const o of this.slots) if (o !== s && !o.locked && o.cursor === s.cursor) { o.cursor = this.freeIndex(o.cursor, 1); o.skin = 0; }
    },
    leave(s) {
      this.slots.splice(this.slots.indexOf(s), 1);
      this.slots.forEach((q, i) => (q.slot = i));
      G.Audio.sfx('back');
    },
    // the mouse belongs to the KEYBOARD 1 player: hover = move the cursor, click = choose, right click = back
    updateMouse() {
      const m = I().mouse, dev = I().byId.kb1;
      if (G.fade.dir === 1) return;
      let s = this.slots.find((q) => q.dev === dev);
      const back = m.over(BACK.x, BACK.y, BACK.w, BACK.h);
      if ((back && m.click) || (m.right && !s)) { G.Audio.sfx('back'); G.transition(() => G.setScene('title')); return; }
      if (m.right) { if (s.locked) { s.locked = false; this.count = -1; G.Audio.sfx('back'); } else this.leave(s); return; }
      const i = G.HEROES.findIndex((_, k) => m.over(cardX(k) - 2, CARD.y - 2, CARD.w + 4, CARD.h + 4));
      if (i < 0) return;
      const owner = this.lockedBy(i), n = skinsOf(G.HEROES[i]).length;
      if (m.moved && !(s && s.locked)) {
        if (!s) { if (this.focus !== i) { this.focus = i; this.focusSkin = 0; } } else if (s.cursor !== i && !owner) { s.cursor = this.focus = i; s.skin = this.focusSkin = 0; G.Audio.sfx('select'); }
      }
      const strip = n > 1 && m.y >= CARD.y + CARD.h - 27 && m.y < CARD.y + CARD.h - 13;
      const turn = m.click && strip ? (m.x < cardX(i) + CARD.w / 2 ? -1 : 1) : n > 1 ? m.wheel : 0;
      if (!m.click && !turn) return;
      if (owner && owner !== s) { if (m.click) G.Audio.sfx('back'); return; } // taken by another player
      if (!s) {
        if (this.slots.length >= 6) return;
        s = { dev, cursor: i, skin: 0, locked: false, lockT: 0, slot: this.slots.length };
        this.slots.push(s); this.count = -1;
      }
      const same = s.cursor === i;
      if (!same) { if (!m.click) return; s.cursor = i; s.skin = 0; s.locked = false; }
      this.focus = i;
      if (turn) {
        s.skin = (s.skin + turn + n) % n; this.focusSkin = s.skin; G.Audio.sfx('select');
        if (s.locked) this.count = -1; // restart the countdown
      } else if (s.locked) { s.locked = false; G.Audio.sfx('back'); } else this.lock(s);
      if (!s.locked || !same) this.count = -1;
    },
    update() {
      this.t++;
      this.updateMouse();
      for (const d of I().devices) {
        let s = this.slots.find((q) => q.dev === d);
        if (!s) {
          if ((d.p.confirm || d.p.start) && this.slots.length < 6) {
            const cur = this.freeIndex(this.slots.length % 6, 1);
            this.slots.push({ dev: d, cursor: cur, skin: 0, locked: false, slot: this.slots.length });
            G.Audio.sfx('coin');
            this.count = -1;
          } else if (d.p.cancel && this.slots.length === 0) {
            G.Audio.sfx('back'); G.transition(() => G.setScene('title'));
          }
          continue;
        }
        if (!s.locked) {
          if (d.p.left) { s.cursor = this.freeIndex(s.cursor - 1, -1); s.skin = 0; G.Audio.sfx('select'); this.focus = s.cursor; }
          if (d.p.right) { s.cursor = this.freeIndex(s.cursor + 1, 1); s.skin = 0; G.Audio.sfx('select'); this.focus = s.cursor; }
          // up / down: cycle the skins of the hovered hero
          const n = skinsOf(G.HEROES[s.cursor]).length;
          if ((d.p.up || d.p.down) && n > 1) { s.skin = (s.skin + (d.p.up ? n - 1 : 1)) % n; G.Audio.sfx('select'); this.focus = s.cursor; }
          if (this.focus === s.cursor) this.focusSkin = s.skin;
          if (d.p.confirm && !this.lockedBy(s.cursor)) {
            this.lock(s);
          } else if (d.p.cancel) this.leave(s);
        } else {
          s.lockT++;
          if (d.p.cancel) { s.locked = false; G.Audio.sfx('back'); this.count = -1; }
        }
      }
      const ready = this.slots.length > 0 && this.slots.every((s) => s.locked);
      if (ready && this.count < 0) this.count = 190;
      if (!ready) this.count = -1;
      if (this.count > 0) {
        if (this.count % 50 === 0) G.Audio.sfx('select');
        this.count--;
        if (this.count === 0) {
          const sel = this.slots.map((s) => ({ slot: s.slot, dev: s.dev, hero: skinsOf(G.HEROES[s.cursor])[s.skin] || G.HEROES[s.cursor] }));
          G.Audio.sfx('go');
          G.transition(() => G.setScene('game', sel));
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, this.t, 2500 + this.t * 0.3);
      dim(ctx, 0.6);
      G.text(ctx, 'ESCOLHA SEU HEROI', G.W / 2, 8, { grad: ['#ffffff', '#fff27a', '#ff8a20'], s: 2, a: 'c', ol: '#120a1a' });
      const onBack = I().mouse.over(BACK.x, BACK.y, BACK.w, BACK.h);
      ctx.fillStyle = onBack ? 'rgba(255,64,128,0.5)' : 'rgba(18,10,26,0.75)'; ctx.fillRect(BACK.x, BACK.y, BACK.w, BACK.h);
      G.text(ctx, '< VOLTAR', BACK.x + BACK.w / 2, BACK.y + 4, { c: onBack ? '#fff27a' : '#ffffff', a: 'c', ol: '#120a1a' });
      const cw = CARD.w, ch = CARD.h;
      G.HEROES.forEach((h0, i) => {
        const x = cardX(i), y = CARD.y;
        const lock = this.lockedBy(i);
        const hover = this.slots.filter((s) => s.cursor === i && !s.locked);
        const sk = skinsOf(h0), who = lock || hover[0], h = (who && sk[who.skin]) || h0;
        ctx.fillStyle = '#120a1a'; ctx.fillRect(x - 1, y - 1, cw + 2, ch + 2);
        const g = ctx.createLinearGradient(0, y, 0, y + ch);
        g.addColorStop(0, G.shade(h.color, lock ? 0.75 : 0.45)); g.addColorStop(1, '#1a1030');
        ctx.fillStyle = g; ctx.fillRect(x, y, cw, ch);
        // speed lines
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let k = 0; k < 6; k++) ctx.fillRect(x, y + ((k * 19 + this.t) % ch), cw, 1);
        // civilians morph when locked in; rangers without civilian art just strike their pose
        const morph = h.teen ? 'teen_morph' : 'taunt';
        const pose = lock ? (lock.lockT < G.animLen(h, morph) ? G.animPose(h, morph, lock.lockT) : G.animPose(h, 'idle', this.t))
          : G.animPose(h, h.teen && h === h0 ? (hover.length ? 'teen_walk' : 'teen_idle') : hover.length ? 'walk' : 'idle', this.t);
        if (h.own) G.drawIcon(ctx, h, 'badge', x + cw / 2, y + 44, 66, lock ? 0.5 : 0.35);
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip();
        drawFigure(ctx, h, pose, x + cw / 2, y + ch - 18, 1.25, false, lock && !h.teen && lock.lockT < 6);
        ctx.restore();
        ctx.fillStyle = h.color; ctx.fillRect(x, y + ch - 14, cw, 14);
        ctx.fillStyle = G.shade(h.color, 1.4); ctx.fillRect(x, y + ch - 14, cw, 1);
        G.text(ctx, h.name, x + cw / 2, y + ch - 11, { c: '#ffffff', a: 'c', ol: '#120a1a' });
        if (sk.length > 1) {
          // skin pips + name of the skin being shown
          for (let k = 0; k < sk.length; k++) { ctx.fillStyle = k === sk.indexOf(h) ? '#fff27a' : '#3a2a50'; ctx.fillRect(x + cw / 2 - sk.length * 3 + k * 6, y + ch - 20, 4, 3); }
          if (I().mouse.over(x, y, cw, ch)) { G.text(ctx, '<', x + 4, y + ch - 24, { c: '#fff27a', ol: '#120a1a' }); G.text(ctx, '>', x + cw - 4, y + ch - 24, { c: '#fff27a', a: 'r', ol: '#120a1a' }); }
          if (who && !lock) G.text(ctx, h.skinName, x + cw / 2, y + 14, { c: '#fff27a', a: 'c', ol: '#120a1a' });
        }
        if (lock) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, cw + 2, ch + 2); ctx.lineWidth = 1;
          G.text(ctx, 'P' + (lock.slot + 1) + ' OK!', x + cw / 2, y + 4, { c: '#fff27a', a: 'c', ol: '#120a1a' });
        }
        hover.forEach((s, k) => {
          const pc = ['#ff4060', '#40a0ff', '#ffd040', '#ff60c0', '#c0c0d0', '#40e070'][s.slot];
          if ((this.t >> 2) % 2 || k > 0) { ctx.strokeStyle = pc; ctx.lineWidth = 2; ctx.strokeRect(x - 2 - k * 2, y - 2 - k * 2, cw + 4 + k * 4, ch + 4 + k * 4); ctx.lineWidth = 1; }
          G.text(ctx, 'P' + (s.slot + 1), x + 3 + k * 16, y + 4, { c: pc, ol: '#120a1a' });
        });
      });
      // details of focused hero
      const h = skinsOf(G.HEROES[this.focus])[this.focusSkin || 0] || G.HEROES[this.focus];
      const dy = 142;
      ctx.fillStyle = 'rgba(18,10,26,0.75)'; ctx.fillRect(10, dy, G.W - 20, 56);
      G.drawArt(ctx, h.portraitBig, 14, dy + 4, 48, 48);
      G.text(ctx, h.name, 68, dy + 6, { c: h.color === '#3c3c4e' ? '#c0c0d8' : G.shade(h.color, 1.2), s: 2, ol: '#120a1a' });
      G.text(ctx, h.tagline, 68, dy + 24, { c: '#ffffff' });
      G.text(ctx, 'ESPECIAL (1 BARRA): ' + h.spName, 68, dy + 35, { c: '#fff27a' });
      G.text(ctx, 'COM 2 BARRAS: ' + h.superName, 68, dy + 45, { c: '#ffb050' });
      Object.entries(h.stats).forEach(([k, v], i) => {
        const sy = dy + 8 + i * 14;
        G.text(ctx, k, 300, sy, { c: '#80e8ff' });
        for (let s = 0; s < 5; s++) { ctx.fillStyle = s < v ? h.glowColor : '#3a2a50'; ctx.fillRect(350 + s * 22, sy, 18, 6); }
      });
      // players / join prompts
      const by = 206;
      const joined = this.slots.length;
      this.slots.forEach((s, i) => {
        const pc = ['#ff4060', '#40a0ff', '#ffd040', '#ff60c0', '#c0c0d0', '#40e070'][s.slot];
        G.text(ctx, 'P' + (s.slot + 1) + ':' + s.dev.name + (s.locked ? ' OK' : ''), 12 + (i % 3) * 156, by + Math.floor(i / 3) * 10, { c: pc, ol: '#120a1a' });
      });
      if (joined < 6 && (this.t >> 5) % 2) G.text(ctx, joined ? 'MAIS JOGADORES: APERTE SOCO/START NO SEU CONTROLE' : 'CLIQUE NUM HEROI OU APERTE SOCO/START PARA ENTRAR', G.W / 2, 228, { c: '#ffffff', a: 'c', ol: '#120a1a' });
      G.text(ctx, 'P1 WASD+J/K/L  P2 SETAS+1/2/3  CONTROLE X/A/B', G.W / 2, 240, { c: '#a898d0', a: 'c' });
      G.text(ctx, 'CONFIRMA: SOCO OU CLIQUE   SKIN: CIMA/BAIXO OU < >   VOLTAR: ESC / B', G.W / 2, 251, { c: '#a898d0', a: 'c' });
      if (this.count > 0) {
        ctx.fillStyle = 'rgba(18,10,26,0.8)'; ctx.fillRect(0, 204, G.W, 36);
        G.text(ctx, 'PREPARAR! ' + Math.ceil(this.count / 64), G.W / 2, 212, { grad: ['#ffffff', '#ff8a20'], s: 3, a: 'c', ol: '#120a1a' });
      }
    },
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
