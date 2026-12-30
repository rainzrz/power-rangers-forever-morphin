'use strict';
// Character select, Castle Crashers style: 6 slots inside a single golden frame.
// Up/down = ranger, left/right = skin, TAB (LB/RB) = season, confirm = the gem turns green.
// Each non-human slot has an on-screen BOT: SIM / BOT: NAO toggle.
// When a new player (P2, P3...) joins, they take over a bot slot and their slot is strictly protected.
// Versus (from the bonus modes): windows 1-3 are one team and 4-6 the other; the same ranger can be on both sides.
(function () {
  const I = () => G.Input;
  const INK = '#15112a', CREAM = '#fdeec8', GOLD = '#f0b840', GOLD_L = '#ffe9a8', GOLD_M = '#d59a3c', GOLD_D = '#8c5520', BROWN = '#4a2a18';
  const TITLE_PT = { RED: 'VERMELHO', BLUE: 'AZUL', YELLOW: 'AMARELO', PINK: 'ROSA', BLACK: 'PRETO', GREEN: 'VERDE', WHITE: 'BRANCO', GOLD: 'DOURADO', SILVER: 'PRATA', ORANGE: 'LARANJA', PURPLE: 'ROXO', GRAPHITE: 'GRAFITE', NAVY: 'MARINHO', CRIMSON: 'CARMESIM', 'GREEN SAMURAI': 'VERDE' };
  const PNUM = ['#ff9a30', '#6ab0ff', '#ffe040', '#60e080', '#ff80b8', '#c0a0ff'];
  const MAX = 6, SLIDE = 9;

  // layout (480x270 logical pixels) — reclaimed bottom legend space for cleaner plates
  const FRAME = { x: 4, y: 20, w: G.W - 8, h: 244 };
  const SEASON = { y: 26, h: 14 }, WIN = { y: 43, h: 146 }, GEM = { y: 189, r: 10 }, PLATE = { y: 192, h: 66 };
  const BACK = { x: 4, y: 2, w: 62, h: 15 }, START = { x: G.W / 2 - 68, y: 2, w: 136, h: 16 }, INV = { x: G.W - 96, y: 1, w: 92, h: 16 };
  const L = { w: Math.floor((FRAME.w - 14 - (MAX - 1) * 5) / MAX), zoom: 3, rows: 40 };
  const N = MAX, X0 = Math.round((G.W - N * L.w - (N - 1) * 5) / 2);
  FRAME.x = X0 - 7;
  FRAME.w = N * L.w + (N - 1) * 5 + 14;
  const colX = (i) => X0 + i * (L.w + 5);
  const botBtnRect = (i) => ({ x: colX(i) + 4, y: PLATE.y + 46, w: L.w - 8, h: 13 });

  // the main team of a season, as indices into its rangers
  function core(team) {
    const T = G.RANGERTEAMS[team], names = G.CORE[T.name];
    const list = names ? names.map((n) => T.rangers.findIndex((r) => r.name === n)).filter((i) => i >= 0) : [];
    return list.length ? list : T.rangers.slice(0, 5).map((_, i) => i);
  }

  const colourOf = (team, i) => G.RANGERTEAMS[team].rangers[i].color;
  const defsOf = (s) => G.RANGERTEAMS[s.team].defs;
  const heroOf = (s) => { const list = defsOf(s)[s.cursor].skins; return list[s.skin % list.length]; };
  const savedSkin = (team, i) => { const L = G.RANGERTEAMS[team].defs; return L && L[i] ? G.Hero.skinIndex(L[i]) : 0; }; // the suit of the inventory
  const titleOf = (def) => TITLE_PT[def.title] || def.title;
  const skinLabel = (def) => def.skinName.split(' ').filter((w) => w !== def.title && w !== 'RANGER').join(' ') || def.skinName;

  const px = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const box = (ctx, c, x, y, w, h) => { px(ctx, c, x + 1, y, w - 2, h); px(ctx, c, x, y + 1, w, h - 2); };
  function bevel(ctx, x, y, w, h, up = true) {
    box(ctx, BROWN, x, y, w, h); box(ctx, up ? GOLD_L : GOLD_D, x + 1, y + 1, w - 2, h - 2);
    px(ctx, up ? GOLD_D : GOLD_L, x + 2, y + 2, w - 3, h - 3); px(ctx, GOLD_M, x + 2, y + 2, w - 4, h - 4);
  }
  // uniform-aspect text (never squashes X independently of Y), centered at (cx, cy)
  function uText(ctx, str, cx, cy, maxW, o, baseScale = 1) {
    const rawW = G.textW(str, 1);
    const k = Math.min(baseScale, maxW / Math.max(1, rawW));
    if (k === 1) {
      const c = G.textCanvas(str, Object.assign({}, o, { s: 1 }));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(c, Math.round(cx - (c.width - c.pad * 2) / 2 - c.pad), Math.round(cy - (c.height - c.pad * 2) / 2 - c.pad));
      return;
    }
    // render at s:2 then scale down uniformly for clean crisp anti-aliased strokes
    const c = G.textCanvas(str, Object.assign({}, o, { s: 2 }));
    const drawK = k * 0.5;
    const dw = c.width * drawK, dh = c.height * drawK;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
  }
  // compact 3px side arrow for the season bar
  function miniArrow(ctx, x, y, dir, hot) {
    const col = hot ? '#ffffff' : GOLD;
    for (let k = 0; k < 3; k++) {
      const ax = dir < 0 ? x + k : x - k;
      px(ctx, col, ax, y - k, 1, 2 * k + 1);
    }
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
  function sharp(art) {
    if (art.width > 300) return art;
    if (art.big8) return art.big8;
    const c = G.makeCanvas(art.width * 8, art.height * 8), g = c.getContext('2d');
    g.imageSmoothingEnabled = false; g.drawImage(art, 0, 0, c.width, c.height);
    return (art.big8 = c);
  }
  const bgs = {};
  function burst(color, w, h) {
    const key = color + w;
    if (bgs[key]) return bgs[key];
    const c = G.makeCanvas(w, h), g = c.getContext('2d'), D = G.shade(color, 0.3), M = G.shade(color, 0.45), Lm = G.shade(color, 0.62);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x - w / 2, dy = y - h * 0.42, ray = Math.floor((Math.atan2(dy, dx) / Math.PI + 1) * 10 + 0.25) % 2, r = Math.hypot(dx, dy) + (((x + y) & 1) ? 7 : 0);
      px(g, ray ? (r < h * 0.36 ? Lm : M) : r < h * 0.36 ? M : D, x, y, 1, 1);
    }
    return (bgs[key] = c);
  }
  function hero(ctx, def, x, y) {
    const art = def.panel;
    if (art) {
      const k = 192 / (art.height * (art.bust ? G.HUD.BUST : 1)), b = sharp(art);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(b, x + (L.w - art.width * k) / 2, y, art.width * k, art.height * k);
      ctx.imageSmoothingEnabled = false;
      return;
    }
    const f = def.frames.idle_01, b = bigOf(f), z = L.zoom;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(b, Math.round(x + L.w / 2 - def.portrait.headX * z), y + WIN.h - L.rows * z, f.w * z, f.h * z);
  }
  // the banner out of focus, behind a chosen ranger (shrunk and stretched back: canvas filters are missing on some phones)
  const blurs = new WeakMap(), fits = new WeakMap(), exts = new WeakMap();
  function blurred(def) {
    if (blurs.has(def)) return blurs.get(def);
    let c = G.makeCanvas(L.w, WIN.h), w = L.w, h = WIN.h;
    const g = c.getContext('2d');
    g.drawImage(burst(def.color, w, h), 0, 0); hero(g, def, 0, 0);
    for (const k of [2, 4, 8, 4, 2, 1]) {
      const n = G.makeCanvas(Math.ceil(w / k), Math.ceil(h / k)), q = n.getContext('2d');
      q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
      q.drawImage(c, 0, 0, n.width, n.height); c = n;
    }
    px(c.getContext('2d'), 'rgba(14,10,30,0.35)', 0, 0, w, h);
    blurs.set(def, c);
    return c;
  }
  // the drawn part of a frame, from its feet point: [left, right, top]
  function extent(f) {
    if (exts.has(f)) return exts.get(f);
    const W = f.c.width, H = f.c.height, D = f.c.getContext('2d').getImageData(0, 0, W, H).data, kx = f.w / W, ky = f.h / H, o = [0, 0, 0];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (D[(y * W + x) * 4 + 3] > 40) {
      o[0] = Math.min(o[0], x * kx - f.ox); o[1] = Math.max(o[1], (x + 1) * kx - f.ox); o[2] = Math.min(o[2], y * ky - f.oy);
    }
    exts.set(f, o);
    return o;
  }
  // size and centre of the idle animation: whole inside the window, with a gap to the frame
  function fit(def) {
    if (fits.has(def)) return fits.get(def);
    const E = [...new Set(def.anims.idle.f.map((f) => f[0]))].map((n) => extent(def.frames[n]));
    const x0 = Math.min(...E.map((e) => e[0])), x1 = Math.max(...E.map((e) => e[1])), y0 = Math.min(...E.map((e) => e[2]));
    const o = { s: Math.min(1.1, (L.w - 14) / (x1 - x0), (WIN.h - 56) / -y0), cx: (x0 + x1) / 2 };
    fits.set(def, o);
    return o;
  }
  let pad4 = null; // pixels enlarged 4x, then filtered down: any size without uneven pixels
  function chosen(ctx, def, anim, t, x, y) {
    const { s, cx } = fit(def), mid = x + L.w / 2, feet = y + WIN.h - 34, f = def.frames[G.animPose(def, anim, t)];
    ctx.drawImage(blurred(def), x, y, L.w, WIN.h);
    ctx.fillStyle = 'rgba(8,4,20,0.5)'; ctx.beginPath(); ctx.ellipse(mid, feet, 24, 4, 0, 0, Math.PI * 2); ctx.fill();
    if (!f) return;
    // wide poses of the transformation step aside instead of crossing the frame
    const e = extent(f), l = x + 3 - e[0] * s, r = x + L.w - 3 - e[1] * s;
    const fx = l > r ? (l + r) / 2 : Math.min(r, Math.max(l, mid - cx * s));
    const W = f.c.width * 4, H = f.c.height * 4;
    if (!pad4) pad4 = G.makeCanvas(W, H);
    if (pad4.width < W || pad4.height < H) { pad4.width = Math.max(pad4.width, W); pad4.height = Math.max(pad4.height, H); }
    const g = pad4.getContext('2d');
    g.clearRect(0, 0, pad4.width, pad4.height); g.imageSmoothingEnabled = false; g.drawImage(f.c, 0, 0, W, H);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pad4, 0, 0, W, H, fx - f.ox * s, feet - f.oy * s, f.w * s, f.h * s);
    ctx.restore();
  }
  // a chosen column: white flash, transformation (who has one), then the idle animation. Returns true once it is READY
  function chosenWindow(ctx, def, t, x, y) {
    if (t < 5) { px(ctx, '#ffffff', x, y, L.w, WIN.h); return !def.teen; }
    const morph = def.teen && t < G.animLen(def, 'morph');
    chosen(ctx, def, morph ? 'morph' : 'idle', t, x, y);
    return !morph;
  }
  function readyBar(ctx, x, str = 'PRONTO!', c = '#28a848') {
    const bot = WIN.y + WIN.h;
    px(ctx, INK, x, bot - 28, L.w, 15); px(ctx, c, x, bot - 27, L.w, 13);
    uText(ctx, str, Math.round(x + L.w / 2), bot - 20.5, L.w - 6, { c: '#ffffff' }, 1);
  }
  function gem(ctx, x, y, ok, hot) {
    const r = GEM.r, oct = (c, k) => { for (let j = -k; j <= k; j++) { const w = Math.min(k, Math.round(k * 1.45) - Math.abs(j)); px(ctx, c, x - w, y + j, 2 * w + 1, 1); } };
    const C = ok ? ['#0c5a28', '#28b84c', '#90f8a0'] : ['#7a0c18', '#d8242c', '#ff8878'];
    oct(INK, r + 1); oct(GOLD, r); oct(BROWN, r - 2); oct(C[0], r - 3); oct(hot ? C[2] : C[1], r - 4);
    px(ctx, C[2], x - 4, y - r + 4, 8, 1); px(ctx, C[2], x - r + 4, y - 3, 1, 4);
    ctx.fillStyle = '#ffffff';
    if (ok) for (let k = -3; k <= 4; k++) ctx.fillRect(x + k, y + (k < -1 ? k + 3 : 1 - k), 1, 3);
    else for (let k = -3; k <= 3; k++) { ctx.fillRect(x + k, y + k - 1, 1, 3); ctx.fillRect(x + k, y - k - 1, 1, 3); }
  }

  G.scenes.select = {
    enter(arg) {
      this.t = 0;
      this.versus = !!(arg && arg.versus);
      this.cpuAuto = true;
      this.cols = new Array(MAX);
      for (let i = 0; i < MAX; i++) this.cols[i] = this.makeEmpty(i, 0);
      if (arg && arg.back && this.kept) { this.cols = this.kept; this.cols.forEach((c) => { if (c.kind === 'human') c.locked = false; }); this.cpuAuto = !!arg.auto; if (arg.changed) for (const c of this.cols) if (c.kind !== 'empty' && defsOf(c) && arg.changed.has(defsOf(c)[c.cursor].key)) c.skin = savedSkin(c.team, c.cursor); } // back from the phase choice or the inventory
      this.syncAutoBots();
      if (G.Hero.on()) setTimeout(() => G.Forge3D.warm(G.HEROES[0], 0), 700); // its programs are made here and not in the fight
      G.Audio.play('select', { fade: 0.6 });
      G.Audio.preload('stage1');
      const tq = +new URLSearchParams(location.search).get('team'); // test hook: the bots are of team N (?scene=select&team=N)
      if (tq) G.Rangers.loadTeam(tq).then(() => { this.testTeam = tq; this.syncAutoBots(); });
    },
    // versus: the team of a window (0 = left three, 1 = right three); one team for everybody otherwise
    sideOf(i) { return this.versus && i >= MAX / 2 ? 1 : 0; },
    sameSide(a, b) { return a === undefined || b === undefined || this.sideOf(a) === this.sideOf(b); },
    makeEmpty(slot, team) { return { kind: 'empty', slot, team }; },
    makeBot(slot, team, cursor) { return { kind: 'bot', slot, team, cursor, skin: this.versus ? 0 : savedSkin(team, cursor), want: -1, slide: null, noSkin: 0 }; },
    humans() { return this.cols.filter((c) => c.kind === 'human'); },
    bots() { return this.cols.filter((c) => c.kind === 'bot'); },
    nextPnum() {
      const used = new Set(this.humans().map((h) => h.pnum));
      for (let n = 1; n <= MAX; n++) if (!used.has(n)) return n;
      return 1;
    },
    botTeam() {
      if (this.testTeam) return this.testTeam;
      const hs = this.humans().sort((a, b) => a.pnum - b.pnum);
      return hs.length ? hs[0].team : 0;
    },
    // while cpuAuto is true, non-human slots follow player 1's season core team (never touching human slots!)
    syncAutoBots() {
      const team = this.botTeam();
      const defs = G.RANGERTEAMS[team].defs;
      if (!G.Settings.bots || !defs) {
        for (let i = 0; i < MAX; i++) if (this.cols[i].kind !== 'human') this.cols[i] = this.makeEmpty(i, team);
        return;
      }
      const hs = this.humans();
      if (this.versus) { // as many on each side as the bigger team of people (at least one): the computer fills the rest
        const want = Math.max(1, ...[0, 1].map((sd) => hs.filter((h) => this.sideOf(h.slot) === sd).length));
        for (const sd of [0, 1]) {
          const idx = [0, 1, 2].map((k) => k + sd * MAX / 2), mine = hs.filter((h) => this.sideOf(h.slot) === sd);
          const used = new Set(mine.filter((h) => h.team === team).map((h) => colourOf(team, h.cursor))), C = core(team).filter((k) => !used.has(colourOf(team, k)));
          let n = mine.length, b = 0;
          for (const i of idx) {
            if (this.cols[i].kind === 'human') continue;
            if (n < want && b < C.length) {
              n++; const r = C[(b++ + sd * 2) % C.length], cur = this.cols[i]; // the other team starts on other rangers
              if (!(cur.kind === 'bot' && cur.team === team && cur.cursor === r)) this.cols[i] = this.makeBot(i, team, r);
            } else this.cols[i] = this.makeEmpty(i, team);
          }
        }
        return;
      }
      const taken = new Set(hs.filter((h) => h.team === team).map((h) => colourOf(team, h.cursor))); // by colour: with TJ there is no second red, Tommy
      const C = core(team), free = C.filter((k) => !taken.has(colourOf(team, k)));
      const wantBots = Math.max(0, C.length - hs.length);
      let b = 0;
      for (let i = 0; i < MAX; i++) {
        if (this.cols[i].kind === 'human') continue;
        if (b < wantBots && b < free.length) {
          const cur = this.cols[i], r = free[b++];
          if (cur.kind === 'bot' && cur.team === team && cur.cursor === r) continue;
          this.cols[i] = this.makeBot(i, team, r);
        } else {
          this.cols[i] = this.makeEmpty(i, team);
        }
      }
    },
    // the person who locked ranger i of a season (on the same team as window `from`, in versus)
    lockedBy(team, i, from) {
      return this.cols.find((s) => s.kind === 'human' && s.locked && s.team === team && s.cursor === i && this.sameSide(s.slot, from));
    },
    taken(team, i, s) {
      if (!s || s.kind !== 'bot') return !!this.lockedBy(team, i, s && s.slot);
      return this.cols.some((q) => q !== s && q.kind !== 'empty' && q.team === team && q.cursor === i && this.sameSide(q.slot, s.slot));
    },
    freeIndex(team, from, dir, s) {
      const n = G.RANGERTEAMS[team].defs.length;
      for (let k = 0; k < n; k++) {
        const i = (((from + dir * k) % n) + n) % n;
        if (!this.taken(team, i, s)) return i;
      }
      return -1;
    },
    // somebody else on the side of window s already wears the colour of ranger i
    worn(team, i, s) {
      return this.cols.some((q) => q !== s && q.slot !== s.slot && q.kind !== 'empty' && q.team === team && colourOf(team, q.cursor) === colourOf(team, i) && this.sameSide(q.slot, s.slot));
    },
    // the ranger for a computer's window: a colour nobody wears (main team first), then anybody free
    botPick(team, s) {
      const C = core(team), all = G.RANGERTEAMS[team].defs.map((_, i) => i);
      const i = [...C, ...all].find((k) => !this.worn(team, k, s));
      return i !== undefined ? i : [...C, ...all].find((k) => !this.taken(team, k, s)) || 0;
    },
    // windows set by hand: a bot nobody chose a ranger for leaves the colour a person moves to
    freeColours() {
      for (const c of this.bots()) {
        if (c.picked || c.want >= 0 || c.slide || !defsOf(c)) continue;
        if (!this.humans().some((h) => h.team === c.team && colourOf(h.team, h.cursor) === colourOf(c.team, c.cursor) && this.sameSide(h.slot, c.slot))) continue;
        const i = this.botPick(c.team, c);
        if (i !== c.cursor && (!this.worn(c.team, i, c) || (this.taken(c.team, c.cursor, c) && !this.taken(c.team, i, c)))) this.show(c, 0, 1, () => { c.cursor = i; c.skin = this.versus ? 0 : savedSkin(c.team, i); });
      }
    },
    nextNonHuman(from, dir) {
      for (let i = from + dir; i >= 0 && i < MAX; i += dir) {
        if (this.cols[i].kind !== 'human') return i;
      }
      return -1;
    },
    // turn a non-human slot into a bot or empty slot
    toggleSlotBot(idx) {
      const cur = this.cols[idx];
      if (!cur || cur.kind === 'human') return; // strictly protect human slots
      this.cpuAuto = false;
      if (cur.kind === 'bot') {
        this.cols[idx] = this.makeEmpty(idx, cur.team);
        G.Audio.sfx('back');
        return;
      }
      const team = this.botTeam();
      if (!G.RANGERTEAMS[team].defs) return;
      const b = this.makeBot(idx, team, 0);
      this.cols[idx] = b;
      b.cursor = this.botPick(team, b); b.skin = this.versus ? 0 : savedSkin(team, b.cursor);
      G.Audio.sfx('coin');
    },
    // join a human device, directly replacing a bot slot first (or an empty slot if no bots exist)
    join(dev, preferIdx = -1) {
      const existing = this.cols.find((q) => q.kind === 'human' && q.dev === dev);
      if (existing) return existing;
      let idx = -1;
      if (preferIdx >= 0 && preferIdx < MAX && this.cols[preferIdx].kind !== 'human') idx = preferIdx;
      else if (this.versus) { // the team with fewer people (a bot's window first)
        const n = (sd) => this.humans().filter((h) => this.sideOf(h.slot) === sd).length, order = n(1) < n(0) ? [1, 0] : [0, 1];
        for (const sd of order) for (const kind of ['bot', 'empty']) if (idx < 0) idx = this.cols.findIndex((c, i) => c.kind === kind && this.sideOf(i) === sd);
      } else idx = this.cols.findIndex((c) => c.kind === 'bot');
      if (idx < 0) idx = this.cols.findIndex((c) => c.kind === 'empty');
      if (idx < 0) return null; // all 6 slots already occupied by humans
      const prev = this.cols[idx];
      const team = prev.kind === 'bot' ? prev.team : this.botTeam();
      const defs = G.RANGERTEAMS[team].defs;
      const fallback = defs ? Math.max(0, this.freeIndex(team, core(team)[0] || 0, 1, { kind: 'human', slot: idx })) : 0;
      const cursor = prev.kind === 'bot' ? prev.cursor : fallback;
      const s = {
        kind: 'human', slot: idx, dev, pnum: this.nextPnum(),
        team, cursor, skin: this.versus ? 0 : savedSkin(team, cursor), locked: false, lockT: 0,
        want: -1, slide: null, noSkin: 0, edit: -1,
      };
      this.cols[idx] = s;
      // guarantee the newly claimed slot: kick out any other player's bot-edit cursor from this slot
      for (const h of this.humans()) if (h.edit === idx) h.edit = -1;
      if (this.cpuAuto) this.syncAutoBots();
      G.Audio.sfx('coin');
      return s;
    },
    lock(s) {
      if (s.want >= 0 || this.lockedBy(s.team, s.cursor, s.slot)) { G.Audio.sfx('back'); return; }
      s.locked = true; s.lockT = 0; s.slide = null; s.noSkin = 0; G.Audio.sfx('morph');
      // push other unlocked humans off this ranger
      for (const o of this.humans()) {
        if (o !== s && !o.locked && o.team === s.team && o.cursor === s.cursor && this.sameSide(o.slot, s.slot)) {
          const i = this.freeIndex(o.team, o.cursor, 1, o);
          if (i >= 0) this.show(o, 0, 1, () => { o.cursor = i; o.skin = this.versus ? 0 : savedSkin(o.team, i); });
        }
      }
      // push manual bots off this ranger too
      if (!this.cpuAuto) {
        for (const c of this.bots()) {
          if (c.team === s.team && c.cursor === s.cursor && this.sameSide(c.slot, s.slot)) {
            const i = this.freeIndex(c.team, c.cursor, 1, c);
            if (i >= 0) this.show(c, 0, 1, () => { c.cursor = i; c.skin = this.versus ? 0 : savedSkin(c.team, i); });
          }
        }
      }
    },
    back(s) {
      if (s.locked) { s.locked = false; s.edit = -1; }
      else { this.cols[s.slot] = this.makeEmpty(s.slot, s.team); }
      G.Audio.sfx('back');
    },
    // the inventory (story with a save): the rangers on the screen first, then the rest of their seasons
    hasInv() { return !this.versus && G.Hero.on(); },
    openInv(first) {
      const cols = this.cols.filter((c) => c.kind !== 'empty' && defsOf(c)).sort((a, b) => (b === first) - (a === first) || (a.kind === 'bot') - (b.kind === 'bot'));
      const list = cols.map((c) => defsOf(c)[c.cursor]).concat(...cols.map((c) => defsOf(c)));
      if (!list.length) list.push(...G.HEROES);
      this.kept = this.cols; const auto = this.cpuAuto;
      G.Audio.sfx('confirm');
      G.transition(() => G.setScene('inventory', { list, back: () => G.setScene('select', { back: true, auto, changed: G.Inventory.changed }) }));
    },
    exitMenu() { G.Audio.sfx('back'); G.transition(() => G.setScene(this.versus ? 'bonus' : 'title')); },
    allLocked() { const hs = this.humans(); return hs.length > 0 && hs.every((s) => s.locked); },
    ready() {
      const hs = this.humans();
      const teams = !this.versus || [0, 1].every((sd) => this.cols.some((c, i) => c.kind !== 'empty' && this.sideOf(i) === sd));
      return teams && hs.length > 0 && hs.every((s) => s.locked && s.lockT > 20) && this.bots().every((c) => c.want < 0);
    },
    start() {
      const sel = [];
      sel.versus = this.versus;
      this.cols.forEach((c, i) => {
        if (c.kind === 'empty') return;
        // versus: each one keeps its window (its panel in the HUD sits on its team's half)
        const o = { slot: this.versus ? i : sel.length, side: this.sideOf(i), hero: heroOf(c) };
        if (c.kind === 'human') o.dev = c.dev; else o.bot = true;
        sel.push(o);
      });
      G.Audio.sfx('go');
      // story: the phase is chosen next (phases.js); back from there finds the same rangers
      if (!this.versus) { this.kept = this.cols; G.transition(() => G.setScene('phases', sel)); return; }
      G.transition(() => G.setScene('game', sel));
    },
    show(s, dx, dy, change) { const from = heroOf(s); change(); s.noSkin = 0; s.slide = { t: 0, dx, dy, from }; },
    nextRanger(s, dir) {
      if (s.want >= 0 || !defsOf(s)) return;
      if (s.kind === 'bot') { this.cpuAuto = false; s.picked = true; }
      const i = this.freeIndex(s.team, s.cursor + dir, dir, s);
      if (i < 0 || i === s.cursor) return;
      this.show(s, 0, dir, () => { s.cursor = i; s.skin = this.versus ? 0 : savedSkin(s.team, i); });
      G.Audio.sfx('select');
    },
    nextSkin(s, dir) {
      if (s.want >= 0 || !defsOf(s)) return;
      if (s.kind === 'bot') this.cpuAuto = false;
      const n = defsOf(s)[s.cursor].skins.length;
      if (n < 2) { s.noSkin = 50; return; }
      this.show(s, dir, 0, () => { s.skin = (s.skin + dir + n) % n; });
      G.Audio.sfx('select');
    },
    nextTeam(s, dir) {
      if (s.kind === 'bot') this.cpuAuto = false;
      const n = G.RANGERTEAMS.length, t = s.want = ((s.want >= 0 ? s.want : s.team) + dir + n) % n;
      G.Audio.sfx('select');
      const show = () => {
        if (s.want !== t || !G.RANGERTEAMS[t].defs) return;
        s.want = -1;
        this.show(s, 0, dir, () => {
          s.team = t; s.skin = 0;
          const pref = s.kind === 'bot' ? this.botPick(t, s) : 0;
          s.cursor = Math.max(0, this.freeIndex(t, pref, 1, s));
          s.skin = this.versus ? 0 : savedSkin(t, s.cursor);
        });
      };
      if (G.RANGERTEAMS[t].defs && !(G.Net && G.Net.on)) show();
      else G.sync(G.Rangers.loadTeam(t)).then(show, (e) => { console.error(e); if (s.want === t) s.want = -1; G.Audio.sfx('back'); });
    },
    zone(i) {
      const m = I().mouse, x = colX(i), mid = x + L.w / 2, c = this.cols[i];
      const bb = botBtnRect(i);
      if (c.kind !== 'human' && m.over(bb.x, bb.y, bb.w, bb.h)) return 'botbtn';
      if (c.kind === 'human' && m.over(mid - GEM.r, GEM.y - GEM.r, 2 * GEM.r, 2 * GEM.r)) return 'gem';
      if (m.over(x, SEASON.y, L.w, SEASON.h)) return m.x < mid ? 'season-' : 'season+';
      if (m.over(x, WIN.y, L.w, 34)) return 'up';
      if (m.over(x, WIN.y + WIN.h - 44, L.w, 44)) return 'down';
      if (m.over(x, WIN.y, 20, WIN.h)) return 'left';
      if (m.over(x + L.w - 20, WIN.y, 20, WIN.h)) return 'right';
      return m.over(x, FRAME.y, L.w, FRAME.h) ? 'card' : '';
    },
    updateMouse() {
      const m = I().mouse, dev = I().byId.kb1;
      const mine = this.cols.find((q) => q.kind === 'human' && q.dev === dev);
      if (this.ready() && m.over(START.x, START.y, START.w, START.h)) { if (m.click) this.start(); return; }
      if (this.hasInv() && m.over(INV.x, INV.y, INV.w, INV.h)) { if (m.click) this.openInv(mine); return; }
      if (m.over(BACK.x, BACK.y, BACK.w, BACK.h)) { if (m.click) this.exitMenu(); return; }
      for (let i = 0; i < MAX; i++) {
        const z = this.zone(i);
        if (!z) continue;
        const c = this.cols[i];
        // strictly ignore other human players' slots!
        if (c.kind === 'human' && c.dev !== dev) return;
        if (c.kind !== 'human') {
          if (z === 'botbtn') { if (m.click) this.toggleSlotBot(i); return; }
          if (!mine) {
            if (m.click) return this.join(dev, i);
            if (m.right) return this.exitMenu();
            return;
          }
          if (c.kind === 'empty') { if (m.right) this.back(mine); return; }
          if (m.right) return this.toggleSlotBot(i);
          if (m.wheel) return this.nextRanger(c, m.wheel);
          if (!m.click) return;
          if (z === 'up' || z === 'down') this.nextRanger(c, z === 'up' ? -1 : 1);
          else if (z === 'left' || z === 'right') this.nextSkin(c, z === 'left' ? -1 : 1);
          else if (z.startsWith('season')) this.nextTeam(c, z === 'season-' ? -1 : 1);
          return;
        }
        // mouse interacting with kb1's own human slot
        if (m.right) return this.back(c);
        if (!(m.click || m.wheel)) return;
        if (c.locked) { if (m.click) this.back(c); return; }
        if (m.wheel) return this.nextRanger(c, m.wheel);
        if (z === 'gem' || z === 'card') this.lock(c);
        else if (z === 'up' || z === 'down') this.nextRanger(c, z === 'up' ? -1 : 1);
        else if (z === 'left' || z === 'right') this.nextSkin(c, z === 'left' ? -1 : 1);
        else if (z.startsWith('season')) this.nextTeam(c, z === 'season-' ? -1 : 1);
        return;
      }
      if (m.right) { if (mine) this.back(mine); else this.exitMenu(); }
    },
    update() {
      this.t++;
      if (!this.humans().length) this.cpuAuto = true;
      if (this.cpuAuto) this.syncAutoBots();
      else this.freeColours();
      for (const c of this.cols) {
        if (c.kind === 'empty') continue;
        if (c.slide && ++c.slide.t >= SLIDE) c.slide = null;
        if (c.noSkin) c.noSkin--;
        // the computer's rangers get ready together with the people (not while one of them is being changed)
        if (c.kind === 'bot') c.lockT = this.allLocked() && c.want < 0 && !c.slide && !this.humans().some((h) => h.edit === c.slot) ? (c.lockT || 0) + 1 : 0;
      }
      if (G.fade.dir === 1) return;
      this.updateMouse();
      if (G.fade.dir === 1) return;
      for (const d of I().devices) {
        const s = this.cols.find((q) => q.kind === 'human' && q.dev === d);
        if (d.p.block && this.hasInv()) return this.openInv(s);
        if (!s) {
          if (d.p.confirm) this.join(d);
          else if (d.p.cancel && !this.humans().length) this.exitMenu();
          continue;
        }
        if (s.locked) s.lockT++;
        if (s.edit >= 0) { if (this.editSlot(s, d)) return; continue; }
        if (d.p.cancel) { this.back(s); continue; }
        if (s.locked) {
          if (d.p.right) {
            const nx = this.nextNonHuman(-1, 1);
            if (nx >= 0) { s.edit = nx; G.Audio.sfx('select'); }
          }
          if (d.p.confirm && this.ready()) return this.start();
          continue;
        }
        if (d.p.up) this.nextRanger(s, -1);
        if (d.p.down) this.nextRanger(s, 1);
        if (d.p.left) this.nextSkin(s, -1);
        if (d.p.right) this.nextSkin(s, 1);
        if (d.p.morph) this.nextTeam(s, d.type === 'gp' ? -1 : 1);
        if (d.p.run) this.nextTeam(s, d.type === 'gp' ? 1 : -1);
        if (d.p.confirm) this.lock(s);
      }
    },
    // navigate and edit ONLY non-human slots (never enters another human player's slot!)
    editSlot(s, d) {
      if (s.edit < 0 || s.edit >= MAX || this.cols[s.edit].kind === 'human') {
        s.edit = -1;
        return false;
      }
      const c = this.cols[s.edit];
      if (d.p.left) {
        s.edit = this.nextNonHuman(s.edit, -1);
        G.Audio.sfx('select');
        return false;
      }
      if (d.p.right) {
        const nx = this.nextNonHuman(s.edit, 1);
        if (nx >= 0) { s.edit = nx; G.Audio.sfx('select'); }
        return false;
      }
      if (c.kind === 'empty') {
        if (d.p.cancel) { s.edit = -1; G.Audio.sfx('back'); return false; }
        if (d.p.confirm) this.toggleSlotBot(s.edit);
        return false;
      }
      // editing a bot slot
      if (d.p.cancel) { this.toggleSlotBot(s.edit); return false; }
      if (d.p.up) this.nextRanger(c, -1);
      if (d.p.down) this.nextRanger(c, 1);
      if (d.p.morph) this.nextTeam(c, d.type === 'gp' ? -1 : 1);
      if (d.p.run) this.nextTeam(c, d.type === 'gp' ? 1 : -1);
      if (d.p.start && this.ready()) { this.start(); return true; }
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
      if (this.hasInv()) G.UI.hint(ctx, INV.x + INV.w, INV.y + 1, I().lastDevice && I().lastDevice.type === 'gp' ? 'LT' : 'I', 'INVENTARIO', true);
      if (this.ready()) {
        const hot = m.over(START.x, START.y, START.w, START.h);
        box(ctx, GOLD_L, START.x, START.y, START.w, START.h);
        box(ctx, hot ? '#48d868' : (this.t >> 4) % 2 ? '#28a848' : '#1c8438', START.x + 1, START.y + 1, START.w - 2, START.h - 2);
        G.text(ctx, 'INICIAR JOGO', G.W / 2, START.y + 5, { c: '#ffffff', s: 1, a: 'c', ol: '#0c4020' });
      } else if (this.versus) G.text(ctx, 'VS', G.W / 2, 6, { grad: [GOLD_L, GOLD], s: 1, a: 'c' });
      else G.text(ctx, 'ESCOLHA SEU RANGER', G.W / 2, 6, { grad: [GOLD_L, GOLD], s: 1, a: 'c' });
      if (this.versus) { // the name of each team over its half, and its colour under the season bars
        for (const sd of [0, 1]) {
          const cx = Math.round((colX(sd * 3) + colX(sd * 3 + 2) + L.w) / 2);
          G.text(ctx, G.VS.names[sd], cx + (sd ? 18 : 10), 6, { c: G.VS.colors[sd], a: 'c', ol: INK });
        }
        for (let i = 0; i < N; i++) px(ctx, G.VS.colors[this.sideOf(i)], colX(i), WIN.y - 2, L.w, 2);
      }
    },
    drawSeasonBar(ctx, x, mid, w, T, showArrows, hot) {
      box(ctx, BROWN, x, SEASON.y, w, SEASON.h);
      box(ctx, hot ? '#4a3468' : INK, x + 1, SEASON.y + 1, w - 2, SEASON.h - 2);
      const room = w - 14;
      uText(ctx, T.name.toUpperCase(), mid, SEASON.y + SEASON.h / 2, room, { c: hot ? CREAM : '#c8c0dc' }, 0.68);
      if (showArrows) {
        miniArrow(ctx, x + 2, SEASON.y + 7, -1, hot);
        miniArrow(ctx, x + w - 3, SEASON.y + 7, 1, hot);
      }
    },
    drawCol(ctx, i) {
      const c = this.cols[i];
      if (c.kind !== 'human') return this.drawNonHuman(ctx, i, c);
      const x = colX(i), w = L.w, mid = Math.round(x + w / 2), bot = WIN.y + WIN.h;
      const mine = c.dev === I().byId.kb1, z = mine ? this.zone(i) : '';
      box(ctx, INK, x - 1, WIN.y - 1, w + 2, WIN.h + 2);
      bevel(ctx, x, PLATE.y, w, PLATE.h);
      const h = heroOf(c), T = G.RANGERTEAMS[c.want >= 0 ? c.want : c.team], group = defsOf(c);
      this.drawSeasonBar(ctx, x, mid, w, T, !c.locked, z.startsWith('season') && !c.locked);
      // window
      const y = WIN.y; let done = false;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, WIN.h); ctx.clip();
      const scene = (def, ox, oy) => { ctx.drawImage(burst(def.color, w, WIN.h), x + ox, y + oy); hero(ctx, def, x + ox, y + oy); };
      if (c.locked) done = chosenWindow(ctx, h, c.lockT, x, y);
      else if (c.slide) {
        const q = c.slide, k = Math.pow(1 - q.t / SLIDE, 2), ox = Math.round(q.dx * k * w), oy = Math.round(q.dy * k * WIN.h);
        scene(q.from, ox - q.dx * w, oy - q.dy * WIN.h); scene(h, ox, oy);
      } else scene(h, 0, 0);
      if (c.want >= 0) { px(ctx, 'rgba(21,17,42,0.7)', x, y, w, WIN.h); uText(ctx, 'CARREGANDO', mid, y + 73, w - 6, { c: CREAM }, 1); }
      ctx.restore();
      if (!c.locked) {
        const bob = Math.round(Math.sin(this.t * 0.12) * 1.5);
        chevron(ctx, mid, y + 8 - bob, -1, 14, z === 'up'); chevron(ctx, mid, bot - 18 + bob, 1, 14, z === 'down');
        const n = group.length, dy = Math.min(8, Math.floor((WIN.h - 60) / n)), y0 = y + Math.round((WIN.h - n * dy) / 2);
        group.forEach((d, k) => {
          const on = k === c.cursor, taken = this.lockedBy(c.team, k, i);
          px(ctx, on ? '#ffffff' : INK, x + 3, y0 + k * dy, on ? 6 : 4, 6); px(ctx, taken ? '#443c5c' : d.color, x + 4, y0 + k * dy + 1, on ? 4 : 2, 4);
        });
        const sk = group[c.cursor].skins.length;
        if (sk > 1 && c.want < 0) {
          sideArrow(ctx, x + 12 - bob, y + 84, -1, z === 'left'); sideArrow(ctx, x + w - 4 + bob, y + 84, 1, z === 'right');
        }
        if (c.noSkin) { px(ctx, INK, x, y + 66, w, 13); uText(ctx, 'SEM SKINS', mid, y + 72.5, w - 6, { c: GOLD }, 1); }
      } else if (done) readyBar(ctx, x);
      // plate: device + player tag, uniform ranger name, subtitle, stats
      const P = PLATE.y, num = c.dev.name.slice(-1), pad = c.dev.type === 'gp';
      G.text(ctx, (pad ? 'C' : 'T') + num, x + 5, P + 4, { c: BROWN });
      const pn = c.pnum + 'P', pw = G.textW(pn);
      px(ctx, INK, x + w - pw - 8, P + 2, pw + 5, 10); G.text(ctx, pn, x + w - 5, P + 4, { c: PNUM[(c.pnum - 1) % PNUM.length], a: 'r' });
      px(ctx, GOLD_D, x + 3, P + 13, w - 6, 16); px(ctx, CREAM, x + 4, P + 14, w - 8, 14);
      uText(ctx, h.name, mid, P + 21, w - 8, { c: INK }, 1);
      const tint = !c.skin && this.hasInv() && G.Hero.tintOf(h);
      uText(ctx, (tint ? tint.name : c.skin ? skinLabel(h) : titleOf(h)) + (this.hasInv() ? ' N' + G.Hero.level(h) : ''), mid, P + 35, w - 6, { c: BROWN }, 1);
      [['F', 'POWER'], ['V', 'SPEED'], ['A', 'RANGE']].forEach(([l, k], r) => {
        const sx = Math.round(mid - 29) + r * 21;
        G.text(ctx, l, sx, P + 49, { c: BROWN });
        for (let q = 0; q < 5; q++) px(ctx, q < h.stats[k] ? BROWN : '#b07c30', sx + 7 + q * 2, P + 50, 1, 5);
      });
      gem(ctx, mid, GEM.y, c.locked, z === 'gem');
    },
    drawNonHuman(ctx, i, c) {
      const x = colX(i), w = L.w, mid = Math.round(x + w / 2), y = WIN.y;
      const isBot = c.kind === 'bot';
      const h = isBot ? heroOf(c) : null;
      const T = G.RANGERTEAMS[isBot ? (c.want >= 0 ? c.want : c.team) : this.botTeam()];
      const ed = this.cols.find((q) => q.kind === 'human' && q.edit === i);
      const z = this.zone(i);
      const kbJoined = this.cols.some((q) => q.kind === 'human' && q.dev === I().byId.kb1);
      const hot = !!z || !!ed;
      const firstFree = this.cols.findIndex((q) => q.kind !== 'human');
      box(ctx, INK, x - 1, WIN.y - 1, w + 2, WIN.h + 2);
      bevel(ctx, x, PLATE.y, w, PLATE.h);
      this.drawSeasonBar(ctx, x, mid, w, T, isBot && (!!ed || (kbJoined && z.startsWith('season'))), isBot && (!!ed || (kbJoined && z.startsWith('season'))));
      // window
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, WIN.h); ctx.clip();
      const scene = (def, ox, oy) => { ctx.drawImage(burst(def.color, w, WIN.h), x + ox, y + oy); hero(ctx, def, x + ox, y + oy); };
      const set = isBot && c.lockT > 0;
      let done = false;
      if (set) done = chosenWindow(ctx, h, c.lockT, x, y);
      else if (isBot && c.slide) {
        const q = c.slide, k = Math.pow(1 - q.t / SLIDE, 2), ox = Math.round(q.dx * k * w), oy = Math.round(q.dy * k * WIN.h);
        scene(q.from, ox - q.dx * w, oy - q.dy * WIN.h); scene(h, ox, oy);
      } else if (h) scene(h, 0, 0);
      else px(ctx, '#261e44', x, y, w, WIN.h);
      if (!set) px(ctx, ed ? 'rgba(14,10,30,0.22)' : hot ? 'rgba(14,10,30,0.4)' : 'rgba(14,10,30,0.62)', x, y, w, WIN.h);
      if (!isBot) G.text(ctx, '?', mid, y + 54, { c: ed ? '#a098d0' : '#5e548a', s: 3, a: 'c' });
      if (isBot && c.want >= 0) { px(ctx, 'rgba(21,17,42,0.7)', x, y, w, WIN.h); uText(ctx, 'CARREGANDO', mid, y + 73, w - 6, { c: CREAM }, 1); }
      ctx.restore();
      if (isBot) { px(ctx, INK, x, y + 6, w, 14); uText(ctx, 'CPU', mid, y + 13, w - 8, { c: '#c4bce0' }, 1); }
      if (ed) {
        const pc = PNUM[(ed.pnum - 1) % PNUM.length];
        px(ctx, pc, x - 1, y - 1, w + 2, 2); px(ctx, pc, x - 1, y + WIN.h - 1, w + 2, 2); px(ctx, pc, x - 1, y - 1, 2, WIN.h + 2); px(ctx, pc, x + w - 1, y - 1, 2, WIN.h + 2);
        const tag = ed.pnum + 'P', tw = G.textW(tag);
        px(ctx, INK, x + w - tw - 6, y + 23, tw + 4, 10); G.text(ctx, tag, x + w - 4, y + 25, { c: pc, a: 'r' });
        if (isBot) {
          const bob = Math.round(Math.sin(this.t * 0.12) * 1.5);
          chevron(ctx, mid, y + 28 - bob, -1, 14, false); chevron(ctx, mid, y + WIN.h - 18 + bob, 1, 14, false);
        } else {
          px(ctx, 'rgba(14,10,30,0.78)', x, y + 90, w, 18);
          uText(ctx, '+ BOT', mid, y + 99, w - 8, { c: GOLD, ol: INK }, 1);
        }
      } else if (set) { // the invitation to join takes turns with READY, off the ranger
        if (done) { if (i === firstFree && (this.t >> 6) % 2) readyBar(ctx, x, 'APERTE START', '#4a3468'); else readyBar(ctx, x); }
      } else if (i === firstFree && ((this.t >> 5) % 3 || (z && !kbJoined))) {
        px(ctx, 'rgba(14,10,30,0.78)', x, y + 58, w, 28);
        uText(ctx, 'APERTE', mid, y + 66, w - 8, { c: CREAM, ol: INK }, 1);
        uText(ctx, 'START', mid, y + 78, w - 8, { c: GOLD, ol: INK }, 1);
      }
      // plate
      const P = PLATE.y;
      if (isBot) G.text(ctx, 'CPU', x + 5, P + 4, { c: BROWN });
      px(ctx, GOLD_D, x + 3, P + 13, w - 6, 16); px(ctx, '#b8a888', x + 4, P + 14, w - 8, 14);
      if (h) {
        uText(ctx, h.name, mid, P + 21, w - 8, { c: '#2e2844' }, 1);
        uText(ctx, c.skin ? skinLabel(h) : titleOf(h), mid, P + 35, w - 6, { c: BROWN }, 1);
      } else {
        uText(ctx, 'VAGO', mid, P + 21, w - 8, { c: '#3a3450' }, 1);
      }
      // on-screen per-slot BOT toggle button
      const bb = botBtnRect(i), bh = z === 'botbtn';
      box(ctx, bh ? '#fff27a' : isBot ? '#68d888' : '#706898', bb.x, bb.y, bb.w, bb.h);
      box(ctx, isBot ? (bh ? '#287a44' : '#1e5c34') : (bh ? '#3c3460' : '#2a2444'), bb.x + 1, bb.y + 1, bb.w - 2, bb.h - 2);
      uText(ctx, isBot ? 'BOT: SIM' : 'BOT: NAO', mid, bb.y + bb.h / 2, bb.w - 4, { c: '#ffffff' }, 1);
    },
    draw(ctx) {
      this.drawFrame(ctx);
      for (let i = 0; i < N; i++) this.drawCol(ctx, i);
    },
  };
})();
