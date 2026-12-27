'use strict';
// Actors: players, enemies, boss, projectiles, items, props, particles
(function () {
  const GRAV = 0.32;
  let UID = 1;
  G.resetUid = () => { UID = 1; }; // a LAN match counts from the same number on every device

  // ============ Base fighter ============
  class Fighter {
    constructor(def, x, y) {
      this.uid = UID++;
      this.def = def;
      this.x = x; this.y = y; this.z = 0;
      this.vx = 0; this.vy = 0; this.vz = 0;
      this.facing = 1;
      this.state = 'idle';
      this.anim = 'idle'; this.animT = 0; this.pose = 'idle0';
      this.hp = this.maxHp = 100;
      this.flash = 0; this.inv = 0; this.hitstop = 0; this.shakeT = 0;
      this.atk = null;
      this.stateT = 0;
      this.dead = false; this.remove = false;
      this.hw = 10 * def.build.s; this.hh = 54 * def.build.s; this.dr = 0;
      this.bounced = false;
      this.lastHitBy = null;
    }
    get scene() { return G.scene; }
    setAnim(a) { if (this.anim !== a) { this.anim = a; this.animT = 0; } }
    updateAnim() {
      if (this.atk) { this.pose = this.atk.d.f[Math.min(this.atk.fi, this.atk.d.f.length - 1)][0]; return; }
      const A = this.def.anims[this.anim];
      if (!A) return;
      let total = 0;
      for (const f of A.f) total += f[1];
      let t = A.loop ? this.animT % total : Math.min(this.animT, total - 1);
      for (const f of A.f) { if (t < f[1]) { this.pose = f[0]; break; } t -= f[1]; }
      this.animT++;
    }
    startAttack(name, d) {
      this.state = 'attack';
      this.atk = { name, d, fi: 0, ft: 0, hits: {}, count: 0 };
      this.vx = 0; this.vy = 0;
      if (d.f[0] && d.act === 0) this.onActive();
      if (!d.proj && this.def.kind === 'hero') G.Audio.sfx('swing');
    }
    onActive() {
      const d = this.atk.d;
      if (d.dash) this.vx = this.facing * d.dash;
      if (d.proj) this.scene.spawnProjectile(d.proj, this);
      if (d.fx === 'quake') {
        this.scene.shake(d.shake || 6);
        for (let i = 0; i < 26; i++) this.scene.particle('debris', this.x + G.rnd(-70, 70), this.y + G.rnd(-14, 14), 0, { vz: G.rnd(2, 5), vx: G.rnd(-1, 1), c: G.pick(['#8a6a5a', '#c8a080', '#ffc030']) });
        this.scene.particle('ring', this.x, this.y, 0, { r: 10, c: '#ffc030', life: 22, grow: 4.5 });
      }
      if (d.sfx && d.proj) G.Audio.sfx(d.sfx);
      if (d.sfx === 'boom' && !d.proj) G.Audio.sfx('boom');
    }
    updateAttack(targets) {
      const a = this.atk, d = a.d;
      const fr = d.f[a.fi];
      // active hit detection
      if (d.dmg && this.isActive()) this.hitScan(targets, d);
      if (d.spin && a.ft === 0 && a.fi > 0) this.facing *= -1;
      if (d.fx === 'fire' && this.isActive() && G.frame % 2 === 0) this.scene.particle('fire', this.x - this.facing * 6, this.y, this.z + G.rnd(10, 40), { vx: -this.facing * G.rnd(0.5, 1.5), vz: G.rnd(0.3, 1.2) });
      if (d.fx === 'spark' && G.frame % 3 === 0) this.scene.particle('zap', this.x + G.rnd(-40, 40), this.y + G.rnd(-6, 6), G.rnd(10, 50), {});
      if (d.fx === 'water' && a.fi === d.act && G.frame % 3 === 0) this.scene.particle('drop', this.x + this.facing * G.rnd(20, 80), this.y, 34 + G.rnd(-4, 4), { vx: this.facing * 0.5, vz: G.rnd(0.5, 1.5), c: '#7fe8ff' });
      a.ft++;
      if (a.ft >= fr[1]) {
        a.fi++; a.ft = 0;
        if (a.fi === d.act) this.onActive();
        if (d.multi && a.fi === d.actTo + 1) this.vx = 0; // dash over
        if (a.fi >= d.f.length) { this.endAttack(); return true; }
        if (d.ev && d.ev[a.fi] && this.onMoveEvent) this.onMoveEvent(d.ev[a.fi]);
      }
      return false;
    }
    endAttack() {
      const name = this.atk ? this.atk.name : '';
      this.atk = null;
      this.state = 'idle';
      this.vx = 0;
      this.setAnim('idle');
      this.onAttackEnd && this.onAttackEnd(name);
    }
    // act: first active frame (-1 = always), actTo: last one (defaults to act)
    isActive() {
      const a = this.atk, d = a.d;
      return d.act === -1 || (a.fi >= d.act && a.fi <= (d.actTo === undefined ? d.act : d.actTo));
    }
    activeRemaining() {
      const a = this.atk, d = a.d;
      if (d.act === -1) {
        let r = d.f[a.fi][1] - a.ft;
        for (let i = a.fi + 1; i < d.f.length; i++) r += d.f[i][1];
        return r;
      }
      let r = d.f[a.fi][1] - a.ft;
      for (let i = a.fi + 1; i <= (d.actTo || 0); i++) r += d.f[i][1];
      return r;
    }
    hitScan(targets, d) {
      const a = this.atk;
      for (const t of targets) {
        if (t === this || t.dead || t.inv > 0 || !t.hittable()) continue;
        if (d.groundOnly && t.z > 14) continue;
        const prev = a.hits[t.uid];
        if (prev !== undefined && (!d.rehit || G.frame - prev < d.rehit)) continue;
        const dx = (t.x - this.x) * this.facing;
        if (dx < d.reach[0] - t.hw || dx > d.reach[1] + t.hw) continue;
        if (Math.abs(t.y - this.y) > (d.dy || 13) + t.dr) continue;
        const z0 = this.z + d.zr[0], z1 = this.z + d.zr[1];
        if (z1 < t.z || z0 > t.z + t.hh) continue;
        a.hits[t.uid] = G.frame;
        a.count++;
        const last = d.knockLast && this.activeRemaining() <= d.rehit;
        this.scene.resolveHit(this, t, d, last);
      }
    }
    hittable() {
      if (this.hp <= 0 || (this.state === 'fall' && this.juggle >= 3)) return false;
      return this.state !== 'down' && this.state !== 'dying' && this.state !== 'spawn' && this.state !== 'intro';
    }
    // h: {dmg, dir, knock, kbx, kbz, kb, stun, heavy}
    takeHit(h, attacker) {
      this.hp -= G.mod({ hero: 'onehitRangers', enemy: 'onehitEnemies' }[this.team]) ? this.hp : h.dmg;
      this.flash = 6;
      this.lastHitBy = attacker;
      const airborne = this.z > 1 || this.state === 'fall';
      if (this.hp <= 0) { this.hp = 0; h.knock = true; h.kbx = Math.max(h.kbx || 3, 3); h.kbz = Math.max(h.kbz || 4, 4); }
      if (!h.knock && !airborne && this.superArmor(h)) return 'armor';
      this.atk = null;
      if (h.knock || airborne) {
        if (this.state !== 'fall') this.wall = 0;
        this.juggle = this.state === 'fall' ? (this.juggle || 0) + 1 : 0;
        this.state = 'fall';
        this.atk = null;
        this.vz = h.kbz || 3.5;
        if (airborne && !h.knock) this.vz = Math.max(2.4, this.vz * 0.7);
        this.vx = h.dir * (h.kbx || 2.5) * (this.def.giant ? 0.7 : 1);
        this.vy = 0;
        this.facing = -h.dir;
        this.bounced = false;
        if (this.z < 1) this.z = 1;
        this.setAnim('fall');
        return 'knock';
      }
      this.state = 'hurt';
      this.stateT = h.stun || 16;
      this.vx = h.dir * (h.kb || 1.2);
      this.facing = -h.dir;
      this.setAnim(this.hurtAlt ? 'hurt2' : 'hurt');
      this.hurtAlt = !this.hurtAlt;
      return 'hurt';
    }
    superArmor() { return !!this.def.titan && this.state === 'attack'; } // a zord does not stop its blow because it was hit
    physicsAir() {
      this.z += this.vz;
      this.vz -= GRAV * (G.mod('moon') ? 0.45 : this.def.giant ? 0.6 : 1); // giants go up and come down slowly
      this.x += this.vx;
      this.y += this.vy;
    }
    // nobody leaves the screen, m = how near its edge. Who is thrown against it bounces back into the fight, still in the air
    // (it can go on being hit); the second time it just slides down
    keepIn(m) {
      const lo = this.scene.camX + m, hi = this.scene.camX + G.W - m;
      if (this.x >= lo && this.x <= hi) return;
      const side = this.x < lo ? -1 : 1;
      this.x = side < 0 ? lo : hi;
      if (this.state !== 'fall' || this.vx * side <= 0) return;
      if (this.wall || Math.abs(this.vx) < 1.2 || this.z < 3) { this.vx = 0; return; }
      this.wall = 1; this.juggle = 0; this.bounced = false;
      this.vx *= -0.55; this.vz = Math.max(this.vz, this.def.giant ? 2.2 : 3);
      this.hitstop = Math.max(this.hitstop, 4);
      this.scene.shake(this.def.giant ? 6 : 3); G.Audio.sfx('hit2');
      this.scene.particle('ring', this.x + side * 6, this.y, this.z + this.hh * 0.4, { r: 5, c: '#ffffff', life: 12, grow: 2.6 });
      for (let i = 0; i < 3; i++) this.scene.particle('dust', this.x + side * 6, this.y, this.z + 8 + i * 14, {});
    }
    updateCommon(targets) {
      if (this.flash > 0) this.flash--;
      if (this.inv > 0) this.inv--;
      switch (this.state) {
        case 'attack': {
          const d = this.atk.d;
          if (d.air) {
            this.physicsAir();
            if (d.dive) this.vz = -4.6;
            const a = this.atk;
            if (++a.ft >= d.f[a.fi][1] && a.fi < d.f.length - 1) { a.fi++; a.ft = 0; }
            if (this.z <= 0) {
              this.z = 0; this.vz = 0; this.atk = null;
              if (d.land) { this.vy = 0; this.startAttack(d.land, this.def.moves[d.land]); } else this.land();
              break;
            }
            if (this.isActive()) this.hitScan(targets, d);
          } else {
            this.x += this.vx;
            if (d.dash && !d.multi) this.vx *= 0.9;
            this.updateAttack(targets);
          }
          break;
        }
        case 'hurt':
          this.x += this.vx; this.vx *= 0.82;
          if (--this.stateT <= 0) { this.state = 'idle'; this.setAnim('idle'); }
          break;
        case 'fall':
          this.physicsAir();
          if (this.z <= 0 && this.vz < 0) {
            this.z = 0;
            if (!this.bounced && Math.abs(this.vz) > 2.2) {
              this.bounced = true; this.vz = 1.8; this.vx *= 0.5;
              this.scene.particle('dust', this.x, this.y, 0, {}); this.scene.particle('dust', this.x - 10, this.y, 0, {});
              G.Audio.sfx('land');
              if (this.def.kind === 'boss') this.scene.shake(4);
            } else {
              this.vz = 0; this.vx = 0;
              this.state = 'down'; this.stateT = this.downTime();
              this.setAnim('down');
              this.onDown && this.onDown();
            }
          }
          break;
        case 'down':
          if (--this.stateT <= 0) {
            if (this.hp <= 0) this.die();
            else { this.state = 'getup'; this.stateT = this.def.cast || this.def.guest ? Math.max(16, G.animLen(this.def, 'getup')) : 16; this.setAnim('getup'); this.inv = Math.max(this.inv, 34); }
          }
          break;
        case 'getup':
          if (--this.stateT <= 0) { this.state = 'idle'; this.setAnim('idle'); }
          break;
        case 'land': case 'block':
          if (--this.stateT <= 0) { this.state = 'idle'; this.setAnim('idle'); }
          break;
      }
      G.onFloor(this);
    }
    land() {
      this.state = 'land'; this.stateT = 6; this.setAnim('land');
      this.vx = 0; this.vy = 0;
      this.scene.particle('dust', this.x, this.y, 0, {});
      G.Audio.sfx('land');
      if (this.def.giant) { this.scene.shake(5); G.Audio.sfx('boom'); }
    }
    downTime() { return 34; }
    die() { this.dead = true; }
    drawShadow(ctx, camX) {
      const sx = Math.round(this.x - camX), sy = Math.round(this.y);
      const k = Math.max(0.4, 1 - this.z / 140);
      const w = (this.state === 'down' ? 26 : 13) * this.def.build.s * k;
      ctx.fillStyle = 'rgba(20,8,30,0.38)';
      ctx.beginPath(); ctx.ellipse(sx, sy, w, 3.5 * this.def.build.s * k, 0, 0, Math.PI * 2); ctx.fill();
    }
    draw(ctx, camX) {
      if (this.inv > 0 && this.state !== 'attack' && this.state !== 'morph' && (G.frame >> 2) % 2 === 0) return;
      if (this.state === 'dying' && !this.def.anims.death && (G.frame >> 1) % 2 === 0) return;
      const fr = this.def.frames[this.pose];
      if (!fr) return;
      let sx = Math.round(this.x - camX), sy = Math.round(this.y - this.z);
      if (this.hitstop > 0 && this.flash > 0) sx += (G.frame % 2 ? 1 : -1);
      if (this.def.glide && this.state === 'walk') sy -= Math.round(Math.abs(Math.sin(this.animT * 0.16)) * 2.5 * this.def.build.s); // no walk drawn: a little step
      const img = fr.c, h = fr.h - G.breath(this), oy = fr.oy * h / fr.h;
      ctx.imageSmoothingEnabled = !!fr.art; ctx.imageSmoothingQuality = 'high';
      if (this.facing < 0) {
        ctx.save(); ctx.translate(sx, 0); ctx.scale(-1, 1);
        ctx.drawImage(img, Math.round(-fr.ox), Math.round(sy - fr.oy) + fr.oy - oy, fr.w, h);
        ctx.restore();
      } else ctx.drawImage(img, Math.round(sx - fr.ox), Math.round(sy - fr.oy) + fr.oy - oy, fr.w, h);
      const glow = Math.max(this.tint || 0, this.flash > 2 ? 0.65 : 0);
      if (glow) {
        ctx.globalAlpha = glow;
        ctx.globalCompositeOperation = 'lighter';
        if (this.facing < 0) { ctx.save(); ctx.translate(sx, 0); ctx.scale(-1, 1); ctx.drawImage(fr.f, Math.round(-fr.ox), Math.round(sy - fr.oy), fr.w, fr.h); ctx.restore(); }
        else ctx.drawImage(fr.f, Math.round(sx - fr.ox), Math.round(sy - fr.oy), fr.w, fr.h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
      ctx.imageSmoothingEnabled = false;
    }
  }

  // on the floor of the stage: whoever walks against a wall, a desk or a pillar of the picture stops there and slides along its foot
  G.onFloor = (e) => {
    const sc = G.scene, top = sc.floorTop(e.x) + 4;
    if (e.y < top) {
      if (top - e.y > 4 && !(e.z > 10) && e.floorX !== undefined && Math.abs(e.floorX - e.x) < 12 && sc.floorTop(e.floorX) + 4 < top) e.x = e.floorX;
      e.y = Math.min(top, Math.max(e.y, G.FLOOR_TOP) + 3);
    }
    e.y = Math.min(e.y, G.FLOOR_BOT); e.floorX = e.x;
  };

  // whoever has one single drawing to stand still (the SNES sheets) breathes a little: how many pixels lower it is now
  G.breath = (e) => (e.def.still && e.state === 'idle' && !e.atk ? Math.round((1 + Math.sin(e.animT * 0.075)) * 4 * e.def.build.s) / 4 : 0);

  // ============ Player ============
  class Player extends Fighter {
    constructor(slot, dev, def, x, y) {
      super(def, x, y);
      this.slot = slot; this.dev = dev;
      this.lives = 3; this.score = 0; this.meter = 50;
      this.hp = this.maxHp = def.maxHp || 100; // more with points in VIDA (inventory.js)
      this.combo = null; this.comboT = 0; this.buffer = 0;
      this.hitCount = 0; this.hitCountT = 0; this.noHitStreak = 0;
      this.out = false; this.usedAirAtk = false;
      this.color = def.color;
      this.inv = 90;
      this.teen = false; // civilian form
      this.grabbed = null; this.idleT = 0; this.tapK = null; this.tapT = -99; this.pivotT = 0;
      this.guard = 100; this.guardT = 0; // guard: what the block still takes before it breaks; guardT: blockstun
    }
    get team() { return 'hero'; }
    hittable() { return !this.out && super.hittable(); }
    downTime() { return this.hp <= 0 ? 60 : 30; }
    gainMeter(v) { this.meter = Math.min(100, this.meter + v * (this.def.meterMul || 1)); }
    addScore(v) { this.score += Math.round(v); G.Hero.gain(this, v); }
    die() {
      if (!G.mod('infinite')) this.lives--;
      if (this.lives > 0) this.respawn();
      else { this.out = true; this.state = 'out'; this.scene.onPlayerOut(this); }
    }
    respawn() {
      this.hp = this.maxHp;
      this.state = 'spawn'; this.teen = false;
      this.release();
      this.z = 220; this.vz = 0; this.vx = 0; this.vy = 0;
      this.x = G.clamp(this.scene.camX + G.W * 0.3 + (this.slot % 3 - 1) * 40 + (this.slot > 2 ? 20 : 0), this.scene.camX + 30, this.scene.camX + G.W - 30);
      if (this.scene.versus) { // each team on its own side, facing the other
        const mates = this.scene.players.filter((q) => q.side === this.side), k = Math.max(0, mates.indexOf(this));
        this.x = this.scene.spawnX(this); this.y = 196 + k * 24; this.facing = this.side ? -1 : 1;
      }
      this.inv = 150;
      this.meter = Math.max(this.meter, 50);
      this.setAnim('entrance');
      G.Rangers.fx(this.scene, this.def, 'warp_beam', this.x, this.y, 0, 1, { tpf: 4, light: 2, front: -2 });
      G.Audio.sfx('morph');
    }
    revive() {
      this.out = false; this.lives = 3; this.respawn();
    }
    // ---- moves ----
    // holding block, facing the hit: a little chip damage, pushed back, and the guard wears down (empty = guard break)
    blocks(h) { return this.state === 'guard' && h.dir !== this.facing && !h.unblockable; }
    takeHit(h, att) {
      const behind = h.dir === this.facing;
      if (this.blocks(h)) {
        const chip = Math.round(h.dmg * 0.15);
        this.hp = Math.max(1, this.hp - chip);
        this.guard -= h.dmg * (h.knock ? 3.2 : 2.4);
        this.vx = h.dir * Math.min(3.2, 1 + (h.kbx || h.kb || 1) * 0.5);
        this.guardT = 12; this.flash = 3;
        if (this.guard <= 0) { // guard break: dizzy for a moment
          this.guard = 0; this.state = 'hurt'; this.stateT = 56; this.setAnim('stun'); this.animT = 0;
          return 'guardbreak';
        }
        return 'block';
      }
      this.release();
      const res = super.takeHit(h, att);
      if (res) this.teen = false; // a hit snaps the suit back on
      if (res === 'hurt') {
        if (behind) { this.facing = h.dir; this.setAnim('hurtback'); }
        else if (att && att.def.ranged) this.setAnim('stun');
        this.animT = 0;
      }
      return res;
    }
    land() {
      super.land();
      this.stateT = 9;
    }
    release() {
      const e = this.grabbed;
      this.grabbed = null;
      if (e && e.heldBy === this) { e.heldBy = null; if (e.state === 'held') { e.state = 'idle'; e.z = 0; } }
    }
    // enemy close enough in front to be grabbed (heavy ones and the boss are not)
    grabTarget() {
      return this.scene.enemies.find((e) => e.def.kind === 'enemy' && !e.def.poise && !e.heldBy && !e.entering && e.inv <= 0 && e.hp > 0 &&
        (e.state === 'idle' || e.state === 'walk' || e.state === 'hurt') && Math.abs(e.y - this.y) < 8 &&
        (e.x - this.x) * this.facing > 2 && (e.x - this.x) * this.facing < 21);
    }
    updateGrab(d) {
      const e = this.grabbed, g = this.grab, f = this.facing;
      if (this.state === 'grab' && (!e || e.state !== 'held' || e.heldBy !== this)) { this.release(); this.state = 'idle'; return; }
      g.t++;
      if (this.state === 'throw') {
        if (e) { // over the shoulder: pulled in, lifted behind, slammed forward
          const k = g.t;
          e.x = this.x + f * (k < 8 ? 18 - k : k < 14 ? 10 - (k - 8) * 4 : -14 + (k - 13) * 14);
          e.z = k < 8 ? k * 2 : k < 14 ? 16 + (k - 8) * 6 : 50;
          if (k === 15) {
            this.grabbed = null; e.heldBy = null; e.state = 'hurt'; e.x = this.x + f * 14;
            this.scene.resolveHit(this, e, { dmg: 14, knock: true, kbx: 6, kbz: 2.4, sfx: 'hit2', hs: 3, shake: 2, zr: [40, 60], fxb: true });
            e.thrownBy = this; e.thrownHits = new Set([e]);
            G.Audio.sfx('swing');
          }
        }
        if (g.t >= G.animLen(this.def, 'throw')) { this.state = 'idle'; this.setAnim('idle'); }
        return;
      }
      e.x = this.x + f * 19; e.y = this.y; e.z = 0; e.facing = -f;
      if (g.punch) {
        const knee = g.n === 3, hitAt = knee ? 5 : 4;
        if (++g.punch === hitAt) {
          this.scene.resolveHit(this, e, knee
            ? { dmg: 9, knock: true, kbx: 3.4, kbz: 3.6, sfx: 'hit2', hs: 7, shake: 2, zr: [20, 40], fxb: true }
            : { dmg: 5, kb: 0, stun: 20, sfx: 'hit', hs: 5, zr: [35, 55] });
          if (!knee && e.state === 'hurt') { e.state = 'held'; e.vx = 0; } else { this.grabbed = null; e.heldBy = null; }
        }
        if (g.punch >= G.animLen(this.def, knee ? 'gknee' : 'gpunch')) {
          g.punch = 0; g.t = 0;
          if (!this.grabbed) { this.state = 'idle'; this.setAnim('idle'); return; }
          this.setAnim('grab'); this.animT = 99;
        }
        if (!this.grabbed && !g.punch) this.state = 'idle';
        return;
      }
      const back = f > 0 ? d.s.left : d.s.right;
      if (d.p.jump || (back && g.t > 8)) {
        if (back) { this.facing = -f; e.x = this.x - f * 18; }
        this.state = 'throw'; g.t = 0; this.setAnim('throw');
      } else if (this.buffer > 0) {
        this.buffer = 0; g.n++; g.punch = 1;
        this.setAnim(g.n === 3 ? 'gknee' : 'gpunch'); this.animT = 0;
        G.Audio.sfx('swing');
      } else if (g.t > 80) { this.release(); this.state = 'idle'; }
    }
    // switch between ranger and civilian (invincible meanwhile)
    morph(toTeen) {
      const a = toTeen ? 'demorph' : 'morph';
      this.state = 'morph'; this.toTeen = toTeen; this.teen = false; this.buffer = 0; this.combo = null; this.vx = this.vy = 0;
      this.stateT = G.animLen(this.def, a); this.inv = Math.max(this.inv, this.stateT + 2);
      this.setAnim(a); G.Audio.sfx('morph');
      if (!toTeen && !this.brain && G.Achievements) G.Achievements.add('morphs', 1);
    }
    airMove(name, o) {
      this.usedAirAtk = true;
      if (this.def.giant && o && o.vx) o.vx *= 0.6;
      this.state = 'attack';
      this.atk = { name, d: this.def.moves[name], fi: 0, ft: 0, hits: {}, count: 0 };
      Object.assign(this, o);
      G.Audio.sfx('swing');
    }
    update(enemies) {
      if (this.out) return;
      if (this.hitstop > 0) { this.hitstop--; return; }
      const d = this.dev, s = d.s, p = d.p;
      if (this.comboT > 0 && --this.comboT === 0) this.combo = null;
      if (this.hitCountT > 0 && --this.hitCountT === 0) this.hitCount = 0;
      if (p.attack) this.buffer = 8; else if (this.buffer > 0) this.buffer--;
      // double taps: sideways = run, up / down = backflip dodge
      let dbl = null;
      for (const k of ['left', 'right', 'up', 'down']) if (p[k]) {
        if (this.tapK === k && G.frame - this.tapT < 16) { dbl = k; this.tapK = null; } else { this.tapK = k; this.tapT = G.frame; }
      }
      const spd = 1.55 * this.def.speed, MV = this.def.moves;
      const mx = (s.right ? 1 : 0) - (s.left ? 1 : 0), my = (s.down ? 1 : 0) - (s.up ? 1 : 0);
      const jump = (vx) => {
        this.state = 'jump'; this.vz = this.def.giant ? 4.2 : 5.7; this.vx = vx; this.vy = my * spd * 0.5; this.usedAirAtk = false;
        this.setAnim('jump'); G.Audio.sfx('jump');
      };
      if (this.pivotT > 0) this.pivotT--;
      if (this.state !== 'guard' && this.guard < 100) this.guard = Math.min(100, this.guard + 0.45);
      this.tint = this.state === 'guard' ? 0.12 + 0.08 * Math.sin(G.frame * 0.3) : 0;
      switch (this.state) {
        case 'spawn':
          this.z -= 5; this.setAnim('entrance');
          if (this.z <= 0) {
            this.z = 0; this.state = 'arrive'; this.stateT = 27; this.setAnim('arrive');
            G.Rangers.fx(this.scene, this.def, 'warp_land', this.x, this.y, 0, 1, { front: 4, light: 2 });
            G.Audio.sfx('land');
          }
          break;
        case 'arrive':
          if (--this.stateT <= 0) { this.state = 'idle'; this.setAnim('idle'); }
          break;
        case 'morph':
          if (--this.stateT <= 0) { this.state = 'idle'; this.idleT = 0; this.teen = this.toTeen; this.setAnim(this.teen ? 'teen_idle' : 'idle'); }
          break;
        case 'idle': case 'walk': {
          if (this.teen) { // civilians only walk and run; any action button transforms
            const k = spd * (s.run ? 1.6 : 0.85);
            this.x += mx * k; this.y += my * k * 0.66;
            if (mx) this.facing = mx;
            this.state = mx || my ? 'walk' : 'idle';
            this.setAnim(mx || my ? 'teen_walk' : 'teen_idle');
            if (s.run && (mx || my) && G.frame % 2) this.animT++;
            if (p.morph || p.attack || p.special || p.jump) this.morph(false);
            break;
          }
          this.x += mx * spd; this.y += my * spd * 0.66 * (s.run ? 1.6 : 1);
          if (mx && mx !== this.facing) { this.facing = mx; this.pivotT = 6; this.grabHold = 0; }
          this.state = mx || my ? 'walk' : 'idle';
          this.idleT = this.state === 'idle' ? (this.idleT || 0) + 1 : 0;
          if (this.idleT > 420) { this.setAnim('taunt'); if (this.animT >= G.animLen(this.def, 'taunt') - 1) this.idleT = 0; }
          else this.setAnim(this.pivotT > 0 ? 'pivot' : this.state);
          // walking into an enemy grabs it
          this.grabHold = mx && mx === this.facing && this.grabTarget() ? (this.grabHold || 0) + 1 : 0;
          if (s.block && !p.special) { this.state = 'guard'; this.vx = 0; this.setAnim('guard'); G.Audio.sfx('guard'); break; }
          if (p.special) this.trySpecial();
          else if (p.morph) this.morph(true);
          else if (p.jump) jump(mx * spd * 1.05);
          else if (this.buffer > 0) {
            this.buffer = 0;
            const name = this.combo || (mx ? 'cmove' : 'c1');
            this.startAttack(name, MV[name]);
          } else if (dbl === 'up' || dbl === 'down') {
            this.state = 'flip'; this.stateT = 21; this.inv = Math.max(this.inv, 20); this.vx = -this.facing * 3; this.vy = dbl === 'up' ? -1 : 1;
            this.setAnim('flip'); G.Audio.sfx('jump');
          } else if (dbl || (s.run && mx)) { // run: double tap, or hold the run button
            this.state = 'run'; this.runBtn = s.run; this.facing = dbl ? (dbl === 'left' ? -1 : 1) : mx; this.setAnim('run');
            this.scene.particle('dust', this.x, this.y, 0, {});
          } else if (this.grabHold >= 6) {
            const e = this.grabTarget();
            this.grabbed = e; e.heldBy = this; e.state = 'held'; e.atk = null; e.vx = 0;
            this.state = 'grab'; this.grab = { t: 0, n: 0, punch: 0 }; this.grabHold = 0; this.setAnim('grab'); G.Audio.sfx('swing');
          }
          break;
        }
        case 'run':
          this.x += this.facing * spd * 1.95; this.y += my * spd * 0.6;
          this.setAnim('run');
          if (G.frame % 10 === 0) this.scene.particle('dust', this.x - this.facing * 8, this.y, 0, {});
          if (p.special) this.trySpecial();
          else if (p.jump) jump(this.facing * spd * 1.8);
          else if (this.buffer > 0) { this.buffer = 0; this.startAttack('runkick', MV.runkick); }
          else if (this.runBtn && !s.run && mx === this.facing) this.state = 'walk';
          else if (mx !== this.facing) { this.state = 'slide'; this.stateT = 10; this.vx = this.facing * spd * 1.6; this.setAnim('slide'); }
          break;
        case 'guard': // held: stands still, turns to face whoever comes; let go (or after the blockstun) to act again
          this.x += this.vx; this.vx *= 0.8;
          this.setAnim('guard');
          if (this.guardT > 0) { this.guardT--; break; }
          if (mx && mx !== this.facing) this.facing = mx;
          if (!s.block) { this.state = 'idle'; this.setAnim('idle'); }
          else if (p.jump) jump(0);
          else if (p.special) this.trySpecial();
          break;
        case 'slide':
          this.x += this.vx; this.vx *= 0.84;
          if (--this.stateT <= 0) { this.state = 'idle'; this.vx = 0; }
          break;
        case 'flip':
          this.x += this.vx; this.y += this.vy;
          if (--this.stateT <= 0) { this.state = 'idle'; this.vx = this.vy = 0; }
          break;
        case 'grab': case 'throw':
          this.updateGrab(d);
          break;
        case 'jump':
          this.physicsAir();
          this.setAnim(this.vz > -0.5 ? 'jump' : 'jumpfall');
          if (s.left) this.vx = Math.max(this.vx - 0.08, Math.min(this.vx, -spd * 1.1));
          if (s.right) this.vx = Math.min(this.vx + 0.08, Math.max(this.vx, spd * 1.1));
          if (this.z <= 0) { this.z = 0; this.vz = 0; this.land(); } else if (!this.usedAirAtk) {
            if (p.special) {
              if (this.meter >= 25) { this.meter -= 25; this.airMove('smash', { vz: 3.4, vx: this.facing * 0.8, vy: 0 }); } else G.Audio.sfx('back');
            } else if (p.attack) {
              if (mx) this.facing = mx;
              if (s.down) this.airMove('dive', { vx: this.facing * 4.4, vy: 0 }); else this.airMove('jslash');
            }
          }
          break;
        case 'attack': {
          const a = this.atk;
          // chain into next combo step once the active frame has started
          if (this.buffer > 0 && a.d.next && a.fi >= a.d.act && a.count > 0 && !a.d.air) {
            this.buffer = 0;
            const nx = a.d.next;
            this.atk = null;
            if (mx) this.facing = mx;
            this.startAttack(nx, MV[nx]);
            this.combo = null;
          }
          break;
        }
      }
      if (this.state !== 'spawn') this.updateCommon(enemies);
      if (this.state === 'fall') this.setAnim(this.bounced ? 'bounce' : 'fall');
      if (this.state !== 'spawn' && this.state !== 'out') {
        this.keepIn(this.def.giant ? 40 : 12);
      }
      if (this.def.giant && (this.state === 'walk' || this.state === 'run') && this.animT % 30 === 15) { this.scene.shake(1.5); G.Audio.sfx('bigstep'); } // heavy steps
      else if (!this.def.giant && !this.brain && this.team === 'hero' && this.z <= 0 && (this.state === 'run' ? this.animT % 14 === 7 : this.state === 'walk' && this.animT % 22 === 11)) G.Audio.sfx('step', { vol: this.state === 'run' ? 1 : 0.6 });
      this.updateAnim();
    }
    onAttackEnd(name) {
      const d = this.def.moves[name];
      if (d && d.next) { this.combo = d.next; this.comboT = 22; } else { this.combo = null; }
    }
    // one bar: flaming slash; two full bars: the super
    trySpecial() {
      if (this.meter < 50) { G.Audio.sfx('back'); return; }
      const name = this.meter >= 100 ? 'super' : 'desperation';
      this.meter -= name === 'super' ? 100 : 50;
      const d = this.def.moves[name];
      this.z = 0; this.vz = 0;
      this.startAttack(name, d);
      this.inv = d.f.reduce((s, f) => s + f[1], 0) + 4;
      this.scene.specialFlash(this, name === 'super');
      G.Audio.sfx(name === 'super' ? 'super' : 'special');
      if (d.sfx) setTimeout(() => G.Audio.sfx(d.sfx), 150);
    }
    onMoveEvent(ev) {
      if (ev !== 'blast' && ev !== 'flames') { G.Rangers.superEvent(this, ev); return; }
      const sc = this.scene, f = this.facing, fx = (n, dx, dy, o) => G.Rangers.fx(sc, this.def, n, this.x + dx, this.y + dy, 0, f, o);
      if (ev === 'blast') { sc.shake(5); G.Audio.sfx('boom'); fx('super_base', -26 * f, 2, { light: 3 }); }
      if (ev === 'flames') {
        sc.shake(9); G.Audio.sfx('boom'); G.Audio.sfx('fire');
        sc.flashT = 8; sc.flashC = this.def.glowColor;
        fx('super_hole', 0, 1, { front: -2 });
        for (const k of [-88, 88, 0]) { fx('super_flame', k, k ? -6 : -2, { light: k ? 2 : 4, front: -4 }); fx('super_base', k, 4, {}); }
        for (const e of sc.foes(this)) if (e.hittable() && Math.abs(e.x - this.x) < 135 && Math.abs(e.y - this.y) < 44) {
          sc.resolveHit(this, e, { dmg: 30, knock: true, kbx: 4.5, kbz: 5.5, sfx: 'hit2', hs: 2, zr: [20, 50], fxb: true });
        }
      }
    }
  }

  // ============ Enemy ============
  class Enemy extends Fighter {
    constructor(def, x, y) {
      super(def, x, y);
      const n = G.scene.strength();
      this.hp = this.maxHp = Math.round(def.hp * G.enemyHpMul(n, false) * (G.mod('tough') ? 1.5 : 1));
      this.cool = G.rndi(20, 60);
      this.mode = 'approach';
      this.target = null;
      this.retarget = 0;
      this.hasToken = false;
      this.wanderY = 0;
      this.poiseAcc = 0;
      this.hpShow = 0;
      this.entering = true;
      this.side = 1;
      this.knockAcc = 0;
      this.hw = def.hw || 10; this.hh = def.hh || 54; this.dr = def.dr || 0;
    }
    get team() { return 'enemy'; }
    // a boss in the middle of one of its strong moves (charge, special): it takes the damage and goes on
    unstoppable() { return this.def.kind === 'boss' && this.state === 'attack' && !!this.atk.d.armor; }
    // a boss thrown into the air is hit once more at most, it is not kept up there
    hittable() { return super.hittable() && !(this.def.kind === 'boss' && !this.def.giant && this.state === 'fall' && this.juggle >= 1); }
    superArmor(h) {
      if (this.unstoppable()) return true;
      if (!this.def.poise) return false;
      this.poiseAcc += h.dmg;
      if (this.poiseAcc >= this.def.poise * this.crowd()) { this.poiseAcc = 0; return false; }
      if (this.def.blocks && h.dir !== this.facing && (this.state === 'idle' || this.state === 'walk')) { this.state = 'block'; this.setAnim('block'); this.stateT = G.animLen(this.def, 'block'); this.vx = 0; }
      return true;
    }
    crowd() { return this.def.kind === 'boss' ? this.scene.strength() : 1; } // a boss against a whole squad takes that many more hits before it flinches or falls
    takeHit(h, att) {
      if (this.entering && this.x > this.scene.camX - 12 && this.x < this.scene.camX + G.W + 12) this.entering = false; // hit while coming in: it is in
      const behind = h.dir === this.facing;
      if (this.unstoppable() && this.hp - h.dmg > 0) h.knock = false;
      else if (this.def.heavy && this.hp - h.dmg > 0) { // only knocked down after enough accumulated damage
        this.knockAcc += h.dmg;
        if (this.knockAcc >= this.def.heavy * this.crowd()) { this.knockAcc = 0; h.knock = true; h.kbx = 2; h.kbz = 3; } else h.knock = false;
      }
      const res = super.takeHit(h, att);
      if (res === 'hurt') { if (behind) { this.facing = h.dir; this.setAnim('hurtback'); } this.animT = 0; }
      return res;
    }
    updateAnim() {
      if (this.state === 'fall') this.setAnim(this.bounced ? 'bounce' : 'fall');
      super.updateAnim();
    }
    // materialise on the spot
    startWarp() {
      if (this.def.cast && !this.def.cast.roles.warp) { this.state = 'spawn'; this.dropIn = true; this.z = this.y + 20; this.setAnim('jumpfall'); this.updateAnim(); return; } // no arrival drawn: jumps in from above
      this.state = 'spawn'; this.setAnim('warp'); this.stateT = G.animLen(this.def, 'warp'); this.updateAnim(); }
    onMoveEvent(ev) {
      const sc = this.scene;
      if (ev.startsWith('hold:')) this.carried = sc.spawnProjectile(ev.slice(5), this);
      if (ev === 'release' && this.carried) { this.carried.release(true); this.carried = null; G.Audio.sfx('swing'); }
      if (ev === 'flame' && this.rage) G.Enemies.fx(sc, this.def, 'fx_swing', this.x, this.y, 0, { face: this.facing, front: 2, light: 2 });
      if (ev === 'aoe') {
        for (const k of ['back', 'front']) G.Enemies.fx(sc, this.def, 'fx_aoe_' + k, this.x, this.y, 0, { tpf: 3, dy: 14, front: k === 'back' ? -6 : 6, light: 3 });
        sc.shake(7); G.Audio.sfx('boom'); G.Audio.sfx('fire');
      }
    }
    downTime() { return this.hp <= 0 ? 24 : 40; }
    die() {
      this.state = 'dying'; this.setAnim('death'); this.stateT = G.animLen(this.def, 'death'); this.dead = false;
      G.Audio.sfx('warp');
      this.releaseToken();
    }
    releaseToken() { if (this.hasToken) { this.hasToken = false; this.scene.tokens--; } }
    pickTarget() {
      const ps = this.scene.players.filter((p) => !p.out && p.state !== 'spawn');
      if (!ps.length) { this.target = null; return; }
      let best = null, bd = 1e9;
      for (const p of ps) {
        const attackers = this.scene.enemies.filter((e) => e.target === p && e !== this).length;
        const d = Math.abs(p.x - this.x) + Math.abs(p.y - this.y) * 2 + attackers * 40;
        if (d < bd) { bd = d; best = p; }
      }
      this.target = best;
    }
    update(players) {
      if (this.hitstop > 0) { this.hitstop--; return; }
      if (this.hpShow > 0) this.hpShow--;
      if (this.state === 'dying') {
        this.updateAnim();
        if (--this.stateT <= 0) this.remove = true;
        return;
      }
      if (this.state === 'spawn') {
        this.updateAnim();
        if (this.dropIn) {
          this.z = Math.max(0, this.z - 7);
          if (this.z > 0) return;
          this.dropIn = false; this.state = 'idle'; this.setAnim('idle'); G.Audio.sfx('land');
          for (let i = 0; i < 3; i++) this.scene.particle('dust', this.x + G.rnd(-12, 12), this.y, 0, {});
          if (this.def.kind === 'boss') { this.scene.shake(6); G.Audio.sfx('boom'); }
          return;
        }
        if (--this.stateT <= 0) { this.state = 'idle'; this.setAnim('idle'); }
        return;
      }
      if (this.state === 'hurt' || this.state === 'fall' || this.state === 'down' || this.state === 'getup' || this.state === 'held') this.releaseToken();
      if (this.state === 'held') { // position is driven by the player holding this enemy
        if (!this.heldBy || this.heldBy.grabbed !== this || this.heldBy.out) { this.heldBy = null; this.state = 'idle'; this.z = 0; }
        if (this.flash > 0) this.flash--;
        this.x = G.clamp(this.x, this.scene.camX + 14, this.scene.camX + G.W - 14); // (thrown over the shoulder at the edge)
        this.setAnim('hurt'); this.updateAnim();
        return;
      }
      if (this.thrownBy) { // thrown bodies knock down whoever they hit
        if (this.state !== 'fall') this.thrownBy = null;
        else for (const e of this.scene.enemies) {
          if (this.thrownHits.has(e) || !e.hittable() || Math.abs(e.x - this.x) > 20 + e.hw || Math.abs(e.y - this.y) > 14 || this.z > e.z + e.hh) continue;
          this.thrownHits.add(e);
          this.scene.resolveHit(this.thrownBy, e, { dmg: 10, knock: true, kbx: 3, kbz: 3.2, sfx: 'hit2', hs: 4, fxb: true }, false, { vx: this.vx, z: this.z + 24 });
        }
      }
      if (this.state === 'idle' || this.state === 'walk') this.think();
      if (this.def.kind === 'boss') { // it shines while nothing stops it; a charge lines up with its target first
        const u = this.unstoppable(), a = this.atk;
        this.tint = u ? 0.22 + 0.16 * Math.sin(G.frame * 0.5) : 0;
        if (u && a.d.dash && a.fi < a.d.act && this.target) { this.y = G.approach(this.y, this.target.y, 1); this.facing = this.target.x >= this.x ? 1 : -1; }
        if (u && a.d.dash && this.vx && G.frame % 4 === 0) this.scene.particle('dust', this.x - this.facing * this.hw, this.y, 0, {});
      }
      this.updateCommon(players);
      if (!this.entering) this.keepIn(this.hw > 14 ? this.hw * 1.4 : 14);
      if (this.entering && this.x > this.scene.camX + 30 && this.x < this.scene.camX + G.W - 30) this.entering = false;
      this.updateAnim();
    }
    onAttackEnd() {
      this.releaseToken();
      this.cool = G.rndi(26, 64) / (this.def.aggro + 0.3) * (this.scene.enemyCoolMul || 1);
    }
    think() {
      if (--this.retarget <= 0 || !this.target || this.target.out) { this.pickTarget(); this.retarget = 60; }
      const t = this.target;
      if (this.cool > 0) this.cool--;
      if (!t) { this.state = 'idle'; this.setAnim('idle'); return; }
      const def = this.def;
      const dx = t.x - this.x, dy = t.y - this.y, adx = Math.abs(dx);
      this.side = this.x < t.x ? -1 : 1;
      let goalX, goalY = t.y + this.wanderY;
      let spd = def.speed * (this.scene.enemySpeedMul || 1), run = false;
      if (def.ranged) {
        goalX = t.x + this.side * 130;
        goalY = t.y;
      } else if (this.hasToken || (this.cool <= 0 && this.scene.tokens < this.scene.maxTokens)) {
        if (!this.hasToken && this.cool <= 0) { this.hasToken = true; this.scene.tokens++; }
        goalX = t.x + this.side * def.range * 0.7;
        goalY = t.y;
      } else {
        goalX = t.x + this.side * (70 + (this.uid % 3) * 18);
        if (G.frame % 120 === this.uid % 120) this.wanderY = G.rnd(-20, 20);
      }
      const cam = this.scene.camX;
      goalX = G.clamp(goalX, cam + 28, cam + G.W - 28);
      goalY = Math.max(goalY, this.scene.floorTop(this.x) + 4);
      const gx = goalX - this.x, gy = goalY - this.y;
      let mx = Math.abs(gx) > 3 ? Math.sign(gx) : 0, my = Math.abs(gy) > 2 ? Math.sign(gy) : 0;
      if (def.anims.run && mx === Math.sign(dx) && (this.entering || adx > 170)) { run = true; spd *= 1.9; }
      this.x += mx * spd; this.y += my * spd * 0.6;
      this.facing = dx >= 0 ? 1 : -1;
      this.state = mx || my ? 'walk' : 'idle';
      this.setAnim(run ? 'run' : this.state === 'idle' && def.anims.wait && this.cool > 0 && adx > 60 ? 'wait' : this.state);
      // attack decision
      const aligned = Math.abs(dy) < (def.ranged ? 6 : 8);
      if (this.cool <= 0 && aligned && t.state !== 'down' && !this.entering) {
        const far = def.far;
        if (far && adx > far.min && adx < far.max && Math.random() < far.p && this.scene.tokens < this.scene.maxTokens + 1) {
          this.startAttack(far.move, G.ATTACKS[far.move]);
        } else if ((this.hasToken || def.ranged) && adx < def.range && adx > 4) {
          const name = G.pick(def.attacks);
          this.startAttack(name, G.ATTACKS[name]);
        }
      }
    }
    draw(ctx, camX) {
      super.draw(ctx, camX);
      if (this.hpShow > 0 && this.state !== 'dying' && this.def.kind !== 'boss') {
        const sx = Math.round(this.x - camX) - 12, sy = Math.round(this.y - this.z - this.hh - 10);
        ctx.fillStyle = '#120a1a'; ctx.fillRect(sx - 1, sy - 1, 26, 4);
        ctx.fillStyle = '#ff3050'; ctx.fillRect(sx, sy, Math.ceil(24 * this.hp / this.maxHp), 2);
      }
    }
  }

  // ============ Boss ============
  class Boss extends Enemy {
    constructor(def, x, y) {
      super(def, x, y);
      const n = G.scene.strength();
      this.hp = this.maxHp = Math.round(def.hp * G.enemyHpMul(n, true) * (G.mod('tough') ? 1.5 : 1));
      this.hw = 20; this.hh = 94; this.dr = 6;
      this.state = 'intro'; this.stateT = 0;
      this.z = 260;
      this.rage = false; this.summoned = 0;
      this.poiseAcc = 0; this.alone = 0;
      this.cool = 60;
      this.entering = false;
    }
    // too heavy to be thrown: he takes the damage with his feet on the ground and goes on attacking. Between his attacks he
    // flinches now and then, for a moment, never in a row
    superArmor(h) {
      this.poiseAcc += h.dmg;
      if (this.state === 'attack' || this.poiseAcc < 38 || G.frame < (this.steady || 0)) return true;
      this.poiseAcc = 0; this.steady = G.frame + 200;
      h.stun = Math.min(h.stun || 14, 14); h.kb = Math.min(h.kb || 1, 1);
      return false;
    }
    takeHit(h, a) {
      if (this.hp - h.dmg > 0) h.knock = false;
      return Fighter.prototype.takeHit.call(this, h, a);
    }
    downTime() { return this.hp <= 0 ? 10 : 50; }
    hittable() { return this.hp > 0 && this.state !== 'intro' && this.state !== 'dying' && this.state !== 'down' && this.state !== 'roar'; }
    die() {
      this.state = 'dying'; this.stateT = 150; this.scene.onBossDefeated(this);
    }
    update(players) {
      if (this.hitstop > 0) { this.hitstop--; return; }
      if (this.state === 'intro') {
        this.z = Math.max(0, this.z - 6);
        this.setAnim('drop'); this.updateAnim();
        if (this.z === 0) {
          this.pendingSummon = true; // his putties come with him
          this.state = 'roar'; this.stateT = 90; this.setAnim('roar'); this.updateAnim();
          this.scene.shake(8); G.Audio.sfx('boom'); G.Audio.sfx('roar');
          for (let i = 0; i < 20; i++) this.scene.particle('debris', this.x + G.rnd(-40, 40), this.y + G.rnd(-10, 10), 0, { vz: G.rnd(2, 5), vx: G.rnd(-2, 2), c: '#8a7a9a' });
          this.scene.bossTalk(G.TEXT.bossIntro, 200);
        }
        return;
      }
      if (this.state === 'roar') {
        this.setAnim('roar'); this.updateAnim();
        if (this.stateT % 20 === 0) this.scene.particle('ring', this.x, this.y - 70, 70, { r: 10, c: '#ffcc30', life: 16, grow: 4 });
        if (--this.stateT <= 0) { this.state = 'idle'; this.setAnim('idle'); if (this.pendingSummon) { this.pendingSummon = false; this.scene.summonMinions(); } }
        return;
      }
      if (this.state === 'dying') {
        this.setAnim('down'); this.updateAnim();
        if (this.stateT % 8 === 0) {
          this.scene.particle('boom', this.x + G.rnd(-40, 40), this.y + G.rnd(-6, 6), G.rnd(0, 50), {});
          G.Audio.sfx('boom'); this.scene.shake(3);
        }
        if (--this.stateT <= 0) { this.remove = true; this.scene.onBossGone(); }
        return;
      }
      // phase checks
      const frac = this.hp / this.maxHp;
      if (!this.rage && this.hp > 0 && frac < 0.5) {
        this.rage = true;
        this.scene.enemyCoolMul = 0.6;
        this.scene.bossTalk([G.TEXT.bossRage], 140);
        this.state = 'roar'; this.stateT = 70; G.Audio.sfx('roar'); this.atk = null;
        this.pendingSummon = true;
        return;
      }
      if (this.summoned === 0 && frac < 0.75 && (this.state === 'idle' || this.state === 'walk')) {
        this.summoned = 1; this.state = 'roar'; this.stateT = 60; this.pendingSummon = true; G.Audio.sfx('roar'); return;
      }
      if (this.summoned === 1 && frac < 0.3 && (this.state === 'idle' || this.state === 'walk')) {
        this.summoned = 2; this.state = 'roar'; this.stateT = 60; this.pendingSummon = true; G.Audio.sfx('roar'); return;
      }
      // never alone for long
      this.alone = this.scene.enemies.some((e) => e !== this && e.state !== 'dying') ? 0 : this.alone + 1;
      if (this.alone > 480 && (this.state === 'idle' || this.state === 'walk')) { this.alone = 0; this.state = 'roar'; this.stateT = 50; this.pendingSummon = true; G.Audio.sfx('roar'); return; }
      this.tint = this.rage ? 0.12 + 0.1 * Math.sin(G.frame * 0.2) : 0;
      if (this.state === 'attack' && this.atk.name === 'bkick' && this.atk.fi < this.atk.d.act) {
        // align during wind-up
        if (this.target) this.y = G.approach(this.y, this.target.y, 1.2);
        if (this.target) this.facing = this.target.x >= this.x ? 1 : -1;
      }
      if (this.state === 'attack' && this.atk.name === 'bkick' && this.vx) {
        const cam = this.scene.camX;
        if ((this.x < cam + 30 && this.vx < 0) || (this.x > cam + G.W - 30 && this.vx > 0)) { this.vx = 0; this.atk.fi = this.atk.d.actTo; this.atk.ft = 999; this.scene.shake(4); G.Audio.sfx('hit2'); }
        if (G.frame % 3 === 0) this.scene.particle('dust', this.x - this.facing * 20, this.y, 0, {});
      }
      if (this.state === 'idle' || this.state === 'walk') this.bossThink();
      if (this.hpShow > 0) this.hpShow--;
      this.updateCommon(players);
      this.keepIn(24);
      this.updateAnim();
    }
    bossThink() {
      if (--this.retarget <= 0 || !this.target || this.target.out) { this.pickTarget(); this.retarget = 90; }
      const t = this.target;
      if (this.cool > 0) this.cool -= this.rage ? 1.5 : 1;
      if (!t) { this.setAnim('idle'); return; }
      const dx = t.x - this.x, dy = t.y - this.y, adx = Math.abs(dx);
      this.facing = dx >= 0 ? 1 : -1;
      if (this.cool <= 0) {
        const r = Math.random();
        if (adx < 80 && Math.abs(dy) < 22) {
          const name = r < 0.4 ? 'bswing' : r < 0.65 ? 'bpunch' : r < 0.85 ? 'bfire' : 'bkick';
          this.startAttack(name, G.ATTACKS[name]);
          this.cool = this.rage ? 40 : 70;
          return;
        }
        if (r < 0.3) { this.startAttack('bkick', G.ATTACKS.bkick); this.cool = this.rage ? 60 : 100; G.Audio.sfx('roar'); return; }
        if (r < 0.6 && Math.abs(dy) < 16) { this.startAttack('bball', G.ATTACKS.bball); this.cool = this.rage ? 50 : 90; return; }
        this.cool = 20;
      }
      const spd = this.def.speed * (this.rage ? 1.35 : 1);
      const gx = t.x - this.side * 0 - (dx > 0 ? 55 : -55) - this.x, gy = t.y - this.y;
      const mx = Math.abs(gx) > 4 ? Math.sign(gx) : 0, my = Math.abs(gy) > 3 ? Math.sign(gy) : 0;
      this.x += mx * spd; this.y += my * spd * 0.6;
      this.state = mx || my ? 'walk' : 'idle';
      this.setAnim(this.state);
    }
    onAttackEnd() { this.vx = 0; }
  }

  // ============ Projectile ============
  // Sprite projectiles thrown by enemies. axe / fireball fly straight; bomb / pie are carried overhead first (opt.held)
  // and dropped where they are if the carrier gets hit.
  const SHOT = { axe: ['axe', 3], pie: ['flying_pie', 4], bomb: ['bomb', 6], fireball: ['fx_projectile_fireball', 3] };
  class Projectile {
    constructor(type, owner, x, y, z, vx, opt = {}) {
      Object.assign(this, { type, owner, x, y, z, vx, vy: opt.vy || 0, vz: 0, life: opt.life || 90, dmg: opt.dmg || 10, hits: {}, remove: false, t: 0, held: !!opt.held });
      this.team = owner.team; this.facing = owner.facing;
      this.opt = opt;
      const [name, tpf] = SHOT[type];
      this.fr = G.Enemies.cells(owner.def, name); this.tpf = tpf;
      if (this.held) this.follow();
    }
    cell() {
      if (this.type === 'bomb') return this.fr[this.fuse > 0 ? Math.min(this.fr.length - 1, 3 + Math.floor((1 - this.fuse / 46) * (this.fr.length - 3))) : Math.floor(this.t / 5) % 3]; // the fuse burns down on the floor
      return this.fr[Math.floor(this.t / this.tpf) % this.fr.length];
    }
    follow() {
      const o = this.owner;
      this.facing = o.facing; this.x = o.x + o.facing * 10; this.y = o.y; this.z = o.z + (this.type === 'bomb' ? 76 : 62);
    }
    release(thrown) {
      this.held = false;
      const t = this.owner.target, f = this.facing;
      if (this.type === 'pie') { this.vx = thrown ? f * 4 : 0; this.vz = thrown ? 0.4 : 0; this.dmg = 8; this.life = 120; this.opt = { hit: { kb: 1.6, stun: 22, sfx: 'hit', hs: 4 } }; return; }
      const T = 42, g = 0.26;
      if (thrown) {
        const tx = t ? G.clamp(t.x, this.x - 220, this.x + 220) : this.x + f * 120, ty = t ? t.y : this.y;
        this.vx = (tx - this.x) / T; this.vy = (ty - this.y) / T; this.vz = (12 - this.z) / T + g * T / 2;
        G.Enemies.fx(this.scene, this.owner.def, 'marker', tx, ty + 1, 2, { tpf: 24 });
      }
      this.g = g;
    }
    get scene() { return G.scene; }
    explode(scene) {
      this.remove = true;
      for (const k of [-14, 0, 14]) scene.particle('boom', this.x + k, this.y + (k ? 0 : 2), 14 + (k ? 0 : 10), {});
      scene.shake(5); G.Audio.sfx('boom');
      for (const t of scene.players) {
        if (t.inv > 0 || !t.hittable() || Math.abs(t.x - this.x) > 40 + t.hw || Math.abs(t.y - this.y) > 20 || t.z > 50) continue;
        this.vx = t.x >= this.x ? 1 : -1; // thrown away from the blast
        scene.resolveHit(this.owner, t, { dmg: 15, knock: true, kbx: 3.2, kbz: 4.6, sfx: 'hit2', hs: 5 }, false, this);
      }
    }
    update(scene) {
      this.t++;
      if (this.held) {
        const a = this.owner.atk;
        if (a && a.name === this.type && !this.owner.remove) { if (!this.owner.hitstop) this.follow(); return; }
        this.release(false);
      }
      this.x += this.vx; this.y += this.vy;
      if (this.type === 'bomb') {
        if (this.fuse) { if (--this.fuse <= 0) this.explode(scene); return; }
        this.z += this.vz; this.vz -= this.g;
        if (this.z <= 24 && this.vz < 0) { // resting height of the ball (its canvas centre)
          this.z = 24; this.vx = this.vy = 0; this.fuse = 46; G.Audio.sfx('land');
          scene.particle('dust', this.x, this.y, 0, {});
        }
        return;
      }
      if (this.type === 'pie') { this.z += this.vz; this.vz -= 0.04; }
      if (this.type === 'fireball' && this.t % 3 === 0) scene.particle('fire', this.x - Math.sign(this.vx) * 14, this.y, this.z + G.rnd(-8, 8), { vx: -this.vx * 0.1, vz: 0.5 });
      if (--this.life <= 0 || this.z < 2) return this.burst(scene);
      for (const t of scene.players) {
        if (t.dead || t.inv > 0 || !t.hittable()) continue;
        if (Math.abs(t.x - this.x) > t.hw + 8 || Math.abs(t.y - this.y) > 11 || this.z < t.z - 4 || this.z > t.z + t.hh) continue;
        scene.resolveHit(this.owner, t, Object.assign({}, this.opt.hit, { dmg: this.dmg }), false, this);
        this.burst(scene);
        break;
      }
      if (this.x < scene.camX - 160 || this.x > scene.camX + G.W + 160) this.remove = true;
    }
    burst(scene) {
      this.remove = true;
      if (this.type === 'fireball') G.Enemies.fx(scene, this.owner.def, 'fx_projectile_fireball_burst', this.x, this.y, this.z, { front: 3, light: 2 });
      if (this.type === 'pie') for (let i = 0; i < 10; i++) scene.particle('debris', this.x, this.y, this.z, { vx: G.rnd(-1.5, 1.5), vz: G.rnd(0, 2.5), c: G.pick(['#ffe8d8', '#e8b0a0', '#ffffff']) });
    }
    hittable() { return false; }
    draw(ctx, camX) {
      const f = this.cell();
      ctx.save(); ctx.translate(Math.round(this.x - camX), Math.round(this.y - this.z)); ctx.scale(this.facing, 1); ctx.drawImage(f.c, -Math.round(f.ox), -Math.round(f.oy)); ctx.restore();
    }
    drawShadow(ctx, camX) {
      if (this.held) return;
      ctx.fillStyle = 'rgba(20,8,30,0.3)';
      ctx.beginPath(); ctx.ellipse(Math.round(this.x - camX), Math.round(this.y), this.type === 'axe' ? 6 : 11, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  G.drawStar = (ctx, x, y, r, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x - r), Math.round(y), r * 2 + 1, 1);
    ctx.fillRect(Math.round(x), Math.round(y - r), 1, r * 2 + 1);
  };

  // ============ Items ============
  const ITEM_ART = {
    food: G.pixelArt(['..wwww..', '.wRRRRw.', '.RRRRRR.', '.RyyyyR.', '.RyRRyR.', '.RyyyyR.', '.RRRRRR.', '.rRRRRr.', '..rrrr..'], { w: '#ffffff', R: '#ff4060', r: '#a02040', y: '#ffe070' }),
    core: G.pixelArt(['...cc...', '..cCCc..', '.cCwwCc.', 'cCwwCCCc', '.cCCCCc.', '..cCCc..', '...cc...'], { c: '#2a60e0', C: '#6ad0ff', w: '#ffffff' }),
    coin: G.pixelArt(['..yyyy..', '.yYYYYy.', 'yYYwYYYy', 'yYwYYYYy', 'yYYYYYYy', '.yYYYYy.', '..yyyy..'], { y: '#c88a10', Y: '#ffd040', w: '#fff6c0' }),
  };
  class Item {
    constructor(type, x, y) { Object.assign(this, { type, x, y, z: 10, vz: 3, t: 0, remove: false, uid: UID++ }); }
    update(scene) {
      this.t++;
      if (this.z > 0 || this.vz > 0) { this.z += this.vz; this.vz -= 0.3; if (this.z <= 0) { this.z = 0; this.vz = this.vz < -1.5 ? -this.vz * 0.4 : 0; } }
      for (const p of scene.players) {
        if (p.out || p.state === 'spawn' || p.state === 'down' || p.state === 'fall') continue;
        if (Math.abs(p.x - this.x) < 14 && Math.abs(p.y - this.y) < 9 && p.z < 12) {
          this.remove = true;
          if (this.type === 'food') { p.hp = Math.min(p.maxHp, p.hp + 40); scene.popText('+VIDA', this.x, this.y - 30, '#80ff80'); G.Audio.sfx('pickup'); }
          if (this.type === 'core') { p.gainMeter(60); scene.popText('+ENERGIA', this.x, this.y - 30, '#6ad0ff'); G.Audio.sfx('power'); }
          if (this.type === 'coin') { p.addScore(1000); scene.popText('1000', this.x, this.y - 30, '#ffd040'); G.Audio.sfx('coin'); }
          break;
        }
      }
    }
    drawShadow(ctx, camX) {
      ctx.fillStyle = 'rgba(20,8,30,0.3)';
      ctx.beginPath(); ctx.ellipse(Math.round(this.x - camX), Math.round(this.y), 6, 2, 0, 0, Math.PI * 2); ctx.fill();
    }
    draw(ctx, camX) {
      const img = ITEM_ART[this.type];
      const bob = this.z === 0 ? Math.round(Math.sin(this.t * 0.12) * 1.5) - 2 : 0;
      ctx.drawImage(img, Math.round(this.x - camX - img.width / 2), Math.round(this.y - this.z - img.height + bob));
      if ((this.t >> 3) % 6 === 0) G.drawStar(ctx, this.x - camX + 3, this.y - this.z - img.height + bob + 2, 2, '#ffffff');
    }
  }

  // ============ Props (breakables) ============
  const PROP_ART = {
    crate: G.pixelArt([
      'kkkkkkkkkkkkkkkk', 'kOOOOOOOOOOOOOOk', 'kOoooooooooooOOk', 'kOokOOOOOOOOkoOk', 'kOoOkOOOOOOkOoOk', 'kOoOOkOOOOkOOoOk', 'kOoOOOkOOkOOOoOk', 'kOoOOOOkkOOOOoOk',
      'kOoOOOOkkOOOOoOk', 'kOoOOOkOOkOOOoOk', 'kOoOOkOOOOkOOoOk', 'kOoOkOOOOOOkOoOk', 'kOokOOOOOOOOkoOk', 'kOoooooooooooOOk', 'kOOOOOOOOOOOOOOk', 'kkkkkkkkkkkkkkkk'],
      { k: '#4a2a18', O: '#c88a4a', o: '#8a5a2a' }, 2),
    barrel: G.pixelArt([
      '..kkkkkkkk..', '.kRRRRRRRRk.', 'kRrRRRRRRrRk', 'kssssssssssk', 'kRrRRwwRRrRk', 'kRrRwRRwRrRk', 'kRrRRwwRRrRk', 'kRrRRRRRRrRk', 'kssssssssssk', 'kRrRRRRRRrRk', '.kRRRRRRRRk.', '..kkkkkkkk..'],
      { k: '#2a1018', R: '#d04040', r: '#902030', s: '#b8bed0', w: '#ffe070' }, 2),
  };
  class Prop {
    constructor(type, x, y, drop) {
      Object.assign(this, { type, x, y, z: 0, drop, hp: 14, flash: 0, remove: false, uid: UID++, hw: 14, hh: 30, dr: 4, inv: 0, shk: 0 });
    }
    get team() { return 'prop'; }
    hittable() { return true; }
    takeHit(h) {
      this.hp -= h.dmg; this.flash = 6; this.shk = 8;
      G.Audio.sfx('hit');
      if (this.hp <= 0) {
        this.remove = true;
        G.Audio.sfx('break');
        for (let i = 0; i < 12; i++) G.scene.particle('debris', this.x + G.rnd(-10, 10), this.y, G.rnd(4, 24), { vz: G.rnd(1, 4), vx: G.rnd(-2, 2), c: this.type === 'crate' ? G.pick(['#c88a4a', '#8a5a2a']) : G.pick(['#d04040', '#b8bed0']) });
        if (this.drop) G.scene.items.push(new Item(this.drop, this.x, this.y));
      }
      return 'hurt';
    }
    update() { if (this.flash > 0) this.flash--; if (this.shk > 0) this.shk--; }
    drawShadow(ctx, camX) {
      ctx.fillStyle = 'rgba(20,8,30,0.35)';
      ctx.beginPath(); ctx.ellipse(Math.round(this.x - camX), Math.round(this.y), 16, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
    draw(ctx, camX) {
      const img = PROP_ART[this.type];
      const j = this.shk ? (this.shk % 2 ? 1 : -1) : 0;
      ctx.drawImage(img, Math.round(this.x - camX - img.width / 2 + j), Math.round(this.y - img.height + 2));
      if (this.flash > 3) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(img, Math.round(this.x - camX - img.width / 2 + j), Math.round(this.y - img.height + 2)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    }
  }

  // ============ Particles ============
  class Particle {
    constructor(type, x, y, z, o) {
      Object.assign(this, { type, x, y, z, vx: 0, vy: 0, vz: 0, life: 20, t: 0, c: '#fff', r: 4, grow: 0, remove: false }, o);
      this.max = this.life;
      if (type === 'spark') { this.life = this.max = 12; }
      if (type === 'dust') { this.life = this.max = 18; this.vx = G.rnd(-0.6, 0.6); this.vz = 0.3; }
      if (type === 'fire') { this.life = this.max = 24; }
      if (type === 'zap') { this.life = this.max = 8; }
      if (type === 'boom') { this.life = this.max = 26; }
      if (type === 'debris') { this.life = this.max = 50; }
      if (type === 'text') { this.life = this.max = 50; this.vz = 0.6; }
    }
    update() {
      this.t++;
      this.x += this.vx; this.y += this.vy; this.z += this.vz;
      if (this.type === 'debris' || this.type === 'pixel' || this.type === 'drop') {
        this.vz -= 0.25;
        if (this.z < 0) { this.z = 0; this.vz *= -0.4; this.vx *= 0.6; }
      }
      if (this.type === 'text') this.vz *= 0.95;
      if (this.type === 'ring') this.r += this.grow;
      if (this.tick) this.tick(this);
      if (--this.life <= 0) { this.remove = true; if (this.done) this.done(); }
    }
    // sprite-sheet effect: frame to show now
    cell() { const i = Math.floor(this.t / this.tpf), n = this.fr.length; return this.fr[this.loop ? i % n : Math.min(n - 1, i)]; }
    draw(ctx, camX) {
      const sx = Math.round(this.x - camX), sy = Math.round(this.y - this.z), k = this.life / this.max;
      switch (this.type) {
        case 'anim': {
          const f = this.cell();
          ctx.save(); ctx.translate(sx, sy); ctx.scale(this.face, 1); ctx.drawImage(f.c, Math.round(-f.ox - this.ax), Math.round(-f.oy - this.ay)); ctx.restore();
          break;
        }
        case 'spark': {
          const r = Math.round(4 + (1 - k) * 12);
          ctx.fillStyle = k > 0.5 ? '#ffffff' : this.c;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + this.r;
            const L = i % 2 ? r * 0.6 : r;
            for (let j = Math.round(L * 0.4); j < L; j++) ctx.fillRect(sx + Math.round(Math.cos(a) * j), sy + Math.round(Math.sin(a) * j), 2, 2);
          }
          if (k > 0.6) { ctx.fillStyle = '#fff'; ctx.fillRect(sx - 4, sy - 4, 8, 8); ctx.fillStyle = this.c; ctx.fillRect(sx - 2, sy - 2, 4, 4); }
          break;
        }
        case 'dust':
          ctx.fillStyle = `rgba(230,210,230,${k * 0.7})`;
          ctx.fillRect(sx - 3 - (1 - k) * 6, sy - 3 - (1 - k) * 4, 6 + (1 - k) * 8, 4 + (1 - k) * 3);
          break;
        case 'fire': {
          const c = k > 0.7 ? '#fff3a0' : k > 0.4 ? '#ffb020' : '#e2283c';
          ctx.fillStyle = c; const s = Math.max(1, Math.round(5 * k));
          ctx.fillRect(sx - s, sy - s, s * 2, s * 2);
          break;
        }
        case 'zap':
          ctx.fillStyle = k > 0.5 ? '#ffffff' : '#fff27a';
          { let px = sx, py = sy - 12; for (let i = 0; i < 6; i++) { const nx = px + G.rndi(-3, 3), ny = py + 4; ctx.fillRect(Math.min(px, nx), py, Math.abs(nx - px) + 1, 1); ctx.fillRect(nx, py, 1, 4); px = nx; py = ny; } }
          break;
        case 'boom': {
          const r = Math.round(6 + (1 - k) * 22);
          ctx.fillStyle = k > 0.6 ? '#ffffff' : k > 0.35 ? '#ffd040' : '#ff5030';
          ctx.beginPath(); ctx.arc(sx, sy, r * (k > 0.3 ? 1 : k * 3), 0, Math.PI * 2); ctx.fill();
          if (k < 0.6) { ctx.fillStyle = '#5a2a3a'; ctx.beginPath(); ctx.arc(sx + 3, sy - 3, r * 0.6, 0, Math.PI * 2); ctx.fill(); }
          break;
        }
        case 'ring':
          ctx.strokeStyle = this.c; ctx.globalAlpha = k; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(sx, sy, this.r, this.r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1; ctx.lineWidth = 1;
          break;
        case 'debris': case 'pixel': case 'drop':
          ctx.fillStyle = this.c; ctx.fillRect(sx, sy, 2, 2);
          break;
        case 'text':
          G.text(ctx, this.text, sx, sy, { c: this.c, a: 'c', ol: '#120a1a', s: this.s || 1 });
          break;
      }
    }
  }

  G.ITEM_ART = ITEM_ART; G.PROP_ART = PROP_ART;
  G.Fighter = Fighter; G.Player = Player; G.Enemy = Enemy; G.Boss = Boss;
  G.Projectile = Projectile; G.Item = Item; G.Prop = Prop; G.Particle = Particle;
})();
