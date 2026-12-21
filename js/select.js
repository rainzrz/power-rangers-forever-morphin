'use strict';
// Character select, Castle Crashers style: one tall window per player inside a single golden frame.
// Up/down = ranger, left/right = skin, TAB (LB/RB) = season, confirm = the gem turns green.
// There is one window per ranger of the main team of player 1's season (G.CORE); the ones nobody takes are bots, shown darker.
// Everything is drawn by code; the busts come from the _painel.png of each ranger or skin folder (until then: a close-up of the sprite).
(function () {
  const I = () => G.Input;
  const INK = '#15112a', CREAM = '#fdeec8', GOLD = '#f0b840', GOLD_L = '#ffe9a8', GOLD_M = '#d59a3c', GOLD_D = '#8c5520', BROWN = '#4a2a18';
  const TITLE_PT = { RED: 'VERMELHO', BLUE: 'AZUL', YELLOW: 'AMARELO', PINK: 'ROSA', BLACK: 'PRETO', GREEN: 'VERDE', WHITE: 'BRANCO', GOLD: 'DOURADO', SILVER: 'PRATA', ORANGE: 'LARANJA', PURPLE: 'ROXO', GRAPHITE: 'GRAFITE', NAVY: 'MARINHO', CRIMSON: 'CARMESIM', 'GREEN SAMURAI': 'VERDE' };
  const PNUM = ['#ff9a30', '#6ab0ff', '#ffe040', '#60e080', '#ff80b8', '#c0a0ff'];
  const MAX = 6, SLIDE = 9; // players / ticks of the slide between two rangers

  // layout (480x270 logical pixels)
  const FRAME = { x: 4, y: 19, w: G.W - 8, h: 231 };
  const SEASON = { y: 25, h: 13 }, WIN = { y: 41, h: 146 }, PLATE = { y: 190, h: 55 }, GEM = { y: 188, r: 11 };
  const BACK = { x: 4, y: 2, w: 58, h: 15 }, BOTS = { x: G.W - 96, y: 2, w: 92, h: 15 }, START = { x: G.W / 2 - 90, y: 1, w: 180, h: 17 };
  const L = { w: Math.floor((FRAME.w - 14 - (MAX - 1) * 5) / MAX), zoom: 3, rows: 40 }; // window width, scale of the sprite, how much of it shows
  // how many windows there are: the main team of player 1's season, or more when more people joined
  let N = MAX, X0 = 0;
  function layout(n) {
    N = n; X0 = Math.round((G.W - N * L.w - (N - 1) * 5) / 2);
    FRAME.x = X0 - 7; FRAME.w = N * L.w + (N - 1) * 5 + 14;
  }
  const colX = (i) => X0 + i * (L.w + 5);
  // the main team of a season, as indices into its rangers
  function core(team) {
    const T = G.RANGERTEAMS[team], names = G.CORE[T.name];
    const L = names ? names.map((n) => T.rangers.findIndex((r) => r.name === n)).filter((i) => i >= 0) : [];
    return L.length ? L : T.rangers.slice(0, 5).map((r, i) => i);
  }

  const defsOf = (s) => G.RANGERTEAMS[s.team].defs;
  const heroOf = (s) => { const L = defsOf(s)[s.cursor].skins; return L[s.skin % L.length]; };
  const titleOf = (def) => TITLE_PT[def.title] || def.title;
  // "ARMORED RED RANGER" -> "ARMORED": the plate already says which ranger it is
  const skinLabel = (def) => def.skinName.split(' ').filter((w) => w !== def.title && w !== 'RANGER').join(' ') || def.skinName;

  const px = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  // box with clipped corners
  const box = (ctx, c, x, y, w, h) => { px(ctx, c, x + 1, y, w - 2, h); px(ctx, c, x, y + 1, w, h - 2); };
  function bevel(ctx, x, y, w, h, up = true) { // golden slab, raised or sunken
    box(ctx, BROWN, x, y, w, h); box(ctx, up ? GOLD_L : GOLD_D, x + 1, y + 1, w - 2, h - 2);
    px(ctx, up ? GOLD_D : GOLD_L, x + 2, y + 2, w - 3, h - 3); px(ctx, GOLD_M, x + 2, y + 2, w - 4, h - 4);
  }
  // text squeezed sideways when it is wider than the room it has
  function fit(ctx, str, x, y, maxW, o) {
    const t = G.textCanvas(str, o), p = t.pad, w = t.width - 2 * p, k = Math.min(1, maxW / w);
    ctx.imageSmoothingEnabled = k < 1; // squeezed letters keep all their strokes
    ctx.drawImage(t, Math.round(x - (w * k) / 2 - p * k), y - p, t.width * k, t.height);
    ctx.imageSmoothingEnabled = false;
  }
  // wide glowing chevron (dir -1 = up, 1 = down) and the small side arrows of the skins
  function chevron(ctx, x, y, dir, w, hot) {
    const rows = (c, o) => { for (let i = -w; i <= w; i++) px(ctx, c, x + i, y + dir * (o - Math.round(Math.abs(i) / 2)) - (dir < 0 ? 3 : 0), 1, 4); };
    ctx.fillStyle = INK;
    for (let i = -w - 1; i <= w + 1; i++) ctx.fillRect(x + i, y - dir * Math.round(Math.abs(i) / 2) - (dir < 0 ? 4 : 1), 1, 6);
    rows(hot ? '#ffffff' : '#fff6b0', 0);
    for (let i = -w; i <= w; i++) px(ctx, GOLD, x + i, y - dir * Math.round(Math.abs(i) / 2) - (dir < 0 ? 3 : 0) + 3, 1, 1);
  }
  function sideArrow(ctx, x, y, dir, hot) {
    for (let k = -1; k < 8; k++) px(ctx, INK, dir < 0 ? x + k : x - k, y - k - 1, 1, 2 * k + 3);
    for (let k = 0; k < 7; k++) px(ctx, hot ? '#ffffff' : k < 5 ? '#fff6b0' : GOLD, dir < 0 ? x + k : x - k, y - k, 1, 2 * k + 1);
  }

  // ---------- pictures ----------
  // Scale2x: doubles pixel art rounding the staircases, without new colours or blur
  function scale2x(src) {
    const w = src.width, h = src.height, A = new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer);
    const out = G.makeCanvas(w * 2, h * 2), g = out.getContext('2d'), im = g.createImageData(w * 2, h * 2), B = new Uint32Array(im.data.buffer);
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : A[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = at(x, y), b = at(x, y - 1), d = at(x - 1, y), f = at(x + 1, y), n = at(x, y + 1), o = y * 2 * w * 2 + x * 2, ok = b !== n && d !== f;
      B[o] = ok && d === b ? d : e; B[o + 1] = ok && b === f ? f : e;
      B[o + w * 2] = ok && d === n ? d : e; B[o + w * 2 + 1] = ok && n === f ? f : e;
    }
    g.putImageData(im, 0, 0);
    return out;
  }
  const bigOf = (fr) => fr.big4 || (fr.big4 = scale2x(scale2x(fr.c)));
  function sharp(art) { // pixel-art portrait blown up 8x in hard squares: shrinking that to any screen size stays crisp
    if (art.width > 300) return art; // painted, not pixel art
    if (art.big8) return art.big8;
    const c = G.makeCanvas(art.width * 8, art.height * 8), g = c.getContext('2d');
    g.imageSmoothingEnabled = false; g.drawImage(art, 0, 0, c.width, c.height);
    return (art.big8 = c);
  }
  const bgs = {};
  function burst(color, w, h) { // sunburst in two darks of the ranger's colour
    const key = color + w;
    if (bgs[key]) return bgs[key];
    const c = G.makeCanvas(w, h), g = c.getContext('2d'), D = G.shade(color, 0.3), M = G.shade(color, 0.45), L = G.shade(color, 0.62);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x - w / 2, dy = y - h * 0.42, ray = Math.floor((Math.atan2(dy, dx) / Math.PI + 1) * 10 + 0.25) % 2, r = Math.hypot(dx, dy) + (((x + y) & 1) ? 7 : 0);
      px(g, ray ? (r < h * 0.36 ? L : M) : r < h * 0.36 ? M : D, x, y, 1, 1);
    }
    return (bgs[key] = c);
  }
  function hero(ctx, def, x, y) { // head and chest, filling the window
    const art = def.panel; // a skin without its own panel shows the sprite
    if (art) {
      const k = 192 / art.height, b = sharp(art); // head to hands; the rest is cut by the window
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(b, x + (L.w - art.width * k) / 2, y, art.width * k, art.height * k);
      ctx.imageSmoothingEnabled = false;
      return;
    }
    const f = def.frames.idle_01, b = bigOf(f), z = L.zoom;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(b, Math.round(x + L.w / 2 - def.portrait.headX * z), y + WIN.h - L.rows * z, f.w * z, f.h * z);
  }
  function gem(ctx, x, y, ok, hot, t) { // octagon: red X = choosing, green check = ready
    const r = GEM.r, oct = (c, k) => { for (let j = -k; j <= k; j++) { const w = Math.min(k, Math.round(k * 1.45) - Math.abs(j)); px(ctx, c, x - w, y + j, 2 * w + 1, 1); } };
    const C = ok ? ['#0c5a28', '#28b84c', '#90f8a0'] : ['#7a0c18', '#d8242c', '#ff8878'];
    oct(INK, r + 1); oct(GOLD, r); oct(BROWN, r - 2); oct(C[0], r - 3); oct(hot ? C[2] : C[1], r - 4);
    px(ctx, C[2], x - 4, y - r + 4, 8, 1); px(ctx, C[2], x - r + 4, y - 3, 1, 4);
    ctx.fillStyle = '#ffffff';
    if (ok) for (let k = -3; k <= 4; k++) ctx.fillRect(x + k, y + (k < -1 ? k + 3 : 1 - k), 1, 3);
    else for (let k = -3; k <= 3; k++) { ctx.fillRect(x + k, y + k - 1, 1, 3); ctx.fillRect(x + k, y - k - 1, 1, 3); }
  }

  G.scenes.select = {
    enter() {
      this.t = 0;
      // {dev, team, cursor: ranger index in the team, skin, locked, lockT, slot, want: team being loaded, slide: {t, dx, dy, from}, noSkin}
      this.slots = [];
      // the computer's rangers, after the people's windows: {cpu: true, team, cursor, skin, want, slide, noSkin}
      // they follow player 1's season by themselves until somebody changes one of them (cpuAuto)
      this.cpu = []; this.cpuAuto = true;
      G.Audio.play('select', { fade: 0.6 });
      G.Audio.preload('stage1');
    },
    lockedBy(team, i) { return this.slots.find((s) => s.locked && s.team === team && s.cursor === i); },
    // season of the bots (player 1's) and the rangers they play: its main team, minus whoever the people are on
    botTeam() { return this.slots.length ? this.slots[0].team : 0; },
    autoCpu() {
      if (!G.Settings.bots) return []; // playing alone: the free windows stay '?'
      const team = this.botTeam(), defs = G.RANGERTEAMS[team].defs;
      if (!defs) return [];
      const taken = new Set(this.slots.filter((s) => s.team === team).map((s) => s.cursor));
      const C = core(team), free = C.filter((i) => !taken.has(i));
      return free.slice(0, Math.max(0, C.length - this.slots.length)).map((i) => this.cpuAt(team, i));
    },
    cpuAt(team, cursor) { return { cpu: true, team, cursor, skin: 0, want: -1, slide: null, noSkin: 0 }; },
    // a person fills an empty window with a bot: the first ranger of the main team nobody is on
    addCpu(team) {
      if (this.slots.length + this.cpu.length >= MAX) return;
      const c = this.cpuAt(team, 0), busy = (i) => this.taken(team, i, c);
      this.cpu.push(c); this.cpuAuto = false;
      const i = core(team).find((k) => !busy(k));
      c.cursor = i !== undefined ? i : Math.max(0, this.freeIndex(team, 0, 1, c));
      G.Audio.sfx('coin');
    },
    // bots on/off (remembered): off, the windows nobody took stay empty; a bot can still be put in one by hand
    toggleBots() {
      G.Settings.bots = !G.Settings.bots; G.Settings.save();
      this.cpu = []; this.cpuAuto = true;
      G.Audio.sfx(G.Settings.bots ? 'coin' : 'back');
    },
    removeCpu(c) { this.cpu.splice(this.cpu.indexOf(c), 1); this.cpuAuto = false; G.Audio.sfx('back'); },
    // is ranger i of a season already somebody's? a bot avoids people and the other bots; a person only confirmed people
    taken(team, i, s) {
      if (!s || !s.cpu) return !!this.lockedBy(team, i);
      return this.slots.some((q) => q.team === team && q.cursor === i) || this.cpu.some((q) => q !== s && q.team === team && q.cursor === i);
    },
    columns() { return MAX; }, // always six windows: the ones no person or bot takes show a '?'
    freeIndex(team, from, dir, s) {
      const n = G.RANGERTEAMS[team].defs.length;
      for (let k = 0; k < n; k++) {
        const i = (((from + dir * k) % n) + n) % n;
        if (!this.taken(team, i, s)) return i;
      }
      return -1; // the whole team is taken
    },
    join(dev) {
      if (this.slots.length >= MAX) return null;
      // a newcomer takes over the bot of the next window (same season, same ranger)
      // with no room left, the newcomer takes over the first bot (its season and ranger)
      if (this.cpuAuto) this.cpu = this.autoCpu();
      const full = this.slots.length + this.cpu.length >= MAX, bot = this.cpuAuto || full ? this.cpu[0] : null;
      if (bot && !this.cpuAuto) this.cpu.shift();
      const team = bot ? bot.team : this.botTeam();
      const cursor = bot ? bot.cursor : Math.max(0, this.freeIndex(team, core(team)[0] || 0, 1));
      const s = { dev, team, cursor, skin: 0, locked: false, lockT: 0, slot: this.slots.length, want: -1, slide: null, noSkin: 0, edit: -1 };
      this.slots.push(s);
      G.Audio.sfx('coin');
      return s;
    },
    lock(s) {
      if (s.want >= 0 || this.lockedBy(s.team, s.cursor)) { G.Audio.sfx('back'); return; }
      s.locked = true; s.lockT = 0; s.slide = null; s.noSkin = 0; G.Audio.sfx('morph');
      // push the other players off this ranger
      for (const o of this.slots) if (o !== s && !o.locked && o.team === s.team && o.cursor === s.cursor) { const i = this.freeIndex(o.team, o.cursor, 1); if (i >= 0) this.show(o, 0, 1, () => { o.cursor = i; o.skin = 0; }); }
      // and the bots too
      if (!this.cpuAuto) for (const c of this.cpu) if (c.team === s.team && c.cursor === s.cursor) { const i = this.freeIndex(c.team, c.cursor, 1, c); if (i >= 0) this.show(c, 0, 1, () => { c.cursor = i; c.skin = 0; }); }
    },
    // one step back: confirmed -> choosing -> out
    back(s) {
      if (s.locked) { s.locked = false; s.edit = -1; }
      else { this.slots.splice(this.slots.indexOf(s), 1); this.slots.forEach((q, i) => (q.slot = i)); }
      G.Audio.sfx('back');
    },
    exitMenu() { G.Audio.sfx('back'); G.transition(() => G.setScene('title')); },
    // everybody confirmed (the short wait keeps a double press from starting the game by accident)
    ready() { return this.slots.length > 0 && this.slots.every((s) => s.locked && s.lockT > 20) && this.cpu.every((c) => c.want < 0); },
    start() {
      const sel = this.slots.map((s) => ({ slot: s.slot, dev: s.dev, hero: heroOf(s) }));
      this.cpu.forEach((c) => sel.push({ slot: sel.length, bot: true, hero: heroOf(c) }));
      G.Audio.sfx('go');
      G.transition(() => G.setScene('game', sel));
    },
    // change what a window shows, sliding the new picture in from (dx, dy)
    show(s, dx, dy, change) { const from = heroOf(s); change(); s.noSkin = 0; s.slide = { t: 0, dx, dy, from }; },
    nextRanger(s, dir) {
      if (s.want >= 0) return;
      if (s.cpu) this.cpuAuto = false;
      const i = this.freeIndex(s.team, s.cursor + dir, dir, s);
      if (i < 0 || i === s.cursor) return;
      this.show(s, 0, dir, () => { s.cursor = i; s.skin = 0; });
      G.Audio.sfx('select');
    },
    nextSkin(s, dir) {
      if (s.want >= 0) return;
      if (s.cpu) this.cpuAuto = false;
      const n = defsOf(s)[s.cursor].skins.length;
      if (n < 2) { s.noSkin = 50; return; }
      this.show(s, dir, 0, () => { s.skin = (s.skin + dir + n) % n; });
      G.Audio.sfx('select');
    },
    // the sprites of a season are loaded the first time somebody looks at it; until then the window keeps the old ranger
    nextTeam(s, dir) {
      if (s.cpu) this.cpuAuto = false;
      const n = G.RANGERTEAMS.length, t = s.want = ((s.want >= 0 ? s.want : s.team) + dir + n) % n;
      G.Audio.sfx('select');
      const show = () => { if (s.want !== t || !defsOf(s)) return; s.want = -1; this.show(s, 0, dir, () => { s.team = t; s.skin = 0; s.cursor = Math.max(0, this.freeIndex(t, s.cpu && core(t).find((k) => !this.taken(t, k, s)) || 0, 1, s)); }); };
      if (G.RANGERTEAMS[t].defs) show();
      else G.Rangers.loadTeam(t).then(show, (e) => { console.error(e); if (s.want === t) s.want = -1; G.Audio.sfx('back'); });
    },
    // part of a window under the mouse
    zone(i) {
      const m = I().mouse, x = colX(i), mid = x + L.w / 2;
      if (m.over(mid - GEM.r, GEM.y - GEM.r, 2 * GEM.r, 2 * GEM.r)) return 'gem';
      if (m.over(x, SEASON.y, L.w, SEASON.h)) return m.x < mid ? 'season-' : 'season+';
      if (m.over(x, WIN.y, L.w, 34)) return 'up';
      if (m.over(x, WIN.y + WIN.h - 44, L.w, 44)) return 'down';
      if (m.over(x, WIN.y, 20, WIN.h)) return 'left';
      if (m.over(x + L.w - 20, WIN.y, 20, WIN.h)) return 'right';
      return m.over(x, FRAME.y, L.w, FRAME.h) ? 'card' : '';
    },
    // the mouse belongs to the KEYBOARD 1 player; right click = one step back
    updateMouse() {
      const m = I().mouse, dev = I().byId.kb1, s = this.slots.find((q) => q.dev === dev);
      if (this.ready() && m.over(START.x, START.y, START.w, START.h)) { if (m.click) this.start(); return; }
      if (m.over(BACK.x, BACK.y, BACK.w, BACK.h) && m.click) return this.exitMenu();
      if (m.over(BOTS.x, BOTS.y, BOTS.w, BOTS.h)) { if (m.click) this.toggleBots(); return; }
      if (!s) { if (m.right) return this.exitMenu(); for (let i = this.slots.length; i < N; i++) if (this.zone(i) && m.click) return this.join(dev); return; }
      // the windows of the bots: click to change them, right click to take one out, click an empty one to add one
      for (let i = this.slots.length; i < N; i++) {
        const zc = this.zone(i);
        if (!zc) continue;
        const c = this.cpu[i - this.slots.length];
        if (!c) { if (m.click) this.addCpu(s.team); else if (m.right) this.back(s); return; }
        if (m.right) return this.removeCpu(c);
        if (m.wheel) return this.nextRanger(c, m.wheel);
        if (!m.click) return;
        if (zc === 'up' || zc === 'down') this.nextRanger(c, zc === 'up' ? -1 : 1);
        else if (zc === 'left' || zc === 'right') this.nextSkin(c, zc === 'left' ? -1 : 1);
        else if (zc.startsWith('season')) this.nextTeam(c, zc === 'season-' ? -1 : 1);
        return;
      }
      if (m.right) return this.back(s);
      const z = this.zone(s.slot);
      if (!z || !(m.click || m.wheel)) return;
      if (s.locked) { if (m.click) this.back(s); return; }
      if (m.wheel) return this.nextRanger(s, m.wheel);
      if (z === 'gem' || z === 'card') this.lock(s);
      else if (z === 'up' || z === 'down') this.nextRanger(s, z === 'up' ? -1 : 1);
      else if (z === 'left' || z === 'right') this.nextSkin(s, z === 'left' ? -1 : 1);
      else this.nextTeam(s, z === 'season-' ? -1 : 1);
    },
    update() {
      this.t++;
      layout(this.columns());
      if (!this.slots.length) this.cpuAuto = true;
      if (this.cpuAuto) this.cpu = this.autoCpu();
      for (const s of this.slots.concat(this.cpu)) { if (s.slide && ++s.slide.t >= SLIDE) s.slide = null; if (s.noSkin) s.noSkin--; }
      if (G.fade.dir === 1) return; // leaving
      this.updateMouse();
      if (G.fade.dir === 1) return;
      for (const d of I().devices) {
        // bots on/off: K / space on a keyboard, SELECT on a pad (there SELECT stops being "back")
        if (d.type === 'gp' ? d.p.back : d.p.jump) { this.toggleBots(); if (d.type === 'gp' && !d.p.special) d.p.cancel = false; }
        const s = this.slots.find((q) => q.dev === d);
        if (!s) {
          if (d.p.confirm) this.join(d);
          else if (d.p.cancel && !this.slots.length) this.exitMenu();
          continue;
        }
        if (s.locked) s.lockT++;
        if (s.edit >= 0) { if (this.editCpu(s, d)) return; continue; }
        if (d.p.cancel) { this.back(s); continue; }
        if (s.locked) {
          if (d.p.right && this.slots.length < MAX) { s.edit = 0; G.Audio.sfx('select'); } // over to the bots
          if (d.p.confirm && this.ready()) return this.start();
          continue;
        }
        if (d.p.up) this.nextRanger(s, -1);
        if (d.p.down) this.nextRanger(s, 1);
        if (d.p.left) this.nextSkin(s, -1);
        if (d.p.right) this.nextSkin(s, 1);
        // TAB = next season, SHIFT = previous; on a gamepad RB = next, LB = previous
        if (d.p.morph) this.nextTeam(s, d.type === 'gp' ? -1 : 1);
        if (d.p.run) this.nextTeam(s, d.type === 'gp' ? 1 : -1);
        if (d.p.confirm) this.lock(s);
      }
    },

    // a confirmed person walks over the windows after the people's: left/right moves, up/down and TAB change the bot,
    // ESC takes it out, confirm on an empty window puts one in (and on a bot starts the game when everybody is ready)
    editCpu(s, d) {
      const E = MAX - this.slots.length;
      s.edit = Math.min(s.edit, E - 1);
      if (s.edit < 0) return false;
      const c = this.cpu[s.edit];
      if (d.p.left) { s.edit--; G.Audio.sfx('select'); return false; }
      if (d.p.right) { if (s.edit < E - 1) { s.edit++; G.Audio.sfx('select'); } return false; }
      if (d.p.cancel) { if (c) this.removeCpu(c); else { s.edit = -1; G.Audio.sfx('back'); } return false; }
      if (!c) { if (d.p.confirm) this.addCpu(s.team); return false; }
      if (d.p.up) this.nextRanger(c, -1);
      if (d.p.down) this.nextRanger(c, 1);
      if (d.p.morph) this.nextTeam(c, d.type === 'gp' ? -1 : 1);
      if (d.p.run) this.nextTeam(c, d.type === 'gp' ? 1 : -1);
      if (d.p.confirm && this.ready()) { this.start(); return true; }
      return false;
    },

    // ---------- drawing ----------
    drawFrame(ctx) {
      px(ctx, INK, 0, 0, G.W, G.H);
      const { x, y, w, h } = FRAME;
      bevel(ctx, x, y, w, h);
      for (const cx of [x + 3, x + w - 6]) for (const cy of [y + 3, y + h - 6]) { px(ctx, BROWN, cx, cy, 3, 3); px(ctx, GOLD_L, cx, cy, 2, 2); }
      for (let i = 1; i < N; i++) { const gx = colX(i) - 3; px(ctx, GOLD_D, gx, y + 5, 1, h - 10); px(ctx, GOLD_L, gx + 1, y + 5, 1, h - 10); }
      const m = I().mouse;
      G.text(ctx, '< VOLTAR', BACK.x + 5, BACK.y + 4, { c: m.over(BACK.x, BACK.y, BACK.w, BACK.h) ? GOLD : CREAM });
      // bots on/off, with its key
      const on = G.Settings.bots, bh = m.over(BOTS.x, BOTS.y, BOTS.w, BOTS.h), key = I().lastDevice && I().lastDevice.type === 'gp' ? 'SELECT' : 'K';
      box(ctx, bh ? GOLD_L : BROWN, BOTS.x, BOTS.y, BOTS.w, BOTS.h); box(ctx, on ? '#1c6a34' : '#5a1c24', BOTS.x + 1, BOTS.y + 1, BOTS.w - 2, BOTS.h - 2);
      fit(ctx, key + ': BOTS ' + (on ? 'SIM' : 'NAO'), BOTS.x + BOTS.w / 2, BOTS.y + 4, BOTS.w - 8, { c: '#ffffff' });
      if (this.ready()) {
        const hot = m.over(START.x, START.y, START.w, START.h);
        box(ctx, GOLD_L, START.x, START.y, START.w, START.h); box(ctx, hot ? '#48d868' : (this.t >> 4) % 2 ? '#28a848' : '#1c8438', START.x + 1, START.y + 1, START.w - 2, START.h - 2);
        G.text(ctx, 'INICIAR JOGO', G.W / 2, START.y + 2, { c: '#ffffff', s: 2, a: 'c', ol: '#0c4020', olw: 0.5 });
      } else G.text(ctx, 'ESCOLHA SEU RANGER', G.W / 2, 6, { grad: [GOLD_L, GOLD], a: 'c' });
    },
    drawCol(ctx, i) {
      const s = this.slots[i], x = colX(i), w = L.w, mid = Math.round(x + w / 2), bot = WIN.y + WIN.h;
      const mine = s && s.dev === I().byId.kb1, z = !s || mine ? this.zone(i) : '';
      box(ctx, INK, x - 1, WIN.y - 1, w + 2, WIN.h + 2);
      bevel(ctx, x, PLATE.y, w, PLATE.h);
      if (!s) return this.drawBot(ctx, i, z);
      const h = heroOf(s), T = G.RANGERTEAMS[s.want >= 0 ? s.want : s.team], group = defsOf(s);
      // season
      box(ctx, BROWN, x, SEASON.y, w, SEASON.h); box(ctx, z.startsWith('season') && !s.locked ? '#4a3468' : INK, x + 1, SEASON.y + 1, w - 2, SEASON.h - 2);
      const full = T.name.toUpperCase(), room = w - 24;
      fit(ctx, G.textW(full) <= room * 1.4 ? full : T.short, mid, SEASON.y + 3, room, { c: CREAM });
      if (!s.locked) for (const d of [-1, 1]) for (let k = 0; k < 4; k++) px(ctx, GOLD, mid + d * (w / 2 - 5 - k) - (d > 0 ? 1 : 0), SEASON.y + 6 - k, 1, 2 * k + 1);
      // window
      const y = WIN.y, morph = s.locked && h.teen && s.lockT < G.animLen(h, 'morph');
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, WIN.h); ctx.clip();
      const scene = (def, ox, oy) => { ctx.drawImage(burst(def.color, w, WIN.h), x + ox, y + oy); hero(ctx, def, x + ox, y + oy); };
      if (s.locked && s.lockT < 5) px(ctx, '#ffffff', x, y, w, WIN.h);
      else if (morph) {
        ctx.drawImage(burst(h.color, w, WIN.h), x, y);
        G.drawFigure(ctx, h, G.animPose(h, 'morph', s.lockT), mid, bot - 18, 1);
      } else if (s.slide) {
        const q = s.slide, k = Math.pow(1 - q.t / SLIDE, 2), ox = Math.round(q.dx * k * w), oy = Math.round(q.dy * k * WIN.h);
        scene(q.from, ox - q.dx * w, oy - q.dy * WIN.h); scene(h, ox, oy);
      } else scene(h, 0, 0);
      if (s.want >= 0) { px(ctx, 'rgba(21,17,42,0.7)', x, y, w, WIN.h); G.text(ctx, 'CARREGANDO', mid, y + 70, { c: CREAM, a: 'c' }); }
      ctx.restore();
      if (!s.locked) {
        const bob = Math.round(Math.sin(this.t * 0.12) * 1.5);
        chevron(ctx, mid, y + 8 - bob, -1, 14, z === 'up'); chevron(ctx, mid, bot - 18 + bob, 1, 14, z === 'down');
        // where we are in the team: one dot per ranger
        const n = group.length, dy = Math.min(8, Math.floor((WIN.h - 60) / n)), y0 = y + Math.round((WIN.h - n * dy) / 2);
        group.forEach((d, k) => {
          const on = k === s.cursor, taken = this.lockedBy(s.team, k);
          px(ctx, on ? '#ffffff' : INK, x + 3, y0 + k * dy, on ? 6 : 4, 6); px(ctx, taken ? '#443c5c' : d.color, x + 4, y0 + k * dy + 1, on ? 4 : 2, 4);
        });
        const sk = group[s.cursor].skins.length;
        if (sk > 1 && s.want < 0) {
          sideArrow(ctx, x + 12 - bob, y + 84, -1, z === 'left'); sideArrow(ctx, x + w - 4 + bob, y + 84, 1, z === 'right');
        }
        if (s.noSkin) { px(ctx, INK, x, y + 66, w, 13); G.text(ctx, 'SEM SKINS', mid, y + 69, { c: GOLD, a: 'c' }); }
      } else if (!morph) { px(ctx, INK, x, bot - 31, w, 18); px(ctx, '#28a848', x, bot - 30, w, 16); fit(ctx, 'PRONTO!', mid, bot - 29, w - 6, { c: '#ffffff', s: 2 }); }
      // plate: device and player at both sides of the gem, name, colour or skin, stats
      const P = PLATE.y, num = s.dev.name.slice(-1), pad = s.dev.type === 'gp';
      G.text(ctx, (pad ? 'C' : 'T') + num, x + 5, P + 4, { c: BROWN });
      const pn = i + 1 + 'P', pw = G.textW(pn);
      px(ctx, INK, x + w - pw - 8, P + 2, pw + 5, 10); G.text(ctx, pn, x + w - 5, P + 4, { c: PNUM[i], a: 'r' });
      px(ctx, GOLD_D, x + 3, P + 13, w - 6, 18); px(ctx, CREAM, x + 4, P + 14, w - 8, 16);
      fit(ctx, h.name, mid, P + 15, w - 12, { c: INK, s: 2 });
      fit(ctx, s.skin ? skinLabel(h) : titleOf(h), mid, P + 34, w - 8, { c: BROWN });
      [['F', 'POWER'], ['V', 'SPEED'], ['A', 'RANGE']].forEach(([l, k], r) => { // forca, velocidade, alcance
        const sx = Math.round(mid - 29) + r * 21;
        G.text(ctx, l, sx, P + 44, { c: BROWN });
        for (let q = 0; q < 5; q++) px(ctx, q < h.stats[k] ? BROWN : '#b07c30', sx + 7 + q * 2, P + 45, 1, 5);
      });
      gem(ctx, mid, GEM.y, s.locked, z === 'gem');
    },
    // a window no person took: the ranger the computer will play, darker, with CPU on it; or an empty one with a '?'
    drawBot(ctx, i, z) {
      const x = colX(i), w = L.w, mid = Math.round(x + w / 2), y = WIN.y, c = this.cpu[i - this.slots.length];
      const h = c && heroOf(c), T = G.RANGERTEAMS[c ? (c.want >= 0 ? c.want : c.team) : this.botTeam()];
      const ed = this.slots.find((q) => q.edit >= 0 && this.slots.length + q.edit === i); // a person changing this one
      const owner = this.slots.some((q) => q.dev === I().byId.kb1), hot = !!z || !!ed;
      box(ctx, BROWN, x, SEASON.y, w, SEASON.h); box(ctx, c && (ed || (owner && z.startsWith('season'))) ? '#4a3468' : INK, x + 1, SEASON.y + 1, w - 2, SEASON.h - 2);
      const full = T.name.toUpperCase(), room = w - (c && hot ? 24 : 10);
      fit(ctx, G.textW(full) <= room * 1.4 ? full : T.short, mid, SEASON.y + 3, room, { c: c && hot ? CREAM : '#8a80a8' });
      if (c && (ed || (owner && z))) for (const dd of [-1, 1]) for (let k = 0; k < 4; k++) px(ctx, GOLD, mid + dd * (w / 2 - 5 - k) - (dd > 0 ? 1 : 0), SEASON.y + 6 - k, 1, 2 * k + 1);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, WIN.h); ctx.clip();
      const scene = (def, ox, oy) => { ctx.drawImage(burst(def.color, w, WIN.h), x + ox, y + oy); hero(ctx, def, x + ox, y + oy); };
      if (c && c.slide) {
        const q = c.slide, k = Math.pow(1 - q.t / SLIDE, 2), ox = Math.round(q.dx * k * w), oy = Math.round(q.dy * k * WIN.h);
        scene(q.from, ox - q.dx * w, oy - q.dy * WIN.h); scene(h, ox, oy);
      } else if (h) scene(h, 0, 0); else px(ctx, '#332a58', x, y, w, WIN.h);
      px(ctx, ed ? 'rgba(14,10,30,0.2)' : hot ? 'rgba(14,10,30,0.4)' : 'rgba(14,10,30,0.62)', x, y, w, WIN.h);
      if (!c) G.text(ctx, '?', mid, y + 50, { c: ed ? '#a098d0' : '#5a5088', s: 4, a: 'c' });
      if (c && c.want >= 0) { px(ctx, 'rgba(21,17,42,0.7)', x, y, w, WIN.h); G.text(ctx, 'CARREGANDO', mid, y + 70, { c: CREAM, a: 'c' }); }
      ctx.restore();
      if (c) { px(ctx, INK, x, y + 6, w, 15); fit(ctx, 'CPU', mid, y + 8, w - 8, { c: '#b0a8d0', s: 1 }); }
      if (ed) { // the frame of the person changing it, in their colour, and the arrows
        const pc = PNUM[ed.slot];
        px(ctx, pc, x - 1, y - 1, w + 2, 2); px(ctx, pc, x - 1, y + WIN.h - 1, w + 2, 2); px(ctx, pc, x - 1, y - 1, 2, WIN.h + 2); px(ctx, pc, x + w - 1, y - 1, 2, WIN.h + 2);
        const tag = ed.slot + 1 + 'P', tw = G.textW(tag);
        px(ctx, INK, x + w - tw - 6, y + 24, tw + 4, 10); G.text(ctx, tag, x + w - 4, y + 26, { c: pc, a: 'r' });
        if (c) { const bob = Math.round(Math.sin(this.t * 0.12) * 1.5); chevron(ctx, mid, y + 26 - bob, -1, 14, false); chevron(ctx, mid, y + WIN.h - 18 + bob, 1, 14, false); }
        else { px(ctx, 'rgba(14,10,30,0.75)', x, y + 88, w, 20); fit(ctx, '+ BOT', mid, y + 91, w - 8, { c: GOLD, s: 2, ol: INK }); }
      } else if (i === this.slots.length && ((this.t >> 5) % 3 || (z && !owner))) { // the next one to be taken by a person
        px(ctx, 'rgba(14,10,30,0.75)', x, y + 52, w, 38);
        fit(ctx, 'APERTE', mid, y + 55, w - 8, { c: CREAM, s: 2, ol: INK }); fit(ctx, 'START', mid, y + 73, w - 8, { c: GOLD, s: 2, ol: INK });
      }
      const P = PLATE.y;
      if (c) G.text(ctx, 'CPU', x + 5, P + 4, { c: BROWN });
      px(ctx, GOLD_D, x + 3, P + 13, w - 6, 18); px(ctx, '#b8a888', x + 4, P + 14, w - 8, 16);
      if (h) { fit(ctx, h.name, mid, P + 15, w - 12, { c: '#3a3450', s: 2 }); fit(ctx, c.skin ? skinLabel(h) : titleOf(h), mid, P + 34, w - 8, { c: BROWN }); }
      else fit(ctx, '?', mid, P + 15, w - 12, { c: '#3a3450', s: 2 });
      fit(ctx, h ? 'BOT' : 'VAGO', mid, P + 44, w - 8, { c: '#6a4a28' });
    },
    draw(ctx) {
      layout(this.columns());
      this.drawFrame(ctx);
      for (let i = 0; i < N; i++) this.drawCol(ctx, i);
      const pad = I().lastDevice && I().lastDevice.type === 'gp';
      const ed = this.slots.find((q) => q.edit >= 0 && q.dev === I().lastDevice), ok = pad ? 'A' : 'SOCO', no = pad ? 'B' : 'ESC';
      const help = ed ? (this.cpu[ed.edit] ? 'CIMA/BAIXO: RANGER   ' + (pad ? 'LB/RB' : 'TAB') + ': TEMPORADA   ' + no + ': TIRAR BOT   LADOS: ANDAR' : ok + ': POR UM BOT   LADOS: ANDAR   ' + no + ': VOLTAR')
        : this.ready() ? ok + ': COMECAR   DIREITA: ESCOLHER OS BOTS   ' + no + ': MUDAR' : null;
      G.text(ctx, help || 'CIMA/BAIXO: RANGER   LADOS: SKIN   ' + (pad ? 'LB/RB' : 'TAB') + ': TEMPORADA   ' + (pad ? 'A' : 'SOCO') + ': OK', G.W / 2, 256, { c: '#9a90c8', a: 'c' });
    },
  };
})();
