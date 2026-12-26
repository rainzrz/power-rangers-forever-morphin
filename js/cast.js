'use strict';
// The cast: every character that is not a ranger (guest heroes, enemies, bosses, NPCs, zords), the picture stages and the
// galleries. art/elenco.js lists them (G.CAST, G.CAST_STAGES, G.CAST_GALLERY) and art/elenco/<id>.js holds the sprites of
// each one, loaded when it is first used (all built by tools/pack_cast.py). Their moves are not written by hand: they are
// worked out from the names of the animations (see roles in pack_cast.py).
(function () {
  const C = {};
  G.Cast = C;
  const p2 = (n) => String(n).padStart(2, '0');
  const once = (f) => ({ f, loop: false }), loop = (f) => ({ f, loop: true });
  const CAT = { hero: 'HEROIS', enemy: 'INIMIGOS', boss: 'CHEFES', npc: 'NPCS', zord: 'ZORDS' };
  C.CAT = CAT;
  C.list = (cat) => (G.CAST || []).filter((c) => c.cat === cat);
  C.byId = (id) => (G.CAST || []).find((c) => c.id === id);

  // ---------- frames: scaled (k) and recoloured (skin map) when first drawn ----------
  class CastFrame {
    constructor(sheet, m, k, map) {
      this.s = sheet; this.m = m; this.k = k; this.map = map;
      this.w = Math.max(1, Math.round(m[2] * k)); this.h = Math.max(1, Math.round(m[3] * k)); this.ox = m[4] * k; this.oy = m[5] * k;
    }
    get c() {
      if (!this._c) {
        const [sx, sy, w, h] = this.m, c = this._c = G.makeCanvas(this.w, this.h), x = c.getContext('2d', { willReadFrequently: true });
        x.imageSmoothingEnabled = false;
        x.drawImage(this.s, sx, sy, w, h, 0, 0, this.w, this.h);
        if (this.map) {
          const d = x.getImageData(0, 0, this.w, this.h), a = d.data;
          for (let i = 0; i < a.length; i += 4) {
            if (!a[i + 3]) continue;
            const v = this.map.get((a[i] << 16) | (a[i + 1] << 8) | a[i + 2]);
            if (v !== undefined) { a[i] = v >> 16; a[i + 1] = (v >> 8) & 255; a[i + 2] = v & 255; }
          }
          x.putImageData(d, 0, 0);
        }
        c._px = true;
      }
      return this._c;
    }
    get f() {
      if (!this._f) {
        const s = this._f = G.makeCanvas(this.w, this.h), x = s.getContext('2d');
        x.drawImage(this.c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, s.width, s.height);
        s._px = true;
      }
      return this._f;
    }
  }

  // ---------- loading ----------
  const files = {};
  const loadFile = (id) => files[id] || (files[id] = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'art/elenco/' + id + '.js';
    s.onload = res; s.onerror = () => { delete files[id]; rej(new Error('art/elenco/' + id + '.js nao encontrado: rode python tools/pack_cast.py')); };
    document.head.appendChild(s);
  }).then(() => G.loadImg(G.PACKS[id].img).then((im) => { const T = G.PACKS[id].frames; delete G.PACKS[id]; return { im, T }; })));
  // {name: CastFrame} of a character, in one of its skins (0 = its own colours)
  const sets = {};
  C.frames = (c, skin = 0, sc = 1) => {
    const key = c.id + ':' + skin + (sc !== 1 ? ':x' + sc : '');
    return sets[key] || (sets[key] = Promise.all(c.packs.map(loadFile)).then((L) => {
      const sk = skin && c.skins[skin - 1], map = sk ? new Map(sk.map) : null, out = {};
      for (const { im, T } of L) for (const n in T) out[n] = new CastFrame(im, T[n], (c.k || 1) * sc, map);
      return out;
    }));
  };

  // ---------- animations from the names ----------
  const nums = (fr, a) => Object.keys(fr).filter((k) => k.startsWith(a + '_') && /^\d+$/.test(k.slice(a.length + 1))).sort();
  const cells = (fr, names, t) => [].concat(...[].concat(names).filter(Boolean).map((a) => nums(fr, a).map((k) => [k, t])));
  const first = (fr) => Object.keys(fr).sort()[0];
  // the moves of a character: [[animation part, ...], ...] grouped by pack_cast.py
  function anims(c, fr) {
    const R = c.roles, has = (a) => a && nums(fr, a).length;
    const idleF = cells(fr, R.idle, 7).length ? cells(fr, R.idle, 7) : [[first(fr), 30]];
    const A = (a, t, alt) => { const L = has(a) ? cells(fr, a, t) : null; return L || alt; };
    const hold = (L) => L.concat([[L[L.length - 1][0], 99]]);
    const idle = loop(idleF);
    const walk = loop(A(R.walk, 6, idleF));
    // no walk drawn: people stay where they are (Npc), fighters move with a little step over their idle pose (glide, entities.js)
    walk.still = !has(R.walk);
    // about `total` ticks for the whole of it, whatever the number of drawings
    const span = (L, total, lo, hi) => { const t = Math.max(lo, Math.min(hi, Math.round(total / L.length))); return L.map((f) => [f[0], t]); };
    const top = (k) => (fr[k] ? fr[k].oy : 0), low = (k) => (fr[k] ? fr[k].oy - fr[k].h : 0); // how high it reaches, how far from the ground it hangs
    const hurt = A(R.hurt, 6, [[idleF[0][0], 18]]);
    const fallEnd = has(R.fall) && nums(fr, R.fall).slice(-1)[0];
    const down = A(R.down, 3, null) || (fallEnd && low(fallEnd) < 8 ? [[fallEnd, 1]] : hurt.slice(-1)); // (a fall drawn in the air is not a body on the ground)
    // the end comes when the body is already on the ground: a death that starts with the fall skips it. It stays on its last
    // drawing (a robot that blew up does not come back)
    let death = A(R.death, 5, null);
    if (death) {
      const lying = has(R.down) || down[0][0] === fallEnd ? top(down[down.length - 1][0]) * 1.3 + 4 : 1e9, i = death.findIndex((f) => top(f[0]) <= lying);
      if (i > 0) death = death.slice(i);
      death = span(death, 90, 1, 5);
      death.push([death[death.length - 1][0], 30]);
    }
    const D = {
      idle, walk, run: has(R.run) ? loop(cells(fr, R.run, 4)) : walk,
      hurt: once(hurt), hurt2: once(A(R.hurt2, 6, hurt)), hurtback: once(A(R.hurtback, 6, hurt)),
      fall: once(hold(A(R.fall, 5, hurt))), bounce: once(hold(A(R.bounce, 5, down))), down: once(down),
      getup: once(has(R.getup) ? span(cells(fr, R.getup, 1), 24, 2, 6) : idleF.slice(0, 2)), death: once(death || down.concat([[down[down.length - 1][0], 60]])),
      warp: once(A(R.warp, 3, A(R.entrance, 4, idleF.slice(0, 3)))), stun: loop(A(R.stun, 6, hurt)),
      taunt: once(A(R.taunt, 6, idleF)), block: once(A(R.block, 5, [[hurt[0][0], 16]])),
      jump: once(A(R.jump, 5, idleF.slice(0, 1))), jumpfall: once(A(R.jumpfall, 6, A(R.jump, 5, idleF.slice(0, 1)))),
    };
    D.drop = loop(D.jumpfall.f); D.roar = once(D.taunt.f);
    return D;
  }
  // a move from one entry of roles.attacks: the active frames are the middle of it
  function move(fr, parts, o) {
    const f = cells(fr, parts, o.t || 4);
    if (!f.length) return null;
    if (o.min) for (const x of f) x[1] = Math.max(x[1], Math.min(24, Math.ceil(o.min / f.length))); // two or three drawings: slow enough to be seen
    if (f.length > 14) for (const x of f) x[1] = Math.max(2, x[1] - 1);
    const n = f.length;
    let act = Math.max(0, Math.min(n - 1, Math.floor(n * 0.35))), actTo = Math.min(n - 1, act + Math.max(1, Math.floor(n * 0.25)));
    const m = Object.assign({ f, act, actTo, reach: [0, 52], zr: [8, 60], kb: 1.3, stun: 20, sfx: 'hit', hs: 4 }, o.d);
    // the hitbox comes from the drawing: how far in front of the feet the pose reaches (a nunchaku or a staff reaches further
    // than a fist), and the hit lands on the frames where it is stretched out. Not for shots and moves around the body
    const front = f.map(([k]) => (fr[k] ? fr[k].w - fr[k].ox : 0)), far = Math.max(...front);
    if (o.art !== false && far > 0 && m.reach[0] >= -10) {
      const peak = front.findIndex((v) => v >= far * 0.85);
      if (n > 2 && peak > 0) { act = peak; actTo = act; while (actTo + 1 < n && front[actTo + 1] >= far * 0.85) actTo++; actTo = Math.min(n - 1, Math.max(actTo, act + 1)); m.act = act; m.actTo = actTo; }
      m.reach = [m.reach[0], Math.max(20, Math.round(far + 2))];
    }
    return m;
  }
  // giants (zords, bosses made to grow) are heavy: every drawing of their animations and moves stays longer
  const slowed = (list, k) => { for (const a of new Set(list)) { a.f = a.f.map(([n, t]) => [n, Math.round(t * k)]); if (a.dash) a.dash *= 0.6; } };
  const NAMES = (c) => c.roles.attacks.map((parts) => parts[0]);
  const find = (c, ...pats) => { for (const p of pats) { const i = c.roles.attacks.findIndex((L) => new RegExp('^(' + p + ')$').test(L[0])); if (i >= 0) return c.roles.attacks[i]; } return null; };

  // ---------- enemies, bosses, zords ----------
  const KIND = {
    enemy: { hp: 40, speed: 0.8, score: 150, aggro: 0.5, dmg: 8 },
    boss: { hp: 420, speed: 0.7, score: 5000, aggro: 0.75, dmg: 14, poise: 36, heavy: 90 },
    zord: { hp: 520, speed: 0.55, score: 8000, aggro: 0.7, dmg: 18, poise: 50, heavy: 120 },
    npc: { hp: 30, speed: 0.6, score: 0, aggro: 0, dmg: 0 },
  };
  const loaded = {};
  // def for G.Enemy from a cast entry: hp, speed, moves; as = 'boss' makes any of them a boss (boss bar, armour)
  // sc: drawn bigger (the giants of the zord battles)
  C.enemy = (id, as, sc = 1) => {
    const key = id + ':' + (as || '') + (sc !== 1 ? ':x' + sc : '');
    return loaded[key] || (loaded[key] = (async () => {
      const c = C.byId(id), fr = await C.frames(c, 0, sc), K = KIND[as || c.cat] || KIND.enemy, k = (c.k || 1) * sc;
      const idle = fr[nums(fr, c.roles.idle)[0]] || fr[first(fr)];
      const tall = Math.min(170, Math.max(30, idle ? idle.oy : 54));
      const big = tall / 56;
      // armoured tiers (Foot T2 / T3): more hp, take a few hits without flinching, hit harder
      const tier = (as || c.cat) === 'enemy' ? c.tier || 1 : 1, T = [1, 1, 1.8, 2.8][tier];
      const def = {
        id: 'C_' + id, cast: c, name: c.name, kind: as === 'boss' || c.cat === 'boss' || c.cat === 'zord' ? 'boss' : 'enemy', sheet: true,
        colors: { armor: '#c0c0d0', glow: '#ffffff' }, glowColor: '#ffffff', build: { s: Math.max(1, big) },
        hp: Math.round(K.hp * Math.max(1, big * 0.9) * T), speed: K.speed, score: Math.round(K.score * T), aggro: Math.min(0.9, K.aggro + (tier - 1) * 0.1),
        poise: tier > 1 ? Math.max(K.poise || 0, tier === 2 ? 14 : 26) : K.poise, heavy: K.heavy,
        hw: Math.round(10 * Math.max(1, big)), hh: Math.round(tall * 0.92), dr: big > 1.4 ? 4 : 0, frames: fr, attacks: [],
      };
      def.anims = anims(c, fr);
      const reach = Math.round(46 * Math.max(1, big * 0.8));
      def.range = reach + 6;
      c.roles.attacks.forEach((parts, i) => {
        const ranged = /shoot|shot|arrow|bow|arbalet|kunai|shuriken|throw|fire|beam|blast|laser|missile|bolt|boomerang/.test(parts[0]);
        const heavy = /finisher|heavy|smash|slam|pound|charge|special|super|uppercut/.test(parts[0]);
        const m = move(fr, parts, { min: c.sheet ? 28 : 18, art: !ranged, d: { dmg: Math.round(K.dmg * (heavy ? 1.5 : 1) * (1 + (tier - 1) * 0.25)), reach: [0, ranged ? reach * 2.2 : reach], zr: [4, Math.round(tall)], dy: 14 + (big > 1.4 ? 8 : 0), knock: heavy, kbx: heavy ? 3.4 : undefined, kbz: heavy ? 3.6 : undefined, sfx: heavy ? 'hit2' : /slash|swing|katana|sword|axe|cut/.test(parts[0]) ? 'slash' : 'hit', hs: heavy ? 7 : 4, shake: big > 1.4 && heavy ? 3 : 0 } });
        if (!m) return;
        if (!ranged && /charge|flyingkick|dash|dive|tackle|rush|bash|firetrail/.test(parts[0])) { m.dash = 3.2; m.multi = true; } // it runs while it hits, not on the spot
        if (def.kind === 'boss') {
          m.armor = heavy || !!m.dash; m.shot = ranged;
          if (m.dash && sc === 1 && c.cat === 'boss') { // a real charge: it gets ready, then runs across the screen
            const wind = m.f.slice(0, Math.max(1, m.act)), body = m.f.slice(m.act, m.actTo + 1), end = m.f.slice(m.actTo + 1);
            const sum = (L) => L.reduce((s, f) => s + f[1], 0), slow = Math.max(1, 26 / sum(wind)), n = Math.max(1, Math.round(50 / sum(body)));
            m.f = wind.map(([p, t]) => [p, Math.round(t * slow)]).concat(...new Array(n).fill(body), end);
            m.act = wind.length; m.actTo = wind.length + body.length * n - 1; m.dash = 4.4;
            Object.assign(m, { knock: true, kbx: 4, kbz: 3.6, sfx: 'hit2', charge: true });
          }
        }
        const name = 'cast:' + id + (sc !== 1 ? 'x' + sc : '') + ':' + i;
        G.ATTACKS[name] = m;
        def.attacks.push(name);
      });
      if (def.kind === 'boss' && def.attacks.length) { // every boss has at least one move that is not interrupted
        const L = def.attacks.map((n) => G.ATTACKS[n]);
        if (!L.some((m) => m.armor)) (L.filter((m) => !m.shot).pop() || L[L.length - 1]).armor = true;
        const ch = def.attacks.find((n) => G.ATTACKS[n].charge);
        if (ch) def.far = { move: ch, min: 80, max: 260, p: 0.04 }; // it also charges from far
      }
      def.glide = def.anims.walk.still;
      if (!def.attacks.length) { // nothing drawn as an attack: shove with the idle pose
        G.ATTACKS['cast:' + id + (sc !== 1 ? 'x' + sc : '') + ':0'] = move(fr, [c.roles.idle || anim0(fr)], { d: { dmg: K.dmg, reach: [0, reach] } }) || { f: [[first(fr), 20]], act: 0, dmg: K.dmg, reach: [0, reach], zr: [0, 60] };
        def.attacks.push('cast:' + id + (sc !== 1 ? 'x' + sc : '') + ':0');
      }
      const giant = sc > 1 || c.cat === 'zord' || /cyclops[iu]s/.test(id), slow = giant ? 1.5 : tall >= 120 ? 1.25 : 1; // (Cyclopsis is a war zord)
      if (slow > 1) {
        slowed(Object.values(def.anims), slow); slowed(def.attacks.map((n) => G.ATTACKS[n]), slow);
        def.speed /= slow * 1.1; def.giant = giant;
      }
      def.still = def.anims.idle.f.length === 1;
      def.face = null;
      def.portraitBig = portraitOf(idle);
      return def;
    })());
  };
  const anim0 = (fr) => first(fr).replace(/_\d+$/, '');
  // the square around the head of a standing pose, in pixels of its picture: over the feet, below a raised sword or wings
  function headOf(fr) {
    const w = fr.w, h = fr.h, px = fr.c.getContext('2d').getImageData(0, 0, w, h).data;
    const s = Math.round(Math.max(22, Math.min(64, fr.h * 0.42))), mid = Math.max(0, Math.min(w, fr.ox)), half = s * 0.45;
    const row = (y) => { let n = 0, sum = 0; for (let x = Math.max(0, Math.floor(mid - half)); x < Math.min(w, mid + half); x++) if (px[(y * w + x) * 4 + 3] > 40) { n++; sum += x; } return [n, sum]; };
    let y0 = 0;
    while (y0 < h * 0.5 && row(y0)[0] < s * 0.22) y0++;
    if (y0 >= h * 0.5) y0 = 0;
    let n = 0, sum = 0;
    for (let y = y0; y < Math.min(h, y0 + s * 0.6); y++) { const r = row(y); n += r[0]; sum += r[1]; }
    return { x: Math.round((n ? sum / n : w / 2) - s / 2), y: y0 - 2, s };
  }
  // head close-up
  function portraitOf(fr) {
    const c = G.makeCanvas(48, 48), x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    if (fr) { const b = headOf(fr); x.drawImage(fr.c, b.x, b.y, b.s, b.s, 0, 0, 48, 48); c.headX = b.x + b.s / 2; } else c.headX = 24;
    c._px = true;
    return c;
  }
  C.portraitOf = portraitOf;

  // ---------- guest heroes: a def the Player class can use ----------
  const GLOW = ['#60b0ff', '#ff8030', '#80ff90', '#ff90d0', '#ffe060', '#c090ff', '#70fff0'];
  C.hero = (id, skin = 0, sc = 1) => {
    const key = id + ':hero:' + skin + (sc !== 1 ? ':x' + sc : '');
    return loaded[key] || (loaded[key] = (async () => {
      const c = C.byId(id), fr = await C.frames(c, skin, sc), R = c.roles, k = (c.k || 1) * sc;
      const base = anims(c, fr);
      const A = (a, t, alt) => (a && nums(fr, a).length ? cells(fr, a, t) : alt);
      const idleF = base.idle.f;
      const glow = GLOW[(C.list('hero').indexOf(c) + GLOW.length) % GLOW.length];
      const an = {
        idle: base.idle, walk: base.walk, run: base.run,
        slide: once(A(R.turn, 3, idleF.slice(0, 1)).concat([[idleF[0][0], 6]])), pivot: once(A(R.turn, 3, idleF.slice(0, 1))),
        flip: once(A(R.backflip, 3, base.jump.f)), jump: base.jump, jumpfall: base.jumpfall,
        land: once(A('jumplanding', 3, A('land', 3, idleF.slice(0, 1)))), entrance: loop(base.jumpfall.f), arrive: once(A('jumplanding', 4, idleF.slice(0, 2))),
        hurt: base.hurt, hurt2: base.hurt2, hurtback: base.hurtback, stun: base.stun,
        guard: loop([[(base.block.f[Math.min(1, base.block.f.length - 1)] || idleF[0])[0], 60]]),
        fall: base.fall, bounce: base.bounce, down: base.down, getup: base.getup,
        win: once(base.taunt.f.concat(idleF)), taunt: base.taunt,
        grab: once(A(R.grab, 4, idleF.slice(0, 1))), gpunch: once(A('grabattack', 3, A('grabpunch', 3, null)) || cells(fr, (find(c, 'attack', 'attack1', 'punch.*', 'combo.*') || [anim0(fr)]), 3)),
        throw: once(A(R.throw, 4, base.hurt.f)),
      };
      an.gknee = an.gpunch;
      // no civilian form: the morph button just strikes a pose
      an.morph = once(base.taunt.f.slice(0, 6)); an.demorph = an.morph; an.teen_idle = an.idle; an.teen_walk = an.walk; an.teen_morph = an.morph;
      // the combo: Attack, Attack2, Attack3 ... and the finisher; other moves for the jump, run and specials
      const pick = (...p) => find(c, ...p);
      const combo = [pick('attack', 'attack1', 'attack_?1', 'combo_?1', 'punch\\w*'), pick('attack2', 'attack_?2', 'combo_?2'), pick('attack3', 'attack_?3', 'combo_?3'),
        pick('attack4', 'attack_?4', 'combo_?4', 'backkick', 'heavyswingattack'), pick('attackfinisher', 'finisher\\w*', 'attack5', 'combo_?5', 'homerunswing')];
      const any = c.roles.attacks.filter((L) => !/jump|dive|air|special|super|radical|throw|fling|grab/.test(L[0]));
      for (let i = 0; i < 5; i++) if (!combo[i]) combo[i] = any[i % Math.max(1, any.length)] || [anim0(fr)];
      const reach = (r) => [0, Math.round(r * k / 0.85)];
      const mk = (parts, d, t = 3) => { const min = c.sheet ? (d.min || 18) : 0; return move(fr, parts, { t, d, min }) || move(fr, [anim0(fr)], { t, d, min }); };
      const MV = {
        c1: mk(combo[0], { dmg: 4, reach: reach(38), next: 'c2' }), c2: mk(combo[1], { dmg: 5, reach: reach(40), next: 'c3' }),
        c3: mk(combo[2], { dmg: 6, reach: reach(46), next: 'c4' }), c4: mk(combo[3], { min: 24, dmg: 8, reach: reach(54), next: 'c5', kb: 0.8, stun: 30 }),
        c5: mk(combo[4], { min: 32, dmg: 13, reach: reach(60), knock: true, kbx: 3.6, kbz: 4, sfx: 'hit2', hs: 8, shake: 3, dy: 18, fxb: true }),
      };
      MV.cmove = Object.assign({}, mk(pick('attackmoving', 'attack_?moving', 'dashattack') || combo[0], { dmg: 6, reach: reach(42), next: 'c2', dash: 2.4 }));
      MV.runkick = mk(pick('slidingkick\\w*', 'sprintattack', 'runattack', 'dashattack', 'shoulderbash') || combo[4], { min: 24, dmg: 12, reach: reach(46), knock: true, kbx: 4.2, kbz: 3.4, dash: 5.5, sfx: 'hit2', hs: 7 });
      const LAND = /(recovery|landing|end)$/; // the part of an air move that is drawn on the ground: not while still in the air
      const flying = (parts) => { const L = parts.filter((a) => !LAND.test(a)); return L.length ? L : parts; };
      const air = (parts, d) => { const m = mk(flying(parts), Object.assign({ air: true, knock: true, kbx: 3, kbz: 3 }, d)); m.f = m.f.concat([[m.f[m.f.length - 1][0], 999]]); return m; };
      MV.jslash = air(pick('flyingkick\\w*', 'jumpattack', 'jumpkick\\w*', 'airattack\\w*') || combo[1], { dmg: 10, reach: [-8, 52], zr: [-14, 84], dy: 16 });
      MV.dive = air(pick('divekick\\w*', 'specialdivekick\\w*') || MV.jslash.f.map((x) => x[0].replace(/_\d+$/, '')).slice(0, 1), { dmg: 11, reach: [-4, 34], zr: [-12, 40], dive: true });
      MV.smash = air(pick('specialdivekick\\w*', 'divekick\\w*', 'risingkick\\w*') || combo[4], { dmg: 8, reach: [-16, 30], zr: [-10, 60], land: 'smashland' });
      const drop = (pick('specialdivekick\\w*', 'divekick\\w*') || []).filter((a) => LAND.test(a));
      MV.smashland = mk((drop.length && drop) || pick('groundpound\\w*', 'risingkick\\w*') || combo[4], { dmg: 16, reach: [-62, 62], zr: [-5, 30], knock: true, kbx: 3, kbz: 5, sfx: 'boom', hs: 7, shake: 6, dy: 28, fx: 'quake', groundOnly: true });
      MV.smashland.act = 0;
      MV.desperation = mk(pick('attackspecial1', 'special\\w*', 'whirlwind\\w*', 'heavyswing\\w*') || combo[4], { min: 36, dmg: 25, reach: [-34, 90], zr: [0, 76], knock: true, kbx: 4.4, kbz: 4.6, sfx: 'fire', hs: 9, shake: 5, dy: 22 }, 4);
      MV.super = mk(pick('specialflyingkick\\w*', 'flyingguillotine\\w*', 'whirlwind\\w*', 'attackspecial2', 'radicalmode\\w*') || combo[4], { min: 56, dmg: 9, reach: [-96, 96], zr: [-5, 130], kb: 0.3, stun: 40, rehit: 10, sfx: 'slash', hs: 1, dy: 40, knockLast: true, kbx: 4, kbz: 5 }, 4);
      MV.super.act = 0; MV.super.actTo = MV.super.f.length - 1;
      // the Player expects every animation and move to have drawings
      for (const a of Object.values(an).concat(Object.values(MV))) for (const f of a.f) if (!fr[f[0]]) f[0] = idleF[0][0];
      const idle0 = fr[idleF[0][0]];
      fr.idle0 = idle0; fr.idle1 = fr[idleF[Math.min(3, idleF.length - 1)][0]]; fr.walk0 = fr[an.walk.f[0][0]];
      fr.win = fr[an.taunt.f[Math.max(0, an.taunt.f.length - 2)][0]]; fr.hurt = fr[an.hurt.f[0][0]]; fr.idle_01 = fr.idle_01 || idle0;
      const def = {
        id: 'GUEST', key: 'cast:' + id, name: c.name, title: 'CONVIDADO', team: { name: 'CONVIDADOS' }, kind: 'hero', ranger: true, guest: c,
        body: 'GUEST', spName: 'GOLPE ESPECIAL', superName: 'GOLPE FINAL', color: glow, glowColor: glow, colors: { armor: glow, glow },
        build: { s: 1 }, anims: an, moves: MV, speed: 1, power: 1, stats: { POWER: 4, SPEED: 4, RANGE: 4 },
        skinName: skin ? c.skins[skin - 1].name : 'CLASSICO', teen: false, frames: fr, panel: null,
      };
      def.still = an.idle.f.length === 1;
      if (c.cat === 'zord') { slowed(Object.values(an).concat(Object.values(MV)), 1.4); def.giant = def.titan = true; def.speed = 0.55; }
      def.portrait = portraitOf(idle0); def.portraitBig = def.portrait;
      def.portrait = smallPortrait(idle0);
      if (c.cat === 'zord') { def.portrait = fitPortrait(idle0, 20); def.portraitBig = fitPortrait(idle0, 48); }
      // its own portrait (_painel.png, cut from the TMNT character select by tools/cut_guest_portraits.py): select screen, HUD, talk
      const pic = await img(c.src + '/_painel.png').catch(() => null);
      if (pic) { def.panel = pic; def.portraitBig = pic; }
      return def;
    })());
  };
  // the whole figure shrunk into a square (zords: their head is a small part of a tall drawing)
  function fitPortrait(fr, S) {
    const c = G.makeCanvas(S, S), x = c.getContext('2d');
    if (fr) { const z = (S - 2) / Math.max(fr.w, fr.h); x.imageSmoothingEnabled = true; x.drawImage(fr.c, (S - fr.w * z) / 2, S - 1 - fr.h * z, fr.w * z, fr.h * z); }
    c.headX = S / 2;
    return c;
  }
  // 20x20 head of the HUD panel
  function smallPortrait(fr) {
    const c = G.makeCanvas(20, 20), x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    if (fr) { const b = headOf(fr); x.imageSmoothingEnabled = b.s > 24; x.drawImage(fr.c, b.x, b.y, b.s, b.s, 0, 0, 20, 20); c.headX = b.x + b.s / 2; } else c.headX = 10;
    c._px = true;
    return c;
  }

  // ---------- NPCs: they stand around, walk a little and get out of the way (those with no walk drawn stay in their place) ----------
  class Npc {
    constructor(def, x, y) {
      this.def = def; this.x = x; this.y = y; this.z = 0; this.facing = Math.random() < 0.5 ? 1 : -1;
      this.t = G.rndi(0, 200); this.goal = null; this.hw = 10; this.hh = 40; this.uid = 900000 + G.rndi(0, 99999);
    }
    update(sc) {
      this.t++;
      // a fight close by: run away from it (to the other side of the screen), quicker
      const still = this.def.anims.walk.still;
      const foe = !still && (sc.enemies || []).find((e) => !e.remove && e.hp > 0 && Math.abs(e.x - this.x) < 90 && Math.abs(e.y - this.y) < 50);
      if (foe && !(this.goal && this.goal.run)) { const dir = this.x < foe.x ? -1 : 1; this.goal = { x: this.x + dir * G.rnd(140, 220), y: G.clamp(this.y + G.rnd(-20, 20), G.FLOOR_TOP + 4, G.FLOOR_BOT - 4), run: true }; }
      const sp = this.goal && this.goal.run ? 1.6 : 0.6;
      if (!this.goal && this.t % 240 === 0 && Math.random() < 0.5 && !still) this.goal = { x: G.clamp(this.x + G.rnd(-80, 80), sc.camX + 20, sc.camX + G.W - 20), y: G.rnd(G.FLOOR_TOP + 8, G.FLOOR_BOT - 4) };
      if (this.goal) {
        const dx = this.goal.x - this.x, dy = this.goal.y - this.y;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) this.goal = null;
        else { this.x += Math.sign(dx) * Math.min(sp, Math.abs(dx)); this.y += Math.sign(dy) * Math.min(0.35, Math.abs(dy)); if (Math.abs(dx) > 1) this.facing = Math.sign(dx); else if (this.y + 1 < sc.floorTop(this.x) + 4) this.goal = null; }
        G.onFloor(this);
      }
      const A = this.goal ? this.def.anims.walk : this.def.anims.idle;
      let tot = 0; for (const f of A.f) tot += f[1];
      let t = Math.floor(this.t * (sp > 1 ? 1.8 : 1)) % tot; for (const f of A.f) { if (t < f[1]) { this.pose = f[0]; break; } t -= f[1]; }
    }
    drawShadow(ctx, camX) { ctx.fillStyle = 'rgba(20,8,30,0.3)'; ctx.beginPath(); ctx.ellipse(Math.round(this.x - camX), Math.round(this.y), 11, 3, 0, 0, Math.PI * 2); ctx.fill(); }
    draw(ctx, camX) {
      const fr = this.def.frames[this.pose];
      if (!fr) return;
      const sx = Math.round(this.x - camX), sy = Math.round(this.y);
      if (this.facing < 0) { ctx.save(); ctx.translate(sx, 0); ctx.scale(-1, 1); ctx.drawImage(fr.c, Math.round(-fr.ox), Math.round(sy - fr.oy), fr.w, fr.h); ctx.restore(); }
      else ctx.drawImage(fr.c, Math.round(sx - fr.ox), Math.round(sy - fr.oy), fr.w, fr.h);
    }
  }
  C.Npc = Npc;
  C.npc = (id) => {
    const key = id + ':npc';
    return loaded[key] || (loaded[key] = (async () => {
      const c = C.byId(id), fr = await C.frames(c);
      return { id, name: c.name, frames: fr, anims: anims(c, fr) };
    })());
  };

  // ---------- picture stages: a ground strip that scrolls, up to three layers behind it at a slower speed ----------
  const imgs = {};
  const img = (src) => imgs[src] || (imgs[src] = G.loadImg('art/' + src.split('/').map(encodeURIComponent).join('/')));
  C.img = img;
  // where the floor starts when a wall, a desk or a pillar of the picture comes down into the walking band: [x, y] corners in
  // pixels of the strip as it is drawn (270 high); everywhere else it is G.FLOOR_TOP
  const FLOORS = {
    'episode-01-jaw-breaking-news-tmnt': [
      [845, 172], [895, 202], [1073, 202], [1092, 172], // reception desk and the pillar beside it
      [2205, 172], [2288, 230], [2352, 230], [2364, 215], [2384, 215], [2398, 172], // wall of the newsroom, copier
      [2755, 172], [2826, 230], [2858, 230], [2872, 172], // wall before the studio
      [4015, 172], [4070, 201], [4092, 201], [4120, 190], [4150, 172]], // wall of the gym set, boxes
    'episode-05-king-of-the-spill-tmnt': [[950, 172], [985, 202], [9999, 202]], // down on the tracks: below the edge of the platform
    'episode-07-roof-running-reptiles-tmnt': [[680, 172], [698, 186], [770, 186], [788, 172]], // the planks between two roofs
  };
  const floorOf = (id) => {
    const F = FLOORS[id];
    return (x) => {
      if (!F || x <= F[0][0] || x >= F[F.length - 1][0]) return G.FLOOR_TOP;
      let i = 1; while (F[i][0] < x) i++;
      const [x0, y0] = F[i - 1], [x1, y1] = F[i];
      return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    };
  };
  C.stage = async (id) => {
    const s = (G.CAST_STAGES || []).find((x) => x.id === id);
    const layer = (g) => img(g[0]);
    const ground = await Promise.all(s.ground.map(layer));
    const back = await Promise.all(s.back.map((g) => layer(g).catch(() => null)));
    // the ground pictures side by side, scaled to the height of the screen. Taller pictures (levels that also climb) show
    // their bottom strip; pieces of one screen with the same size are layers of one picture, drawn over each other.
    const layers = ground.length > 1 && ground.every((im) => im.width === ground[0].width && im.height === ground[0].height && im.width < 700);
    const strip = (im) => { const sh = Math.min(im.height, im.width < 700 ? im.height : 300); return { im, sy: im.height - sh, sh, w: Math.round(im.width * G.H / sh) }; };
    const parts = layers ? [{ stack: ground.map(strip), w: strip(ground[0]).w }] : ground.map(strip);
    const L = Math.max(G.W, parts.reduce((t, p) => t + p.w, 0));
    const put = (ctx, p, x) => ctx.drawImage(p.im, 0, p.sy, p.im.width, p.sh, Math.round(x), 0, p.w, G.H);
    return {
      id, name: s.name, L, top: floorOf(id),
      draw(ctx, camX) {
        ctx.fillStyle = '#120a1a'; ctx.fillRect(0, 0, G.W, G.H);
        back.forEach((im, i) => {
          if (!im) return;
          const h = G.H * 0.75, w = im.width * h / im.height, k = 0.2 + i * 0.15, x0 = -((camX * k) % w);
          for (let x = x0; x < G.W; x += w) ctx.drawImage(im, Math.round(x), 0, Math.ceil(w), Math.round(h));
        });
        ctx.imageSmoothingEnabled = false;
        let x = -camX;
        for (const p of parts) {
          if (x < G.W && x + p.w > 0) { if (p.stack) for (const q of p.stack) put(ctx, q, x); else put(ctx, p, x); }
          x += p.w;
        }
      },
    };
  };
})();

// the guests are also a team of the character select (the last one), with their skins
(function () {
  const C = G.Cast, guests = C.list('hero');
  if (!G.RANGERTEAMS || !guests.length) return;
  const T = { name: 'Convidados', guest: true, rangers: guests.map((c) => ({ name: c.name, id: c.id })) };
  G.RANGERTEAMS.push(T);
  const own = G.Rangers.loadTeam;
  G.Rangers.loadTeam = (i) => {
    const t = G.RANGERTEAMS[i];
    if (!t.guest) return own(i);
    return t.load || (t.load = Promise.all(guests.map(async (c) => {
      const def = await C.hero(c.id, 0);
      def.team = t;
      def.skins = [def];
      for (let k = 1; k <= c.skins.length; k++) { const v = await C.hero(c.id, k); v.team = t; v.skins = def.skins; def.skins.push(v); }
      return def;
    })).then((L) => (t.defs = L), (e) => { t.load = null; throw e; }));
  };
})();
