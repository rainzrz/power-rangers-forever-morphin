'use strict';
// Bots: rangers played by the computer. A bot is an ordinary G.Player whose "device" is not a keyboard or a pad: every
// tick G.Bot.think() decides which buttons it holds (d.s) and which it has just pressed (d.p), and Player.update() reads
// them exactly as it reads a person's.
//
// Against the grunts the bots spread out: G.Bot.assign() hands out the enemies once a tick, each bot on an enemy nobody
// else is on (at most two on one, and only when there are more rangers than enemies; an enemy a person is fighting counts
// as taken). A bot left without one waits its turn a little away from the fight. Against a boss they all go together,
// each with its own job:
//   close  - in its face, combos without stopping
//   back   - goes round and hits it from behind
//   far    - keeps its distance, dashes in with a running kick and backs off again; specials from there
//   guard  - clears the minions the boss calls; with none around, hits and runs from above or below
// They block (often, not always) a blow that is coming at them, and with nobody to fight they walk about on their own:
// each picks its own spot near the people now and then, instead of copying every step of the player.
// In versus the "enemies" of a bot are the rangers of the other team (scene.foes).
(function () {
  const BTN = ['left', 'right', 'up', 'down', 'attack', 'jump', 'special', 'start', 'back', 'run', 'morph', 'block'];
  const ROLES = ['close', 'back', 'far', 'guard'];
  const BLOCK = 0.6; // chance of blocking a blow it sees coming
  const B = {};
  G.Bot = B;

  B.dev = (slot) => {
    const d = { id: 'bot' + slot, name: 'CPU', type: 'bot', s: {}, p: {}, connected: true, index: -1 };
    BTN.forEach((b) => { d.s[b] = false; d.p[b] = false; });
    return d;
  };
  B.brain = () => ({ target: null, assigned: null, wait: G.rndi(10, 30), atkT: 0, spT: 120, side: 0, dash: 0, away: 0, hits: 0, roam: null, lag: 0, blkOf: null, blk: false, blkHold: 0 });

  const free = (p) => p.state === 'idle' || p.state === 'walk' || p.state === 'run';
  const isBoss = (e) => e instanceof G.Boss;
  // an enemy still worth going after: alive, on the screen, not walking in (it may be down: the bot waits by it)
  const valid = (e, sc) => !!e && !e.remove && !e.dead && !e.out && e.hp > 0 && e.state !== 'dying' && !e.entering && e.x > sc.camX + 6 && e.x < sc.camX + G.W - 6;
  // the boss stays the target while it is down or roaring and cannot be hit: the bots wait around it, in their places
  const bossHere = (e, sc) => isBoss(e) && !e.dead && !e.remove && e.state !== 'intro' && e.x > sc.camX - 20 && e.x < sc.camX + G.W + 20;
  const role = (p, sc) => ROLES[sc.players.filter((q) => q.brain && q.side === p.side).indexOf(p) % ROLES.length];

  // hand out the grunts: one bot per enemy, the nearest free one; a bot keeps the one it has while it is still free for it
  B.assign = (sc) => {
    const bots = sc.players.filter((p) => p.brain && !p.out);
    for (const side of new Set(bots.map((p) => p.side))) {
      const team = bots.filter((p) => p.side === side), foes = sc.foes(team[0]);
      const boss = foes.find((e) => bossHere(e, sc));
      const grunts = foes.filter((e) => !isBoss(e) && valid(e, sc));
      const load = new Map(grunts.map((e) => [e, 0]));
      for (const h of sc.players) { // an enemy a person is on is taken
        if (h.brain || h.out || h.side !== side) continue;
        let best = null, bd = 70;
        for (const e of grunts) { const d = Math.abs(e.x - h.x) + Math.abs(e.y - h.y) * 2; if (d < bd) { bd = d; best = e; } }
        if (best) load.set(best, load.get(best) + 1);
      }
      // with the boss here only the guard looks after the minions
      const takers = boss ? team.filter((p) => role(p, sc) === 'guard') : team;
      for (const p of team) if (!takers.includes(p)) p.brain.assigned = null;
      let taken = 0; for (const v of load.values()) taken += v;
      const cap = grunts.length ? Math.min(2, Math.ceil((takers.length + taken) / grunts.length)) : 0;
      const keeps = (p) => load.has(p.brain.assigned) ? 0 : 1;
      for (const p of takers.slice().sort((a, b) => keeps(a) - keeps(b) || a.slot - b.slot)) {
        const cur = p.brain.assigned;
        if (load.has(cur) && load.get(cur) < cap) { load.set(cur, load.get(cur) + 1); continue; }
        let best = null, bd = 1e9;
        for (const e of grunts) {
          const l = load.get(e);
          if (l >= cap) continue;
          const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 2 + l * 260;
          if (d < bd) { bd = d; best = e; }
        }
        p.brain.assigned = best;
        if (best) load.set(best, load.get(best) + 1);
      }
    }
  };

  function pickTarget(p, sc) {
    const foes = sc.foes(p), boss = foes.find((e) => bossHere(e, sc));
    // the boss: everybody on it, except the guard while there are minions to clear
    if (boss && !(role(p, sc) === 'guard' && p.brain.assigned)) return boss;
    if (p.brain.assigned) return p.brain.assigned;
    // nothing handed out: still hit back at one that comes right up to it
    return foes.find((e) => valid(e, sc) && e.hittable() && Math.abs(e.x - p.x) < 44 && Math.abs(e.y - p.y) < 10) || null;
  }

  // a blow coming at p: an enemy swinging in its direction and in reach, before the end of its active frames; or a thrown thing
  function incoming(p, sc) {
    for (const e of sc.foes(p)) {
      if (e.state !== 'attack' || !e.atk || e.hp <= 0) continue;
      const d = e.atk.d;
      if (d.unblockable || !(d.dmg || d.proj)) continue;
      const ahead = (p.x - e.x) * e.facing, reach = (d.reach ? d.reach[1] : 40) + 16;
      if (ahead < -10 || ahead > reach || Math.abs(p.y - e.y) > (d.dy || 13) + 8 || p.z > 20) continue;
      if (d.act !== -1 && e.atk.fi > (d.actTo === undefined ? d.act : d.actTo)) continue; // already swung
      return e;
    }
    for (const pr of sc.projectiles) {
      if (pr.team === p.team || pr.held || pr.type === 'bomb' || Math.sign(p.x - pr.x) !== Math.sign(pr.vx)) continue;
      if (Math.abs(p.x - pr.x) < 80 && Math.abs(p.y - pr.y) < 14) return pr;
    }
    return null;
  }

  // nobody to fight. Enemies still around (being fought by others, or walking in): wait a little away from them.
  // Otherwise walk about: every few seconds a new spot of its own near the people, and catch up (late, at its own pace) when
  // they go on ahead; never a copy of the player's moves.
  function roam(p, sc, b, s, go, face) {
    if (!free(p)) return;
    const foes = sc.foes(p).filter((e) => valid(e, sc));
    const lead = sc.players.find((q) => !q.out && !q.brain && q.side === p.side) || sc.players.find((q) => !q.out && q !== p && q.side === p.side);
    if (foes.length) {
      let n = foes[0];
      for (const e of foes) if (Math.abs(e.x - p.x) + Math.abs(e.y - p.y) < Math.abs(n.x - p.x) + Math.abs(n.y - p.y)) n = e;
      if (!b.roam || --b.roam.t <= 0 || !b.roam.fight || Math.abs(b.roam.x - n.x) > 130) {
        const k = p.x < n.x ? -1 : 1;
        b.roam = { fight: true, x: n.x + k * G.rnd(70, 110), y: G.clamp(n.y + G.rnd(-30, 30), G.FLOOR_TOP + 8, G.FLOOR_BOT - 8), t: G.rndi(80, 170) };
      }
      if (Math.abs(b.roam.x - p.x) > 8 || Math.abs(b.roam.y - p.y) > 5) s.run = go(b.roam.x, b.roam.y, 6) && Math.abs(b.roam.x - p.x) > 140;
      else face(n.x - p.x);
      return;
    }
    const near = (x) => G.clamp(x, sc.camX + 30, sc.camX + G.W - 30);
    const base = lead ? lead.x : p.x;
    if (lead && !b.lag && Math.abs(lead.x - (b.roam ? b.roam.x : p.x)) > 150) b.lag = G.rndi(12, 50); // fell behind: notices a bit later
    if (b.lag && --b.lag === 0) b.roam = null;
    if (!b.roam || b.roam.fight || --b.roam.t <= 0) {
      b.roam = { x: near(base + G.rnd(-110, 130)), y: G.rnd(G.FLOOR_TOP + 10, G.FLOOR_BOT - 8), t: G.rndi(100, 320), look: G.rndi(0, 1) };
    }
    const dx = b.roam.x - p.x, dy = b.roam.y - p.y;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 6) { const run = Math.abs(dx) > 130; go(b.roam.x, b.roam.y, 6); s.run = run; }
    else if (lead && b.roam.look && b.roam.t % 90 === 0) face(lead.x - p.x); // now and then looks at the others
  }

  B.think = (p, sc) => {
    const d = p.dev, s = d.s, b = p.brain;
    BTN.forEach((k) => { s[k] = false; d.p[k] = false; });
    if (p.out || sc.state === 'over') return;
    if (b.wait > 0) { b.wait--; return; }
    const t = pickTarget(p, sc);
    if (t !== b.target) { b.side = 0; b.dash = 0; b.away = 0; b.hits = 0; }
    b.target = t;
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

    // block: decided once per blow (not every one, and not with the guard nearly broken); held a moment after it passes
    const th = (free(p) || p.state === 'guard') && incoming(p, sc);
    if (th) {
      const blow = th.atk || th;
      if (b.blkOf !== blow) { b.blkOf = blow; b.blk = p.guard > 35 && Math.random() < BLOCK; }
      if (b.blk) { s.block = true; face(th.x - p.x); b.blkHold = G.rndi(6, 14); return; }
    }
    if (p.state === 'guard') { if (b.blkHold > 0) { b.blkHold--; s.block = true; } return; }

    if (!e) { roam(p, sc, b, s, go, face); return; }

    const boss = isBoss(e), job = boss ? role(p, sc) : 'grunt';
    b.job = job;
    const reach = 22 + (e.hw || 10) * 0.6, dx = e.x - p.x, adx = Math.abs(dx), ady = Math.abs(e.y - p.y);
    const open = e.hittable();
    // keep a combo going while the enemy is still in front
    if (p.state === 'attack') { if (b.atkT <= 0 && adx < reach + 18 && ady < 10) { press('attack'); b.atkT = G.rndi(5, 9); b.hits++; } return; }
    if (!free(p)) { if (p.state === 'run' && b.dash) { s.run = true; if (dx > 0) s.right = true; else s.left = true; } return; }

    // specials: a crowd close by, a full bar with two around, or the boss in range (the far one fires from further out)
    const near = sc.foes(p).filter((q) => q.hittable() && Math.abs(q.x - p.x) < 90 && Math.abs(q.y - p.y) < 30).length;
    const bossShot = (boss || sc.versus) && ady < 14 && adx < (job === 'far' ? 120 : 70); // in versus every rival is worth a special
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
