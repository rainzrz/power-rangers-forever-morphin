'use strict';
// Enemies and boss: sprites come from art/enemies.js (built by tools/pack_enemies.py from art/Inimigos/ and art/Bosses/).
// Stats, animations and attacks are here; the behaviour is in entities.js (Enemy, Boss, Projectile).
(function () {
  const EN = {};
  G.Enemies = EN;

  const p2 = (n) => String(n).padStart(2, '0');
  const seq = (name, ticks, from = 1) => ticks.map((t, i) => [name + '_' + p2(from + i), t]);
  const list = (name, pairs) => pairs.map(([n, t]) => [name + '_' + p2(n), t]);
  const rep = (n, t) => new Array(n).fill(t);
  const once = (f) => ({ f, loop: false }), loop = (f) => ({ f, loop: true });

  // ---------- animations ----------
  // Sheets have different frame counts: take every drawing called <name>_NN
  const nums = (T, name) => Object.keys(T).filter((k) => k.startsWith(name + '_') && /^\d+$/.test(k.slice(name.length + 1))).sort();
  const all = (T, name, t) => nums(T, name).map((k) => [k, t]);

  function puttyAnims(T) {
    const kd = nums(T, 'knockdown'), n = kd.length, A = {
      idle: loop(all(T, 'idle', 7)), walk: loop(all(T, 'walk', 6)),
      hurt: once(seq('hit_high', [6, 4, 4, 6])), hurt2: once(seq('hit_low', [6, 5, 6])), hurtback: once(seq('hit_back', [5, 4, 4, 4, 5])),
      fall: once(kd.slice(2, n - 5).map((k) => [k, 4])), bounce: once(kd.slice(n - 5, n - 1).map((k) => [k, 4])), down: once([[kd[n - 1], 1]]),
      getup: once(all(T, 'getup', 4)), warp: once(all(T, 'warp', 4)), death: once(all(T, 'death', 4)),
    };
    if (T.run_01) A.run = loop(all(T, 'run', 4));
    if (T.block_01) A.block = once(seq('block', [2, 3, 3]).concat(seq('block_hit', [4, 4]), seq('block_idle', [8, 8]), seq('block_drop', [4, 3, 3, 3, 3], 3)));
    if (T.juggle_01) A.wait = loop(all(T, 'juggle', 4)); // what it does while waiting for its turn
    return A;
  }
  const megaAnims = (T) => ({
    idle: loop(all(T, 'idle', 8)), walk: loop(all(T, 'walk', 8)),
    hurt: once(seq('hithigh', [7, 6, 8])), hurt2: once(seq('hitlow', [7, 6, 8])), hurtback: once(seq('hitback', [7, 6, 8])),
    fall: once(seq('hithigh', [6, 99])), bounce: once(seq('hitlow', [5, 99])), down: once(seq('jump_land', [8, 1], 2)),
    getup: once([['jump_land_03', 8], ['idle_01', 8]]), warp: once(all(T, 'warp', 4)),
    death: once(all(T, 'death', 5)),
  });
  const goldarAnims = (T) => ({
    idle: loop(all(T, 'idle', 8)), walk: loop(all(T, 'walk', 7)), drop: loop(all(T, 'fall', 5)),
    roar: once(seq('land', [10, 8], 2).concat(seq('taunt', [4, 12, 12, 6, 6, 8, 8, 8, 8]))),
    hurt: once(seq('hit_high', [7, 6, 8])), hurt2: once(seq('hit_low', [7, 6, 8])), hurtback: once(seq('hit_back', [7, 6, 8])),
    fall: once(seq('knockdown', [4, 5, 7, 99])), bounce: once(seq('knockdown', [6, 99], 5)), down: once([['knockdown_07', 1]]),
    getup: once(list('getup', [[4, 5], [5, 4], [7, 4], [8, 5]])),
  });

  // ---------- attacks ----------
  // f: [pose, ticks]; act..actTo: active frames; reach: [near, far] px in front; zr: [low, high] height band; rehit: ticks
  // between hits of the same move; ev: {frame: event} (see Enemy.onMoveEvent)
  G.ATTACKS = {
    punch: { f: seq('attack1', [4, 5, 7, 6, 4, 8, 5, 4, 4, 4]), act: 4, actTo: 5, dmg: 7, reach: [2, 46], zr: [18, 54], kb: 1.4, stun: 18, sfx: 'hit', hs: 4 },
    kick: { f: seq('attack2', [8, 9, 4, 9, 5, 4, 4]), act: 2, actTo: 3, dmg: 9, reach: [2, 60], zr: [10, 54], knock: true, kbx: 2.6, kbz: 3, sfx: 'hit2', hs: 6 },
    quick: { f: seq('quickcombo', [9, 7, 4, 7, 7, 5, 6, 6, 5, 5, 4, 4], 2), act: 2, actTo: 5, dmg: 5, reach: [2, 54], zr: [18, 54], kb: 1, stun: 26, rehit: 18, knockLast: true, kbx: 2.6, kbz: 3, sfx: 'hit', hs: 4 }, // drawing 1 is missing from some sheets
    axe: { f: seq('axe_throw', [7, 8, 14, 4, 7, 5, 5]), act: 3, proj: 'axe', sfx: 'slash' },
    bomb: { f: seq('bomb_get', [6, 7, 5]).concat(seq('carry_idle', [7, 7, 7, 7]), seq('carry_throw', [4, 8, 5, 5, 8, 7])), act: 99, ev: { 2: 'hold:bomb', 10: 'release' } },
    pie: { f: seq('carry_idle', [6, 6, 6, 6]).concat(seq('carry_throw', [4, 8, 5, 5, 8, 7])), act: 99, ev: { 1: 'hold:pie', 7: 'release' } },
    slice: { f: seq('slice', [8, 8, 7, 4, 7, 5, 5, 5, 4]), act: 3, actTo: 4, dmg: 9, reach: [0, 66], zr: [14, 54], kb: 2, stun: 20, sfx: 'slash', hs: 5 },
    stabs: { f: seq('combo', [12, 4, 6, 7, 4, 8, 6, 5]), act: 1, actTo: 5, dmg: 6, reach: [0, 64], zr: [14, 54], kb: 0.8, stun: 26, rehit: 16, knockLast: true, kbx: 2.8, kbz: 3, sfx: 'slash', hs: 4 },
    rush: { f: seq('readying', rep(12, 4)).concat(seq('charge', rep(8, 3)), seq('charge', rep(4, 3)), seq('slice', [6, 6], 8)), act: 12, actTo: 23, dmg: 10, reach: [0, 54], zr: [14, 50], knock: true, kbx: 3.4, kbz: 3.2, dash: 4.6, multi: true, sfx: 'slash', hs: 5 },
    pound: { f: [['punch_01', 8], ['punch_flash', 3], ['punch_01', 5], ['punch_flash', 3]].concat(seq('punch', [6, 8, 6, 4, 4, 10, 10, 8, 6, 5, 5], 2)), act: 8, actTo: 9, dmg: 16, reach: [0, 66], zr: [0, 60], knock: true, kbx: 3.6, kbz: 4, sfx: 'hit2', hs: 9, shake: 3 },
    // Mega Putty
    mswing: { f: seq('quickattack', [14, 14, 4, 8, 9, 7, 7]), act: 2, actTo: 3, dmg: 15, reach: [0, 76], zr: [0, 90], knock: true, kbx: 3.6, kbz: 4.6, sfx: 'hit2', hs: 8, shake: 3, dy: 18 },
    mpunch: { f: [['heavypunch_01', 7], ['heavypunch_02', 7], ['heavypunch_flash', 3], ['heavypunch_03', 6], ['heavypunch_flash', 3], ['heavypunch_04', 6], ['heavypunch_05', 6], ['heavypunch_06', 5], ['heavypunch_07', 4], ['heavypunch_08', 6], ['heavypunch_09', 14], ['heavypunch_10', 10]], act: 9, actTo: 10, dmg: 18, reach: [0, 86], zr: [8, 66], dash: 3, knock: true, kbx: 5, kbz: 3.6, sfx: 'hit2', hs: 9, shake: 4, dy: 16 },
    // Goldar
    bswing: { f: seq('swing', [16, 12, 5, 5, 7, 8, 6, 5, 5]), act: 2, actTo: 3, ev: { 2: 'flame' }, dmg: 18, reach: [0, 94], zr: [0, 80], knock: true, kbx: 4.5, kbz: 4.2, sfx: 'slash', hs: 10, shake: 4, dy: 20 },
    bpunch: { f: seq('heavy_punch', [5, 7, 8, 9, 5, 9, 6, 5, 5, 5]), act: 4, actTo: 5, dmg: 11, reach: [0, 88], zr: [10, 80], dash: 2, kb: 3, stun: 22, sfx: 'hit2', hs: 6, dy: 16 },
    bkick: { f: seq('readying', [8, 5, 5, 5, 5, 5, 5, 5, 5, 8]).concat([1, 2, 1, 2, 1, 2, 1, 2].map((n) => ['flying_kick_0' + n, 6]), seq('land', [10, 8], 2)), act: 10, actTo: 17, dmg: 16, reach: [-10, 58], zr: [0, 76], knock: true, kbx: 5, kbz: 4.5, dash: 6.5, multi: true, sfx: 'hit2', hs: 8, shake: 4, dy: 18 },
    bball: { f: list('taunt', [[9, 8], [7, 10], [5, 8], [4, 6], [1, 4], [2, 12], [3, 12], [4, 6]]), act: 4, proj: 'fireball', sfx: 'fire' },
    bfire: { f: seq('fire', [6, 6, 12, 6, 5, 4, 5, 10, 5, 8, 12, 10, 8]), act: 9, actTo: 10, ev: { 9: 'aoe' }, dmg: 16, reach: [-94, 94], zr: [0, 30], knock: true, kbx: 3, kbz: 5, sfx: 'fire', hs: 6, dy: 30, groundOnly: true, unblockable: true },
  };

  // ---------- who is who ----------
  // attacks: melee moves inside `range`; far: {move, min, max, p}: move used from a distance (p = chance per tick once lined
  // up); ranged: keeps away; poise: damage it shrugs off before flinching; heavy: damage needed to knock it down; blocks: guards
  const ENEMIES = {
    PUNK: { name: 'PUTTY PUNK', armor: '#8fc79a', glow: '#ff5050', hp: 34, speed: 0.85, score: 100, range: 46, aggro: 0.55, attacks: ['punch', 'punch', 'kick', 'quick'] },
    AXE: { name: 'PUTTY MACHADO', armor: '#5a5a5e', glow: '#ffb050', hp: 32, speed: 0.85, score: 150, range: 44, aggro: 0.5, attacks: ['punch', 'quick'], far: { move: 'axe', min: 80, max: 210, p: 0.03 } },
    BOMB: { name: 'PUTTY BOMBA', armor: '#d08888', glow: '#ff9040', hp: 26, speed: 0.8, score: 150, range: 44, aggro: 0.4, ranged: true, attacks: ['punch'], far: { move: 'bomb', min: 60, max: 230, p: 1 } },
    CLOWN: { name: 'PUTTY PALHACO', armor: '#e0d8e0', glow: '#ff4040', hp: 36, speed: 1, score: 150, range: 50, aggro: 0.55, attacks: ['kick', 'quick', 'punch'], far: { move: 'pie', min: 90, max: 220, p: 0.02 } },
    BLADE: { name: 'PUTTY LAMINA', armor: '#58b0c0', glow: '#a0f0ff', hp: 30, speed: 1.25, score: 200, range: 58, aggro: 0.7, attacks: ['slice', 'stabs'], far: { move: 'rush', min: 70, max: 160, p: 0.03 } },
    FIST: { name: 'PUTTY PUNHO', armor: '#8a5ac0', glow: '#c090ff', hp: 95, speed: 0.6, score: 300, range: 58, aggro: 0.45, poise: 22, blocks: true, attacks: ['pound'] },
    MEGA: { name: 'MEGA PUTTY', armor: '#e8e4e0', glow: '#ffffff', hp: 230, speed: 0.55, score: 1000, range: 70, aggro: 0.7, poise: 30, heavy: 80, s: 1.7, hw: 18, hh: 92, dr: 4, attacks: ['mswing', 'mpunch'], anims: megaAnims },
  };
  const BOSSES = {
    GOLDAR: { name: 'GOLDAR', kind: 'boss', armor: '#e8b030', glow: '#ffcc30', hp: 650, speed: 0.8, score: 10000, s: 1.7, anims: goldarAnims, face: [121, 174] },
  };

  // head close-up for the dialogue box, 2x zoom; face = centre of the head in the 256x256 canvas
  function portrait(def, feet) {
    const fr = def.frames.idle_01, c = G.makeCanvas(48, 48), x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.drawImage(fr.c, 24 - (fr.ox + def.face[0] - feet[0]) * 2, 24 - (fr.oy + def.face[1] - feet[1]) * 2, fr.w * 2, fr.h * 2);
    c._px = true;
    return c;
  }

  const makeDef = (id, o) => Object.assign({ id, kind: 'enemy', sheet: true, colors: { armor: o.armor, glow: o.glow }, build: { s: o.s || 1 } }, o);

  EN.load = async () => {
    const PK = G.ENEMYPACK;
    if (!PK) throw new Error('art/enemies.js nao encontrado: rode python tools/pack_enemies.py');
    const defs = {};
    await Promise.all(Object.entries(Object.assign({}, ENEMIES, BOSSES)).map(async ([id, o]) => {
      if (!PK[id]) throw new Error('faltam os sprites de ' + id);
      const sheet = await G.loadImg(PK[id].img), T = PK[id].frames, def = defs[id] = makeDef(id, o);
      def.frames = {};
      for (const n in T) def.frames[n] = new G.SheetFrame(sheet, T[n], n, {});
      def.anims = (o.anims || puttyAnims)(T);
    }));
    G.ENEMIES = {};
    for (const id in ENEMIES) G.ENEMIES[id] = defs[id];
    G.BOSS = defs.GOLDAR;
    G.BOSS.portraitBig = portrait(G.BOSS, [118, 243]);
    G.BOSS.frames.roar = G.BOSS.frames.taunt_02; // menu screens
  };

  // ---------- sprite effects and projectiles ----------
  EN.cells = (def, name) => nums(def.frames, name).map((k) => def.frames[k]);
  EN.fx = (scene, def, name, x, y, z, o = {}) => {
    const fr = EN.cells(def, name), tpf = o.tpf || 3;
    scene.particle('anim', x, y, z, { fr, tpf, face: o.face || 1, ax: 0, ay: o.dy || 0, life: fr.length * tpf, front: o.front || 0, lc: o.light ? def.colors.glow : null, li: o.light || 0 });
  };
})();
