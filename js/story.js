'use strict';
// Story mode: the phases, one after the other. Phase 1 is the game's own (Neon Harbor, putties, Goldar: game.js); the
// others are made of the cast (cast.js): a picture stage, waves of its enemies and one of its bosses. Beating a boss goes to
// the next phase with the same rangers, lives and score; the last one goes to the victory screen.
// A phase: stage = id in G.CAST_STAGES, from / to = the stretch of it that is played (game pixels: many TMNT stages climb or
// turn, so only their long flat stretch is used), waves = groups of enemy ids (each group comes when the last one is beaten),
// grunts = what is added when there are more rangers, boss = cast id, intro / defeat = its lines.
(function () {
  G.CHAPTERS = [
    { name: 'NEON HARBOR - PORTO NEON', clear: 'A FENDA SE ABRIU PARA OUTRO MUNDO!' },
    {
      name: 'CANAL 6 - A EMISSORA', stage: 'episode-01-jaw-breaking-news-tmnt', from: 0, to: 4400,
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
  // start a phase: loads it first (the select screen, the next phase, test hooks)
  ST.begin = (sel, ch) => ST.prep(ch).then((prep) => {
    sel.chapter = ch; sel.prep = prep;
    G.setScene('game', sel);
  });
})();
