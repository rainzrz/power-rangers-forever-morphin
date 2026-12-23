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
      giant: { boss: 'boss-goldar-fighting-edition', name: 'GOLDAR GIGANTE', zord: 'zord-megazord-snes', zordName: 'MEGAZORD', stage: 'megazord-stage-a-fighting-edition',
        grow: ['GOLDAR, SEU INUTIL! TOME MAIS PODER...', 'FACAM MEU MONSTRO CRESCER!'], call: ['ELE FICOU GIGANTE!', 'PRECISAMOS DO PODER DOS ZORDS!'], intro: ['AGORA EU SOU DO TAMANHO DA MINHA IRA!'], defeat: 'MINHA RAINHA... ME PERDOE...' },
    },
    {
      name: 'CANAL 6 - A EMISSORA', cutscene: 'tmnt', stage: 'episode-01-jaw-breaking-news-tmnt', from: 0, to: 4400,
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
      name: 'ZOOLOGICO DA CIDADE', stage: 'episode-04-rumble-in-the-zoo-tmnt', from: 0, to: 1900,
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
      name: 'CANAIS DO PORTO', stage: 'episode-05-king-of-the-spill-tmnt', from: 0, to: 2300,
      waves: [
        [['enemy-mouser-tmnt', 'enemy-mouser-tmnt', 'foot-wrench'], ['foot-lugwrench', 'foot-wrench', 'enemy-mouser-tmnt']],
        [['enemy-roadkill-rodney-tmnt', 'foot-wrench', 'foot-tonfa'], ['enemy-mother-mouser-tmnt', 'enemy-mouser-tmnt', 'foot-lugwrench']],
        [['foot-tonfa', 'foot-wrench', 'foot-lugwrench', 'enemy-roadkill-rodney-tmnt'], ['enemy-mother-mouser-tmnt', 'foot-lieutenant', 'foot-wrench']],
      ],
      grunts: ['foot-wrench', 'foot-tonfa', 'enemy-mouser-tmnt'],
      boss: 'boss-leatherhead-tmnt', bossName: 'LEATHERHEAD',
      giant: { boss: 'boss-leatherhead-tmnt', name: 'LEATHERHEAD GIGANTE', zord: 'zord-ninja-megazord-fighting-edition', zordName: 'NINJA MEGAZORD', stage: 'megazord-stage-b-fighting-edition', scale: 1.4,
        grow: ['UM CROCODILO? QUE ADORAVEL...', 'QUE ELE FIQUE ENORME!'], call: ['A RITA ESTA AJUDANDO OS VILOES DESTE MUNDO!', 'NINJA ZORDS, AGORA!'], intro: ['AGORA EU ENGULO VOCES DE UMA VEZ!'], defeat: 'DE VOLTA... PRO PANTANO...' },
      intro: ['ESSE PANTANO E MEU TERRITORIO!', 'NINGUEM SAI DAQUI INTEIRO!'],
      defeat: 'VOLTO PRO PANTANO... POR ENQUANTO...',
      clear: 'OS CANAIS ESTAO LIMPOS!',
    },
    {
      name: 'TELHADOS DA CIDADE', stage: 'episode-07-roof-running-reptiles-tmnt', from: 0, to: 2200,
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
      name: 'A FABRICA', stage: 'episode-12-it-won-t-fly-tmnt', from: 0, to: 4400,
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
      name: 'O TECNODROMO', stage: 'episode-13-technodrome-redux-tmnt', from: 0, to: 4300,
      waves: [
        [['foot-katana-t2', 'foot-spear-t2'], ['enemy-stone-warrior-tmnt', 'foot-katana-t2', 'foot-bow-t2']],
        [['enemy-triceraton-tmnt', 'foot-guan-dao-t2', 'foot-katana-t2'], ['enemy-stone-warrior-tmnt', 'enemy-stone-warrior-tmnt', 'foot-kunai-t2']],
        [['foot-katana-t3', 'foot-guan-dao-t3', 'enemy-triceraton-tmnt'], ['foot-lieutenant-t3', 'foot-bow-t2', 'enemy-stone-warrior-tmnt']],
        [['enemy-triceraton-tmnt', 'enemy-triceraton-tmnt', 'foot-katana-t3', 'foot-spear-t3'], ['foot-sai-t3', 'foot-lieutenant-t3', 'foot-katana-t3']],
      ],
      grunts: ['foot-katana-t2', 'foot-spear-t2', 'foot-bow-t2'],
      boss: 'boss-shredder-tmnt', bossName: 'SHREDDER',
      giant: { boss: 'boss-super-shredder-tmnt', name: 'SUPER SHREDDER', zord: 'zord-thunder-megazord-fighting-edition', zordName: 'THUNDER MEGAZORD', stage: 'lord-zedd-stage-fighting-edition', scale: 1.2,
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
    const flat = { id: base.id, name: P.name, L, draw: (ctx, camX, t) => base.draw(ctx, camX + P.from, t) };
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
    return { flat, waves, props, boss: bossDef, grunts: P.grunts.map((id) => defs[id]).filter(Boolean), chapter: P };
  };
  // start a phase: loads it first (the select screen, the next phase, test hooks); its cutscene first if it has one
  ST.begin = (sel, ch, noCut) => ST.prep(ch).then((prep) => ST.go(sel, ch, prep, noCut));
  ST.go = (sel, ch, prep, noCut) => {
    sel.chapter = ch; sel.prep = prep;
    const P = G.CHAPTERS[ch], play = () => G.setScene('game', sel);
    if (P.cutscene === 'tmnt' && !noCut) return ST.tmntIntro().then((steps) => G.setScene('cutscene', { steps, then: play }), play);
    play();
  };

  // ---------- the zord battle ----------
  // the giant, the zord and their stage, loaded; a prep for the game scene like the one of a phase
  ST.prepZord = async (ch) => {
    const P = G.CHAPTERS[ch], Z = P.giant, C = G.Cast;
    const base = await C.stage(Z.stage);
    const giant = Object.assign({}, await C.enemy(Z.boss, 'boss'), { name: Z.name });
    if (Z.scale) { giant.build = { s: Z.scale }; giant.hw = Math.round(giant.hw * Z.scale); giant.hh = Math.round(giant.hh * Z.scale); giant.hp = Math.round(giant.hp * 1.2); }
    const zord = await C.hero(Z.zord);
    zord.name = Z.zordName; zord.title = 'ZORD';
    const flat = { id: base.id, name: Z.name, L: Math.max(G.W, base.L), draw: base.draw };
    return { flat, waves: [{ at: 0, boss: true }], props: [], boss: giant, grunts: [], zord, chapter: { intro: Z.intro, defeat: Z.defeat, name: 'BATALHA DE ZORDS!' } };
  };
  // the series moment: the boss is made to grow, the rangers call the zord, it rises
  ST.giantSteps = (ch, zp, leader, bossDef) => {
    const P = G.CHAPTERS[ch], Z = P.giant, CS = G.Cutscene, C = G.Cast;
    const rita = new Image(); rita.src = 'art/Menu/Personagens/13-rita.png';
    const fr = (def, ...names) => { for (const n of names) { const k = Object.keys(def.frames).filter((x) => x.startsWith(n)).sort()[0]; if (k) return def.frames[k]; } return def.frames[Object.keys(def.frames)[0]]; };
    const bossF = fr(bossDef, 'idle', 'r01'), giantF = fr(zp.boss, 'idle', 'r01'), zordF = fr(zp.zord, 'r02', 'taunt', 'idle', 'r01'), zordIdle = fr(zp.zord, 'idle', 'r01');
    const face = (leader && (leader.panel || leader.portraitBig)) || null;
    const city = (ctx, t, dark) => { zp.flat.draw(ctx, Math.max(0, (zp.flat.L - G.W) / 2) + Math.sin(t * 0.01) * 10, t); if (dark) { ctx.fillStyle = `rgba(20,0,30,${dark})`; ctx.fillRect(0, 0, G.W, G.H); } };
    return [
      { dur: 170, music: 'boss', who: rita, name: true, lines: ['RITA REPULSA:'].concat(Z.grow), color: '#c040ff',
        draw(ctx, t) { city(ctx, t, 0.55); const k = Math.min(1, t / 30); if (rita.width) { const h = 230, w = rita.width * h / rita.height; ctx.globalAlpha = k; ctx.drawImage(rita, G.W - w * k - 10 + (1 - k) * 80, G.H - h - 40, w, h); ctx.globalAlpha = 1; } } },
      { dur: 200, sfx: 'roar', lines: [Z.name + '!'],
        draw(ctx, t) {
          city(ctx, t, 0.25); CS.rays(ctx, G.W / 2, G.H - 60, t, '#c040ff');
          const s = 0.8 + Math.min(1, t / 140) * 1.6, sh = t < 150 ? Math.sin(t * 1.7) * 3 : 0;
          CS.figure(ctx, t < 100 ? bossF : giantF, G.W / 2 + sh, G.H - 40, s, true);
          CS.lightning(ctx, t, 28);
          if (t % 28 === 0) G.Audio.sfx('boom');
        } },
      { dur: 160, who: face, name: true, lines: [(leader ? leader.name : 'RANGERS') + ':'].concat(Z.call), color: '#40a0ff',
        draw(ctx, t) { city(ctx, t, 0.4); if (face && face.width) { const h = 200, w = face.width * h / face.height; ctx.imageSmoothingEnabled = false; ctx.drawImage(face, 20 + Math.min(0, (t - 20) * 4) , G.H - h - 50, w, h); } } },
      { dur: 220, sfx: 'morph', lines: [Z.zordName + ', ATIVAR!'], color: '#ffd040',
        draw(ctx, t) {
          city(ctx, t, 0.2); CS.rays(ctx, G.W / 2, G.H - 70, t, '#ffe070');
          const rise = Math.max(0, 1 - t / 120), y = G.H - 40 + rise * 220;
          CS.figure(ctx, t < 150 ? zordIdle : zordF, G.W / 2, y, 2.2, false);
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
