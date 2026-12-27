'use strict';
// Inventory of the rangers (Story mode, kept in the save): level and experience, points to spend, weapons (forge.js) and suits.
// G.Hero: the numbers. G.Inventory: the screen (from the select screen and from the pause). Not in versus nor in LAN matches:
// there everybody has the same strength, and every device has to run the same match.
// In the save: slot.rangers[def.key] = { lv, xp, pts: { str: 2, ... }, weapon: 0..2, skin: '' | name of a skin | 'tint:gold' }
(function () {
  const W = G.W, H = G.H, I = () => G.Input, U = G.UI, SV = G.Save;
  const MAX_LV = 20, PTS = 2, MAX_PT = 10; // points per level, most points in one attribute
  const XP_PER_SCORE = 0.06, BOT_XP = 0.6;
  const need = (lv) => 150 + (lv - 1) * 90; // experience from lv to the next one

  const ATTR = [
    { k: 'str', name: 'FORCA', c: '#ff6050', tell: (n) => '+' + n * 4 + '% DE DANO' },
    { k: 'hp', name: 'VIDA', c: '#50e070', tell: (n) => 100 + n * 8 + ' DE VIDA' },
    { k: 'sp', name: 'ESPECIAL', c: '#ffc030', tell: (n) => '+' + n * 5 + '% NO ESPECIAL E NA ENERGIA' },
    { k: 'def', name: 'DEFESA', c: '#50a0ff', tell: (n) => '-' + n * 2.5 + '% DE DANO RECEBIDO' },
    { k: 'spd', name: 'VELOCIDADE', c: '#c080ff', tell: (n) => '+' + n * 1.5 + '% AO ANDAR E CORRER' },
  ];
  const WEAPON = [ // by tier (forge.js)
    { lv: 1, dmg: 1, meter: 1, tell: 'ARMA ORIGINAL' },
    { lv: 5, dmg: 1.06, meter: 1, tell: '+6% DE DANO' },
    { lv: 10, dmg: 1.12, meter: 1.1, tell: '+12% DANO +10% ENERGIA' },
  ];
  const TINTS = [
    { id: 'shadow', name: 'SOMBRA', lv: 3, tell: 'TRAJE ESCURO' },
    { id: 'gold', name: 'DOURADO', lv: 7, tell: 'ARMADURA DE OURO' },
    { id: 'energy', name: 'ENERGIA PURA', lv: 12, tell: 'FEITO DE LUZ' },
  ];

  // ---------- suits made by recolouring the drawings ----------
  const INK = [16, 9, 26], WHITE = [255, 255, 255], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const GOLD = ['#3a1a18', '#8a4a20', '#d08a28', '#f8c850', '#fff0a8'].map(G.hexToRgb), DARK = ['#0a0812', '#1a1626', '#2c2640', '#48405f', '#7a7094'].map(G.hexToRgb);
  const ramp = (L, v) => { const x = G.clamp(v, 0, 0.999) * (L.length - 1), i = Math.floor(x); return mix(L[i], L[i + 1], x - i); };
  function paintTint(src, id, def) {
    const c = G.makeCanvas(src.width, src.height), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), a = im.data, col = G.hexToRgb(def.color), glow = G.hexToRgb(def.glowColor);
    const hue = (r, g, b) => Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b), sat = (r, g, b) => { const m = Math.max(r, g, b); return m ? (m - Math.min(r, g, b)) / m : 0; };
    const h0 = hue(...col), grey = sat(...col) < 0.35, dark = grey && Math.max(...col) < 140 /* black suits: gold needs more light */, E = [INK, mix(INK, col, 0.7), col, glow, WHITE];
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue;
      const r = a[i], g = a[i + 1], b = a[i + 2], v = (r * 0.3 + g * 0.55 + b * 0.15) / 255;
      let d = Math.abs(hue(r, g, b) - h0); if (d > Math.PI) d = 2 * Math.PI - d;
      // the coloured cloth; a white, silver or black suit has no colour of its own: all its greys
      const cloth = grey ? sat(r, g, b) < 0.35 : d < 0.5 && sat(r, g, b) > 0.35;
      let o = null;
      if (id === 'energy') o = ramp(E, 0.12 + v * 1.05);
      else if (cloth) { const m = Math.max(r, g, b) / 255; o = ramp(id === 'gold' ? GOLD : DARK, id === 'gold' ? (dark ? Math.pow(m, 0.5) : m) * 0.92 : m * 0.8); }
      else if (id === 'shadow' && v > 0.45) o = mix([r, g, b], glow, 0.45); // gloves and trims take the light of the ranger
      if (o) { a[i] = o[0]; a[i + 1] = o[1]; a[i + 2] = o[2]; }
    }
    x.putImageData(im, 0, 0); c._px = true;
    return c;
  }
  class TintFrame { // painted the first time it is drawn
    constructor(fr, id, def) { this.of = fr; this.id = id; this.def = def; this.w = fr.w; this.h = fr.h; this.ox = fr.ox; this.oy = fr.oy; }
    get c() { return this._c || (this._c = paintTint(this.of.c, this.id, this.def)); }
    get f() { return this.of.f; }
  }
  const BODY = /^(idle|walk|run|runningkick|slide|pivot|backflip|jump|fall|land|entrance|hit|stun|knockdown|getup|taunt|grab|throw|combo_\w*|dive|downsmash|desperation|super|boss_entrance)(_[a-z_]*)?_?\d+$/;
  const EFFECT = /^(super_(base|flame|hole|spiral|puff|bolt|splash|arrow|tornado|slash|gust|impact)|teen)/;
  const tinted = new Map();
  function tint(def, id) {
    const key = def.key + '|' + def.skinName + '|' + id;
    if (tinted.has(key)) return tinted.get(key);
    const v = Object.create(def), fr = {};
    for (const n in def.frames) { const f = def.frames[n]; fr[n] = f && BODY.test(n) && !EFFECT.test(n) ? new TintFrame(f, id, def) : f; }
    v.skinName = TINTS.find((t) => t.id === id).name; v.panel = null; v.tint = id;
    G.Rangers.wear(v, fr);
    tinted.set(key, v);
    return v;
  }

  // ---------- the numbers ----------
  const HR = (G.Hero = {});
  const q = new URLSearchParams(location.search), testLv = +q.get('lv') || 0;
  if (q.get('save')) { SV.slots[0] = { created: '', date: '', ticks: 0, pct: 0, stage: '', opts: {} }; SV.cur = 0; SV.store = () => {}; } // test hook: &save=1 a save that is not kept, &lv=N level of the rangers
  HR.on = () => !!SV.active() && !(G.Net && G.Net.on);
  const root = (def) => { const d = def.worn || def; return (d.skins && d.skins[0]) || d; };
  HR.root = root;
  HR.data = (def) => {
    const s = SV.active(), all = s.rangers || (s.rangers = {}), k = root(def).key;
    return all[k] || (all[k] = { lv: Math.max(1, testLv), xp: 0, pts: {}, weapon: 0, skin: '' });
  };
  HR.level = (def) => { const s = HR.on() && SV.active(), d = s && s.rangers && s.rangers[root(def).key]; return d ? d.lv : Math.max(1, testLv); };
  HR.free = (d) => (d.lv - 1) * PTS - ATTR.reduce((n, a) => n + (d.pts[a.k] || 0), 0);
  HR.skinIndex = (def) => { // the suit chosen in the inventory, as an index of def.skins (0 also for the recoloured ones)
    const s = HR.on() && SV.active(), r = root(def), d = s && s.rangers && s.rangers[r.key];
    return d && d.skin && r.skins ? Math.max(0, r.skins.findIndex((v, i) => i && v.skinName === d.skin)) : 0;
  };
  HR.tintOf = (def) => { const s = HR.on() && SV.active(), d = s && s.rangers && s.rangers[root(def).key], m = d && /^tint:(\w+)$/.exec(d.skin || ''); return (m && TINTS.find((t) => t.id === m[1])) || null; };
  // the ranger as it goes into the match. worn: the plain def underneath (the skin picked on the select screen)
  HR.loadout = (def) => {
    const plain = def.worn || def;
    if (!HR.on() || plain.giant) return plain;
    const d = HR.data(plain), n = (k) => d.pts[k] || 0, T = plain === root(plain) && HR.tintOf(plain);
    const v = Object.create(T ? tint(plain, T.id) : plain), wp = WEAPON[d.weapon] || WEAPON[0];
    v.worn = plain; v.save = d;
    v.power = plain.power * (1 + n('str') * 0.04) * wp.dmg;
    v.speed = plain.speed * (1 + n('spd') * 0.015);
    v.tough = (plain.tough || 1) * (1 - n('def') * 0.025);
    v.maxHp = 100 + n('hp') * 8;
    v.spMul = 1 + n('sp') * 0.05;
    v.meterMul = (1 + n('sp') * 0.05) * wp.meter;
    v.weapon = G.Forge.weapon(plain, d.weapon);
    return v;
  };
  // experience: from the score of the match
  HR.gain = (p, score) => {
    const d = p.def.save;
    if (!d || !HR.on() || d.lv >= MAX_LV) return;
    d.xp += score * XP_PER_SCORE * (p.brain ? BOT_XP : 1);
    let up = false;
    while (d.lv < MAX_LV && d.xp >= need(d.lv)) { d.xp -= need(d.lv); d.lv++; up = true; }
    if (!up) return;
    if (d.lv >= MAX_LV) d.xp = 0;
    p.scene.popText('NIVEL ' + d.lv + '!', p.x, p.y - 78, '#fff27a', p.brain ? 1 : 2);
    if (!p.brain) G.Audio.sfx('power');
    SV.store();
  };
  // pause: what was changed goes on at once
  HR.refresh = (p, reskin) => {
    if (!p.def.save) return;
    const r = root(p.def), body = p.def.body, hp = p.hp, was = p.maxHp;
    p.def = HR.loadout(reskin ? r.skins ? r.skins[HR.skinIndex(r)] : r : p.def);
    p.maxHp = p.def.maxHp || 100;
    const left = hp <= 0 ? hp : Math.max(1, Math.round(hp * p.maxHp / was)); // the same share of the bar
    if (p.def.body !== body && !p.out && p.hp > 0) { p.atk = null; p.respawn(); } // other drawings: beams in again
    p.hp = left;
  };

  // ---------- the screen ----------
  const BOX = { x: 6, y: 4, w: W - 12, h: H - 8 }, L = { x: 14, y: 32, w: 146, h: 146 }, RX = 170, RW = 294, CY = 36;
  const TABS = ['ATRIBUTOS', 'ARMAS', 'TRAJES'], SHOW = 5; // suits seen at once
  const px = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const DIM = '#9a8cc0', TXT = '#e8e2f8';
  const rays = {};
  function burst(color, w, h) { // rays of the ranger's colour (cached)
    const k = color + w + 'x' + h;
    if (rays[k]) return rays[k];
    const c = G.makeCanvas(w, h), g = c.getContext('2d'), T = [0.16, 0.24, 0.34].map((f) => G.shade(color, f));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x - w / 2, dy = y - h * 0.5, ray = Math.floor((Math.atan2(dy, dx) / Math.PI + 1) * 9) % 2, r = Math.hypot(dx, dy) + (((x + y) & 1) ? 6 : 0);
      px(g, T[ray + (r < h * 0.3 ? 1 : 0)], x, y, 1, 1);
    }
    return (rays[k] = c);
  }

  const V = (G.Inventory = {
    // list: the rangers to browse
    open(list) {
      const seen = new Set();
      this.list = list.map(root).filter((d) => !d.giant && !seen.has(d.key) && seen.add(d.key));
      this.who = 0; this.tab = 0; this.row = 2; this.t = 0; this.top = 0; this.no = 0; this.hits = []; this.changed = new Set(); this.big = false; this.spin = null; // changed: whose suit was changed
    },
    get def() { return this.list[this.who]; },
    skins() { // the drawn ones, then the recoloured ones (only for the sheets they were made for)
      const D = this.def, out = (D.skins || [D]).map((v, i) => ({ id: i ? v.skinName : '', name: v.skinName, lv: 1, tell: i ? 'TRAJE ESPECIAL' : 'TRAJE ORIGINAL', def: v }));
      return D.guest ? out : out.concat(TINTS.map((t) => ({ id: 'tint:' + t.id, name: t.name, lv: t.lv, tell: t.tell, tint: t.id })));
    },
    weapons() { return G.Forge.names(this.def).map((name, i) => Object.assign({ name }, WEAPON[i])); },
    rows() { return this.tab === 0 ? ATTR.length : this.tab === 1 ? this.weapons().length : this.skins().length; },
    current() { // the row that is worn, where the cursor starts
      const d = HR.data(this.def);
      return this.tab === 1 ? d.weapon : this.tab === 2 ? Math.max(0, this.skins().findIndex((s) => s.id === d.skin)) : 0;
    },
    deny() { this.no = 24; G.Audio.sfx('back'); },
    setWho(dir) { const n = this.list.length; if (n < 2) return; this.who = (this.who + dir + n) % n; this.top = 0; if (this.row > 1) this.row = 2; G.Audio.sfx('select'); },
    setTab(t) { this.tab = (t + TABS.length) % TABS.length; this.top = 0; if (this.row > 1) this.row = this.rows() ? 2 + this.current() : 1; G.Audio.sfx('select'); },
    point(i, dir) {
      const d = HR.data(this.def), k = ATTR[i].k, n = d.pts[k] || 0;
      if (dir > 0 ? HR.free(d) <= 0 || n >= MAX_PT : n <= 0) return this.deny();
      d.pts[k] = n + dir; G.Audio.sfx(dir > 0 ? 'coin' : 'select');
    },
    pick(i) {
      const d = HR.data(this.def), it = (this.tab === 1 ? this.weapons() : this.skins())[i];
      if (!it || d.lv < it.lv) return this.deny();
      if (this.tab === 1) d.weapon = i; else { if (d.skin !== it.id) this.changed.add(this.def.key); d.skin = it.id; }
      G.Audio.sfx('confirm');
    },
    use(dir) { // left / right on the row of the cursor
      if (this.row === 0) this.setWho(dir); else if (this.row === 1) this.setTab(this.tab + dir); else if (this.tab === 0) this.point(this.row - 2, dir);
    },
    // -> true when it is closed
    update() {
      this.t++; if (this.no) this.no--;
      const inp = I(), M = inp.mouse, n = 2 + this.rows(), was = this.row;
      if (this.tab === 1) this.turn(M);
      if (this.big) { // the weapon alone on the screen
        const m = this.weapons().length, go = (d) => { this.row = 2 + (this.shown() + d + m) % m; G.Audio.sfx('select'); };
        if (inp.any('cancel') || M.right) { this.big = false; G.Audio.sfx('back'); return false; }
        if (inp.any('left') || inp.any('up')) go(-1);
        if (inp.any('right') || inp.any('down')) go(1);
        if (inp.any('confirm')) this.pick(this.shown());
        for (const h of this.hits) if (M.over(h.x, h.y, h.w, h.h)) { if (M.click) h.go(); break; }
        return false;
      }
      if (inp.any('cancel') || M.right) { SV.store(); G.Audio.sfx('back'); return true; }
      if (inp.any('up')) this.row = (this.row + n - 1) % n;
      if (inp.any('down')) this.row = (this.row + 1) % n;
      if (this.row !== was) G.Audio.sfx('select');
      if (M.wheel && this.tab === 2) this.row = G.clamp(this.row + M.wheel, 2, n - 1);
      if (inp.any('left')) this.use(-1);
      if (inp.any('right')) this.use(1);
      if (inp.any('morph')) this.setTab(this.tab + 1);
      else if (inp.any('run')) this.setTab(this.tab - 1);
      let done = false;
      for (const h of this.hits) if (M.over(h.x, h.y, h.w, h.h)) {
        if (h.row !== undefined && M.moved) this.row = h.row;
        if (M.click) { if (h.row !== undefined) this.row = h.row; done = h.go() === true; return this.close(done); }
        break;
      }
      if (inp.any('confirm') && this.row > 1) { if (this.tab === 0) this.point(this.row - 2, 1); else this.pick(this.row - 2); }
      if (this.tab === 2 && this.row > 1) this.top = G.clamp(this.top, this.row - 2 - SHOW + 1, this.row - 2);
      return false;
    },
    shown() { return this.row > 1 ? Math.min(this.row - 2, this.weapons().length - 1) : HR.data(this.def).weapon; }, // the weapon looked at
    // the 3D weapon: turns by itself; the mouse or a finger takes hold of it, it keeps the swing and then finds its way back
    turn(M) {
      const F = G.Forge3D, T = window.THREE, a = this.area;
      if (!T || !F.ok()) return;
      const s = this.spin || (this.spin = { t: 0, zoom: 1, q: new T.Quaternion(), vx: 0, vy: 0, rest: 0, held: false, x: 0, y: 0 });
      const inside = a && M.over(a.x, a.y, a.w, a.h);
      if (M.wheel && inside) s.zoom = G.clamp(s.zoom - M.wheel * 0.25, 1, 3);
      if (!M.down) s.held = s.press = false;
      else if (!s.press) { s.press = true; s.held = inside; s.x = M.x; s.y = M.y; }
      if (s.held) { s.vx = (M.x - s.x) * 0.02; s.vy = (M.y - s.y) * 0.02; s.x = M.x; s.y = M.y; s.rest = 150; } else { s.vx *= 0.95; s.vy *= 0.95; if (s.rest) s.rest--; }
      s.q.premultiply(new T.Quaternion().setFromEuler(new T.Euler(s.vy, s.vx, 0)));
      if (!s.rest) { s.t++; s.q.slerp(new T.Quaternion(), 0.03); }
    },
    weapon3d(ctx, D, i, x, y, w, h, o) {
      const F = G.Forge3D, s = this.spin;
      this.area = { x, y, w, h };
      return !!s && F.ok() && F.draw(ctx, D, i, x, y, w, h, this.t, s.q.clone().multiply(F.idle(s.t)), Object.assign({ zoom: s.zoom }, o));
    },
    drawBig(ctx, D, d, hit) {
      const Ls = this.weapons(), i = this.shown(), it = Ls[i], ok = d.lv >= it.lv, hx = 24, hy = 20;
      ctx.drawImage(burst(D.color, W, H), 0, 0);
      px(ctx, 'rgba(6,3,14,0.45)', 0, 0, W, H);
      this.weapon3d(ctx, D, i, 0, 12, W, H - 44, { alpha: ok ? 0 : 0.5 });
      px(ctx, 'rgba(10,6,24,0.8)', 0, H - 34, W, 34); px(ctx, D.color, 0, H - 35, W, 1);
      G.text(ctx, it.name, 12, 10, { c: '#ffffff', s: 2, ol: '#0e081c' });
      G.text(ctx, D.name, 13, 30, { c: D.glowColor, ol: '#0e081c' });
      G.text(ctx, it.tell, 12, H - 27, { c: '#a8e0ff' });
      G.text(ctx, d.weapon === i ? 'EQUIPADO' : ok ? 'TOQUE PARA EQUIPAR' : 'LIBERA NO NIVEL ' + it.lv, 12, H - 14, { c: ok ? '#70ff90' : this.no ? '#ffffff' : '#ff9080' });
      hit(0, H - 34, 190, 34, () => this.pick(i));
      for (const s of [-1, 1]) { const x = s < 0 ? 12 : W - 13; this.arrow(ctx, x, H / 2, s, false); hit(s < 0 ? 0 : W - hx, H / 2 - hy, hx, hy * 2, () => { this.row = 2 + (i + s + Ls.length) % Ls.length; G.Audio.sfx('select'); }); }
      Ls.forEach((_, k) => px(ctx, k === i ? '#fff27a' : '#5a4e80', W / 2 - 12 + k * 10, H - 26, 5, 5));
      const b = U.hint(ctx, W - 14, H - 24, 'ESC', 'VOLTAR', true);
      hit(b.x, b.y, b.w, b.h, () => { this.big = false; G.Audio.sfx('back'); });
    },
    close(yes) { if (yes) { SV.store(); G.Audio.sfx('back'); } return yes; },

    arrow(ctx, x, y, dir, hot) { for (let k = 0; k < 5; k++) px(ctx, hot ? '#fff27a' : '#b8a8d8', dir < 0 ? x + k : x - k, y - k, 1, 2 * k + 1); },
    draw(ctx) {
      const D = this.def, d = HR.data(D), free = HR.free(d), hits = (this.hits = []), on = (r) => this.row === r;
      const hit = (x, y, w, h, go, row) => hits.push({ x, y, w, h, go, row });
      if (this.big) return this.drawBig(ctx, D, d, hit);
      U.box(ctx, BOX.x, BOX.y, BOX.w, BOX.h);
      // ---- left: whose inventory, in the suit under the cursor
      const mid = L.x + L.w / 2;
      px(ctx, on(0) ? '#3a2278' : '#0e081c', L.x, 11, L.w, 17);
      G.text(ctx, D.name, mid, 16, { c: on(0) ? '#fff27a' : '#ffffff', a: 'c', ol: '#0e081c' });
      if (this.list.length > 1) {
        this.arrow(ctx, L.x + 5, 19, -1, on(0)); this.arrow(ctx, L.x + L.w - 6, 19, 1, on(0));
        hit(L.x, 9, 34, 21, () => this.setWho(-1), 0); hit(L.x + L.w - 34, 9, 34, 21, () => this.setWho(1), 0);
      }
      const skins = this.skins(), worn = this.tab === 2 && this.row > 1 ? this.row - 2 : Math.max(0, skins.findIndex((s) => s.id === d.skin)), sk = skins[worn] || skins[0];
      const look = sk.tint ? tint(D, sk.tint) : sk.def;
      ctx.drawImage(burst(D.color, L.w, L.h), L.x, L.y);
      ctx.save(); ctx.beginPath(); ctx.rect(L.x, L.y, L.w, L.h); ctx.clip();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(mid, L.y + L.h - 14, 38, 7, 0, 0, 7); ctx.fill();
      G.drawFigure(ctx, look, G.animPose(look, 'idle', this.t), mid, L.y + L.h - 14, 2);
      if (d.lv < sk.lv) { px(ctx, 'rgba(14,8,28,0.7)', L.x, L.y, L.w, 13); G.text(ctx, 'LIBERA NO NIVEL ' + sk.lv, mid, L.y + 3, { c: '#ff9080', a: 'c' }); }
      ctx.restore();
      ctx.strokeStyle = D.color; ctx.lineWidth = 1; ctx.strokeRect(L.x - 0.5, L.y - 0.5, L.w + 1, L.h + 1);
      let y = L.y + L.h + 8;
      G.text(ctx, 'NIVEL ' + d.lv, L.x, y, U.GOLD);
      y += 19;
      px(ctx, '#0e081c', L.x, y, L.w, 6); px(ctx, '#2a2448', L.x + 1, y + 1, L.w - 2, 4);
      px(ctx, D.glowColor, L.x + 1, y + 1, Math.round((L.w - 2) * (d.lv >= MAX_LV ? 1 : d.xp / need(d.lv))), 4);
      y += 9;
      G.text(ctx, d.lv >= MAX_LV ? 'NIVEL MAXIMO' : Math.floor(d.xp) + '/' + need(d.lv) + ' XP', mid, y, { c: DIM, a: 'c' });
      y += 13;
      const blink = free > 0 && (this.t >> 4) % 2;
      G.text(ctx, free > 0 ? free + (free > 1 ? ' PONTOS PARA USAR' : ' PONTO PARA USAR') : 'SEM PONTOS LIVRES', mid, y, { c: this.no && !free ? '#ff7060' : free > 0 ? (blink ? '#ffffff' : '#fff27a') : DIM, a: 'c' });

      // ---- right: tabs
      const tw = RW / 3;
      TABS.forEach((name, i) => {
        const x = RX + i * tw, act = i === this.tab;
        px(ctx, act ? '#584490' : '#0e081c', x, 11, tw - 3, 17);
        if (act) px(ctx, on(1) ? '#ffd040' : '#9a80e0', x, 26, tw - 3, 2);
        G.text(ctx, name, x + (tw - 3) / 2, 16, { c: act ? (on(1) ? '#fff27a' : '#ffffff') : DIM, a: 'c' });
        hit(x, 9, tw - 3, 21, () => this.setTab(i));
      });
      if (this.tab === 0) this.drawAttr(ctx, d, free, hit); else if (this.tab === 1) this.drawWeapons(ctx, D, d, hit); else this.drawSkins(ctx, d, skins, hit);
      const b = U.hint(ctx, BOX.x + BOX.w - 10, BOX.y + BOX.h - 20, 'ESC', 'VOLTAR', true);
      hit(b.x, b.y, b.w, b.h, () => true);
      U.hint(ctx, RX, BOX.y + BOX.h - 20, 'TAB', 'ABAS');
      U.hint(ctx, RX + 70, BOX.y + BOX.h - 20, 'ENTER', this.tab ? 'EQUIPAR' : 'USAR PONTO');
    },
    row0(ctx, x, y, w, h, on) { px(ctx, on ? '#3a2278' : '#0e081c', x, y, w, h); if (on) { px(ctx, '#ffd040', x, y, 2, h); px(ctx, '#ffd040', x + w - 2, y, 2, h); } },
    drawAttr(ctx, d, free, hit) {
      ATTR.forEach((a, i) => {
        const y = CY + i * 38, n = d.pts[a.k] || 0, on = this.row === i + 2;
        this.row0(ctx, RX, y, RW - 3, 34, on);
        px(ctx, a.c, RX + 7, y + 6, 4, 7);
        G.text(ctx, a.name, RX + 16, y + 6, { c: on ? '#ffffff' : TXT });
        G.text(ctx, a.tell(n), RX + RW - 12, y + 6, { c: n ? a.c : DIM, a: 'r' });
        for (let k = 0; k < MAX_PT; k++) { const x = RX + 34 + k * 22; px(ctx, '#05030c', x, y + 19, 20, 9); px(ctx, k < n ? a.c : '#2a2448', x + 1, y + 20, 18, 7); if (k < n) px(ctx, G.shade(a.c, 1.45), x + 1, y + 20, 18, 2); }
        for (const [s, x, ok] of [['-', RX + 8, n > 0], ['+', RX + RW - 31, free > 0 && n < MAX_PT]]) {
          px(ctx, ok ? '#7c52d8' : '#2a2448', x, y + 16, 20, 15);
          G.text(ctx, s, x + 10.5, y + 20, { c: ok ? '#ffffff' : '#5a4e80', a: 'c' });
          hit(x - 4, y + 13, 28, 21, () => this.point(i, s === '+' ? 1 : -1), i + 2);
        }
        hit(RX, y, RW - 3, 34, () => {}, i + 2);
      });
    },
    // one line of the weapons and the suits
    card(ctx, i, y, w, h, it, d, worn, hit) {
      const on = this.row === i + 2, ok = d.lv >= it.lv;
      this.row0(ctx, RX, y, w, h, on);
      G.text(ctx, it.name.length * 6 > w - 14 ? it.name.slice(0, Math.floor((w - 14) / 6)) : it.name, RX + 8, y + 7, { c: ok ? (on ? '#fff27a' : '#ffffff') : '#7a6ea0' });
      G.text(ctx, it.tell, RX + 8, y + 18, { c: ok ? '#a8e0ff' : '#5a4e80' });
      const tag = worn ? 'EQUIPADO' : ok ? '' : 'NIVEL ' + it.lv;
      if (tag) G.text(ctx, tag, RX + w - 8, y + h - 11, { c: worn ? '#70ff90' : this.no && on ? '#ffffff' : '#ff9080', a: 'r' });
      hit(RX, y, w, h, () => this.pick(i), i + 2);
    },
    drawWeapons(ctx, D, d, hit) {
      const Ls = this.weapons(), cw = 158, x = RX + cw + 6, w = RW - cw - 9, h = 188;
      if (!Ls.length) { G.text(ctx, 'ESTE HEROI AINDA NAO TEM ARMAS', RX + RW / 2, 110, { c: DIM, a: 'c' }); return; }
      Ls.forEach((it, i) => this.card(ctx, i, CY + i * 48, cw, 43, it, d, d.weapon === i, hit));
      const i = this.shown(), wp = G.Forge.weapon(D, i), locked = d.lv < Ls[i].lv;
      ctx.drawImage(burst(D.color, w, h), x, CY);
      ctx.save(); ctx.beginPath(); ctx.rect(x, CY, w, h); ctx.clip();
      const solid = this.weapon3d(ctx, D, i, x, CY, w, h, { alpha: locked ? 0.45 : 0 });
      if (!solid) { if (locked) ctx.globalAlpha = 0.45; wp.draw(ctx, x + w / 2, CY + h / 2, this.t, 1.5); } // no WebGL: the flat drawing
      ctx.restore();
      if (solid) { // look at it from close by
        const by = CY + h - 20;
        px(ctx, 'rgba(14,8,28,0.8)', x, by, w, 20); G.text(ctx, 'VER DE PERTO', x + w / 2, by + 7, { c: '#fff27a', a: 'c' });
        hit(x, by, w, 20, () => { this.big = true; G.Audio.sfx('confirm'); });
        G.text(ctx, 'ARRASTE PARA GIRAR', RX, CY + 150, { c: DIM });
      }
      ctx.strokeStyle = D.color; ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, CY - 0.5, w + 1, h + 1);
    },
    drawSkins(ctx, d, list, hit) {
      const n = Math.min(SHOW, list.length), more = list.length > SHOW;
      for (let k = 0; k < n; k++) { const i = this.top + k; if (list[i]) this.card(ctx, i, CY + k * 38, RW - (more ? 12 : 3), 34, list[i], d, d.skin === list[i].id, hit); }
      if (more) { const h = n * 38 - 4; px(ctx, '#0e081c', RX + RW - 7, CY, 4, h); px(ctx, '#9a80e0', RX + RW - 7, CY + Math.round(h * this.top / list.length), 4, Math.round(h * n / list.length)); }
    },
  });

  // as a scene (from the select screen). arg: { list, back() }
  G.scenes.inventory = {
    enter(arg) { this.back = (arg && arg.back) || (() => G.setScene('title')); if (!HR.on()) { this.off = true; return; } this.off = false; V.open((arg && arg.list) || G.HEROES); if (q.get('tab')) V.setTab(+q.get('tab')); if (q.get('row')) V.row = 2 + +q.get('row'); },
    update() { if (G.fade.dir) return; if (this.off || V.update()) G.transition(this.back); },
    draw(ctx) { U.menuBg(ctx, G.frame); px(ctx, 'rgba(10,6,24,0.55)', 0, 0, W, H); if (!this.off) V.draw(ctx); },
  };
})();
