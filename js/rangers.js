'use strict';
// Playable rangers. art/rangers.js lists every team and ranger; the sprites are in art/packs/ and are loaded per team, on
// demand (all built by tools/pack_rangers.py). A ranger is identified by def.key (team + name); def.body (one of the six
// drawn rangers) gives its moves and def.color its look.
(function () {
  const RS = {};
  G.Rangers = RS;

  // ---------- animations: [pose, ticks] lists ----------
  const p2 = (n) => String(n).padStart(2, '0');
  const seq = (name, ticks, from = 1) => ticks.map((t, i) => [name + '_' + p2(from + i), t]);
  const rep = (n, t) => new Array(n).fill(t);
  const list = (name, pairs) => pairs.map(([n, t]) => [name + '_' + p2(n), t]);
  const once = (f) => ({ f, loop: false }), loop = (f) => ({ f, loop: true });
  const IDLE = seq('idle', rep(7, 7));
  const TAUNT = list('taunt', [[1, 5], [2, 4], [3, 4], [4, 5], [5, 8], [7, 4], [8, 4], [9, 7], [11, 4], [12, 8], [13, 5], [14, 6], [15, 34], [17, 5], [18, 5]]);
  const ANIMS = {
    idle: loop(IDLE),
    walk: loop(seq('walk', rep(8, 6))),
    run: loop(seq('run', rep(4, 4), 5).concat(seq('runningkick', rep(4, 4), 0))),
    slide: once(seq('slide', [6, 6])),
    pivot: once(seq('pivot', [3, 3])),
    flip: once(seq('backflip', rep(7, 3))),
    jump: once(seq('jump', [4, 5, 5, 5, 5])),
    jumpfall: once(seq('fall', [6, 6, 6, 6])),
    land: once(seq('land', [3, 3, 4])),
    entrance: loop(seq('entrance', [4, 4])),
    arrive: once(seq('entrance', [5, 16, 6], 3)),
    hurt: once(seq('hit_high', [8, 5, 6])),
    hurt2: once(seq('hit_low', [8, 5, 6])),
    hurtback: once(seq('hit_back', [8, 5, 6])),
    stun: loop(seq('stun', [4, 4])),
    guard: loop([['stun_01', 60]]), // block: there is no drawn block pose, the guard stance of the stun reads as one
    fall: once(seq('knockdown', [8, 8])),
    bounce: once(seq('knockdown', [8], 3)),
    down: once(seq('knockdown', [5, 8], 4)),
    getup: once(seq('getup', rep(5, 4))),
    win: once(TAUNT.concat(IDLE)),
    taunt: once(TAUNT),
    grab: once(seq('grab', [3, 4, 4])),
    gpunch: once(list('grab_punch', [[2, 3], [4, 3], [5, 4], [6, 4]])),
    gknee: once(seq('grab_punch', [4, 6, 6], 7)),
    throw: once(seq('throw', [4, 4, 5, 4, 4, 5, 5])),
    teen_idle: loop(seq('teen_idle', rep(8, 8))),
    teen_walk: loop(seq('teen_walk', rep(6, 6))),
    teen_morph: once(list('teen_morph', [[1, 10], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 4], [9, 4], [10, 4], [11, 4], [12, 4], [13, 7], [15, 4], [16, 4], [17, 6], [19, 4], [20, 6], [21, 4], [22, 5], [23, 16], [25, 5], [26, 5]])),
  };

  // in-game transformation: quicker than on the select screen; turning back to civilian is the same thing in reverse
  ANIMS.morph = once(ANIMS.teen_morph.f.map(([n, t]) => [n, Math.max(2, Math.round(t * 0.6))]));
  ANIMS.demorph = once(ANIMS.teen_morph.f.map(([n]) => [n, 2]).reverse());

  // ---------- moves ----------
  // Same format as G.ATTACKS, plus: actTo (last active frame), ev {frame: event}, land (move started on touching the ground),
  // fxk (hit spark family), fxb (big spark)
  const MOVES = {
    c1: { f: seq('combo_1', [3, 3, 8]), act: 1, actTo: 2, dmg: 4, reach: [2, 36], zr: [18, 56], kb: 1.1, stun: 20, next: 'c2', sfx: 'hit', hs: 4 },
    c2: { f: seq('combo_2', [3, 3, 8]), act: 1, actTo: 2, dmg: 5, reach: [2, 36], zr: [18, 56], kb: 1.1, stun: 20, next: 'c3', sfx: 'hit', hs: 4 },
    c3: { f: seq('combo_3', [4, 4, 4, 3, 4]), act: 1, actTo: 2, dmg: 6, reach: [2, 46], zr: [10, 56], kb: 1.1, stun: 24, next: 'c4', sfx: 'hit', hs: 5 },
    c4: { f: seq('combo_4', [4, 4, 4, 4, 5]), act: 1, actTo: 3, dmg: 8, reach: [0, 62], zr: [6, 66], kb: 0.8, stun: 30, next: 'c5', sfx: 'slash', hs: 5, dy: 16 },
    c5: { f: seq('combo_5', [3, 4, 4, 3, 4, 5, 9]), act: 3, actTo: 5, dmg: 13, reach: [-14, 66], zr: [0, 70], knock: true, kbx: 3.6, kbz: 4, sfx: 'hit2', hs: 8, shake: 3, dy: 18, fxb: true },
    // attack while walking: lunging punch, flows into the combo
    cmove: { f: seq('combo_moving', [3, 3, 4, 5, 4]), act: 2, actTo: 3, dash: 2.4, dmg: 6, reach: [2, 42], zr: [14, 56], kb: 1.2, stun: 22, next: 'c2', sfx: 'hit', hs: 5 },
    // attack while running: flying kick
    runkick: { f: seq('run', [3, 4, 9, 9]), act: 1, actTo: 3, dash: 6.4, dmg: 12, reach: [0, 46], zr: [14, 50], knock: true, kbx: 4.2, kbz: 3.4, sfx: 'hit2', hs: 7, shake: 3, fxb: true },
    // in the air
    jslash: { f: seq('jump_attack', [3, 4, 5, 5, 6, 999]), act: 1, actTo: 3, dmg: 10, reach: [-8, 52], zr: [-14, 84], knock: true, kbx: 3, kbz: 3, sfx: 'slash', hs: 6, air: true, fxb: true, dy: 16 },
    dive: { f: seq('dive_attack', [2, 2, 2, 4, 999]), act: 2, actTo: 4, dmg: 11, reach: [-4, 34], zr: [-12, 40], knock: true, kbx: 3.4, kbz: 3, sfx: 'hit2', hs: 6, air: true, dive: true, fxk: 'divekick', fxb: true },
    smash: { f: seq('downsmash_attack', [3, 3, 4, 4, 5, 999]), act: 4, actTo: 5, dmg: 8, reach: [-16, 30], zr: [-10, 60], knock: true, kbx: 1.5, kbz: -3, sfx: 'slash', hs: 4, air: true, land: 'smashland', fxb: true },
    smashland: { f: seq('downsmash_attack', [5, 5, 9, 5, 5], 7), act: 0, actTo: 1, dmg: 16, reach: [-62, 62], zr: [-5, 30], knock: true, kbx: 3, kbz: 5, sfx: 'boom', hs: 7, shake: 6, dy: 28, fx: 'quake', groundOnly: true, fxb: true },
    // specials
    desperation: { f: seq('desperation', [4, 6, 5, 4, 5, 6, 6, 6]), act: 3, actTo: 6, dmg: 25, reach: [-34, 90], zr: [0, 76], knock: true, kbx: 4.4, kbz: 4.6, sfx: 'fire', hs: 9, shake: 5, dy: 22, fxb: true },
    super: {
      f: seq('super', [6, 6, 14, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 4, 4, 4, 4, 6, 10, 6, 6, 8, 10, 6, 10]),
      act: 4, actTo: 33, dmg: 7, reach: [-96, 96], zr: [-5, 130], kb: 0.3, stun: 40, rehit: 12, sfx: 'slash', hs: 1, dy: 40, fxb: true, ev: { 16: 'blast', 33: 'flames' },
    },
  };

  // ---------- what each ranger does differently from the red template ----------
  // Their sheets have other frame counts, weapons and reach. Anything not listed here is shared.
  const SLIDEKICK = { zr: [0, 34], act: 1, actTo: 2 };
  const supr = (f, ev) => ({ f, act: 99, dmg: 0, reach: [0, 0], zr: [0, 0], sfx: 'slash', hs: 1, ev });
  const OWN = {
    blue: {
      sp: 'DESCARGA ELETRICA', sup: 'TEMPESTADE DE RAIOS',
      anims: { run: loop(seq('run', rep(5, 4), 4).concat(seq('runningkick', rep(3, 4)))), land: once(seq('land', [3, 3, 4], 2)) },
      moves: {
        c3: { f: seq('combo_3', [4, 5, 9]) },
        c4: { f: seq('combo_4', [3, 3, 3, 3, 4, 9]), act: 4, actTo: 5, reach: [0, 70] },
        c5: { f: seq('combo_5', [3, 3, 3, 3, 4, 4, 4, 5, 5]), act: 5, actTo: 6, reach: [0, 78] },
        runkick: { f: seq('run', [3, 9, 10]), ...SLIDEKICK },
        jslash: { f: seq('jump_attack', [3, 4, 5, 5, 6, 6, 999]) },
        desperation: { f: seq('desperation', [5, 5, 5, 6, 6, 6, 6, 6]), act: 3, actTo: 5, reach: [-66, 78], sfx: 'zap' },
        super: supr(list('taunt', [[5, 6], [6, 6], [8, 5], [9, 6], [10, 8], [11, 15], [10, 15], [11, 15], [10, 15], [11, 15], [10, 22], [13, 10]]), { 5: 'strike', 6: 'strike', 7: 'strike', 8: 'strike', 9: 'strike', 10: 'finale' }),
      },
    },
    pink: {
      sp: 'CHUVA DE BOMBAS', sup: 'CHUVA DE FLECHAS',
      anims: { gpunch: once(list('grab_punch', [[2, 3], [4, 4], [5, 7]])), gknee: once(seq('grab_knee', [3, 4, 4, 6])) },
      moves: {
        c3: { f: seq('combo_3', [4, 3, 5, 6]) },
        c4: { f: seq('combo_4', [3, 3, 4, 4, 4, 6]), act: 2, actTo: 3 },
        c5: { f: seq('combo_5', [3, 3, 4, 4, 5, 5, 8]), act: 3, actTo: 5, reach: [0, 56] },
        cmove: { f: seq('combo_moving', [3, 3, 4, 5, 4]), act: 1, actTo: 3, zr: [10, 50] },
        runkick: { f: seq('runningkick', [3, 9, 10]), ...SLIDEKICK },
        jslash: { f: seq('jump_attack', [3, 4, 5, 5, 6, 6, 999]) },
        smash: { f: seq('downsmash_attack', [3, 3, 3, 4, 4, 4, 999]), act: 2, actTo: 6 },
        smashland: { f: seq('downsmash_attack', [5, 5, 8, 5, 5], 8) },
        desperation: { f: seq('desperation', [5, 5, 5, 5, 5, 5, 5, 5, 6]), act: 2, actTo: 7, reach: [-82, 82], sfx: 'boom' },
        super: supr(list('taunt', [[5, 6], [6, 6], [7, 6], [10, 8], [11, 12], [12, 8], [11, 6], [12, 8], [11, 6], [12, 8], [11, 6], [12, 8], [11, 6], [13, 26], [14, 24], [16, 8]]), { 5: 'strike', 7: 'strike', 9: 'strike', 11: 'strike', 13: 'finale' }),
      },
    },
    green: {
      sp: 'ORBE DO DRAGAO', sup: 'MISSEIS DO DRAGONZORD',
      moves: {
        c3: { f: seq('combo_3', [3, 3, 4, 4, 3, 4]), act: 2, actTo: 3 },
        c4: { f: seq('combo_4', [3, 3, 4, 4, 5, 5]), act: 2, actTo: 4, reach: [0, 48], zr: [20, 70], sfx: 'hit' },
        c5: { f: seq('combo_5', [3, 4, 4, 4, 7, 8]), act: 2, actTo: 4 },
        desperation: { f: seq('desperation', [5, 5, 5, 6, 6, 6, 5, 5]), act: 1, actTo: 6, reach: [-58, 58], sfx: 'zap' },
        super: supr([['entrance_05', 6], ['boss_entrance_04', 34], ['boss_entrance_04', 16], ['boss_entrance_04', 16], ['boss_entrance_04', 16], ['boss_entrance_04', 30]].concat(seq('desperation', [5, 5, 5, 6, 6, 6, 5, 5])), { 1: 'call', 2: 'strike', 3: 'strike', 4: 'strike', 5: 'strike', 8: 'finale' }),
      },
    },
    yellow: {
      sp: 'TORNADO DE ADAGAS', sup: 'FURACAO TRIPLO',
      moves: {
        c1: { f: seq('combo_1', [3, 3, 4, 5]) },
        c2: { f: seq('combo_2', [3, 4, 8]), act: 0, actTo: 1 },
        c3: { f: seq('combo_3', [3, 4, 5, 5]), act: 2, actTo: 3, reach: [0, 68], sfx: 'slash' },
        c4: { f: seq('combo_4', [3, 4, 5, 6]), act: 1, actTo: 2, reach: [0, 66] },
        c5: { f: seq('combo_5', [3, 3, 3, 4, 5, 6, 5, 5]), act: 3, actTo: 4, reach: [-6, 70] },
        cmove: { f: seq('combo_moving', [5, 4, 9]), act: 1, actTo: 2, dash: 3 },
        jslash: { f: seq('jump_attack', [3, 4, 5, 5, 6, 6, 999]), reach: [-34, 52] },
        smash: { f: seq('downsmash_attack', [2, 2, 2, 2, 3, 3, 4, 4, 999]), act: 6, actTo: 8, reach: [-34, 34] },
        smashland: { f: seq('downsmash_attack', [5, 5, 6, 4, 4, 5], 10) },
        desperation: { f: seq('desperation', [5, 6, 6, 6, 6, 6, 6, 6]), act: 1, actTo: 6, reach: [-48, 52], rehit: 0 },
        super: supr(list('taunt', [[7, 6], [8, 6], [9, 10], [13, 5], [14, 6], [15, 22], [16, 22], [15, 22], [16, 22], [19, 6], [13, 5], [14, 6], [15, 24], [20, 8]]), { 5: 'tornado', 12: 'finale' }),
      },
    },
    black: {
      sp: 'MACHADO GELIDO', sup: 'IMPACTO DO MASTODONTE',
      moves: {
        c4: { f: seq('combo_4', [4, 4, 4, 4, 5]), act: 1, actTo: 3 },
        c5: { f: seq('combo_5', [3, 3, 3, 4, 4, 4, 6, 6]), act: 4, actTo: 5, reach: [-6, 68] },
        smash: { f: seq('downsmash_attack', [5, 5, 999]), act: 1, actTo: 2 },
        smashland: { f: seq('downsmash_attack', [5, 5, 6, 5, 4, 4, 4, 4], 4) },
        desperation: { f: seq('desperation', [5, 5, 6, 7, 9]), act: 1, actTo: 3, reach: [-56, 80], sfx: 'slash' },
        super: supr(seq('downsmash_attack', [5, 4, 8, 4, 4, 14]).concat(seq('downsmash_attack', [4, 4, 10, 4, 4, 14]), seq('downsmash_attack', [4, 4, 26, 4, 4, 24, 5, 5, 5, 5])), { 3: 'slam', 9: 'slam', 15: 'finale' }),
      },
    },
  };
  // animations that only depend on how many drawings the sheet has
  function ownAnims(table, extra) {
    const nums = (n) => Object.keys(table).filter((k) => k.startsWith(n + '_') && /^\d+$/.test(k.slice(n.length + 1))).sort();
    const tl = nums('taunt'), mo = nums('teen_morph'), idle = nums('idle').map((n) => [n, 7]);
    const taunt = tl.map((n, i) => [n, i === tl.length - 1 ? 8 : i === tl.length - 2 ? 30 : i % 4 === 3 ? 8 : 5]);
    const morph = mo.map((n, i) => [n, i === 0 ? 10 : i < 7 ? 3 : i < 12 ? 4 : i === mo.length - 2 ? 16 : 5]);
    return Object.assign({}, ANIMS, {
      idle: loop(idle), run: loop(seq('run', rep(8, 4))), taunt: once(taunt), win: once(taunt.concat(idle)),
      teen_morph: once(morph), morph: once(morph.map(([n, t]) => [n, Math.max(2, Math.round(t * 0.6))])), demorph: once(morph.map(([n]) => [n, 2]).reverse()),
    }, extra);
  }
  function ownMoves(over) {
    const M = {};
    for (const k in MOVES) M[k] = Object.assign({}, MOVES[k], k === 'runkick' ? { f: seq('runningkick', [3, 9, 10]), actTo: 2 } : null, over[k]);
    M.super = over.super; // not a variation of the red one
    return M;
  }

  // ---------- effects: frames + anchor correction (their canvases are not centred on the anchor) ----------
  const FXA = {
    combofx_1: { n: 5, tpf: 2 }, combofx_2: { n: 5, tpf: 2 }, divekick_1: { n: 5, tpf: 2 }, divekick_2: { n: 5, tpf: 2 },
    super_base: { n: 10, tpf: 4, dx: -9.5, dy: 123.5 }, super_flame: { n: 14, tpf: 4, dx: -9.5, dy: 123.5 },
    super_hole: { n: 4, tpf: 5, hold: 40, dx: 3, dy: 7 }, super_spiral: { n: 10, tpf: 3, dx: -9.5, dy: 123.5 }, super_puff: { n: 5, tpf: 4 },
    warp_beam: { name: 'warp', n: 11, tpf: 2, dx: -2, dy: 107 }, warp_land: { name: 'warp', from: 12, n: 9, tpf: 3, dy: 25 },
    rc_gunshot: { n: 4, tpf: 3 },
    bolt: { name: 'super_bolt', n: 13, tpf: 3, dx: -6, dy: 127 }, bolt_splash: { name: 'super_splash', n: 5, tpf: 4, dx: -1, dy: 112 },
    arrow: { name: 'super_arrow', n: 10, tpf: 2, dx: 56, dy: 48 }, arrow_splash: { name: 'super_splash', n: 10, tpf: 4, dy: 32 },
    tornado: { name: 'super_tornado', n: 9, tpf: 3, dx: 3, dy: 54 }, super_slash_1: { n: 5, tpf: 4 }, super_slash_2: { n: 5, tpf: 4 },
    super_gust: { n: 8, tpf: 4, dx: 4, dy: 50 }, super_impact: { n: 9, tpf: 4, dx: 2, dy: 38 },
    missile: { n: 4, tpf: 3 }, elec: { name: 'boss_electricity_loop', n: 10, tpf: 3 },
  };
  // scene.fx(def, 'combofx_2', x, y, z, facing)
  RS.fx = (scene, def, name, x, y, z, face = 1, o = {}) => {
    const A = FXA[name], fr = [];
    const base = (A.name || name) + (o.layer ? '_' + o.layer : '');
    for (let i = 0; i < A.n; i++) { const f = def.frames[base + '_' + p2((A.from || 1) + i)]; if (f) fr.push(f); }
    if (!fr.length) return;
    const tpf = o.tpf || A.tpf;
    scene.particle('anim', x, y, z, { fr, tpf, face, ax: A.dx || 0, ay: A.dy || 0, life: o.life || fr.length * tpf + (A.hold || 0), loop: !!o.life, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, tick: o.tick, done: o.done, front: o.front || 0, follow: o.follow || null, behind: !!o.behind, lc: o.light ? def.glowColor : null, li: o.light || 0 });
  };
  // the pillar of fire of the red ranger and the lightning of the blue one in the colours of any ranger (the opening: intro.js):
  // a def for RS.fx whose drawings are painted by their brightness, dark -> its colour -> its glow -> white
  RS.morphFx = (def) => {
    const src = {}, frames = {}, list = [], rgb = G.hexToRgb;
    for (const [h, re] of [[G.HEROES[0], /^super_flame_/], [G.HEROES[1], /^super_(bolt|splash)_/]]) for (const n in h.frames) if (re.test(n)) src[n] = h.frames[n];
    const ink = rgb(def.color), ramp = [[0, ink.map((v) => v * 0.45)], [0.3, ink], [0.68, rgb(def.glowColor)], [1, [255, 255, 255]]];
    for (const n in src) {
      const f = src[n], lum = /flame/.test(n) ? 1 : 0.8 /* the lightning is almost white: more of the colour */, q = frames[n] = { w: f.w, h: f.h, ox: f.ox, oy: f.oy, c: null };
      list.push(() => {
        const c = G.makeCanvas(f.w, f.h), x = c.getContext('2d');
        x.drawImage(f.c, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
        for (let i = 0; i < a.length; i += 4) {
          if (!a[i + 3]) continue;
          const v = (a[i] * 0.3 + a[i + 1] * 0.55 + a[i + 2] * 0.15) / 255 * lum;
          let k = 1; while (k < 3 && ramp[k][0] < v) k++;
          const [v0, c0] = ramp[k - 1], [v1, c1] = ramp[k], u = Math.min(1, (v - v0) / (v1 - v0));
          for (let j = 0; j < 3; j++) a[i + j] = c0[j] + (c1[j] - c0[j]) * u;
        }
        x.putImageData(d, 0, 0); c._px = true; q.c = c;
      });
    }
    // step(): paints one more drawing (a few per tick, while the team walks in); all(): whatever is left
    return { frames, glowColor: def.glowColor, step: () => { const g = list.pop(); if (g) g(); return !!g; }, all() { while (this.step()); } };
  };
  // head close-up of the civilian form (null: no civilian form)
  const teens = new WeakMap();
  RS.teenFace = (def) => {
    const fr = def.teen && def.frames.teen_idle_01;
    if (!fr) return null;
    if (!teens.has(fr)) teens.set(fr, portrait(fr, 24, 48));
    return teens.get(fr);
  };
  RS.hitFx = (scene, def, d, x, y, z, face) => {
    const n = (d.fxk || 'combofx') + (d.fxb ? '_2' : '_1');
    RS.fx(scene, def, n, x, y, z, face, { layer: 'back', front: -3 });
    RS.fx(scene, def, n, x, y, z, face, { layer: 'front', front: 4, light: d.fxb ? 2 : 1.2 });
  };

  // ---------- supers (called by the move events of OWN[..].moves.super) ----------
  const BLAST = { dmg: 30, knock: true, kbx: 4.5, kbz: 5.5, sfx: 'hit2', hs: 2, zr: [20, 50], fxb: true };
  // damage everything standing around a point of the floor
  function strike(p, x, y, rx, ry, d) {
    if (p.atk) p.atk.count++;
    for (const e of p.scene.foes(p)) if (e.inv <= 0 && e.hittable() && Math.abs(e.x - x) < rx + e.hw && Math.abs(e.y - y) < ry + e.dr) p.scene.resolveHit(p, e, d);
  }
  // where the n-th strike lands: on an enemy in range, or on a fixed pattern around the ranger
  function spot(p, n) {
    const L = p.scene.foes(p).filter((e) => e.hp > 0 && e.hittable() && Math.abs(e.x - p.x) < 190 && Math.abs(e.y - p.y) < 62).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    if (L.length) { const e = L[n % L.length]; return [e.x, e.y]; }
    return [G.clamp(p.x + [70, -70, 120, -120, 40][n % 5], p.scene.camX + 20, p.scene.camX + G.W - 20), p.y];
  }
  const HIT = { dmg: 15, kb: 0.2, stun: 44, sfx: 'hit2', hs: 2, zr: [20, 50], fxb: true };
  const finish = (p) => {
    const sc = p.scene;
    sc.shake(9); G.Audio.sfx('boom'); sc.flashT = 8; sc.flashC = p.def.glowColor;
    strike(p, p.x, p.y, 150, 50, BLAST);
  };
  RS.superEvent = (p, ev) => {
    const sc = p.scene, D = p.def, f = p.facing, n = p.atk.nEv = (p.atk.nEv || 0) + 1;
    const fx = (name, x, y, z, o) => RS.fx(sc, D, name, x, y, z, f, o);
    const fan = (g) => { for (const k of [-84, 84, 0]) g(p.x + k, p.y - (k ? 5 : 0), k === 0); };
    switch (D.body + ':' + ev) {
      case 'BLUE:strike': {
        const [x, y] = spot(p, n);
        fx('bolt', x, y, 0, { light: 3, front: 2 }); G.Audio.sfx('zap'); sc.shake(4);
        strike(p, x, y, 34, 20, HIT); break;
      }
      case 'BLUE:finale':
        fan((x, y) => { fx('bolt', x, y, 0, { light: 3, front: -2 }); fx('bolt_splash', x, y, 0, { front: 3 }); });
        G.Audio.sfx('zap'); finish(p); break;
      case 'PINK:strike': case 'PINK:finale': {
        const drop = (x, y, done) => fx('arrow', x - f * 154, y, 154, { vx: f * 11, vz: -11, life: 14, light: 2, front: 2, done: () => { fx('arrow_splash', x, y, 0, { front: 3, light: 3 }); G.Audio.sfx('boom'); done(); } });
        G.Audio.sfx('arrow');
        if (ev === 'strike') { const [x, y] = spot(p, n); drop(x, y, () => { sc.shake(4); strike(p, x, y, 48, 22, HIT); }); } else fan((x, y, mid) => drop(x, y, () => { if (mid) finish(p); }));
        break;
      }
      case 'GREEN:call':
        [392, 523, 659].forEach((_, i) => setTimeout(() => G.Audio.sfx('flute' + i), i * 130)); // dagger tune
        fx('elec', p.x, p.y, 34, { life: 60, light: 2, front: 3 }); break;
      case 'GREEN:strike': {
        const [x, y] = spot(p, n), from = f > 0 ? sc.camX - 40 : sc.camX + G.W + 40, T = Math.max(6, Math.round(Math.abs(x - from) / 13));
        G.Audio.sfx('fire');
        fx('missile', from, y, 34, { vx: (x - from) / T, life: T, light: 2, front: 2, done: () => { sc.particle('boom', x, y, 30, {}); sc.shake(5); G.Audio.sfx('boom'); strike(p, x, y, 50, 24, HIT); } });
        break;
      }
      case 'GREEN:finale': fx('elec', p.x, p.y, 34, { life: 36, light: 4, front: 3 }); G.Audio.sfx('zap'); finish(p); break;
      case 'YELLOW:tornado':
        for (const [vx, vy] of [[1.5, 0], [-1.5, 0], [0.35, 0.25]]) fx('tornado', p.x + vx * 18, p.y + (vy ? 6 : -4), 0, { vx, vy: vy / 3, life: 84, light: 1.5, front: 2, tick: (q) => { if (q.t % 14 === 1) strike(p, q.x, q.y, 40, 22, { ...HIT, dmg: 8, hs: 1, sfx: 'slash' }); } });
        G.Audio.sfx('special'); break;
      case 'YELLOW:finale':
        fan((x, y, mid) => { fx('super_slash_1', x, y, 34, { front: 4, light: 2 }); fx('super_slash_2', x, y, 44, { front: 5 }); if (mid) fx('tornado', x, y, 0, { life: 24, front: -3 }); });
        G.Audio.sfx('slash'); G.Audio.sfx('tornado'); finish(p); break;
      case 'BLACK:slam': case 'BLACK:finale': {
        const x = p.x + f * 8;
        fx('super_impact', x, p.y + 2, 0, { front: 3, light: 4 });
        sc.particle('ring', x, p.y, 0, { r: 10, c: D.glowColor, life: 22, grow: 5 });
        if (ev === 'slam') { sc.shake(6); G.Audio.sfx('quake'); strike(p, x, p.y, 92, 34, { ...HIT, dmg: 22 }); } else { fx('super_gust', x, p.y, 0, { front: 2 }); finish(p); }
        break;
      }
    }
  };

  // ---------- colours ----------
  const st = (POWER, SPEED, RANGE) => ({ POWER, SPEED, RANGE });
  const COLORS = {
    red: { color: '#e12222', glow: '#ff8030', speed: 1, power: 1, stats: st(4, 3, 4) },
    blue: { color: '#2a62f0', glow: '#60b0ff', speed: 1.05, power: 0.95, stats: st(3, 4, 4) },
    yellow: { color: '#e8b010', glow: '#ffe060', speed: 1.15, power: 0.9, stats: st(3, 5, 4) },
    pink: { color: '#f060a8', glow: '#ff90d0', speed: 1.12, power: 0.92, stats: st(3, 4, 4) },
    black: { color: '#62627c', glow: '#b8a0ff', speed: 0.92, power: 1.15, stats: st(5, 2, 4) },
    green: { color: '#20b450', glow: '#80ff90', speed: 1, power: 1.05, stats: st(4, 3, 4) },
    white: { color: '#a8b2d0', glow: '#e0e8ff', speed: 1.05, power: 1.05, stats: st(4, 4, 4) },
    silver: { color: '#7c8ca4', glow: '#c8e0ff', speed: 1, power: 1.05, stats: st(4, 3, 4) },
    gold: { color: '#d09010', glow: '#ffd860', speed: 1, power: 1.1, stats: st(5, 3, 4) },
    orange: { color: '#f07818', glow: '#ffb050', speed: 1, power: 1, stats: st(4, 3, 4) },
    purple: { color: '#8040d0', glow: '#c090ff', speed: 1.05, power: 1, stats: st(4, 4, 4) },
    graphite: { color: '#5c646e', glow: '#c0d0e0', speed: 0.95, power: 1.1, stats: st(5, 2, 4) },
    aqua: { color: '#10a8ac', glow: '#70fff0', speed: 1.1, power: 0.95, stats: st(3, 4, 4) },
    navy: { color: '#2c449c', glow: '#80a0ff', speed: 1, power: 1.05, stats: st(4, 3, 4) },
    crimson: { color: '#981028', glow: '#ff6070', speed: 1, power: 1.05, stats: st(4, 3, 4) },
  };

  // ---------- frames: cut from the atlas the first time they are used ----------
  class Frame {
    constructor(sheet, m) { this.s = sheet; this.m = m; this.w = m[2]; this.h = m[3]; this.ox = m[4]; this.oy = m[5]; }
    get c() {
      if (!this._c) {
        const [sx, sy, w, h] = this.m, c = this._c = G.makeCanvas(w, h);
        c.getContext('2d', { willReadFrequently: true }).drawImage(this.s, sx, sy, w, h, 0, 0, w, h);
        c._px = true;
      }
      return this._c;
    }
    get f() { // white silhouette for hit flashes
      if (!this._f) {
        const s = this._f = G.makeCanvas(this.w, this.h), x = s.getContext('2d');
        x.drawImage(this.c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, s.width, s.height);
        s._px = true;
      }
      return this._f;
    }
  }

  // head close-up from the idle pose, integer zoom: the helmet is the topmost thing, centred on its own pixels
  function portrait(fr, src, out) {
    const c = G.makeCanvas(out, out), x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const k = out / src, a = fr.c.getContext('2d').getImageData(0, 0, fr.w, 5).data;
    let lo = fr.w, hi = 0;
    for (let i = 0; i < fr.w * 5; i++) if (a[i * 4 + 3]) { lo = Math.min(lo, i % fr.w); hi = Math.max(hi, i % fr.w); }
    const cx = hi - lo < 24 ? Math.round((lo + hi + 1) / 2) : fr.ox + 3;
    x.drawImage(fr.c, (src / 2 - cx) * k, 2 * k, fr.w * k, fr.h * k);
    c._px = true; c.headX = cx;
    return c;
  }

  G.SheetFrame = Frame;
  const loadImg = G.loadImg = (url) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('falha ao carregar os sprites')); im.src = url; });

  // ---------- loading ----------
  const packs = {}, sets = {};
  // one file of art/packs (a script, so it also works from file://) -> its image
  const loadFile = (id) => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'art/packs/' + id + '.js';
    s.onload = res; s.onerror = () => { rej(new Error('art/packs/' + id + '.js nao encontrado')); };
    document.head.appendChild(s);
  }).then(() => loadImg(G.PACKS[id].img));
  // -> {name: Frame}
  const loadPack = (id) => packs[id] || (packs[id] = loadFile(id).then((im) => {
    const T = G.PACKS[id].frames, out = {};
    for (const n in T) out[n] = new Frame(im, T[n]);
    delete G.PACKS[id];
    return out;
  }, (e) => { delete packs[id]; throw e; }));
  // picture of the character select; without one (or if it fails to load) the select shows the sprite
  const panels = {};
  const loadPanel = (id) => !id ? null : panels[id] || (panels[id] = loadFile(id).then((im) => { delete G.PACKS[id]; im.bust = im.width < im.height * 0.95; return im; }, () => { delete panels[id]; return null; }));
  // frames of a list of packs, each one over the previous; rangers with the same list share them
  const loadSet = (ids) => sets[ids] || (sets[ids] = Promise.all(ids.map(loadPack)).then((L) => Object.assign({}, ...L), (e) => { delete sets[ids]; throw e; }));

  function wear(def, fr) {
    // a pose without art shows the idle pose instead of vanishing
    for (const a of Object.values(def.anims).concat(Object.values(def.moves))) for (const [n] of a.f) if (!fr[n]) fr[n] = fr.idle_01;
    Object.assign(fr, { idle0: fr.idle_01, idle1: fr.idle_04, walk0: fr.walk_01, win: fr[def.anims.taunt.f[def.anims.taunt.f.length - 2][0]], hurt: fr.hit_high_01 });
    def.frames = fr;
    def.portrait = portrait(fr.idle_01, 20, 20);
    def.portraitBig = portrait(fr.idle_01, 24, 48);
  }

  RS.wear = wear; // (the recoloured suits: inventory.js)

  async function makeHero(team, r) {
    const fr = await loadSet(r.packs), C = COLORS[r.color];
    const style = (body, f) => { // poses and moves of one of the six drawn rangers
      const O = OWN[body];
      return {
        body: body.toUpperCase(), spName: O ? O.sp : 'GOLPE FLAMEJANTE', superName: O ? O.sup : 'PILARES DE FOGO',
        anims: O ? ownAnims(f, O.anims) : ANIMS, moves: O ? ownMoves(O.moves) : MOVES,
      };
    };
    const def = {
      id: r.color.toUpperCase(), key: r.id, name: r.name, title: r.title, team, kind: 'hero', ranger: true,
      mmpr: team === G.RANGERTEAMS[0],
      color: C.color, glowColor: C.glow, colors: { armor: C.color, glow: C.glow }, build: { s: 1 },
      ...style(r.body, fr),
      speed: C.speed, power: C.power, stats: C.stats, skinName: 'CLASSICO',
    };
    def.teen = !!fr.teen_idle_01;
    wear(def, fr);
    def.panel = await loadPanel(r.panel);
    def.skins = [def];
    for (const k of r.skins) { const v = Object.create(def); v.skinName = k.name; v.panel = await loadPanel(k.panel); const f = await loadSet(k.packs); if (k.body !== r.body) Object.assign(v, style(k.body, f)); wear(v, f); def.skins.push(v); }
    return def;
  }
  // rangers of the i-th team (team.defs is set once they are ready)
  RS.loadTeam = (i) => {
    const T = G.RANGERTEAMS[i];
    return T.load || (T.load = Promise.all(T.rangers.map((r) => makeHero(T, r))).then((L) => (T.defs = L), (e) => { T.load = null; throw e; }));
  };
  RS.load = async () => {
    if (!G.RANGERTEAMS) throw new Error('art/rangers.js nao encontrado: rode python tools/pack_rangers.py');
    G.HEROES = await RS.loadTeam(0);
  };

  // pose of an animation at tick t (menus)
  G.animPose = (def, name, t) => {
    const A = def.anims[name];
    const total = A.f.reduce((s, f) => s + f[1], 0);
    t = A.loop ? t % total : Math.min(t, total - 1);
    for (const f of A.f) { if (t < f[1]) return f[0]; t -= f[1]; }
    return A.f[0][0];
  };
  G.animLen = (def, name) => def.anims[name].f.reduce((s, f) => s + f[1], 0);
})();
