'use strict';
// Story mode: the phases, one after the other. Phase 1 is the game's own (Neon Harbor, putties, Goldar: game.js); the
// others are made of the cast (cast.js): a picture stage, waves of its enemies and one of its bosses. Beating a boss goes to
// the next phase with the same rangers, lives and score; the last one goes to the victory screen.
// A phase: stage = id in G.CAST_STAGES, from / to = the stretch of it that is played (game pixels: many TMNT stages climb or
// turn, so only their long flat stretch is used), waves = groups of enemy ids (each group comes when the last one is beaten),
// grunts = what is added when there are more rangers, boss = cast id, intro / defeat = its lines.
// giant: like the series, the beaten boss is made to grow and the rangers call their zord: a cutscene, then a zord battle on
// a city stage (boss = the giant, zord = what the rangers drive). cutscene: played before the phase ('tmnt': the TMNT intro).
(function () {
  G.CHAPTERS = [
    {
      name: 'NEON HARBOR - PORTO NEON', clear: 'A FENDA SE ABRIU PARA OUTRO MUNDO!',
      giant: { boss: 'boss-goldar-fighting-edition', name: 'GOLDAR GIGANTE', zord: 'zord-megazord-snes', zordName: 'MEGAZORD', stage: 'megazord-stage-a-fighting-edition', scale: 1.3, zordScale: 1.3, amb: { snd: [['vento', 0.5], ['fogo', 0.6]], embers: 24, storm: true, grade: '#ff6080', gradeA: 0.18, vignette: 0.45 },
        grow: ['GOLDAR, SEU INUTIL! TOME MAIS PODER...', 'FACAM MEU MONSTRO CRESCER!'], call: ['ELE FICOU GIGANTE!', 'PRECISAMOS DO PODER DOS ZORDS!'], intro: ['AGORA EU SOU DO TAMANHO DA MINHA IRA!'], defeat: 'MINHA RAINHA... ME PERDOE...' },
    },
    {
      name: 'CANAL 6 - A EMISSORA', cutscene: 'tmnt', stage: 'episode-01-jaw-breaking-news-tmnt', from: 30, to: 4400, npcs: ['npc-vernon-tmnt', 'npc-channel-6-workers-and-tiffany-tmnt', 'npc-burne-and-irma-tmnt', 'npc-bulk', 'npc-skull'], amb: { snd: [['estudio', 0.55]], dust: 40, shafts: { c: '#fff0d0', a: 0.08, every: 300 }, lights: [{ every: 360, x: 120, y: 24, r: 90, c: '#ffe0a0', cone: true }], grade: '#ffd8b0', gradeA: 0.18, vignette: 0.4 },
      waves: [
        [['foot-katana', 'foot-katana'], ['foot-baton', 'foot-katana', 'foot-bow']],
        [['foot-sai', 'foot-baton', 'foot-katana'], ['enemy-mouser-tmnt', 'enemy-mouser-tmnt', 'foot-katana']],
        [['foot-bow', 'foot-kunai', 'foot-katana', 'foot-baton'], ['foot-lieutenant', 'foot-katana']],
        [['foot-katana', 'foot-sai', 'foot-bow', 'foot-baton'], ['foot-lieutenant', 'foot-kunai', 'foot-katana']],
      ],
      grunts: ['foot-katana', 'foot-baton', 'foot-sai'],
      boss: 'boss-bebop-tmnt', bossName: 'BEBOP',
      intro: ['EI, O QUE ESSES CARAS COLORIDOS FAZEM AQUI?', 'SAIAM DA MINHA EMISSORA!'],
      defeat: 'O CHEFE NAO VAI GOSTAR NADA DISSO...',
      clear: 'A EMISSORA ESTA LIVRE!',
    },
    {
      name: 'ZOOLOGICO DA CIDADE', stage: 'episode-04-rumble-in-the-zoo-tmnt', from: 0, to: 1900, npcs: ['npc-cat', 'npc-cat-brown', 'npc-prop-bird', 'npc-appleby', 'npc-marge'], amb: { snd: [['parque', 0.8]], leaves: 26, dust: 20, shafts: { c: '#fff4c0', a: 0.1, every: 340 }, grade: '#ffc070', gradeA: 0.22, vignette: 0.35 },
      waves: [
        [['foot-axe', 'foot-spear'], ['foot-whip', 'foot-axe', 'foot-spear']],
        [['foot-ball-chain', 'foot-axe', 'foot-whip'], ['enemy-pizza-monster-tmnt', 'foot-spear']],
        [['foot-ball-chain', 'foot-whip', 'foot-axe', 'foot-spear'], ['enemy-pizza-monster-tmnt', 'foot-lieutenant', 'foot-axe']],
      ],
      grunts: ['foot-axe', 'foot-spear', 'foot-whip'],
      boss: 'boss-rocksteady-tmnt', bossName: 'ROCKSTEADY',
      intro: ['HA! MAIS BICHOS PRO ZOOLOGICO!', 'VOU COLOCAR VOCES NUMA JAULA!'],
      defeat: 'ESSA... DOEU...',
      clear: 'OS ANIMAIS ESTAO A SALVO!',
    },
    {
      name: 'CANAIS DO PORTO', stage: 'episode-05-king-of-the-spill-tmnt', from: 0, to: 2300, npcs: ['npc-punk-frogs-tmnt', 'npc-turtles', 'npc-willy'], amb: { snd: [['chuva', 0.9]], rain: 150, storm: true, wet: true, wetA: 0.75, fog: { c: '#8090b0', a: 0.12 }, dark: 0.42, darkC: '#060a1c', lights: [{ every: 420, x: 200, y: 40, r: 110, c: '#ffd890', cone: true, flick: true }, { every: 700, x: 520, y: 90, r: 70, c: '#60a0ff', pulse: 0.05 }], grade: '#4060a0', gradeA: 0.3, fg: 'lamps', fgEvery: 520, vignette: 0.5 },
      waves: [
        [['enemy-mouser-tmnt', 'enemy-mouser-tmnt', 'foot-wrench'], ['foot-lugwrench', 'foot-wrench', 'enemy-mouser-tmnt']],
        [['enemy-roadkill-rodney-tmnt', 'foot-wrench', 'foot-tonfa'], ['enemy-mother-mouser-tmnt', 'enemy-mouser-tmnt', 'foot-lugwrench']],
        [['foot-tonfa', 'foot-wrench', 'foot-lugwrench', 'enemy-roadkill-rodney-tmnt'], ['enemy-mother-mouser-tmnt', 'foot-lieutenant', 'foot-wrench']],
      ],
      grunts: ['foot-wrench', 'foot-tonfa', 'enemy-mouser-tmnt'],
      boss: 'boss-leatherhead-tmnt', bossName: 'LEATHERHEAD',
      giant: { boss: 'boss-leatherhead-tmnt', name: 'LEATHERHEAD GIGANTE', zord: 'zord-ninja-megazord-fighting-edition', zordName: 'NINJA MEGAZORD', stage: 'megazord-stage-b-fighting-edition', scale: 1.75, zordScale: 1.25, amb: { snd: [['vento', 0.5], ['fogo', 0.6]], embers: 30, emberC: '#c080ff', storm: true, grade: '#6040c0', gradeA: 0.22, vignette: 0.5 },
        grow: ['UM CROCODILO? QUE ADORAVEL...', 'QUE ELE FIQUE ENORME!'], call: ['A RITA ESTA AJUDANDO OS VILOES DESTE MUNDO!', 'NINJA ZORDS, AGORA!'], intro: ['AGORA EU ENGULO VOCES DE UMA VEZ!'], defeat: 'DE VOLTA... PRO PANTANO...' },
      intro: ['ESSE PANTANO E MEU TERRITORIO!', 'NINGUEM SAI DAQUI INTEIRO!'],
      defeat: 'VOLTO PRO PANTANO... POR ENQUANTO...',
      clear: 'OS CANAIS ESTAO LIMPOS!',
    },
    {
      name: 'TELHADOS DA CIDADE', stage: 'episode-07-roof-running-reptiles-tmnt', from: 0, to: 2200, npcs: ['npc-cat', 'npc-prop-bird', 'npc-cat-brown'], amb: { snd: [['vento', 0.6], ['cidade', 0.4]], leaves: 12, dust: 25, shafts: { c: '#ffb060', a: 0.12, every: 280 }, lights: [{ every: 900, x: 300, y: -30, r: 260, c: '#ff9040' }], grade: '#ff8040', gradeA: 0.42, fg: 'rails', fgEvery: 600, vignette: 0.45 },
      waves: [
        [['foot-kunai', 'foot-bow'], ['foot-arbalet', 'foot-kunai', 'foot-katana']],
        [['enemy-foot-soldier-jetpack-tmnt', 'foot-kunai', 'foot-torch'], ['foot-bow', 'foot-arbalet', 'foot-torch']],
        [['enemy-foot-soldier-jetpack-tmnt', 'enemy-foot-soldier-jetpack-tmnt', 'foot-kunai', 'foot-torch'], ['foot-lieutenant', 'foot-bomb-arrow', 'foot-bow']],
      ],
      grunts: ['foot-kunai', 'foot-bow', 'foot-torch'],
      boss: 'boss-wingnut-tmnt', bossName: 'WINGNUT',
      intro: ['DAQUI DE CIMA VOCES PARECEM FORMIGUINHAS!', 'HORA DO RASANTE!'],
      defeat: 'MINHAS ASAS... NAO...',
      clear: 'OS CEUS ESTAO LIVRES!',
    },
    {
      name: 'A FABRICA', stage: 'episode-12-it-won-t-fly-tmnt', from: 0, to: 4400, npcs: ['npc-neutrinos-tmnt', 'npc-punk-frogs-tmnt'], amb: { snd: [['fabrica', 0.8], ['fogo', 0.25]], embers: 26, emberC: '#ffd060', bubbles: 20, fog: { c: '#60ff90', a: 0.08 }, dark: 0.38, darkC: '#040c08', lights: [{ every: 380, x: 90, y: 30, r: 100, c: '#80ffa0', cone: true, flick: true }, { every: 560, x: 400, y: 150, r: 80, c: '#ff8030', pulse: 0.08 }], grade: '#40a060', gradeA: 0.22, fg: 'pipes', fgEvery: 480, vignette: 0.55 },
      waves: [
        [['foot-hammer', 'foot-wrench'], ['enemy-servibot-robot-walker-tmnt', 'foot-hammer', 'foot-wrench']],
        [['enemy-mouser-model-3-tmnt', 'enemy-mouser-model-3-tmnt', 'foot-hammer-t2'], ['foot-shield', 'foot-wrench-t2', 'enemy-servibot-robot-walker-tmnt']],
        [['foot-hammer-t2', 'foot-shield', 'enemy-knucklehead-tmnt'], ['foot-bomb', 'foot-bomb', 'foot-wrench-t2']],
        [['enemy-knucklehead-tmnt', 'foot-hammer-t2', 'foot-shield-t2', 'enemy-mouser-model-3-tmnt'], ['foot-lieutenant-t2', 'foot-bomb', 'foot-hammer-t2']],
      ],
      grunts: ['foot-hammer', 'foot-wrench', 'enemy-mouser-model-3-tmnt'],
      boss: 'boss-baxter-stockman-tmnt', bossName: 'BAXTER STOCKMAN',
      intro: ['BEM-VINDOS A MINHA FABRICA, COBAIAS!', 'MINHAS MAQUINAS VAO TRITURAR VOCES!'],
      defeat: 'IMPOSSIVEL! MEUS CALCULOS ERAM PERFEITOS!',
      clear: 'A FABRICA PAROU!',
    },
    {
      name: 'O TECNODROMO', stage: 'episode-13-technodrome-redux-tmnt', from: 0, to: 4300, npcs: ['npc-neutrinos-tmnt'], amb: { snd: [['tecno', 0.9]], fireflies: 22, flyC: '#ff60e0', embers: 18, emberC: '#c060ff', fog: { c: '#c060a0', a: 0.1 }, dark: 0.3, darkC: '#100418', lights: [{ every: 500, x: 250, y: 60, r: 120, c: '#ff40c0', pulse: 0.04 }, { every: 820, x: 600, y: 120, r: 90, c: '#40ffd0', pulse: 0.07 }], grade: '#a040c0', gradeA: 0.25, fg: 'foliage', fgEvery: 560, fgC: '#0a0410', vignette: 0.55 },
      waves: [
        [['foot-katana-t2', 'foot-spear-t2'], ['enemy-stone-warrior-tmnt', 'foot-katana-t2', 'foot-bow-t2']],
        [['enemy-triceraton-tmnt', 'foot-guan-dao-t2', 'foot-katana-t2'], ['enemy-stone-warrior-tmnt', 'enemy-stone-warrior-tmnt', 'foot-kunai-t2']],
        [['foot-katana-t3', 'foot-guan-dao-t3', 'enemy-triceraton-tmnt'], ['foot-lieutenant-t3', 'foot-bow-t2', 'enemy-stone-warrior-tmnt']],
        [['enemy-triceraton-tmnt', 'enemy-triceraton-tmnt', 'foot-katana-t3', 'foot-spear-t3'], ['foot-sai-t3', 'foot-lieutenant-t3', 'foot-katana-t3']],
      ],
      grunts: ['foot-katana-t2', 'foot-spear-t2', 'foot-bow-t2'],
      boss: 'boss-shredder-tmnt', bossName: 'SHREDDER',
      giant: { boss: 'boss-super-shredder-tmnt', name: 'SUPER SHREDDER', zord: 'zord-thunder-megazord-fighting-edition', zordName: 'THUNDER MEGAZORD', stage: 'lord-zedd-stage-fighting-edition', scale: 1.45, zordScale: 1.45, amb: { snd: [['tecno', 0.7], ['vento', 0.35]], dust: 30, dustC: '#c0e0ff', fog: { c: '#80ffb0', a: 0.07 }, lights: [{ every: 2000, x: 240, y: 110, r: 200, c: '#60ffa0', pulse: 0.03 }], grade: '#4080a0', gradeA: 0.2, vignette: 0.5 },
        grow: ['SHREDDER, VOCE FOI UM BOM ALIADO.', 'AGORA... SEJA GIGANTE!'], call: ['E A ULTIMA BATALHA!', 'THUNDER ZORDS, AGORA!'], intro: ['O PODER DA RITA E O MEU... SOU INVENCIVEL!'], defeat: 'NAO... NAO PODE SER...' },
      intro: ['ENTAO VOCES SAO OS HEROIS QUE ATRAVESSARAM A FENDA.', 'O DESTRUIDOR VAI ACABAR COM VOCES!'],
      defeat: 'ISSO... AINDA NAO ACABOU...',
      clear: 'A FENDA FOI SELADA!',
    },
  ];

  const ST = G.Story = {};
  // everything a cast phase needs, loaded: {flat, waves, props, boss, grunts}; null for the game's own phase
  ST.prep = async (ch) => {
    const P = G.CHAPTERS[ch];
    if (!P || !P.stage) return null;
    const C = G.Cast, base = await C.stage(P.stage);
    const L = Math.min(P.to, base.L) - P.from;
    const flat = { id: base.id, name: P.name, L, top: (x) => base.top(x + P.from), draw: (ctx, camX, t) => base.draw(ctx, camX + P.from, t) };
    const ids = new Set([].concat(...P.waves.map((w) => [].concat(...w)), P.grunts));
    const defs = {};
    for (const id of ids) defs[id] = await C.enemy(id).catch(() => null); // a missing one is skipped, not fatal
    const bossDef = Object.assign({}, await C.enemy(P.boss, 'boss'), { name: P.bossName });
    // the waves spread over the stretch, the boss at its end
    const span = L - G.W, n = P.waves.length;
    const waves = P.waves.map((groups, i) => ({ at: Math.round((span - 260) * i / n), groups: groups.map((g) => g.map((id) => defs[id]).filter(Boolean)) }));
    waves.push({ at: span, boss: true });
    // crates and barrels along the way
    const props = [], drops = ['food', 'coin', 'core'];
    for (let x = 420, i = 0; x < L - 200; x += 480 + (i % 3) * 60, i++) props.push([i % 2 ? 'barrel' : 'crate', x, [214, 244, 200, 230][i % 4], drops[i % 3]]);
    // people of the place, spread along it (they get out of the way of the fight)
    const npcs = [];
    for (const [i, id] of (P.npcs || []).entries()) { const d = await C.npc(id).catch(() => null); if (d) npcs.push([d, 160 + i * Math.round((L - 400) / Math.max(1, P.npcs.length)) + (i % 2) * 90]); }
    return { flat, waves, props, boss: bossDef, grunts: P.grunts.map((id) => defs[id]).filter(Boolean), chapter: P, amb: P.amb, npcs };
  };
  // start a phase: loads it first (the select screen, the next phase, test hooks); its cutscene first if it has one
  ST.begin = (sel, ch, noCut) => ST.prep(ch).then((prep) => ST.go(sel, ch, prep, noCut));
  ST.go = (sel, ch, prep, noCut) => {
    sel.chapter = ch; sel.prep = prep;
    const P = G.CHAPTERS[ch], play = () => G.setScene('game', sel);
    if (P.cutscene === 'tmnt' && !noCut) return G.sync(ST.tmntIntro()).then((steps) => G.setScene('cutscene', { steps, then: play }), play);
    play();
  };

  // ---------- the zord battle ----------
  // the giant, the zord and their stage, loaded; a prep for the game scene like the one of a phase
  ST.prepZord = async (ch) => {
    const P = G.CHAPTERS[ch], Z = P.giant, C = G.Cast;
    const base = await C.stage(Z.stage);
    // drawn at the size of a giant: the boss grown (scale), the zord as tall as it (zordScale)
    const giant = Object.assign({}, await C.enemy(Z.boss, 'boss', Z.scale || 1), { name: Z.name });
    giant.hp = Math.round(giant.hp * 0.8); giant.aggro = 0.3; // one against one: room to answer between its blows
    const zord = await C.hero(Z.zord, 0, Z.zordScale || 1);
    zord.name = Z.zordName; zord.title = 'ZORD';
    zord.titan = true; zord.tough = 0.45; zord.power = 2.6; // one zord against a boss made for a whole squad
    const flat = { id: base.id, name: Z.name, L: G.W, draw: base.draw };
    return { flat, waves: [{ at: 0, boss: true }], props: [], boss: giant, grunts: [], zord, chapter: { intro: Z.intro, defeat: Z.defeat, name: 'BATALHA DE ZORDS!' }, amb: Z.amb };
  };
  // the series moment: the boss is made to grow, the rangers call the zord, it rises
  ST.giantSteps = (ch, zp, leader, bossDef) => {
    const P = G.CHAPTERS[ch], Z = P.giant, CS = G.Cutscene, C = G.Cast;
    const rita = new Image(); rita.src = 'art/Menu/Personagens/13-rita.png';
    const fr = (def, ...names) => { if (!def || !def.frames) return null; for (const n of names) { const k = Object.keys(def.frames).filter((x) => x.startsWith(n)).sort()[0]; if (k) return def.frames[k]; } return def.frames[Object.keys(def.frames)[0]]; };
    const giantF = fr(zp.boss, 'idle'), bossF = fr(bossDef, 'idle') || giantF, /* the game's own Goldar has no cast frames: his cast drawing */ zordF = fr(zp.zord, 'taunt', 'attackfinisher', 'idle'), zordIdle = fr(zp.zord, 'idle');
    const fit = (f, s) => (f ? Math.min(s, (G.H - 66) / f.oy) : s); // never out of the top of the screen
    const face = (leader && (leader.panel || leader.portraitBig)) || null;
    const city = (ctx, t, dark) => { zp.flat.draw(ctx, 0, t); /* one screen: the rest of these pictures are other pieces of the arena */ if (dark) { ctx.fillStyle = `rgba(20,0,30,${dark})`; ctx.fillRect(0, 0, G.W, G.H); } };
    return [
      { dur: 170, music: 'boss', who: rita, name: true, lines: ['RITA REPULSA:'].concat(Z.grow), color: '#c040ff',
        draw(ctx, t) { city(ctx, t, 0.55); const k = Math.min(1, t / 30); if (rita.width) { const h = 230, w = rita.width * h / rita.height; ctx.globalAlpha = k; ctx.drawImage(rita, G.W - w * k - 10 + (1 - k) * 80, G.H - h - 40, w, h); ctx.globalAlpha = 1; } } },
      { dur: 200, sfx: 'roar', lines: [Z.name + '!'],
        draw(ctx, t) {
          city(ctx, t, 0.25); CS.rays(ctx, G.W / 2, G.H - 60, t, '#c040ff');
          const s = (0.8 + Math.min(1, t / 140) * 1.6) / (t < 100 ? 1 : Z.scale || 1), sh = t < 150 ? Math.sin(t * 1.7) * 3 : 0;
          CS.figure(ctx, t < 100 ? bossF : giantF, G.W / 2 + sh, G.H - 52, fit(t < 100 ? bossF : giantF, s), true);
          CS.lightning(ctx, t, 28);
          if (t % 28 === 0) G.Audio.sfx('thunder');
        } },
      { dur: 160, who: face, name: true, lines: [(leader ? leader.name : 'RANGERS') + ':'].concat(Z.call), color: '#40a0ff',
        draw(ctx, t) { city(ctx, t, 0.4); if (face && face.width) { const h = 200, w = face.width * h / face.height; ctx.imageSmoothingEnabled = false; ctx.drawImage(face, 20 + Math.min(0, (t - 20) * 4) , G.H - h - 50, w, h); } } },
      { dur: 220, sfx: 'morph', lines: [Z.zordName + ', ATIVAR!'], color: '#ffd040',
        draw(ctx, t) {
          city(ctx, t, 0.2); CS.rays(ctx, G.W / 2, G.H - 70, t, '#ffe070');
          const rise = Math.max(0, 1 - t / 120), y = G.H - 52 + rise * 220;
          CS.figure(ctx, t < 150 ? zordIdle : zordF, G.W / 2, y, fit(zordF.oy > zordIdle.oy ? zordF : zordIdle, 2.2 / (Z.zordScale || 1)), false);
          if (t === 120) G.Audio.sfx('boom');
          if (t > 118 && t < 132) { ctx.fillStyle = `rgba(255,255,255,${1 - (t - 118) / 14})`; ctx.fillRect(0, 0, G.W, G.H); }
        } },
    ];
  };

  // ---------- the TMNT world: their introduction animation, with our captions ----------
  ST.tmntIntro = async () => {
    const g = (G.CAST_GALLERY || []).find((x) => x.name.startsWith('CUTSCENE - INTRODUCTION'));
    if (!g) return [];
    // frames named <group>_<positions>.png: put each file at its positions
    const groups = {};
    for (const [src] of g.files) {
      const m = src.split('/').pop().match(/^(\d\d\w+?)_([\d_]+)\.png$/);
      if (!m) continue;
      const L = groups[m[1]] || (groups[m[1]] = []);
      for (const n of m[2].split('_')) L[+n] = src;
    }
    const load = async (name) => Promise.all((groups[name] || []).filter(Boolean).map((src) => G.Cast.img(src)));
    const CS = G.Cutscene, seq = async (name, loops, o) => CS.anim(await load(name), 5, loops, o);
    return Promise.all([
      seq('01Vernonloop', 3, { music: 'select', lines: ['ENQUANTO ISSO, DO OUTRO LADO DA FENDA...', 'CANAL 6, AO VIVO!'] }),
      seq('02Boxopen', 1, { lines: ['UMA CAIXA MISTERIOSA CHEGA AO ESTUDIO...'] }),
      seq('03Vernonscaredloop', 2, { lines: ['...E ALGO SE MEXE LA DENTRO!'] }),
      seq('04Statuetransition', 1, { lines: ['UMA ESTATUA BRILHANTE!'] }),
      seq('05Statuelightloop', 3, { lines: ['A MESMA LUZ DA FENDA DA RITA...'] }),
      seq('06Statuelightdarktransition', 1, { lines: ['...QUE SE APAGA DE REPENTE!'] }),
      seq('07Statuedarkloop', 2, {}),
      seq('08Statuedarkbeboptransition', 1, { lines: ['O CLA DO PE INVADIU A EMISSORA!'] }),
      seq('09Beboploop', 4, { lines: ['RANGERS E TARTARUGAS: AO RESGATE!'] }),
    ]).then((L) => L.filter((s) => s.dur > 0));
  };
})();
