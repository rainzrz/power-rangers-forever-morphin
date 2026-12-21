'use strict';
// Bots: rangers played by the computer. A bot is an ordinary G.Player whose "device" is not a keyboard or a pad: every
// tick G.Bot.think() decides which buttons it holds (d.s) and which it has just pressed (d.p), and Player.update() reads
// them exactly as it reads a person's.
(function () {
  const BTN = ['left', 'right', 'up', 'down', 'attack', 'jump', 'special', 'start', 'back', 'run', 'morph'];
  const B = {};
  G.Bot = B;

  B.dev = (slot) => {
    const d = { id: 'bot' + slot, name: 'CPU', type: 'bot', s: {}, p: {}, connected: true, index: -1 };
    BTN.forEach((b) => { d.s[b] = false; d.p[b] = false; });
    return d;
  };
  B.brain = () => ({ target: null, retarget: 0, wait: G.rndi(10, 30), atkT: 0, spT: 120, side: 0, dy: G.rnd(-14, 14) });

  const free = (p) => p.state === 'idle' || p.state === 'walk' || p.state === 'run';

  function pickTarget(p, sc) {
    const cam = sc.camX;
    let best = null, bd = 1e9;
    for (const e of sc.enemies) {
      if (!e.hittable() || e.entering || e.x < cam + 6 || e.x > cam + G.W - 6) continue;
      // nearest, but spread out: an enemy already chased by another bot counts as further away
      const others = sc.players.filter((q) => q !== p && q.brain && q.brain.target === e).length;
      const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 2 + others * 60;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  B.think = (p, sc) => {
    const d = p.dev, s = d.s, b = p.brain;
    BTN.forEach((k) => { s[k] = false; d.p[k] = false; });
    if (p.out || sc.state === 'over') return;
    if (b.wait > 0) { b.wait--; return; }
    if (--b.retarget <= 0 || !b.target || !b.target.hittable() || b.target.remove) { b.target = pickTarget(p, sc); b.retarget = G.rndi(30, 60); }
    const e = b.target;
    const press = (k) => { d.p[k] = true; s[k] = true; };
    const go = (gx, gy, tol) => {
      const dx = gx - p.x, dy = gy - p.y;
      if (dx > tol) s.right = true; else if (dx < -tol) s.left = true;
      if (dy > 3) s.down = true; else if (dy < -3) s.up = true;
      return Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(dy); // far enough to run (held: the run lasts while it is held)
    };
    if (b.atkT > 0) b.atkT--;
    if (b.spT > 0) b.spT--;

    if (!e) { // nobody to fight: stay with the people
      const lead = sc.players.find((q) => !q.out && !q.brain) || sc.players.find((q) => !q.out && q !== p);
      if (!lead || !free(p)) return;
      // each bot has its own place around the leader, so they do not pile up
      const k = (p.slot % 2 ? 1 : -1) * (26 + (p.slot >> 1) * 24), gy = G.clamp(lead.y + ((p.slot % 3) - 1) * 16, G.FLOOR_TOP + 4, G.FLOOR_BOT - 4);
      const gx = G.clamp(lead.x + k, sc.camX + 20, sc.camX + G.W - 20);
      if (Math.abs(gx - p.x) > 12 || Math.abs(gy - p.y) > 6) s.run = go(gx, gy, 6); // far behind: run
      return;
    }

    // fight: stand on the near side of the enemy, level with it, and punch
    if (!b.side || Math.abs(e.x - p.x) > 70) b.side = p.x < e.x ? -1 : 1;
    const reach = 28, dx = e.x - p.x, adx = Math.abs(dx), ady = Math.abs(e.y - p.y);
    if (p.state === 'attack') { if (b.atkT <= 0 && adx < reach + 18 && ady < 10) { press('attack'); b.atkT = G.rndi(5, 9); } return; }
    if (!free(p)) return;
    // a full bar and a crowd close by: special
    const near = sc.enemies.filter((q) => q.hittable() && Math.abs(q.x - p.x) < 90 && Math.abs(q.y - p.y) < 30).length;
    if (p.meter >= 50 && b.spT <= 0 && (near >= 3 || (p.meter >= 100 && near >= 2) || (e instanceof G.Boss && adx < 70 && ady < 14))) {
      p.facing = Math.sign(dx) || p.facing; press('special'); b.spT = 300; return;
    }
    if (adx < reach + 10 && adx > 8 && ady < 7) {
      if (Math.sign(dx) !== p.facing) { if (dx > 0) s.right = true; else s.left = true; return; }
      if (b.atkT <= 0) { press('attack'); b.atkT = G.rndi(6, 14); }
      return;
    }
    if (adx <= 8 && ady < 7) { if (b.side < 0) s.left = true; else s.right = true; return; } // too close: step back out
    s.run = go(e.x + b.side * reach, e.y, 4);
  };
})();
