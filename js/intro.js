'use strict';
// The opening of every phase, like the show: with no music the team walks in as civilians, stops, somebody calls "e hora de
// morfar!" and the theme of the season most of them belong to starts; they morph, each one with a lightning
// and a pillar of fire of their own colour, one picture of each ranger, the pose with all the fire behind, and the phase begins. START / ENTER / attack / a click skips it.
// It runs inside the game scene (game.js: scene.intro), on the stage of the phase, in 2D and in 3D, and gives the same
// result on every device of a LAN match.
(function () {
  const W = G.W, H = G.H, IN = G.Intro = {};
  // season (team name in art/rangers.js) -> its theme (art/Soundtracks/Temas) and what the leader shouts
  const TEAMS = {
    'mighty morphin': ['Mighty Morphin', 'PODER, RANGERS!'], 'alien rangers': ['Mighty Morphin Alien Rangers', 'RANGERS DE AQUITAR, PODER!'],
    zeo: ['Zeo', 'ZEO RANGERS, PODER!'], turbo: ['Turbo', 'MUDANCA PARA TURBO!'], 'in space': ['In Space', 'VAMOS AO ESPACO!'],
    'lost galaxy': ['Lost Galaxy', 'AVANTE, GALACTICOS!'], 'lightspeed rescue': ['Lightspeed Rescue', 'LIGHTSPEED, RESGATE!'],
    'time force': ['Time Force', 'TIME FORCE!'], 'wild force': ['Wild Force', 'ACESSO SELVAGEM!'],
    'ninja storm': ['Ninja Storm', 'TEMPESTADE NINJA, FORMA RANGER!'], 'dino thunder': ['Dino Thunder', 'DINO TROVAO, PODER!'],
    spd: ['SPD', 'SPD, EMERGENCIA!'], 'mystic force': ['Mystic Force', 'FONTE MAGICA, FORCA MISTICA!'],
    'operation overdrive': ['Operation Overdrive', 'OVERDRIVE, ACELERAR!'], 'jungle fury': ['Jungle Fury', 'ESPIRITO DA SELVA, LIBERTE-SE!'],
    rpm: ['RPM', 'RPM, EM ACAO!'], samurai: ['Samurai', 'AVANTE, SAMURAI!'], 'super samurai': ['Samurai', 'MODO SUPER SAMURAI!'],
    megaforce: ['Mega Force', 'VAI, VAI, MEGAFORCE!'], 'super megaforce': ['Mega Force', 'SUPER MEGA MODO!'],
    'dino charge': ['Dino Super Charge', 'LIBERTAR O PODER!'], 'dino super charge': ['Dino Super Charge', 'LIBERTAR O PODER!'],
    'ninja steel': ['Ninja Steel', 'GIRO NINJA!'], 'super ninja steel': ['Ninja Steel', 'SUPER GIRO NINJA!'],
    'beast morphers': ['Beast Morphers', 'DESPERTAR A FERA!'], 'dino fury': ['Dino Fury', 'DINO FURY, ATIVAR!'], 'cosmic fury': ['Dino Fury', 'FURIA COSMICA, ATIVAR!'],
  };
  const GUEST = [null, 'COWABUNGA!'];
  const teamOf = (def) => (def.guest ? GUEST : TEAMS[String((def.team && def.team.name) || '').toLowerCase()] || null);
  const fileOf = (T) => {
    const L = G.THEMES || [];
    if (!T) return null;
    return (T[0] ? L.find((f) => f.toLowerCase() === ('Power Rangers - ' + T[0]).toLowerCase() + f.slice(f.lastIndexOf('.')).toLowerCase()) : L.find((f) => /tmnt|turtle/i.test(f))) || null;
  };
  const lead = (ps) => ps.find((p) => !p.brain) || ps[0];

  // the season most of the team belongs to: seasons with the same theme count together; a tie goes to the leader's, then to
  // whoever comes first. -> [theme name, shout] or null
  IN.season = (ps) => {
    const n = new Map(), key = (T) => T && (T[0] || 'TMNT');
    for (const p of ps) { const k = key(teamOf(p.def)); if (k) n.set(k, (n.get(k) || 0) + 1); }
    if (!n.size) return null;
    const top = Math.max(...n.values()), first = [lead(ps)].concat(ps).find((p) => n.get(key(teamOf(p.def))) === top);
    return teamOf(first.def);
  };
  IN.theme = (ps) => (ps.length ? fileOf(IN.season(ps)) : null);

  // ---------- the scene ----------
  const WALK = 1.15, CALL = 150, STRIP = 11, SHOW = 44, GAP = 9, POSE = 110;
  const face = (p) => p.def.panel || p.def.portraitBig;
  IN.start = (sc) => {
    const ps = sc.players, L = lead(ps), order = [L].concat(ps.filter((p) => p !== L));
    const n = order.length, step = Math.min(58, 300 / n);
    const it = sc.intro = { t: 0, phase: 'walk', order, lead: L, season: IN.season(ps) };
    order.forEach((p, i) => { // the leader in the middle and in front, the others to both sides
      const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (i ? 1 : 0);
      p.inX = sc.camX + W / 2 + (k + (n % 2 ? 0 : -0.5)) * step; p.inY = 236 - Math.abs(k) * 11;
      p.x = p.inX - W / 2 - (n * step) / 2 - 30; p.y = p.inY; p.z = 0; p.vx = p.vy = p.vz = 0; p.facing = 1;
      p.teen = !!p.def.teen; p.inv = 0; p.state = 'intro'; p.animT = i * 9; p.inDone = false;
    });
    it.fx = new Map(ps.map((p) => [p, G.Rangers.morphFx(p.def)])); // painted little by little while they walk
    sc.state = 'intro'; sc.banner = null; sc.themeOn = false;
    G.Audio.stop({ fade: 0.8 });
    const f = IN.theme(ps); if (f) G.Audio.preloadTheme(f); // ready to start on the shout
    it.shout = L.def.guest && !ps.some((p) => p.def.teen) ? 'E HORA DE LUTAR!' : 'E HORA DE MORFAR!';
    it.first = sc.prep ? 'ELES ESTAO AQUI. FIQUEM JUNTOS!' : 'OS CAPANGAS DA RITA ESTAO POR PERTO...';
  };
  // lightning in front, fire behind
  const blast = (sc, p, big) => {
    const D = sc.intro.fx.get(p);
    D.all();
    G.Rangers.fx(sc, D, 'super_flame', p.x, p.y - 2, 0, 1, { light: big ? 1.2 : 3, front: -4, behind: true });
    G.Rangers.fx(sc, D, 'bolt', p.x, p.y + 1, 0, 1, big ? { front: -3, behind: true } : { light: 3, front: 3 }); // (in the pose nothing covers the rangers)
    G.Rangers.fx(sc, D, 'bolt_splash', p.x, p.y + (big ? -1 : 1), 0, 1, { front: big ? -3 : 3, behind: !!big });
  };
  const go = (it, phase) => { it.phase = phase; it.t = 0; };
  // over: everybody in the suit, on the floor, the phase begins (also when it is skipped)
  IN.end = (sc) => {
    for (const p of sc.players) { p.x = p.inX; p.y = p.inY; p.teen = false; p.state = 'idle'; p.setAnim('idle'); p.inv = 60; p.vx = p.vy = 0; p.buffer = 0; }
    sc.intro = null; sc.state = 'play'; sc.t = 0;
    sc.playStageMusic();
    sc.banner = { title: 'FASE ' + (sc.chapter + 1), sub: G.CHAPTERS[sc.chapter].name, t: 0, dur: 150 };
  };
  IN.update = (sc) => {
    const it = sc.intro, t = ++it.t, n = it.order.length;
    it.all = (it.all || 0) + 1;
    if (it.all > 30 && !it.out && (G.Input.mouse.click || sc.players.some((p) => !p.brain && (p.dev.p.start || p.dev.p.confirm || p.dev.p.attack)))) { it.out = 1; G.Audio.sfx('select'); }
    if (it.out && ++it.out > 12) { IN.end(sc); return; }
    for (const p of it.order) p.updateAnim();
    if (it.phase === 'walk' || it.phase === 'call') for (const D of it.fx.values()) if (D.step()) break;
    switch (it.phase) {
      case 'walk': {
        let moving = 0;
        for (const p of it.order) {
          const a = p.x < p.inX;
          if (a) { p.x = Math.min(p.inX, p.x + WALK); moving++; }
          p.setAnim((p.teen ? 'teen_' : '') + (a ? 'walk' : 'idle'));
        }
        if (moving && t % 24 === 0) G.Audio.sfx('step');
        if (!moving) go(it, 'call');
        break;
      }
      case 'call':
        if (t === 12) { G.Audio.sfx('warp'); sc.shake(2); }
        if (t === 66) { // the shout: the theme starts
          sc.playStageMusic(); G.Audio.sfx('shout'); sc.shake(4); sc.flashT = 10; sc.flashC = it.lead.def.glowColor;
        }
        if (t >= CALL) { sc.flashT = 10; sc.flashC = '#ffffff'; go(it, 'morph'); }
        break;
      case 'roll': // one strip of the screen for each ranger
        if (t % STRIP === 1 && t < n * STRIP) { G.Audio.sfx('swing'); G.Audio.sfx('slash'); sc.shake(2); }
        if (t === n * STRIP + SHOW) { sc.flashT = 14; sc.flashC = '#ffffff'; G.Audio.sfx('boom'); go(it, 'pose'); }
        break;
      case 'morph': {
        let last = 0;
        it.order.forEach((p, i) => {
          const s = 1 + i * GAP, a = p.def.teen ? 'teen_morph' : 'taunt', len = G.animLen(p.def, a);
          last = Math.max(last, s + len);
          if (t === s) {
            p.teen = false; p.setAnim(a); p.animT = 0; G.Audio.sfx('morph');
            G.Rangers.fx(sc, p.def, 'warp_beam', p.x, p.y, 0, 1, { tpf: 4, light: 2, front: -2 });
          }
          if (t > s && t < s + len && (t - s) % 16 === 0) sc.particle('ring', p.x, p.y + 1, 30, { r: 6, c: p.def.glowColor, life: 20, grow: 2.4 });
          if (t === s + len - 14) { blast(sc, p); sc.shake(5); G.Audio.sfx('zap'); G.Audio.sfx('fire'); }
          if (t === s + len) { p.setAnim('idle'); sc.particle('ring', p.x, p.y + 1, 26, { r: 4, c: '#ffffff', life: 16, grow: 4 }); G.Audio.sfx('power'); }
        });
        if (t >= last + 34) go(it, 'roll');
        break;
      }
      case 'pose':
        if (t === 1) for (const p of it.order) { p.setAnim('win'); p.animT = 0; }
        if (t === 24) { // the explosion behind them, each one in their colour
          for (const p of it.order) blast(sc, p, true);
          sc.shake(9); sc.flashT = 6; sc.flashC = '#fff0c0'; G.Audio.sfx('boom'); G.Audio.sfx('fire'); G.Audio.sfx('zap');
        }
        if (t >= POSE) IN.end(sc);
        break;
    }
  };

  // ---------- over the stage: the black bars, the words, the strips ----------
  const words = (ctx, p, name, line, t) => {
    const y = H - 34, human = G.Rangers.teenFace(p.def), im = human || face(p); // they talk before the morph: still civilians
    let x = 16;
    if (im && im.width) {
      const k = Math.min(1, t / 10);
      ctx.save(); ctx.beginPath(); ctx.rect(10, y - 22, 48, 52); ctx.clip();
      ctx.fillStyle = G.shade(p.def.color, 0.55); ctx.fillRect(10, y - 22, 48, 52);
      if (!human && p.def.panel) G.HUD.drawPanel(ctx, im, 10 - (1 - k) * 48, y - 20, 48); else G.drawArt(ctx, im, 10 - (1 - k) * 48, y - 18, 48, 48);
      ctx.restore();
      x = 66;
    }
    G.text(ctx, name, x, y + 2, { c: p.def.glowColor, ol: '#000000' });
    G.text(ctx, line.slice(0, Math.floor(t * 0.8)), x, y + 14, { c: '#ffffff', ol: '#000000' });
  };
  const roll = (ctx, it, t) => {
    const n = it.order.length, w = W / n, sl = 26, x0 = (i) => i * w;
    // from the left to the right as they stand on the stage
    it.order.slice().sort((a, b) => a.inX - b.inX).forEach((p, i) => {
      const k = Math.min(1, (t - i * STRIP) / 9);
      if (k <= 0) return;
      const e = 1 - (1 - k) * (1 - k), dy = (1 - e) * H * (i % 2 ? 1 : -1), a = i ? x0(i) + sl / 2 : -sl, b = i < n - 1 ? x0(i + 1) + sl / 2 : W + sl;
      ctx.save(); ctx.translate(0, dy);
      ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(b, 0); ctx.lineTo(b - (i < n - 1 ? sl : 0), H); ctx.lineTo(a - (i ? sl : 0), H); ctx.closePath(); ctx.clip();
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, G.shade(p.def.color, 0.35)); g.addColorStop(0.55, p.def.color); g.addColorStop(1, G.shade(p.def.color, 0.3));
      ctx.fillStyle = g; ctx.fillRect(a - sl, 0, b - a + sl * 2, H);
      ctx.globalAlpha = 0.35; ctx.fillStyle = p.def.glowColor;
      for (let j = 0; j < 14; j++) ctx.fillRect(a - sl + ((j * 37) % (b - a + sl)), ((j * 71 + t * (11 + j % 5)) % (H + 60)) - 60, 2, 46);
      ctx.globalAlpha = 1;
      const im = face(p), mid = x0(i) + w / 2, sm = ctx.imageSmoothingEnabled;
      if (im && im.width) {
        const z = Math.max((w + sl + 4) / im.width, im.width > im.height * 0.8 ? 0 : (H - 30) / im.height) /* a square face (guests) only fills the width */ * (1 + 0.0009 * t);
        ctx.imageSmoothingEnabled = !im._px; ctx.imageSmoothingQuality = 'high';
        const h = im.height * z, y = h > H - 34 ? Math.max(H - 34 - h, -0.08 * h) : H - 34 - h; // one or two rangers: wide strips, the picture is taller than the screen and the helmet stays in sight
        ctx.drawImage(im, mid - im.width * z / 2, y, im.width * z, h);
        ctx.imageSmoothingEnabled = sm;
      }
      ctx.fillStyle = 'rgba(8,4,16,0.75)'; ctx.fillRect(a - sl, H - 36, b - a + sl * 2, 36);
      const lx = mid - sl * 0.4;
      G.text(ctx, p.def.name, lx, H - 26, { c: '#ffffff', a: 'c', ol: '#000000', s: w > 110 && p.def.name.length < 9 ? 2 : 1 });
      ctx.restore();
      if (i) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, dy); ctx.lineTo(a - sl, H + dy); ctx.stroke(); }
    });
  };
  IN.draw = (ctx, sc) => {
    const it = sc.intro, t = it.t, all = it.all || 0;
    const bar = Math.round(28 * Math.min(1, all / 24) * (it.phase === 'pose' ? Math.max(0, 1 - Math.max(0, t - POSE + 20) / 20) : 1));
    if (it.phase === 'morph') { ctx.fillStyle = 'rgba(8,4,24,0.12)'; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
    if (all < 40) { ctx.fillStyle = `rgba(0,0,0,${1 - all / 40})`; ctx.fillRect(0, 0, W, H); } // out of the black
    if (it.phase === 'walk' && all > 40) {
      const s = 'FASE ' + (sc.chapter + 1) + '  -  ' + G.CHAPTERS[sc.chapter].name;
      G.text(ctx, s.slice(0, Math.floor((all - 40) * 0.5)), W / 2 - s.length * 3, H - 18, { c: '#e6e2f4', ol: '#000000' });
    }
    if (it.phase === 'call' && t < 62) words(ctx, it.order[1] || it.lead, (it.order[1] || it.lead).def.name, it.first, t);
    if (it.phase === 'call' && t >= 66) {
      words(ctx, it.lead, it.lead.def.name, it.season ? it.season[1] : 'PODER, RANGERS!', t - 80);
      const k = Math.min(1, (t - 66) / 8), y = 74;
      ctx.fillStyle = 'rgba(18,10,26,0.8)'; ctx.fillRect(0, y - 16 * k, W, 32 * k);
      ctx.fillStyle = it.lead.def.glowColor; ctx.fillRect(0, y - 16 * k, W, 2); ctx.fillRect(0, y + 16 * k - 2, W, 2);
      if (k === 1) G.text(ctx, it.shout, W / 2, y - 10, { grad: ['#ffffff', '#fff27a', '#ff8a20'], s: 3, a: 'c', ol: '#120a1a' });
    }
    if (it.phase === 'roll') roll(ctx, it, t);
    if (all > 60 && it.phase !== 'pose') G.text(ctx, 'START: PULAR', W - 6, 6, { c: '#8a7ab0', a: 'r', ol: '#000000' });
    if (it.out) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, it.out / 12)})`; ctx.fillRect(0, 0, W, H); }
  };
})();
