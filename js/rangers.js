'use strict';
// Playable rangers: sprites come from art/rangers.js (built by tools/pack_rangers.py from art/Rangers/Mighty Morphin/<Name> _ <Color> Ranger/
// folders). A colour without its own folder borrows the red template, palette-swapped, until its art arrives.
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
    scene.particle('anim', x, y, z, { fr, tpf, face, ax: A.dx || 0, ay: A.dy || 0, life: o.life || fr.length * tpf + (A.hold || 0), loop: !!o.life, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, tick: o.tick, done: o.done, front: o.front || 0, follow: o.follow || null, lc: o.light ? def.glowColor : null, li: o.light || 0 });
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
    for (const e of p.scene.enemies) if (e.inv <= 0 && e.hittable() && Math.abs(e.x - x) < rx + e.hw && Math.abs(e.y - y) < ry + e.dr) p.scene.resolveHit(p, e, d);
  }
  // where the n-th strike lands: on an enemy in range, or on a fixed pattern around the ranger
  function spot(p, n) {
    const L = p.scene.enemies.filter((e) => e.hp > 0 && e.hittable() && Math.abs(e.x - p.x) < 190 && Math.abs(e.y - p.y) < 62).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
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
    switch (D.id + ':' + ev) {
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
        G.Audio.sfx('swing');
        if (ev === 'strike') { const [x, y] = spot(p, n); drop(x, y, () => { sc.shake(4); strike(p, x, y, 48, 22, HIT); }); } else fan((x, y, mid) => drop(x, y, () => { if (mid) finish(p); }));
        break;
      }
      case 'GREEN:call':
        [392, 523, 659].forEach((_, i) => setTimeout(() => G.Audio.sfx('select'), i * 130)); // dagger tune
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
        G.Audio.sfx('slash'); finish(p); break;
      case 'BLACK:slam': case 'BLACK:finale': {
        const x = p.x + f * 8;
        fx('super_impact', x, p.y + 2, 0, { front: 3, light: 4 });
        sc.particle('ring', x, p.y, 0, { r: 10, c: D.glowColor, life: 22, grow: 5 });
        if (ev === 'slam') { sc.shake(6); G.Audio.sfx('boom'); strike(p, x, p.y, 92, 34, { ...HIT, dmg: 22 }); } else { fx('super_gust', x, p.y, 0, { front: 2 }); finish(p); }
        break;
      }
    }
  };

  // ---------- roster ----------
  // ramp: replaces the 5 reds of the template (outline, dark, base, light, pale); fx: same for flames and beams
  const ROSTER = [
    { id: 'red', color: '#e12222', glow: '#ff8030', speed: 1, power: 1, stats: { POWER: 4, SPEED: 3, RANGE: 4 } },
    { id: 'blue', label: 'AZUL', color: '#2a62f0', glow: '#60b0ff', ramp: ['#0a1450', '#1a34a4', '#2a62f0', '#7aa8ff', '#cfe0ff'], speed: 1.05, power: 0.95, stats: { POWER: 3, SPEED: 4, RANGE: 4 } },
    { id: 'yellow', label: 'AMARELO', color: '#e8b010', glow: '#ffe060', ramp: ['#5a3000', '#b07408', '#f6c418', '#ffe27a', '#fff4c8'], speed: 1.15, power: 0.9, stats: { POWER: 3, SPEED: 5, RANGE: 4 } },
    { id: 'pink', label: 'ROSA', color: '#f060a8', glow: '#ff90d0', ramp: ['#5a0a48', '#bc3080', '#f868b0', '#ffa8d4', '#ffe0f0'], speed: 1.12, power: 0.92, stats: { POWER: 3, SPEED: 4, RANGE: 4 } },
    { id: 'black', label: 'PRETO', color: '#62627c', glow: '#b8a0ff', ramp: ['#08080e', '#20202c', '#40404f', '#74748a', '#c0c0cc'], fx: ['#1a1030', '#40306a', '#7a60c0', '#b8a0ff', '#ece4ff'], speed: 0.92, power: 1.15, stats: { POWER: 5, SPEED: 2, RANGE: 4 } },
    { id: 'green', label: 'VERDE', color: '#20b450', glow: '#80ff90', ramp: ['#04301c', '#0a7440', '#20b450', '#78e090', '#d0f8d8'], speed: 1, power: 1.05, stats: { POWER: 4, SPEED: 3, RANGE: 4 } },
  ];

  // ---------- palette swap ----------
  const STOPS = [27, 51, 91, 148, 214]; // luminance of the template's reds
  function recolor(c, ramp, fire) {
    const x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), px = new Uint32Array(im.data.buffer), d = im.data;
    const R = ramp.map(G.hexToRgb), memo = new Map();
    for (let i = 0; i < px.length; i++) {
      const k = px[i];
      if (!(k >>> 24)) continue;
      let v = memo.get(k);
      if (v === undefined) {
        const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), df = mx - Math.min(r, g, b);
        const hue = df ? (g - b) / df : 0; // 0 = red, 1 = yellow, -1 = magenta
        v = k;
        if (r === mx && df / mx > (Math.abs(hue) < 0.05 ? 0.12 : 0.35) && hue > -0.8 && hue < (fire ? 1.01 : 0.25)) {
          const l = 0.3 * r + 0.59 * g + 0.11 * b;
          let s = 0; while (s < 3 && l > STOPS[s + 1]) s++;
          const t = G.clamp((l - STOPS[s]) / (STOPS[s + 1] - STOPS[s]), 0, 1), A = R[s], B = R[s + 1];
          v = ((k & 0xff000000) | (Math.round(G.lerp(A[2], B[2], t)) << 16) | (Math.round(G.lerp(A[1], B[1], t)) << 8) | Math.round(G.lerp(A[0], B[0], t))) >>> 0;
        }
        memo.set(k, v);
      }
      px[i] = v;
    }
    x.putImageData(im, 0, 0);
  }

  // ---------- frames: cut from the atlas the first time they are used ----------
  class Frame {
    constructor(sheet, m, name, ro) { this.s = sheet; this.m = m; this.n = name; this.ro = ro; this.w = m[2]; this.h = m[3]; this.ox = m[4]; this.oy = m[5]; }
    get c() {
      if (!this._c) {
        const [sx, sy, w, h] = this.m, c = this._c = G.makeCanvas(w, h);
        c.getContext('2d', { willReadFrequently: true }).drawImage(this.s, sx, sy, w, h, 0, 0, w, h);
        c._px = true;
        if (this.ro.ramp) {
          const fire = /^(desperation_0[4-8]|super_(base|flame|spiral)|combofx|divekick|warp|rc_)/.test(this.n);
          recolor(c, fire && this.ro.fx ? this.ro.fx : this.ro.ramp, fire);
        }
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

  function build(def, sheet, table, ro, base) {
    const A = def.anims, M = def.moves;
    const fr = def.frames = base ? Object.assign({}, base.frames) : {};
    for (const n in table) fr[n] = new Frame(sheet, table[n], n, ro);
    // a pose without art shows the idle pose instead of vanishing
    const need = Object.values(A).concat(Object.values(M));
    for (const a of need) for (const [n] of a.f) if (!fr[n]) fr[n] = fr.idle_01;
    Object.assign(fr, { idle0: fr.idle_01, idle1: fr.idle_04, walk0: fr.walk_01, win: fr[A.taunt.f[A.taunt.f.length - 2][0]], hurt: fr.hit_high_01 });
    def.portrait = portrait(fr.idle_01, 20, 20);
    def.portraitBig = portrait(fr.idle_01, 24, 48);
  }

  function makeDef(r, entry, own) {
    const O = own && OWN[r.id];
    return {
      id: r.id.toUpperCase(), name: own ? entry.name.toUpperCase() : r.label, kind: 'hero', ranger: true, own,
      color: r.color, glowColor: r.glow, colors: { armor: r.color, glow: r.glow }, build: { s: 1 },
      tagline: own ? 'RANGER ' + { red: 'VERMELHO', blue: 'AZUL', yellow: 'AMARELO', pink: 'ROSA', black: 'PRETO', green: 'VERDE' }[r.id] : 'ARTE PROVISORIA (TROCA DE COR DO VERMELHO)',
      spName: O ? O.sp : 'GOLPE FLAMEJANTE', superName: O ? O.sup : 'PILARES DE FOGO',
      speed: r.speed, power: r.power, stats: r.stats, anims: O ? ownAnims(entry.frames, O.anims) : ANIMS, moves: O ? ownMoves(O.moves) : MOVES, skinName: 'CLASSICO',
    };
  }

  G.SheetFrame = Frame;
  const loadImg = G.loadImg = (url) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('falha ao carregar os sprites')); im.src = url; });

  RS.load = async () => {
    const PK = G.RANGERPACK;
    if (!PK || !PK.red) throw new Error('art/rangers.js nao encontrado: rode python tools/pack_rangers.py');
    const sheets = {};
    await Promise.all(Object.keys(PK).map(async (k) => { sheets[k] = await loadImg(PK[k].img); }));
    G.HEROES = ROSTER.map((r) => {
      const own = !!PK[r.id], src = own ? r.id : 'red';
      const def = makeDef(r, PK[src], own);
      build(def, sheets[src], PK[src].frames, own ? {} : r);
      def.teen = own && !!PK[src].frames.teen_idle_01;
      def.skins = [def];
      for (const k in PK) {
        if (!own || !k.startsWith(r.id + '#')) continue;
        const v = Object.create(def);
        build(v, sheets[k], PK[k].frames, {}, def);
        v.skinName = k.slice(r.id.length + 1);
        def.skins.push(v);
      }
      return def;
    });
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
