'use strict';
// Character select: one card per player. A player joins, picks a colour (= ranger) on the card's own panel and confirms.
// Everything is drawn by code; the busts come from art/raw/portrait_<colour>.png (until then: a close-up of the sprite).
(function () {
  const I = () => G.Input;
  const INK = '#15112a', CREAM = '#fce6c0', GOLD = '#f0b840', LINE = '#3c3868', OFF = '#8c7c98', OFF_DARK = '#5c5078';
  const COLOR_NAME = { RED: 'VERMELHO', BLUE: 'AZUL', YELLOW: 'AMARELO', PINK: 'ROSA', BLACK: 'PRETO', GREEN: 'VERDE' };
  // player number badges
  const PNUM = [['#fff0c0', '#e08820'], ['#e0f0ff', '#4a8ae8'], ['#fff6a0', '#e8a810'], ['#e0ffd8', '#30a850'], ['#ffe0f0', '#f060a0'], ['#f0e8ff', '#9070d0']];

  // layout (480x270 logical pixels)
  const N = 6, CW = 69, CH = 166, GAP = 5, CY = 80, CX0 = Math.round((G.W - N * CW - (N - 1) * GAP) / 2);
  const cardX = (i) => CX0 + i * (CW + GAP);
  const WIN = { x: 7, y: 39, w: CW - 14, h: 88 }, HEAD_H = 34;          // portrait window, relative to the card
  const PANEL = { x: 1, y: WIN.y + HEAD_H + 1, w: CW - 2, h: 55 };      // colour panel (covers the lower part of the window)
  const CELL = { w: 21, h: 19, x: PANEL.x + 2, y: PANEL.y + 13, cols: 3 };
  const BACK = { x: 16, y: 15, w: 58, h: 15 };
  const PLATE = { x: (G.W - 222) / 2, y: 25, w: 222, h: 26 };           // title; becomes the start button when everybody is ready

  const SKIN = { y: 26, h: 12 };                                        // skin selector: the line under the name
  const heroOf = (s) => { const L = G.HEROES[s.cursor].skins; return L[s.skin % L.length]; };
  // "ARMORED RED RANGER" -> "ARMORED": the card already says which ranger it is
  const skinLabel = (def) => { const t = def.skinName.split(' ').filter((w) => w !== def.id && w !== 'RANGER').join(' ') || def.skinName; return t.length > 9 ? t.slice(0, 8) + '.' : t; };

  const px = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  // rectangle with a stair-stepped cut corner at the top right
  function cutRect(ctx, c, x, y, w, h, cut) {
    ctx.fillStyle = c;
    for (let r = 0; r < cut; r++) ctx.fillRect(x, y + r, w - cut + r, 1);
    ctx.fillRect(x, y + cut, w, h - cut);
  }
  function frame(ctx, c, x, y, w, h) { px(ctx, c, x, y, w, 1); px(ctx, c, x, y + h - 1, w, 1); px(ctx, c, x, y, 1, h); px(ctx, c, x + w - 1, y, 1, h); }
  // small square-spiral ornament, mirrored into each corner
  const FRET = ['1111111', '1.....1', '1.111.1', '1.1.1.1', '1.1...1', '1.11111', '1......'];
  function fret(ctx, c, x, y, sx, sy) {
    ctx.fillStyle = c;
    FRET.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '1') ctx.fillRect(x + (sx > 0 ? i : 6 - i), y + (sy > 0 ? j : 6 - j), 1, 1); });
  }
  function arrow(ctx, c, x, y, dir) { for (let k = 0; k < 4; k++) px(ctx, c, dir < 0 ? x + k : x + 3 - k, y + 3 - k, 1, k * 2 + 1); }
  // taller letters for names that would not fit at double size
  function name(ctx, str, x, y, maxW, c) {
    if (G.textW(str, 2) <= maxW) { G.text(ctx, str, x, y, { c, s: 2, a: 'c' }); return; }
    const t = G.textCanvas(str, { c });
    ctx.drawImage(t, Math.round(x - t.width / 2), y, t.width, 14);
  }

  // Bust for the window: painted portrait, or a 2x close-up of the idle sprite. `h` = visible height, from the top of the head.
  function bust(ctx, def, x, y, w, h) {
    const art = def === G.HEROES.find((q) => q.id === def.id) && G.Art.cv['portrait_' + def.id.toLowerCase()]; // skins: always the sprite
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (art) {
      const small = h < WIN.h, k = Math.max(w / art.width, WIN.h / art.height) * (small ? 0.6 : 1); // small: just the head
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(art, x + (w - art.width * k) / 2, y - (small ? 2 : 0), art.width * k, art.height * k);
    } else {
      const f = def.frames.idle_01;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.c, Math.round(x + w / 2 - def.portrait.headX * 2), y + 4, f.w * 2, f.h * 2);
    }
    ctx.restore();
  }
  let shade = null;
  function joinShape(ctx, x, y) { // silhouette on the empty cards
    if (!shade) {
      const c = G.makeCanvas(WIN.w * 4, WIN.h * 4), g = c.getContext('2d'), d = G.HEROES[0];
      const f = d.frames.teen_idle_01 || d.frames.idle_01, k = 8;
      g.imageSmoothingEnabled = false;
      g.drawImage(f.c, c.width / 2 - f.w * k / 2, 48, f.w * k, f.h * k);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#2a2444'; g.fillRect(0, 0, c.width, c.height);
      shade = c;
    }
    ctx.drawImage(shade, x, y, WIN.w, WIN.h);
  }

  G.scenes.select = {
    enter() {
      this.t = 0;
      this.slots = []; // {dev, cursor: hero index, skin, locked, lockT, slot}
      G.Audio.play('select', { fade: 0.6 });
      G.Audio.preload('stage1');
    },
    lockedBy(i) { return this.slots.find((s) => s.locked && s.cursor === i); },
    freeIndex(from, dir) {
      for (let k = 0; k < N; k++) {
        const i = (from + dir * k + N * N) % N;
        if (!this.lockedBy(i)) return i;
      }
      return from;
    },
    join(dev) {
      if (this.slots.length >= N) return null;
      const s = { dev, cursor: this.freeIndex(this.slots.length, 1), skin: 0, locked: false, lockT: 0, slot: this.slots.length };
      this.slots.push(s);
      G.Audio.sfx('coin');
      return s;
    },
    lock(s) {
      if (this.lockedBy(s.cursor)) { G.Audio.sfx('back'); return; }
      s.locked = true; s.lockT = 0; G.Audio.sfx('morph');
      // push the other players' cursors off this ranger
      for (const o of this.slots) if (o !== s && !o.locked && o.cursor === s.cursor) { o.cursor = this.freeIndex(o.cursor, 1); o.skin = 0; }
    },
    // one step back: confirmed -> choosing -> out
    back(s) {
      if (s.locked) s.locked = false;
      else { this.slots.splice(this.slots.indexOf(s), 1); this.slots.forEach((q, i) => (q.slot = i)); }
      G.Audio.sfx('back');
    },
    exitMenu() { G.Audio.sfx('back'); G.transition(() => G.setScene('title')); },
    // everybody confirmed (the short wait keeps a double press from starting the game by accident)
    ready() { return this.slots.length > 0 && this.slots.every((s) => s.locked && s.lockT > 20); },
    start() {
      const sel = this.slots.map((s) => ({ slot: s.slot, dev: s.dev, hero: heroOf(s) }));
      G.Audio.sfx('go');
      G.transition(() => G.setScene('game', sel));
    },
    move(s, i) { if (i !== s.cursor && !this.lockedBy(i)) { s.cursor = i; s.skin = 0; G.Audio.sfx('select'); } },
    nextSkin(s, dir) {
      const n = G.HEROES[s.cursor].skins.length;
      if (n > 1) { s.skin = (s.skin + dir + n) % n; G.Audio.sfx('select'); }
    },
    // the mouse belongs to the KEYBOARD 1 player; right click = one step back
    updateMouse() {
      const m = I().mouse, dev = I().byId.kb1, s = this.slots.find((q) => q.dev === dev);
      if (m.over(BACK.x, BACK.y, BACK.w, BACK.h) && m.click) return this.exitMenu();
      if (m.over(PLATE.x, PLATE.y, PLATE.w, PLATE.h) && m.click && this.ready()) return this.start();
      if (m.right) return s ? this.back(s) : this.exitMenu();
      const i = [0, 1, 2, 3, 4, 5].findIndex((k) => m.over(cardX(k), CY, CW, CH));
      if (!s) { if (i >= this.slots.length && m.click) this.join(dev); return; }
      if (i !== s.slot) return;
      if (s.locked) { if (m.click) this.back(s); return; }
      const x = cardX(i), col = Math.floor((m.x - x - CELL.x) / CELL.w), row = Math.floor((m.y - CY - CELL.y) / CELL.h);
      if (m.over(x, CY + SKIN.y, CW, SKIN.h) && G.HEROES[s.cursor].skins.length > 1) { if (m.click) this.nextSkin(s, m.x < x + CW / 2 ? -1 : 1); return; }
      if (col >= 0 && col < CELL.cols && row >= 0 && row < 2) {
        const h = row * CELL.cols + col;
        if (m.moved || m.click) this.move(s, h);
        if (m.click) { if (this.lockedBy(h)) G.Audio.sfx('back'); else this.lock(s); }
      } else if (m.click && m.y < CY + PANEL.y) this.lock(s); // the portrait confirms the shown ranger
    },
    update() {
      this.t++;
      if (G.fade.dir === 1) return; // leaving
      this.updateMouse();
      if (G.fade.dir === 1) return;
      for (const d of I().devices) {
        const s = this.slots.find((q) => q.dev === d);
        if (!s) {
          if (d.p.confirm) this.join(d);
          else if (d.p.cancel && !this.slots.length) this.exitMenu();
          continue;
        }
        if (s.locked) s.lockT++;
        if (d.p.cancel) { this.back(s); continue; }
        if (s.locked) { if (d.p.confirm && this.ready()) return this.start(); continue; }
        if (d.p.left) this.move(s, this.freeIndex(s.cursor - 1, -1));
        if (d.p.right) this.move(s, this.freeIndex(s.cursor + 1, 1));
        if (d.p.up || d.p.down) this.move(s, this.freeIndex(s.cursor + CELL.cols, 1));
        if (d.p.run || d.p.morph || (d.type !== 'gp' && d.p.jump)) this.nextSkin(s, 1);
        if (d.p.confirm) this.lock(s);
      }
    },

    // ---------- drawing ----------
    drawBack(ctx) {
      px(ctx, INK, 0, 0, G.W, G.H);
      const a = 6, b = G.W - 7, c = G.H - 7;
      px(ctx, LINE, a + 12, a, b - a - 23, 1); px(ctx, LINE, a + 12, c, b - a - 23, 1);
      px(ctx, LINE, a, a + 12, 1, c - a - 23); px(ctx, LINE, b, a + 12, 1, c - a - 23);
      for (const [x, sx] of [[a - 1, 1], [b - 5, -1]]) for (const [y, sy] of [[a - 1, 1], [c - 5, -1]]) {
        fret(ctx, LINE, x, y, sx, sy);
        px(ctx, LINE, sx > 0 ? x + 8 : x - 3, sy > 0 ? y + 1 : y + 5, 2, 1);
        px(ctx, LINE, sx > 0 ? x + 1 : x + 5, sy > 0 ? y + 8 : y - 3, 1, 2);
      }
      // title plate with the rails at both sides
      const go = this.ready(), tw = PLATE.w, tx = PLATE.x, ty = PLATE.y, th = PLATE.h;
      const hot = go && I().mouse.over(tx, ty, tw, th);
      for (const [x0, x1] of [[20, tx - 5], [tx + tw + 5, G.W - 20]]) {
        px(ctx, LINE, x0, 36, x1 - x0, 1); px(ctx, LINE, x0, 40, x1 - x0, 1);
        for (const x of [x0, x1 - 1]) { px(ctx, LINE, x, 33, 1, 4); px(ctx, LINE, x, 40, 1, 4); }
        for (let x = x0 + 34; x < x1 - 10; x += 2) px(ctx, LINE, x, 43 + ((x >> 1) & 1), 1, 1);
      }
      const edge = go ? GOLD : CREAM;
      px(ctx, edge, tx + 2, ty, tw - 4, th); px(ctx, edge, tx, ty + 2, tw, th - 4); px(ctx, edge, tx + 1, ty + 1, tw - 2, th - 2);
      px(ctx, '#2a2650', tx + 2, ty + 2, tw - 4, th - 4); px(ctx, hot ? '#6a3010' : go && (this.t >> 4) % 2 ? '#3a2030' : INK, tx + 4, ty + 4, tw - 8, th - 8);
      G.text(ctx, go ? 'INICIAR JOGO' : 'ESCOLHA SEU HEROI', G.W / 2, ty + 6, { grad: go ? ['#fff8d0', '#ff9020'] : ['#fff8e0', '#f4cf90'], s: 2, a: 'c', sh: '#6a4818' });
      const on = I().mouse.over(BACK.x, BACK.y, BACK.w, BACK.h);
      G.text(ctx, '< VOLTAR', BACK.x + 5, BACK.y + 4, { c: on ? GOLD : CREAM });
      G.text(ctx, G.HEROES.length + ' RANGERS', G.W - 21, BACK.y + 4, { c: CREAM, a: 'r' });
    },
    drawNumber(ctx, i, x, off) {
      const w = 31, bx = Math.round(x + CW / 2 - w / 2), by = CY - 9, s = i + 1 + 'P';
      px(ctx, off ? OFF : CREAM, bx + 2, by, w - 4, 19); px(ctx, off ? OFF : CREAM, bx, by + 2, w, 15);
      px(ctx, INK, bx + 2, by + 1, w - 4, 17); px(ctx, INK, bx + 1, by + 2, w - 2, 15);
      G.text(ctx, s, bx + w / 2, by + 3, off ? { c: OFF, s: 2, a: 'c' } : { grad: PNUM[i], s: 2, a: 'c' });
    },
    drawCard(ctx, i) {
      const s = this.slots[i], x = cardX(i), y = CY, mid = x + CW / 2;
      const wx = x + WIN.x, wy = y + WIN.y;
      if (!s) {
        const hot = I().mouse.over(x, y, CW, CH) && !this.slots.some((q) => q.dev === I().byId.kb1);
        cutRect(ctx, hot ? CREAM : OFF_DARK, x, y, CW, CH, 11); cutRect(ctx, hot ? '#a898b4' : OFF, x + 2, y + 2, CW - 4, CH - 4, 10);
        G.text(ctx, 'JOIN', mid, y + 18, { c: INK, s: 2, a: 'c' });
        px(ctx, '#201a38', wx - 2, wy - 2, WIN.w + 4, WIN.h + 4); px(ctx, '#4c4470', wx, wy, WIN.w, WIN.h);
        joinShape(ctx, wx, wy);
        const first = i === this.slots.length;
        if (!first || (this.t >> 5) % 2 === 0 || hot) { G.text(ctx, first ? 'APERTE' : 'AGUARDA', mid, y + 136, { c: INK, a: 'c' }); G.text(ctx, first ? 'START' : 'JOGADOR', mid, y + 147, { c: INK, a: 'c' }); }
        this.drawNumber(ctx, i, x, true);
        return;
      }
      const h = heroOf(s), edge = s.locked ? h.color : GOLD;
      if (!s.locked) { // glow around the card being edited
        const a = 0.16 + 0.08 * Math.sin(this.t * 0.1);
        for (let k = 1; k <= 3; k++) { ctx.fillStyle = `rgba(255,190,70,${a / k})`; ctx.fillRect(x - k, y - k, CW + 2 * k, CH + 2 * k); }
        px(ctx, INK, x + CW - 11, y, 11, 11);
      }
      cutRect(ctx, edge, x, y, CW, CH, 11); cutRect(ctx, INK, x + 2, y + 2, CW - 4, CH - 4, 10); cutRect(ctx, CREAM, x + 3, y + 3, CW - 6, CH - 6, 10);
      // folded corner and edge notches
      for (let k = 0; k < 7; k++) px(ctx, edge, x + CW - 13, y + 6 + k, k + 1, 1);
      for (let k = 0; k < 3; k++) { px(ctx, edge, x + 10 + k, y + 2, 5 - 2 * k, k + 1); px(ctx, edge, x + CW - 5 + k, y + 62 + k, 3 - k, 7 - 2 * k); px(ctx, edge, x + 2, y + 128 + k, 3 - k, 7 - 2 * k); }
      name(ctx, h.name, mid, y + 14, CW - 8, INK);
      const many = h.skins.length > 1, choose = many && !s.locked;
      if (choose) {
        px(ctx, I().mouse.over(x, y + SKIN.y, CW, SKIN.h) && s.dev === I().byId.kb1 ? '#4a3468' : INK, x + 4, y + 28, CW - 8, 9);
        arrow(ctx, GOLD, x + 6, y + 29, -1); arrow(ctx, GOLD, x + CW - 10, y + 29, 1);
      }
      G.text(ctx, many && (choose || s.skin) ? skinLabel(h) : 'MMPR', mid, y + 29, { c: choose ? CREAM : INK, a: 'c' });
      // portrait window
      px(ctx, INK, wx - 2, wy - 2, WIN.w + 4, WIN.h + 4); px(ctx, CREAM, wx, wy, WIN.w, WIN.h);
      const A = h.anims.morph, morph = s.locked && h.teen && s.lockT < G.animLen(h, 'morph');
      if (s.locked && s.lockT < 5) px(ctx, '#ffffff', wx, wy, WIN.w, WIN.h);
      else if (morph && A) {
        px(ctx, G.shade(h.color, 0.35), wx, wy, WIN.w, WIN.h);
        ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, WIN.w, WIN.h); ctx.clip();
        G.drawFigure(ctx, h, G.animPose(h, 'morph', s.lockT), mid, wy + WIN.h - 10, 1);
        ctx.restore();
      } else bust(ctx, h, wx, wy, WIN.w, s.locked ? WIN.h : HEAD_H);
      if (!s.locked) this.drawColors(ctx, s, x, y);
      else if (!morph) { px(ctx, h.color, wx, wy + WIN.h - 12, WIN.w, 12); px(ctx, INK, wx, wy + WIN.h - 13, WIN.w, 1); G.text(ctx, 'PRONTO!', mid, wy + WIN.h - 9, { c: '#ffffff', a: 'c', ol: INK }); }
      // stats
      [['POW', 'POWER'], ['SPD', 'SPEED'], ['RNG', 'RANGE']].forEach(([l, k], r) => {
        const sy = y + 134 + r * 10;
        G.text(ctx, l, x + 7, sy, { c: INK });
        for (let q = 0; q < 5; q++) {
          const bx = x + 28 + q * 7;
          px(ctx, q < h.stats[k] ? INK : h.color, bx, sy, 6, 7);
          if (q >= h.stats[k]) px(ctx, CREAM, bx + 1, sy + 1, 4, 5);
        }
      });
      this.drawNumber(ctx, i, x, false);
      // who is playing on this card
      const tag = s.dev.name, tagw = G.textW(tag) + 8, g = s.locked ? h.color : GOLD;
      px(ctx, g, Math.round(mid - tagw / 2), 55, tagw, 13); px(ctx, INK, Math.round(mid - tagw / 2) + 1, 56, tagw - 2, 11);
      G.text(ctx, tag, mid, 58, { c: CREAM, a: 'c' });
    },
    drawColors(ctx, s, x, y) {
      const p = { x: x + PANEL.x, y: y + PANEL.y }, mx = x + CW / 2;
      px(ctx, INK, p.x, p.y, PANEL.w, PANEL.h); frame(ctx, GOLD, p.x, p.y, PANEL.w, PANEL.h);
      for (const [cx, cy] of [[p.x, p.y], [p.x + PANEL.w - 3, p.y], [p.x, p.y + PANEL.h - 3], [p.x + PANEL.w - 3, p.y + PANEL.h - 3]]) px(ctx, GOLD, cx, cy, 3, 3);
      const label = COLOR_NAME[G.HEROES[s.cursor].id], lw = G.textW(label);
      G.text(ctx, label, mx, p.y + 4, { c: CREAM, a: 'c' });
      arrow(ctx, GOLD, Math.round(mx - lw / 2) - 6, p.y + 4, -1); arrow(ctx, GOLD, Math.round(mx + lw / 2) + 2, p.y + 4, 1);
      G.HEROES.forEach((h, k) => {
        const cx = x + CELL.x + (k % CELL.cols) * CELL.w, cy = y + CELL.y + Math.floor(k / CELL.cols) * CELL.h;
        const taken = this.lockedBy(k), on = k === s.cursor;
        px(ctx, on ? G.shade(h.color, 0.6) : '#241e40', cx + 1, cy + 1, CELL.w - 2, CELL.h - 2);
        ctx.save(); ctx.beginPath(); ctx.rect(cx + 1, cy + 1, CELL.w - 2, CELL.h - 2); ctx.clip();
        if (taken) ctx.globalAlpha = 0.25;
        G.drawArt(ctx, h.portrait, cx + 1, cy + 1, 20, 20);
        ctx.restore();
        if (taken) G.text(ctx, taken.slot + 1 + 'P', cx + CELL.w / 2, cy + 6, { c: CREAM, a: 'c', ol: INK });
        if (on && (this.t >> 3) % 4) frame(ctx, '#ffe070', cx, cy, CELL.w, CELL.h);
      });
    },
    draw(ctx) {
      this.drawBack(ctx);
      for (let i = 0; i < N; i++) this.drawCard(ctx, i);
      G.text(ctx, this.ready() ? 'SOCO / START OU CLIQUE EM INICIAR: COMECAR    ESC / B: MUDAR' : 'DIRECIONAL: COR   PULO / LB: SKIN   SOCO: CONFIRMAR   ESC / B: VOLTAR', G.W / 2, 252, { c: '#8a80b8', a: 'c' });
    },
  };
})();
