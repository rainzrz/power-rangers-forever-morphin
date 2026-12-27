'use strict';
// Main gameplay scene
(function () {
  const PCOL = ['#ff4060', '#40a0ff', '#ffd040', '#ff60c0', '#c0c0d0', '#40e070'];

  const WAVES = [
    { at: 0, groups: [['PUNK', 'PUNK'], ['PUNK', 'AXE', 'PUNK']] },
    { at: 560, groups: [['PUNK', 'BLADE', 'AXE'], ['FIST', 'PUNK']] },
    { at: 1100, groups: [['BOMB', 'PUNK', 'BLADE'], ['CLOWN', 'CLOWN', 'AXE']] },
    { at: 1700, groups: [['BLADE', 'AXE', 'CLOWN', 'BOMB'], ['MEGA', 'PUNK']] },
    { at: 2280, groups: [['CLOWN', 'BLADE', 'BOMB', 'PUNK'], ['FIST', 'FIST', 'AXE'], ['MEGA', 'CLOWN', 'BLADE']] },
    { at: 3120, boss: true },
  ];
  const STAGE_BGM = ['stage1', 'stage1', 'stage2', 'stage3', 'stage4']; // music of each wave, up to the boss
  const PROPS = [
    ['crate', 430, 214, 'food'], ['barrel', 700, 244, 'coin'], ['crate', 990, 200, 'core'], ['barrel', 1240, 230, 'food'],
    ['crate', 1500, 250, 'coin'], ['barrel', 1880, 206, 'core'], ['crate', 2080, 236, 'food'], ['barrel', 2400, 214, 'coin'],
    ['crate', 2760, 200, 'core'], ['crate', 2980, 250, 'food'], ['barrel', 3500, 200, 'food'], ['crate', 3540, 248, 'core'],
  ];

  const PX = 129, PY0 = 112, PSTEP = 20;
  // the inventory only in the story (not with a zord): the rangers there carry their save (inventory.js)
  const pauseList = (sc) => (G.Hero.on() && sc.players.some((p) => p.def.save) ? ['CONTINUAR', 'INVENTARIO', 'OPCOES', 'GOLPES', 'SAIR'] : ['CONTINUAR', 'OPCOES', 'GOLPES', 'SAIR']);
  // more rangers, more enemies: each group is multiplied by the number of rangers (bots count as rangers), and each enemy
  // gets HP_PER_RANGER more of its life per extra ranger (0.5: 2 rangers = x1.5, 4 = x2.5; 1 would make 2 rangers = x2).
  // The boss has x1 its life per ranger. Only so many are on the floor at once; the rest wait their turn off screen.
  const HP_PER_RANGER = 0.5, BOSS_HP_PER_RANGER = 1;
  G.enemyHpMul = (n, boss) => 1 + (boss ? BOSS_HP_PER_RANGER : HP_PER_RANGER) * Math.max(0, n - 1);
  // versus: the arena (a still camera), the colours of the two teams, rounds to win
  const VS = { camX: 1100, wins: 2, colors: ['#40a0ff', '#ff4060'], names: ['TIME AZUL', 'TIME VERMELHO'] };
  G.VS = VS;

  // the light a particle gives: [radius, colour, frames]
  const LIGHT_OF = { spark: [46, '#fff0c0', 7], ring: [70, '#ffe080', 12], boom: [130, '#ffa040', 22], fire: [44, '#ff7020', 8], zap: [54, '#80c0ff', 7] };
  const S = {
    enter(sel) {
      G.Stage.build();
      this.t = 0;
      this.versus = !!(sel && sel.versus);
      this.sandbox = (sel && sel.sandbox) || null; this.flat = null; this.npcs = []; this.themeOn = false;
      this.players = []; this.enemies = []; this.projectiles = []; this.items = []; this.particles = []; this.lights = [];
      this.props = PROPS.map((p) => new G.Prop(p[0], p[1], p[2], p[3]));
      this.camX = 0; this.locked = false; this.waveI = 0; this.groupI = 0; this.waveActive = false;
      this.tokens = 0; this.maxTokens = 2;
      this.shakeT = 0; this.flashT = 0; this.flashC = '#fff'; this.slowmo = 0;
      // story phase (story.js): 0 is the game's own street; the others come loaded in sel.prep
      this.chapter = (sel && sel.chapter) || 0; this.prep = (sel && sel.prep) || null; this.waves = this.prep ? this.prep.waves : WAVES;
      if (this.prep) { this.flat = this.prep.flat; this.props = this.prep.props.map((p) => new G.Prop(p[0], p[1], Math.max(p[2], this.floorTop(p[1]) + 10), p[3])); }
      // the atmosphere of the phase (ambience.js) and its people
      this.amb = this.prep && this.prep.flat && G.Ambience ? G.Ambience.make(this.prep.amb || {}) : null; // every picture stage gets the core look (ambience.js)
      if (this.amb) this.amb.top = this.flat.top;
      if (this.prep && this.prep.npcs) this.npcs = this.prep.npcs.map(([d, x], i) => new G.Cast.Npc(d, x, this.floorTop(x) + 6 + ((i * 41) % 26)));
      this.banner = { title: 'FASE ' + (this.chapter + 1), sub: G.CHAPTERS[this.chapter].name, t: 0, dur: 150 };
      this.bossDying = false; this.nextPrep = null;
      this.zordBack = (sel && sel.zord) || null; // a zord battle: the rangers who were on the ground, to go on with afterwards
      if (this.zordBack) this.banner = { title: 'BATALHA DE ZORDS!', sub: this.prep.boss.name, t: 0, dur: 150 };
      this.cutIn = null; this.talk = null; this.intro = null;
      this.state = 'play';
      this.paused = false; this.pauseSel = 0; this.settingsOpen = false; this.movesOpen = false; this.invOpen = false;
      this.bossActive = false; this.boss = null; this.bossDone = false;
      this.spawnQueue = [];
      this.cont = 0; this.clearT = 0; this.goT = 0; this.goShown = false;
      this.enemyCoolMul = 1; this.enemySpeedMul = 1;
      const jw = (this.chapter === +(new URLSearchParams(location.search).get("chapter") || 0) && !this.zordBack && +new URLSearchParams(location.search).get("wave")) || 0; // test hook: only the phase it was asked for
      if (jw && this.waves[jw]) { this.waveI = jw; this.camX = Math.max(0, this.waves[jw].at - 40); this.props = this.props.filter((p) => p.x > this.camX); }
      if (this.versus) { // one still screen, nothing to break, no waves: the rangers against each other
        this.camX = VS.camX; this.locked = true; this.props = []; this.waveI = this.waves.length;
        this.round = 1; this.wins = [0, 0]; this.roundT = 0; this.winner = -1;
        this.banner = { title: 'ROUND 1', sub: 'LUTEM!', t: 0, dur: 120 };
      }
      for (const s of sel) { // beam in; slots nobody took (or whose player left the LAN room) are played by bots
        const bot = s.bot || !!(s.dev && s.dev.gone), p = this.addPlayer(s.slot, bot ? G.Bot.dev(s.slot) : s.dev, s.hero);
        if (bot) p.brain = G.Bot.brain();
        if (s.carry) { p.lives = s.carry.lives; p.score = s.carry.score; p.meter = s.carry.meter; } // from the last phase
        if (this.versus) { p.side = s.side; p.lives = 1; }
        p.respawn(); p.inv = 60;
      }
      if (this.sandbox) G.Sandbox.setup(this, this.sandbox);
      else if (!this.versus && G.Save.active()) { const sv = G.Save.active(); sv.chapter = this.chapter; sv.stage = G.CHAPTERS[this.chapter].name; G.Save.store(); }
      G.lastSquad = this.players;
      this.humanTookDamage = false;
      if (this.humans().length > 0 && G.Achievements) G.Achievements.add('morphs', 1);
      this.updateTokens();
      if (this.versus) G.Audio.play('boss', { fade: 1 });
      // the opening (intro.js): the team walks in, morphs, and the theme of its season starts. &intro=0 (test hook): straight in
      else if (!this.sandbox && !this.zordBack && !jw && this.players.length && new URLSearchParams(location.search).get('intro') !== '0') G.Intro.start(this);
      else this.playStageMusic();
      ['boss', 'victory', 'gameover'].forEach(G.Audio.preload);
      if (!this.intro) G.Audio.sfx('morph');
      G.Audio.ambience(G.Audio.placeSounds(this));
    },
    playStageMusic() {
      if (this.playTheme()) return;
      const i = Math.min(this.waveI, STAGE_BGM.length - 1);
      G.Audio.play(STAGE_BGM[i], { fade: 1.5 });
      if (STAGE_BGM[i + 1]) G.Audio.preload(STAGE_BGM[i + 1]);
    },
    // the soundtrack of the phases: the themes dropped in art/Soundtracks/Temas, one after the other in a shuffled order
    // (each phase starts with the theme of the season most rangers of the team are from: intro.js); boss and zord battles keep the battle music
    playTheme(next) {
      const T = G.THEMES || [];
      if (!T.length || this.versus || this.sandbox || this.zordBack) return false;
      if (!next && this.themeOn && (G.Audio.songName || '').startsWith('theme:') && G.Audio.isPlaying()) return true; // goes on through the waves
      if (!G.themeOrder || G.themeOrder.length !== T.length) {
        G.themeOrder = T.slice().sort(() => Math.random() - 0.5);
        G.themeI = 0;
      }
      const own = !this.themeOn && G.Intro.theme(this.players);
      if (own) { this.themeOn = true; G.Audio.theme(own, { fade: 1 }); return true; }
      if (!this.themeOn) { // no theme of theirs there: one that fits the world of the phase
        const turtles = (f) => /tmnt|turtle|tartaruga/i.test(f), tmnt = !!(this.prep && this.chapter > 0);
        const classic = !this.chapter && G.themeOrder.findIndex((f, i) => i >= G.themeI && /mighty morphin\.\w+$/i.test(f)); // phase 1 opens with the classic theme
        const k = classic > 0 || classic === 0 ? classic : G.themeOrder.findIndex((f, i) => i >= G.themeI && turtles(f) === tmnt);
        if (k > G.themeI) { const [f] = G.themeOrder.splice(k, 1); G.themeOrder.splice(G.themeI, 0, f); }
      }
      const f = G.themeOrder[G.themeI % G.themeOrder.length];
      G.themeI = (G.themeI + 1) % G.themeOrder.length;
      this.themeOn = true;
      G.Audio.theme(f, { fade: 1.5 });
      return true;
    },
    addPlayer(slot, dev, hero) {
      hero = this.versus || this.sandbox || this.zordBack ? hero.worn || hero : G.Hero.loadout(hero);
      if (hero.weapon) G.Forge3D.warm(hero.worn || hero, hero.weapon.tier); // ready for the special
      const n = this.players.length;
      const p = new G.Player(slot, dev, hero, this.camX + 50 + (slot % 3) * 26, 200 + (slot % 3) * 18 + Math.floor(slot / 3) * 8);
      if (this.t > 0) { p.respawn(); p.lives = 3; }
      this.players.push(p);
      this.updateTokens();
      return p;
    },
    // where the floor starts at this x (picture stages have walls and desks that come down into it: cast.js)
    floorTop(x) { return this.flat && this.flat.top ? this.flat.top(x) : G.FLOOR_TOP; },
    // how many rangers the enemies are scaled for (bots too: they fight like anybody else)
    strength() { return Math.max(1, this.players.filter((p) => !p.out).length); },
    humans() { return this.players.filter((p) => !p.brain); },
    // who a ranger can hit: the enemies, or in versus the rangers of the other team
    foes(p) { return this.versus ? this.players.filter((q) => q.side !== p.side && !q.out) : this.enemies; },
    // versus: where each one beams in, its team on its own side of the arena
    spawnX(p) {
      const mates = this.players.filter((q) => q.side === p.side), k = mates.indexOf(p);
      return this.camX + (p.side ? G.W - 70 - k * 34 : 70 + k * 34);
    },
    updateTokens() {
      const n = Math.round(this.strength());
      this.maxTokens = (1 + n) * (G.mod('swarm') ? 3 : 1);
      this.enemySpeedMul = 1;
    },
    canJoin() { return !this.versus && (this.players.length < 6 || this.players.some((p) => p.brain)) && G.Input.devices.some((d) => d.connected && !this.players.some((p) => p.dev === d)); },
    // ---------- helpers used by entities ----------
    particle(type, x, y, z, o) {
      if (this.particles.length < 400) this.particles.push(new G.Particle(type, x, y, z, o || {}));
      // hits, explosions, fire and sparks light up the place for a moment (picture stages: ambience.js draws them)
      const L = LIGHT_OF[type];
      if (L && this.flat && !(type === 'fire' && G.frame % 3)) this.flash(x, y, z, L[0], (o && (o.lc || o.c)) || L[1], L[2]);
      else if (type === 'anim' && o && o.lc && this.flat) this.flash(x, y, z, 70 + (o.li || 1) * 20, o.lc, 16);
    },
    flash(x, y, z, r, c, life) {
      const near = this.lights.find((l) => Math.abs(l.x - x) < 24 && Math.abs(l.y - y) < 16 && l.c === c);
      if (near) { near.life = near.max = Math.max(near.life, life); near.r = Math.min(160, Math.max(near.r, r) + 6); return; }
      if (this.lights.length < 24) this.lights.push({ x, y, z: z || 0, r, c, life, max: life });
    },
    popText(text, x, y, c, s) { this.particles.push(new G.Particle('text', x, y, 0, { text, c, s, z: 0 })); },
    shake(n) { this.shakeT = Math.max(this.shakeT, n); },
    specialFlash(p, sup) {
      this.flashT = 8; this.flashC = p.def.glowColor;
      this.cutIn = { p, t: 0, dur: sup ? 56 : 40, sup };
      if (sup && !p.brain && G.Achievements) G.Achievements.add('supers', 1);
      for (const e of this.foes(p)) if (e.state !== 'dying') e.hitstop = Math.max(e.hitstop, 10);
    },
    bossTalk(lines, dur) { this.talk = { lines, t: 0, dur }; },
    spawnProjectile(type, o) {
      const f = o.facing, add = (...a) => { const p = new G.Projectile(...a); this.projectiles.push(p); return p; };
      if (type === 'axe') add('axe', o, o.x + f * 30, o.y, 40, f * 3.6, { dmg: 9, life: 130, hit: { kb: 1.8, stun: 20, sfx: 'slash', hs: 4 } });
      else if (type === 'fireball') {
        const n = o.rage ? 1 : 0; // three of them when enraged
        for (let i = -n; i <= n; i++) add('fireball', o, o.x + f * 62, o.y + i * 4, 48, f * 3.8, { dmg: 13, vy: i * 0.55, life: 130, hit: { knock: true, kbx: 3, kbz: 3.4, sfx: 'fire', hs: 6 } });
      } else return add(type, o, o.x, o.y, o.z, 0, { held: true }); // bomb, pie: carried overhead until released
    },
    resolveHit(att, t, d, last, proj) {
      const sp = att.def.spMul && att.atk && (att.atk.name === 'super' || att.atk.name === 'desperation') ? att.def.spMul : 1;
      const pw = (att.def.power || 1) * sp;
      const dmg = Math.max(1, Math.round(d.dmg * pw * ((t.def && t.def.tough) || 1)));
      const dir = proj ? Math.sign(proj.vx) || 1 : Math.sign(t.x - att.x) || att.facing;
      const h = { dmg, dir, knock: !!(d.knock || last), kbx: d.kbx, kbz: d.kbz, kb: d.kb, stun: d.stun, unblockable: d.unblockable };
      const wasAlive = t.hp > 0;
      const res = t.takeHit(h, att);
      const hs = d.hs || 4;
      if (res === 'block' || res === 'guardbreak') { // a ranger blocked it: a shield flash in front of them, no combo for the attacker
        const fx = t.x - dir * 10, fz = t.z + 34;
        this.particle('ring', fx, t.y + 1, fz, { r: 4, c: t.def.glowColor, life: 12, grow: 2.2 });
        for (let i = 0; i < 4; i++) this.particle('spark', fx, t.y + 1, fz + G.rnd(-10, 10), { c: '#ffffff', r: Math.random() });
        if (!proj) att.hitstop = 5;
        t.hitstop = 4;
        if (res === 'guardbreak') { G.Audio.sfx('guardbreak'); this.popText('QUEBROU!', t.x, t.y - 64, '#ff8a40'); this.shake(3); } else G.Audio.sfx('block');
        G.Input.rumble(t.dev, 0.2, 50);
        return;
      }
      if (!proj) att.hitstop = hs;
      if (t.team === 'enemy' && t.def.kind === 'boss') { if (G.frame >= (t.freeze || 0)) { t.hitstop = Math.min(hs, 6); t.freeze = G.frame + 30; } } // a whole squad hitting does not keep a boss frozen
      else if (t.team !== 'prop') t.hitstop = hs;
      const hz = t.team === 'prop' ? 16 : (proj ? proj.z : att.z + (d.zr ? (d.zr[0] + d.zr[1]) / 2 : 30));
      if (att.def.ranger) G.Rangers.hitFx(this, att.def, d, t.x - dir * 6, t.y + 1, G.clamp(hz, t.z + 8, t.z + t.hh - 6), dir);
      else this.particle('spark', t.x - dir * 4, t.y + 1, G.clamp(hz, t.z + 6, t.z + t.hh - 4), { c: att.def.glowColor || att.def.colors.glow, r: Math.random() });
      if (res === 'armor') this.particle('ring', t.x, t.y, t.z + 30, { r: 6, c: '#ffffff', life: 10, grow: 2 });
      G.Audio.sfx(d.sfx || 'hit', { pan: (t.x - this.camX - G.W / 2) / G.W });
      if (d.shake) this.shake(d.shake);
      if (att.team === 'hero') {
        att.addScore(dmg * 10);
        att.gainMeter(2 + dmg * 0.35);
        att.hitCount++; att.hitCountT = 80;
        if (!att.brain && t.team === 'enemy' && G.Achievements) {
          att.noHitStreak = (att.noHitStreak || 0) + 1;
          G.Achievements.setMax('maxStreak', att.noHitStreak);
        }
        G.Input.rumble(att.dev, 0.25, 60);
      }
      if (t.team === 'hero' && this.versus && wasAlive && t.hp <= 0) {
        att.addScore && att.addScore(2000); this.popText('K.O.!', t.x, t.y - 64, '#fff27a'); G.Audio.sfx('ko'); this.shake(5);
      }
      if (t.team === 'hero') {
        t.gainMeter(dmg * 0.3);
        if (!t.brain) { t.noHitStreak = 0; this.humanTookDamage = true; }
        G.Input.rumble(t.dev, 0.7, 160);
        G.Audio.sfx('hurt');
      }
      if (t.team === 'enemy') {
        t.hpShow = 100;
        if (wasAlive && t.hp <= 0) {
          if (att.team === 'hero') { att.addScore(t.def.score); this.popText(String(t.def.score), t.x, t.y - 60, '#fff27a'); }
          if (t instanceof G.Boss) {
            if (G.Achievements) G.Achievements.add('bosses', 1);
            this.slowmo = 90; this.flashT = 14; this.flashC = '#ffffff'; G.Audio.stop(); G.Audio.sfx('bossko');
          } else {
            if (att.team === 'hero' && G.Achievements) G.Achievements.add('enemies', 1);
            G.Audio.sfx('ko');
          }
        }
      }
    },
    spawnEnemy(type, how) {
      const def = typeof type === 'string' ? G.ENEMIES[type] : type; // the sandbox passes defs of the cast
      let x;
      const row = () => G.rnd(this.floorTop(x) + 10, G.FLOOR_BOT - 6);
      if (how === 'warp') {
        x = this.camX + G.rnd(60, G.W - 60);
        const e = new G.Enemy(def, x, row());
        e.entering = false; e.cool = 70; e.startWarp();
        this.enemies.push(e);
        G.Audio.sfx('warp');
        return e;
      }
      const side = how === 'left' ? -1 : 1;
      const m = G.R3.ok || (G.Net && G.Net.on) ? 120 : 30; // the 3D camera shows a wider strip at the back rows
      x = side < 0 ? this.camX - m - G.rnd(0, 40) : this.camX + G.W + m + G.rnd(0, 40);
      const e = new G.Enemy(def, x, row());
      e.facing = -side;
      this.enemies.push(e);
      return e;
    },
    spawnGroup(group) {
      const n = this.strength(), list = group.slice();
      // one copy of the group per ranger; the copies swap a few for other grunts so it does not look cloned
      for (let k = 1; k < n; k++) for (const type of group) list.push(type !== 'MEGA' && Math.random() < 0.35 ? G.pick(this.prep ? this.prep.grunts : ['PUNK', 'PUNK', 'AXE', 'BLADE', 'CLOWN', 'BOMB']) : type);
      list.forEach((type, i) => {
        const how = this.waveI === 0 && this.groupI === 0 && i < group.length ? 'right' : i % 3 === 2 ? 'warp' : i % 2 ? 'left' : 'right';
        this.spawnQueue.push({ type, how, delay: i * 26 });
      });
    },
    // how many enemies can be on the floor at the same time
    maxOnFloor() { return 4 + 2 * this.strength(); },
    summonMinions() {
      const n = Math.min(8, 1 + this.strength(), this.maxOnFloor() - this.enemies.filter((e) => e.state !== 'dying').length);
      for (let i = 0; i < n; i++) this.spawnEnemy(i % 2 ? 'BLADE' : 'PUNK', 'warp');
    },
    startBoss() {
      this.bossActive = true;
      if (this.prep) { // a boss of the cast: warps in, says its lines
        const b = this.boss = new G.Enemy(this.prep.boss, this.camX + G.W * 0.72, 214);
        b.hp = b.maxHp = Math.round(this.prep.boss.hp * G.enemyHpMul(this.strength(), true) * (G.mod('tough') ? 1.5 : 1));
        b.facing = -1; b.entering = false; b.startWarp();
        this.enemies.push(b);
        G.Audio.play('boss', { fade: 0.5 });
        this.banner = { title: 'PERIGO!', sub: this.prep.boss.name + ' SE APROXIMA', t: 0, dur: 110 };
        this.bossTalk(this.prep.chapter.intro, 220);
        G.Audio.sfx('warp');
        return;
      }
      this.boss = new G.Boss(G.BOSS, this.camX + G.W * 0.72, 214);
      this.boss.facing = -1;
      this.enemies.push(this.boss);
      G.Audio.play('boss', { fade: 0.5 });
      this.banner = { title: 'PERIGO!', sub: 'GOLDAR SE APROXIMA', t: 0, dur: 110 };
      G.Audio.sfx('warp');
    },
    onBossDefeated() {
      if (this.sandbox) return;
      this.bossTalk([this.prep ? this.prep.chapter.defeat : G.TEXT.bossDefeat], 160);
      for (const e of this.enemies) if (e !== this.boss && e.state !== 'dying') { e.hp = 0; e.takeHit({ dmg: 0, dir: e.x < this.boss.x ? -1 : 1, knock: true, kbx: 3, kbz: 4 }, this.boss); }
      this.projectiles = this.projectiles.filter((p) => p.team === 'hero');
    },
    onBossGone() {
      if (this.sandbox) { this.boss.remove = true; return; } // it comes back with the next wave
      if (!this.zordBack && !this.versus && G.CHAPTERS[this.chapter].giant) { this.toGiant(); return; }
      this.bossDone = true;
      this.state = 'clear'; this.clearT = 0;
      const sv = !this.versus && G.Save.active(); // phases beaten in this save (marked on the phase choice)
      if (sv) { sv.cleared = [...new Set((sv.cleared || []).concat(this.chapter))]; G.Save.store(); }
      if (!this.humanTookDamage && this.humans().length > 0 && G.Achievements) G.Achievements.add('noDamageClears', 1);
      this.banner = { title: 'FASE CONCLUIDA!', sub: G.CHAPTERS[this.chapter].clear || 'A FENDA FOI SELADA', t: 0, dur: 220 };
      if (G.CHAPTERS[this.chapter + 1]) this.nextPrep = G.sync(G.Story.prep(this.chapter + 1)); // loads while the rangers celebrate
      G.Audio.play('victory');
    },
    // like the series: the beaten boss grows, the rangers call their zord (cutscene), then the zord battle
    toGiant() {
      this.bossDone = true; this.state = 'giant'; this.giantT = 0; this.giantGo = null;
      const lead = this.humans()[0] || this.players[0], bossDef = this.boss.def;
      const back = this.carrySel();
      G.sync(G.Story.prepZord(this.chapter)).then((zp) => {
        const zsel = [{ slot: 0, dev: lead.brain ? null : lead.dev, bot: !!lead.brain, hero: zp.zord, carry: { lives: Math.max(2, lead.lives), score: lead.score, meter: 100 } }];
        zsel.chapter = this.chapter; zsel.prep = zp; zsel.zord = back;
        let steps = null;
        try { steps = G.Story.giantSteps(this.chapter, zp, lead.def, bossDef); } catch (e) { G.errors.push(String(e)); }
        // no cutscene (it failed): straight to the zord battle, never stuck here
        this.giantGo = () => (steps ? G.setScene('cutscene', { steps, then: () => G.setScene('game', zsel) }) : G.setScene('game', zsel));
        G.transition(this.giantGo);
      }).catch((e) => { G.errors.push(String(e)); this.zordBack = back; this.state = 'play'; this.onBossGone(); });
    },
    // the rangers as a select list, with their lives, score and meter (the next phase, the zord battle)
    carrySel() {
      return this.players.map((p) => ({ slot: p.slot, dev: p.brain ? null : p.dev, bot: !!p.brain, hero: p.def, carry: { lives: Math.max(1, p.lives), score: p.score, meter: p.meter } }));
    },
    onPlayerOut() {
      this.updateTokens();
      if (this.versus) return; // the round ends in updateVersus
      if (this.humans().every((p) => p.out)) { this.state = 'over'; this.cont = 600; G.Audio.setPaused(true); }
    },
    // ---------- update ----------
    update() {
      const I = G.Input;
      if (this.banner) { this.banner.t++; if (this.banner.t >= this.banner.dur) this.banner = null; }
      // pause
      if (this.paused) { this.updatePause(); return; }
      if (this.intro) { G.Intro.update(this); this.updateFx(); return; }
      if (this.state === 'play' && this.players.some((p) => (p.dev.p.start || p.dev.p.back) && !p.out) && this.t > 30) { this.paused = true; this.pauseSel = 0; G.Audio.setPaused(true); G.Audio.sfx('pause'); return; }
      // join mid-game
      if (this.state === 'play' && this.canJoin()) {
        for (const d of I.devices) {
          if (this.players.some((p) => p.dev === d)) continue;
          if (d.p.start || (d.type === 'gp' && d.p.confirm)) {
            const bot = this.players.find((p) => p.brain); // a person joining takes over a bot
            if (bot) { bot.dev = d; bot.brain = null; if (bot.out) bot.revive(); this.updateTokens(); G.Audio.sfx('coin'); continue; }
            if (this.players.length >= 6) continue;
            const used = new Set(this.players.map((p) => p.def.key));
            const hero = G.HEROES.find((h) => !used.has(h.key)) || G.HEROES[0];
            let slot = 0; while (this.players.some((p) => p.slot === slot)) slot++;
            this.addPlayer(slot, d, hero);
            G.Audio.sfx('coin');
          }
        }
      }
      if (this.state === 'over') { this.updateContinue(); }
      this.t++;
      if (this.state === 'play' && !this.versus && !this.sandbox) G.Save.tick();
      if (this.versus) this.updateVersus();
      if (this.slowmo > 0) { this.slowmo--; if (this.slowmo % 3 !== 0) { this.updateFx(); return; } }
      this.updateWorld();
    },
    updatePause() {
      const I = G.Input;
      if (this.settingsOpen) { // the music plays at its real volume while it is being adjusted
        if (G.Settings.update()) { this.settingsOpen = false; G.Audio.setPaused(true); }
        return;
      }
      if (this.invOpen) {
        if (G.Inventory.update()) { this.invOpen = false; for (const p of this.players) G.Hero.refresh(p, G.Inventory.changed.has(p.def.key)); }
        return;
      }
      if (this.movesOpen) { if (I.any('confirm') || I.any('cancel') || I.mouse.click || I.mouse.right) { this.movesOpen = false; G.Audio.sfx('back'); } return; }
      const mv = (I.any('down') ? 1 : 0) - (I.any('up') ? 1 : 0), list = pauseList(this), n = list.length;
      if (mv) { this.pauseSel = (this.pauseSel + mv + n) % n; G.Audio.sfx('select'); }
      const m = I.mouse, over = m.row(PX + 20, PY0 - 4, 170, PSTEP, n);
      if (over >= 0) m.hot = true;
      if (over >= 0 && (m.moved || m.click) && over !== this.pauseSel) { this.pauseSel = over; if (!m.click) G.Audio.sfx('select'); }
      if (I.any('start') && this.pauseSel === 0 || I.any('cancel') || m.right) { this.paused = false; G.Audio.setPaused(false); G.Audio.sfx('pause'); return; }
      if (I.any('confirm') || (m.click && over >= 0)) {
        const it = list[this.pauseSel];
        if (it === 'CONTINUAR') { this.paused = false; G.Audio.setPaused(false); G.Audio.sfx('pause'); }
        else if (it === 'INVENTARIO') { this.invOpen = true; G.Inventory.open(this.players.slice().sort((a, b) => !!a.brain - !!b.brain).map((p) => p.def)); G.Audio.sfx('confirm'); }
        else if (it === 'OPCOES' && G.Net && G.Net.on) G.Audio.sfx('back'); // the options belong to each device
        else if (it === 'OPCOES') { this.settingsOpen = true; G.Settings.open(); G.Audio.setPaused(false); G.Audio.sfx('confirm'); }
        else if (it === 'GOLPES') { this.movesOpen = true; G.Audio.sfx('confirm'); }
        else { G.Audio.sfx('back'); if (!this.versus && !this.sandbox) G.Save.finish(false); G.transition(() => G.setScene(this.sandbox ? 'sandbox' : 'title')); }
      }
    },
    // versus: a round ends when one team has nobody left; first to VS.wins rounds takes the match
    updateVersus() {
      if (this.state === 'vsover') {
        this.roundT++;
        for (const p of this.players) if (!p.out && p.side === this.winner && (p.state === 'idle' || p.state === 'walk')) { p.state = 'win'; p.setAnim('win'); }
        const go = G.Input.mouse.click || this.players.some((p) => p.dev.p.confirm || p.dev.p.start) || G.Input.any('start');
        if (this.roundT > 150 && go) { G.Audio.sfx('confirm'); G.transition(() => G.setScene('select', { versus: true })); }
        return;
      }
      if (this.roundOver) { if (++this.roundT === 170) this.nextRound(); return; }
      const alive = [0, 1].map((sd) => this.players.some((p) => p.side === sd && !p.out));
      if (alive[0] && alive[1]) return;
      const w = alive[0] ? 0 : alive[1] ? 1 : -1;
      this.roundOver = true; this.roundT = 0;
      if (w >= 0) this.wins[w]++;
      if (w >= 0 && this.wins[w] >= VS.wins) {
        this.winner = w; this.state = 'vsover'; this.slowmo = 60;
        this.banner = { title: VS.names[w], sub: 'VENCEU A PARTIDA!', t: 0, dur: 1e9 };
        G.Audio.play('victory');
      } else this.banner = { title: w < 0 ? 'EMPATE!' : VS.names[w], sub: w < 0 ? 'NINGUEM FICOU DE PE' : 'VENCEU O ROUND ' + this.round, t: 0, dur: 150 };
    },
    nextRound() {
      this.round++; this.roundOver = false; this.roundT = 0;
      this.projectiles = []; this.particles = []; this.lights = [];
      for (const p of this.players) { p.out = false; p.lives = 1; p.meter = Math.max(p.meter, 50); p.respawn(); p.inv = 90; }
      this.banner = { title: 'ROUND ' + this.round, sub: this.wins[0] === VS.wins - 1 && this.wins[1] === VS.wins - 1 ? 'ROUND DECISIVO!' : 'LUTEM!', t: 0, dur: 120 };
      this.updateTokens();
    },
    // versus scoreboard under the panels: rounds won by each team
    drawVersus(ctx) {
      const y = 34, cx = G.W / 2;
      ctx.fillStyle = 'rgba(18,10,26,0.7)'; ctx.fillRect(cx - 62, y - 3, 124, 13);
      G.text(ctx, 'ROUND ' + this.round, cx, y, { c: '#ffffff', a: 'c', ol: '#120a1a' });
      for (let sd = 0; sd < 2; sd++) for (let k = 0; k < VS.wins; k++) {
        const px = sd ? cx + 34 + k * 9 : cx - 40 - k * 9;
        ctx.fillStyle = '#120a1a'; ctx.fillRect(px - 1, y - 1, 7, 7);
        ctx.fillStyle = k < this.wins[sd] ? VS.colors[sd] : '#3a2a40'; ctx.fillRect(px, y, 5, 5);
      }
      if (this.state === 'vsover' && this.roundT > 150 && (G.frame >> 4) % 2) G.text(ctx, 'APERTE START PARA JOGAR DE NOVO', cx, 150, { c: '#ffffff', a: 'c', ol: '#120a1a' });
    },
    updateContinue() {
      this.cont--;
      if ((G.Input.mouse.click || this.players.some((p) => p.dev.p.confirm || p.dev.p.start)) && this.cont < 560) {
        for (const p of this.players) p.revive();
        this.state = 'play';
        G.Audio.setPaused(false);
        G.Audio.sfx('coin');
        this.updateTokens();
        return;
      }
      if (this.cont % 60 === 0) G.Audio.sfx('select');
      if (this.cont <= 0) { G.Save.finish(false); G.transition(() => G.setScene('gameover')); }
    },
    updateFx() {
      for (const n of this.npcs) n.update(this);
      if (this.themeOn && this.state === 'play' && !this.paused && (G.Audio.songName || '').startsWith('theme:') && !G.Audio.isPlaying() && G.frame % 30 === 0) this.playTheme(true); // the theme ended: the next one
      for (const l of this.lights) l.life--;
      this.lights = this.lights.filter((l) => l.life > 0);
      if (this.amb) this.amb.update(this.camX, this.t, this);
      for (const p of this.particles) p.update();
      this.particles = this.particles.filter((p) => !p.remove);
      if (this.shakeT > 0) this.shakeT -= 0.5;
      if (this.flashT > 0) this.flashT--;
      if (this.cutIn) { this.cutIn.t++; if (this.cutIn.t >= this.cutIn.dur) this.cutIn = null; }
      if (this.talk) { this.talk.t++; if (this.talk.t >= this.talk.dur) this.talk = null; }
    },
    updateWorld() {
      // the camera follows the people; bots are pulled along by the screen edge
      const live = this.players.filter((p) => !p.out), people = live.filter((p) => !p.brain), alive = people.length ? people : live;
      const targetsForPlayers = this.enemies.concat(this.props);
      G.Bot.assign(this);
      for (const p of this.players) { if (p.brain) G.Bot.think(p, this); p.update(this.versus ? this.foes(p) : targetsForPlayers); }
      for (const e of this.enemies) e.update(this.players);
      for (const pr of this.projectiles) pr.update(this);
      for (const it of this.items) it.update(this);
      for (const pp of this.props) pp.update();
      if (this.sandbox) G.Sandbox.update(this);
      this.enemies = this.enemies.filter((e) => !e.remove);
      this.projectiles = this.projectiles.filter((p) => !p.remove);
      this.items = this.items.filter((p) => !p.remove);
      this.props = this.props.filter((p) => !p.remove);
      this.updateFx();
      const room = this.maxOnFloor() - this.enemies.filter((e) => e.state !== 'dying').length;
      let spawned = 0;
      for (const q of this.spawnQueue) {
        if (q.delay > 0) q.delay--;
        if (q.delay <= 0) { if (spawned < room) { this.spawnEnemy(q.type, q.how); spawned++; q.done = true; } else q.delay = 20; } // full: try again a bit later
      }
      this.spawnQueue = this.spawnQueue.filter((q) => !q.done);
      this.pendingSpawn = this.spawnQueue.length;
      this.tokens = this.enemies.filter((e) => e.hasToken).length;
      // camera + waves
      if (!this.versus && (this.state === 'play' || this.state === 'clear')) {
        const next = this.waves[this.waveI];
        let maxCam = (this.flat ? this.flat.L : G.Stage.L) - G.W;
        if (next) maxCam = Math.min(maxCam, next.at);
        if (!this.locked && alive.length) {
          const lead = Math.max(...alive.map((p) => p.x));
          const avg = alive.reduce((s, p) => s + p.x, 0) / alive.length;
          const minX = Math.min(...alive.map((p) => (p.state === 'spawn' ? 1e9 : p.x)));
          // never scroll past the player furthest behind
          const tgt = Math.min(Math.max(avg, lead - G.W * 0.55) - G.W * 0.42, minX - 16);
          if (tgt > this.camX) this.camX = Math.min(maxCam, G.approach(this.camX, tgt, 2.2));
          this.camX = Math.max(0, Math.floor(this.camX));
        }
        if (next && !this.locked && this.camX >= next.at - 0.5 && this.state === 'play') {
          this.camX = next.at; this.locked = true; this.groupI = 0;
          if (next.boss) this.startBoss();
          else { this.spawnGroup(next.groups[0]); this.playStageMusic(); }
          this.goShown = false;
        }
        if (this.locked && next && !next.boss && this.spawnQueue.length === 0 && this.enemies.length === 0) {
          this.groupI++;
          if (this.groupI < next.groups.length) this.spawnGroup(next.groups[this.groupI]);
          else { this.locked = false; this.waveI++; this.goT = 180; G.Audio.sfx('go'); }
        }
        if (this.goT > 0) this.goT--;
      }
      if (this.prep && this.boss && !this.bossDone) { // the cast boss is a plain Enemy: watch it fall
        if (this.boss.state === 'dying' && !this.bossDying) { this.bossDying = true; this.slowmo = 90; this.flashT = 14; this.flashC = '#ffffff'; G.Audio.stop(); this.onBossDefeated(); if (G.Achievements) G.Achievements.add('bosses', 1); }
        if (this.boss.remove || (this.bossDying && !this.enemies.includes(this.boss))) this.onBossGone();
      }
      // never stuck after the boss: a lost transition is asked again; nothing loaded after a long while: on with the story
      if (this.state === 'giant' && ++this.giantT % 240 === 0) {
        if (this.giantGo && !G.fade.dir) G.transition(this.giantGo);
        else if (!this.giantGo && this.giantT >= 1200) { this.zordBack = this.carrySel(); this.state = 'play'; this.onBossGone(); }
      }
      if (this.state === 'clear') {
        this.clearT++;
        if (this.clearT > 260 && this.clearT % 240 === 20 && !G.fade.dir) this.clearT = 259; // its transition was lost: ask again
        for (const p of this.players) if (!p.out && (p.state === 'idle' || p.state === 'walk')) { p.state = 'win'; p.setAnim(p.teen ? 'teen_idle' : 'win'); }
        if (this.clearT === 260 && this.nextPrep) { // on to the next phase, same rangers, lives and score
          const sel = this.zordBack ? this.zordBack.map((s) => Object.assign({}, s)) : this.carrySel();
          const ch = this.chapter + 1;
          this.nextPrep.then((prep) => G.transition(() => G.Story.go(sel, ch, prep)), (e) => { G.errors.push(String(e)); G.Save.finish(true); G.transition(() => G.setScene('victory', this.players)); });
        } else if (this.clearT === 260) { // the end; after a zord battle the squad is the rangers of the ground
          G.Save.finish(true);
          const squad = this.zordBack ? this.zordBack.map((s) => ({ def: s.hero, slot: s.slot, score: s.carry.score })) : this.players;
          G.transition(() => G.setScene('victory', squad));
        }
      }
    },
    // pause panel: slanted right edge, title on a lighter band, play time, the options
    drawPause(ctx) {
      ctx.fillStyle = 'rgba(8,4,16,0.45)'; ctx.fillRect(0, 0, G.W, G.H);
      const x = PX, y = 46, w = 200, h = 190, sl = 44, U = G.UI;
      const shape = (o) => { ctx.beginPath(); ctx.moveTo(x - o, y - o); ctx.lineTo(x + w + sl + o, y - o); ctx.lineTo(x + w + o * 0.6, y + h + o); ctx.lineTo(x - o, y + h + o); ctx.closePath(); };
      shape(2); ctx.fillStyle = '#e8e4f6'; ctx.fill();
      shape(0); ctx.fillStyle = '#16102c'; ctx.fill();
      ctx.save(); shape(0); ctx.clip(); ctx.fillStyle = '#2c1858'; ctx.fillRect(x, y, w + sl, 32); ctx.restore();
      G.text(ctx, 'PAUSADO', x + w / 2, y + 9, { grad: ['#fff48a', '#f2ae20'], s: 2, a: 'c', ol: '#1a0e08', ol1: true });
      G.text(ctx, 'TEMPO: ' + G.Save.clock(this.t), x + w / 2, y + 38, { c: '#b8a8d8', a: 'c', ol: '#0e081c' });
      pauseList(this).forEach((it, i) => {
        const on = i === this.pauseSel, ry = PY0 + i * PSTEP;
        if (on) U.brush(ctx, x + w / 2, ry - 3, 160);
        G.text(ctx, it, x + w / 2, ry, Object.assign({ a: 'c' }, on ? U.GOLD : U.WHITE));
      });
      U.hint(ctx, x + 22, y + h - 20, 'ENTER', 'ESCOLHER');
    },
    // ---------- draw ----------
    // 2D overlay on top of the three.js view: name tags, enemy HP bars, score pop-ups (projected from 3D)
    drawOverlay3D(ctx) {
      const pr = G.R3.project, k = G.R3.spriteScale(); // sprites keep one size at every depth
      const above = (e, up) => { const s = pr(e.x, e.y, e.z); s.y -= (e.hh + up) * k; return s; };
      for (const e of this.enemies) {
        if (!(e.hpShow > 0) || e.state === 'dying' || e.def.kind === 'boss') continue;
        const s = above(e, 10);
        const sx = Math.round(s.x) - 12, sy = Math.round(s.y);
        ctx.fillStyle = '#120a1a'; ctx.fillRect(sx - 1, sy - 1, 26, 4);
        ctx.fillStyle = '#ff3050'; ctx.fillRect(sx, sy, Math.ceil(24 * e.hp / e.maxHp), 2);
      }
      for (const p of this.particles) {
        if (p.type !== 'text') continue;
        const s = pr(p.x, p.y, p.z);
        G.text(ctx, p.text, Math.round(s.x), Math.round(s.y), { c: p.c, a: 'c', ol: '#120a1a', s: p.s || 1 });
      }
      for (const p of this.players) {
        if (!this.showTag(p)) continue;
        const s = above(p, 14);
        const x = Math.round(s.x), y = Math.round(s.y);
        const c = this.versus ? VS.colors[p.side] : PCOL[p.slot];
        G.text(ctx, this.tagOf(p), x, y - 2, { c, a: 'c', ol: '#120a1a' });
        ctx.fillStyle = c; ctx.fillRect(x - 2, y + 6, 5, 1); ctx.fillRect(x - 1, y + 7, 3, 1); ctx.fillRect(x, y + 8, 1, 1);
      }
    },
    // the arrow with the player number over a ranger: people only (bots: their panel says CPU); in versus everybody, in the team colour
    showTag(p) { return !p.out && !this.intro && (this.versus || (!p.brain && !(this.humans().length < 2 && this.t > 300))); },
    tagOf(p) { return p.brain ? 'CPU' : 'P' + (p.slot + 1); },
    draw(ctx) {
      const sh = this.shakeT > 0 ? Math.round(G.rnd(-this.shakeT, this.shakeT)) : 0;
      const shy = this.shakeT > 0 ? Math.round(G.rnd(-this.shakeT, this.shakeT) * 0.5) : 0;
      ctx.save();
      const cam = this.camX;
      if (G.R3.ok && !this.sandbox && !this.flat) { // the sandbox and the picture stages draw flat
        G.R3.req = { game: this, camX: cam, t: this.t, shake: [sh, shy] };
        G.R3.prep(G.R3.req);
        this.drawOverlay3D(ctx);
      } else {
      ctx.translate(sh, shy);
      (this.flat || G.Stage).draw(ctx, this.camX, this.t);
      if (this.amb) this.amb.back(ctx, cam, this.t);
      const ents = [].concat(this.props, this.items, this.npcs, this.players.filter((p) => !p.out), this.enemies, this.projectiles);
      for (const e of ents) e.drawShadow && e.drawShadow(ctx, cam);
      ents.sort((a, b) => a.y - b.y || (a.uid || 0) - (b.uid || 0));
      if (this.amb) this.amb.reflect(ctx, cam, ents, this.t, this.lights);
      for (const p of this.particles) if (p.behind) p.draw(ctx, cam);
      for (const e of ents) e.draw(ctx, cam);
      for (const p of this.particles) if (!p.behind) p.draw(ctx, cam);
      if (this.amb) this.amb.front(ctx, cam, this.t, this);
      else if (this.flat && G.Ambience) G.Ambience.flashes(ctx, cam, this.lights);
      // player tags
      for (const p of this.players) {
        if (!this.showTag(p)) continue;
        const x = Math.round(p.x - cam), y = Math.round(p.y - p.z - p.hh - 26);
        const c = this.versus ? VS.colors[p.side] : PCOL[p.slot];
        G.text(ctx, this.tagOf(p), x, y - 2, { c, a: 'c', ol: '#120a1a' });
        ctx.fillStyle = c; ctx.fillRect(x - 2, y + 6, 5, 1); ctx.fillRect(x - 1, y + 7, 3, 1); ctx.fillRect(x, y + 8, 1, 1);
      }
      }
      ctx.restore();
      if (this.flashT > 0) { ctx.globalAlpha = this.flashT / 16; ctx.fillStyle = this.flashC; ctx.fillRect(0, 0, G.W, G.H); ctx.globalAlpha = 1; }
      if (this.intro) { G.Intro.draw(ctx, this); return; }
      // HUD
      G.HUD.drawPlayers(ctx, this);
      if (this.boss && !this.boss.remove && this.boss.state !== 'intro') G.HUD.drawBoss(ctx, this.boss);
      if (this.goT > 0 && !this.locked) G.HUD.drawGo(ctx);
      if (this.versus) this.drawVersus(ctx);
      if (this.cutIn) G.HUD.drawCutIn(ctx, this.cutIn);
      if (this.talk) G.HUD.drawTalk(ctx, this.talk, (this.boss && this.boss.def.portraitBig) || G.BOSS.portraitBig);
      if (this.banner) G.HUD.drawBanner(ctx, this.banner.title, this.banner.sub, this.banner.t, this.banner.dur);
      if (this.state === 'over') {
        ctx.fillStyle = 'rgba(12,6,24,0.7)'; ctx.fillRect(0, 0, G.W, G.H);
        G.drawFrozen(ctx, G.frame);
        G.text(ctx, 'CONTINUAR?', G.W / 2, 50, { grad: ['#ffffff', '#ff8a20'], s: 3, a: 'c', ol: '#120a1a' });
        G.text(ctx, String(Math.max(0, Math.ceil(this.cont / 60))), G.W / 2, 78, { grad: ['#ffffff', '#ff3050'], s: 5, a: 'c', ol: '#120a1a' });
        if ((G.frame >> 4) % 2) G.text(ctx, 'CLIQUE OU APERTE START', G.W / 2, 130, { c: '#ffffff', a: 'c' });
      }
      if (this.paused && this.settingsOpen) {
        ctx.fillStyle = 'rgba(12,6,24,0.8)'; ctx.fillRect(0, 0, G.W, G.H);
        G.Settings.draw(ctx);
      } else if (this.paused && this.invOpen) {
        ctx.fillStyle = 'rgba(12,6,24,0.8)'; ctx.fillRect(0, 0, G.W, G.H);
        G.Inventory.draw(ctx);
      } else if (this.paused && this.movesOpen) {
        ctx.fillStyle = 'rgba(12,6,24,0.88)'; ctx.fillRect(0, 0, G.W, G.H);
        G.drawControls(ctx);
        G.text(ctx, 'APERTE QUALQUER BOTAO PARA VOLTAR', G.W / 2, 252, { c: '#8a7ab0', a: 'c' });
      } else if (this.paused) this.drawPause(ctx);
      if (G.debug) {
        G.text(ctx, `CAM ${this.camX | 0} W${this.waveI} G${this.groupI} E${this.enemies.length} TK${this.tokens}/${this.maxTokens} Q${this.spawnQueue.length} L${this.locked}`, 4, 40, { c: '#0f0', ol: '#000' });
        this.enemies.forEach((e, i) => G.text(ctx, `${e.uid} ${e.def.id} ${e.state} HP${e.hp} X${e.x | 0} Y${e.y | 0} Z${e.z | 0} ENT${e.entering} INV${e.inv}`, 4, 50 + i * 9, { c: '#0f0', ol: '#000' }));
        this.players.forEach((e, i) => G.text(ctx, `P ${e.state} HP${e.hp} X${e.x | 0} Y${e.y | 0}${e.brain ? ' ' + (e.brain.job || '-') + ' DX' + (e.brain.target ? (e.x - e.brain.target.x) | 0 : '') + ' T' + (e.brain.target ? e.brain.target.uid : '-') : ''}`, 250, 120 + i * 9, { c: '#ff0', ol: '#000' }));
      }
    },
  };
  G.scenes.game = S;
})();
