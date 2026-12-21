'use strict';
// Bots: rangers played by the computer. A bot is an ordinary G.Player whose "device" is not a keyboard or a pad: every
// tick G.Bot.think() decides which buttons it holds (d.s) and which it has just pressed (d.p), and Player.update() reads
// them exactly as it reads a person's.
//
// Against the grunts the bots split up: each one takes an enemy nobody else is on (two only share when there are more bots
// than enemies, and then they hit it from both sides). Against a boss they all go together, each with its own job:
//   close  - in its face, combos without stopping
//   back   - goes round and hits it from behind
//   far    - keeps its distance, dashes in with a running kick and backs off again; specials from there
//   guard  - clears the minions the boss calls; with none around, hits and runs from above or below
(function () {
  const BTN = ['left', 'right', 'up', 'down', 'attack', 'jump', 'special', 'start', 'back', 'run', 'morph'];
  const ROLES = ['close', 'back', 'far', 'guard'];
  const B = {};
  G.Bot = B;

  B.dev = (slot) => {
    const d = { id: 'bot' + slot, name: 'CPU', type: 'bot', s: {}, p: {}, connected: true, index: -1 };
    BTN.forEach((b) => { d.s[b] = false; d.p[b] = false; });
    return d;
  };
  B.brain = () => ({ target: null, retarget: 0, wait: G.rndi(10, 30), atkT: 0, spT: 120, side: 0, dash: 0, away: 0, hits: 0 });

  const free = (p) => p.state === 'idle' || p.state === 'walk' || p.state === 'run';
  const onScreen = (e, sc) => e.hittable() && !e.entering && e.x > sc.camX + 6 && e.x < sc.camX + G.W - 6;
  const isBoss = (e) => e instanceof G.Boss;
  // the boss stays the target while it is down or roaring and cannot be hit: the bots wait around it, in their places
  const bossHere = (e, sc) => isBoss(e) && !e.dead && !e.remove && e.state !== 'intro' && e.x > sc.camX - 20 && e.x < sc.camX + G.W + 20;
  const role = (p, sc) => ROLES[sc.players.filter((q) => q.brain).indexOf(p) % ROLES.length];

  function pickTarget(p, sc) {
    const grunts = sc.enemies.filter((e) => !isBoss(e) && onScreen(e, sc)), boss = sc.enemies.find((e) => bossHere(e, sc));
    // the boss: everybody on it, except the guard while there are minions to clear
    if (boss && !(role(p, sc) === 'guard' && grunts.length)) return boss;
    let best = null, bd = 1e9;
    for (const e of grunts) {
      // the nearest one nobody else is on; an enemy a bot is already fighting, or one right next to a person, counts as far away
      const bots = sc.players.filter((q) => q !== p && q.brain && !q.out && q.brain.target === e).length;
      const human = sc.players.some((q) => !q.brain && !q.out && Math.abs(q.x - e.x) < 45 && Math.abs(q.y - e.y) < 14);
      const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 2 + bots * 400 + (human ? 120 : 0);
      if (d < bd) { bd = d; best = e; }
    }
    return best || boss || null;
  }

  B.think = (p, sc) => {
    const d = p.dev, s = d.s, b = p.brain;
    BTN.forEach((k) => { s[k] = false; d.p[k] = false; });
    if (p.out || sc.state === 'over') return;
    if (b.wait > 0) { b.wait--; return; }
    if (--b.retarget <= 0 || !b.target || b.target.remove || !(b.target.hittable() || bossHere(b.target, sc))) {
      const t = pickTarget(p, sc);
      if (t !== b.target) { b.side = 0; b.dash = 0; b.away = 0; b.hits = 0; }
      b.target = t; b.retarget = G.rndi(30, 60);
    }
    const e = b.target;
    const press = (k) => { d.p[k] = true; s[k] = true; };
    const go = (gx, gy, tol) => {
      gy = G.clamp(gy, G.FLOOR_TOP + 4, G.FLOOR_BOT - 4); gx = G.clamp(gx, sc.camX + 16, sc.camX + G.W - 16);
      const dx = gx - p.x, dy = gy - p.y;
      if (dx > tol) s.right = true; else if (dx < -tol) s.left = true;
      if (dy > 3) s.down = true; else if (dy < -3) s.up = true;
      return Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(dy); // far enough to run (held: the run lasts while it is held)
    };
    const face = (dx) => { if (Math.sign(dx) !== p.facing) { if (dx > 0) s.right = true; else s.left = true; return false; } return true; };
    if (b.atkT > 0) b.atkT--;
    if (b.spT > 0) b.spT--;
    if (b.away > 0) b.away--;

    if (!e) { // nobody to fight: stay with the people
      const lead = sc.players.find((q) => !q.out && !q.brain) || sc.players.find((q) => !q.out && q !== p);
      if (!lead || !free(p)) return;
      // each bot has its own place around the leader, so they do not pile up
      const k = (p.slot % 2 ? 1 : -1) * (26 + (p.slot >> 1) * 24), gy = lead.y + ((p.slot % 3) - 1) * 16;
      const gx = lead.x + k;
      if (Math.abs(gx - p.x) > 12 || Math.abs(gy - p.y) > 6) s.run = go(gx, gy, 6); // far behind: run
      return;
    }

    const boss = isBoss(e), job = boss ? role(p, sc) : 'grunt';
    b.job = job;
    const reach = 22 + (e.hw || 10) * 0.6, dx = e.x - p.x, adx = Math.abs(dx), ady = Math.abs(e.y - p.y);
    const open = e.hittable();
    // keep a combo going while the enemy is still in front
    if (p.state === 'attack') { if (b.atkT <= 0 && adx < reach + 18 && ady < 10) { press('attack'); b.atkT = G.rndi(5, 9); b.hits++; } return; }
    if (!free(p)) { if (p.state === 'run' && b.dash) { s.run = true; if (dx > 0) s.right = true; else s.left = true; } return; }

    // specials: a crowd close by, a full bar with two around, or the boss in range (the far one fires from further out)
    const near = sc.enemies.filter((q) => q.hittable() && Math.abs(q.x - p.x) < 90 && Math.abs(q.y - p.y) < 30).length;
    const bossShot = boss && ady < 14 && adx < (job === 'far' ? 120 : 70);
    if (open && p.meter >= 50 && b.spT <= 0 && (near >= 3 || (p.meter >= 100 && near >= 2) || bossShot)) {
      p.facing = Math.sign(dx) || p.facing; press('special'); b.spT = 300; return;
    }

    // the boss swinging at us: everybody but the one in its face gets out of the way
    const threat = e.state === 'attack' && Math.sign(p.x - e.x) === e.facing && adx < reach + 50 && ady < 18;
    if (threat && job !== 'close') { s.run = go(e.x + Math.sign(p.x - e.x || 1) * (reach + 70), p.y + (p.y < e.y ? -10 : 10), 4); return; }

    const punch = () => { // stand at the right distance, level, facing it, and hit
      if (adx < reach + 10 && adx > 8 && ady < 7) {
        if (!face(dx)) return true;
        if (b.atkT <= 0 && open) { press('attack'); b.atkT = G.rndi(6, 14); b.hits++; }
        return true;
      }
      return false;
    };

    if (job === 'grunt' || job === 'close' || job === 'back' || job === 'guard') {
      // which side to hit it from
      if (job === 'back') b.side = -(e.facing || 1); // behind it
      else if (job === 'close') b.side = e.facing || 1; // in its face
      else if (!b.side || adx > 70) {
        // grunts: the near side, unless another bot is already there
        const mate = sc.players.find((q) => q !== p && q.brain && !q.out && q.brain.target === e && q.brain.side);
        b.side = mate ? -mate.brain.side : p.x < e.x ? -1 : 1;
      }
      // the guard on the boss: three or four hits from above or below, then steps away for a moment
      if (job === 'guard') {
        if (b.hits >= 4) { b.hits = 0; b.away = 50; }
        if (b.away > 0) { s.run = go(e.x + b.side * (reach + 60), e.y + (p.slot % 2 ? -22 : 22), 4); return; }
      }
      if (Math.sign(p.x - e.x) === b.side && punch()) return;
      if (adx <= 8 && ady < 7) { if (b.side < 0) s.left = true; else s.right = true; return; } // too close: step back out
      // going round to the other side: pass above or below it instead of through it
      const round = Math.sign(p.x - e.x) !== b.side && adx < reach + 30;
      s.run = go(e.x + b.side * reach, e.y + (round ? (p.y < e.y ? -26 : 26) : 0), 4);
      return;
    }

    // far: wait at a distance on its line, then a running kick through it and back out
    if (!b.side || b.away > 0) b.side = p.x < e.x ? -1 : 1;
    if (b.dash > 0) {
      b.dash--;
      s.run = true; if (dx > 0) s.right = true; else s.left = true;
      if (ady > 4) { if (e.y > p.y) s.down = true; else s.up = true; }
      if (adx < reach + 22) { press('attack'); b.dash = 0; b.away = G.rndi(40, 70); }
      return;
    }
    const gx = e.x + b.side * (reach + 80);
    if (b.away > 0 || Math.abs(gx - p.x) > 10 || ady > 5) {
      if (b.away <= 0 && Math.abs(gx - p.x) <= 16 && ady <= 5) { face(dx); return; }
      s.run = go(gx, e.y, 6); return;
    }
    face(dx);
    // it is not swinging this way: go
    if (open && b.atkT <= 0 && !(e.state === 'attack' && Math.sign(p.x - e.x) === e.facing)) { b.dash = 40; b.atkT = G.rndi(20, 50); }
  };
})();
