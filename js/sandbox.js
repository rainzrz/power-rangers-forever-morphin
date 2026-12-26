'use strict';
// Sandbox: pick a stage, a hero, enemies, a boss and NPCs from a table, press JOGAR and fight them with no waves and no
// game over (they come back when beaten). The GALERIA tab shows the cutscenes, menus and effects pictures.
// The list is G.CAST (art/elenco.js, tools/pack_cast.py) plus the rangers and putties of the game itself.
(function () {
  const W = G.W, H = G.H, C = () => G.Cast, U = () => G.UI;
  const TABS = ['CENARIO', 'HEROI', 'INIMIGOS', 'CHEFE', 'NPCS', 'GALERIA'];
  const LIST = { x: 6, y: 30, w: 224, row: 11, rows: 17 }, PREV = { x: 238, y: 30, w: 236, h: 178 };
  const PLAY = { x: 386, y: 244, w: 88, h: 20 }, CLEAR = { x: 300, y: 244, w: 80, h: 20 };
  const MAXN = 9;
  // what was picked, kept while the game is open
  const cfg = { stage: null, hero: { kind: 'ranger', i: 0 }, skin: 0, enemies: {}, boss: null, npcs: [] };
  const SB = { cfg };
  G.Sandbox = SB;

  // ---------- the rows of each tab ----------
  function rows(tab) {
    const cast = (cat) => C().list(cat).map((c) => ({ id: c.id, name: c.name, cast: c }));
    switch (TABS[tab]) {
      case 'CENARIO': return [{ id: null, name: 'RUA NEON (FASE DO JOGO)' }].concat((G.CAST_STAGES || []).map((s) => ({ id: s.id, name: s.name, stage: s })));
      case 'HEROI': return (G.HEROES || []).map((h, i) => ({ id: 'r' + i, name: h.name, ranger: h, i })).concat(cast('hero'), cast('zord'));
      case 'INIMIGOS': return Object.keys(G.ENEMIES).map((k) => ({ id: k, name: G.ENEMIES[k].name, own: G.ENEMIES[k] })).concat(cast('enemy'));
      case 'CHEFE': return [{ id: null, name: 'NENHUM' }, { id: 'GOLDAR', name: 'GOLDAR (FASE DO JOGO)', own: G.BOSS }].concat(cast('boss'));
      case 'NPCS': return cast('npc');
      case 'GALERIA': return (G.CAST_GALLERY || []).map((g, i) => ({ id: i, name: g.cat.toUpperCase() + ': ' + g.name, gal: g }))
        .concat(G.CAST.map((c) => ({ id: 'anim:' + c.id, name: 'ANIMACOES: ' + c.name, cast: c })));
    }
    return [];
  }
  const picked = (tab, r) => {
    switch (TABS[tab]) {
      case 'CENARIO': return cfg.stage === r.id;
      case 'HEROI': return r.ranger ? cfg.hero.kind === 'ranger' && cfg.hero.i === r.i : cfg.hero.kind === 'cast' && cfg.hero.id === r.id;
      case 'INIMIGOS': return cfg.enemies[r.id] || 0;
      case 'CHEFE': return cfg.boss ? cfg.boss.id === r.id && !!cfg.boss.giant === !!r.giant : r.id === null;
      case 'NPCS': return cfg.npcs.includes(r.id);
    }
    return false;
  };
  function choose(tab, r, dir = 1) {
    switch (TABS[tab]) {
      case 'CENARIO': cfg.stage = r.id; break;
      case 'HEROI':
        if (r.ranger) { cfg.hero = { kind: 'ranger', i: r.i }; cfg.skin = 0; }
        else if (cfg.hero.id === r.id) cfg.skin = (cfg.skin + dir + r.cast.skins.length + 1) % (r.cast.skins.length + 1); // again: next skin
        else { cfg.hero = { kind: 'cast', id: r.id }; cfg.skin = 0; }
        break;
      case 'INIMIGOS': {
        const n = G.clamp((cfg.enemies[r.id] || 0) + dir, 0, MAXN);
        if (n) cfg.enemies[r.id] = n; else delete cfg.enemies[r.id];
        break;
      }
      case 'CHEFE': cfg.boss = r.id === null ? null : { id: r.id, giant: !!r.giant }; break;
      case 'NPCS': { const i = cfg.npcs.indexOf(r.id); if (i >= 0) cfg.npcs.splice(i, 1); else if (dir > 0) cfg.npcs.push(r.id); break; }
      case 'GALERIA': S.galI = 0; break;
    }
  }

  // ---------- the scene ----------
  const S = {
    enter() {
      this.t = 0; this.tab = this.tab || 1; this.sel = this.sel || 0; this.top = this.top || 0; this.galI = 0; this.animI = 0; this.loading = null; this.msg = ''; this.msgT = 0; this.prevK = {};
      this.dev = G.Input.byId.kb1;
      if (SB.ach) { G.Achievements = SB.ach; SB.ach = null; } // back from a sandbox game: achievements count again
      if (!G.CAST) { this.msg = 'RODE python tools/pack_cast.py'; this.msgT = 400; }
      // test hook: ?scene=sandbox&sb=stage:<id>,hero:<id>,enemy:<id>*3,boss:<id>,npc:<id>,tab:2,go:1
      const q = new URLSearchParams(location.search).get('sb');
      if (q && !SB.hooked) {
        SB.hooked = true;
        for (const part of q.split(',')) {
          const [k, v0] = part.split(':'), [v, n] = (v0 || '').split('*');
          if (k === 'stage') cfg.stage = v;
          if (k === 'hero') { cfg.hero = /^\d+$/.test(v) ? { kind: 'ranger', i: +v } : { kind: 'cast', id: v }; cfg.skin = +n || 0; }
          if (k === 'enemy') cfg.enemies[v] = +n || 1;
          if (k === 'boss') cfg.boss = { id: v };
          if (k === 'npc') cfg.npcs.push(v);
          if (k === 'tab') this.tab = +v;
          if (k === 'sel') this.sel = +v;
          if (k === 'go') this.play();
        }
      }
    },
    get rows() { return rows(this.tab); },
    update() {
      this.t++; if (this.msgT > 0) this.msgT--;
      if (this.loading) return;
      const I = G.Input, m = I.mouse, L = this.rows, n = L.length;
      for (const d of I.devices) if (d.connected && (d.p.confirm || d.p.start || d.p.left || d.p.right || d.p.up || d.p.down)) this.dev = d.type === 'mouse' ? this.dev : d;
      if (I.any('cancel') || I.any('back')) { G.Audio.sfx('back'); G.transition(() => G.setScene('bonus')); return; }
      // tabs: Q / E, Tab, or a click
      const tw = W / TABS.length;
      const K = I.keys || {}, hit = (c) => K[c] && !this.prevK[c];
      if (hit('KeyQ')) this.setTab(this.tab - 1);
      if (hit('KeyE') || hit('Tab')) this.setTab(this.tab + 1);
      this.prevK = { KeyQ: K.KeyQ, KeyE: K.KeyE, Tab: K.Tab };
      for (let i = 0; i < TABS.length; i++) if (m.click && m.over(i * tw, 6, tw, 16)) this.setTab(i);
      // the list
      const mv = (I.any('down') ? 1 : 0) - (I.any('up') ? 1 : 0);
      if (mv && n) { this.sel = (this.sel + mv + n) % n; G.Audio.sfx('select'); }
      if (m.wheel && m.over(LIST.x, LIST.y, LIST.w, LIST.row * LIST.rows)) this.top += m.wheel * 3;
      const over = m.row(LIST.x, LIST.y, LIST.w, LIST.row, LIST.rows);
      if (over >= 0 && this.top + over < n && (m.moved || m.click || m.right)) { if (this.sel !== this.top + over) { this.sel = this.top + over; this.animI = 0; this.galI = 0; } }
      this.sel = G.clamp(this.sel, 0, Math.max(0, n - 1));
      if (this.sel < this.top) this.top = this.sel;
      if (this.sel >= this.top + LIST.rows) this.top = this.sel - LIST.rows + 1;
      this.top = G.clamp(this.top, 0, Math.max(0, n - LIST.rows));
      const r = L[this.sel];
      if (r && ((over >= 0 && m.click) || I.any('confirm'))) { choose(this.tab, r, 1); G.Audio.sfx('confirm'); }
      if (r && over >= 0 && m.right) { choose(this.tab, r, -1); G.Audio.sfx('back'); }
      // the preview: left / right (or a click on it) changes the animation or the picture
      const side = (I.any('right') ? 1 : 0) - (I.any('left') ? 1 : 0) || (m.click && m.over(PREV.x, PREV.y, PREV.w, PREV.h) ? (m.x > PREV.x + PREV.w / 2 ? 1 : -1) : 0);
      if (side && r) { if (r.gal) this.galI = (this.galI + side + r.gal.files.length) % r.gal.files.length; else this.animI += side; G.Audio.sfx('select'); }
      if (m.click && m.over(PLAY.x, PLAY.y, PLAY.w, PLAY.h) || I.any('start')) this.play();
      if (m.click && m.over(CLEAR.x, CLEAR.y, CLEAR.w, CLEAR.h)) { cfg.enemies = {}; cfg.boss = null; cfg.npcs = []; G.Audio.sfx('back'); }
    },
    setTab(i) { this.tab = (i + TABS.length) % TABS.length; this.sel = 0; this.top = 0; this.animI = 0; this.galI = 0; G.Audio.sfx('select'); },
    // load what was picked, then into the game
    async play() {
      if (this.loading) return;
      this.loading = 'CARREGANDO...';
      G.Audio.sfx('go');
      try {
        const game = await SB.prepare(cfg);
        const hero = await (cfg.hero.kind === 'cast' ? C().hero(cfg.hero.id, cfg.skin) : Promise.resolve((G.HEROES[cfg.hero.i] || G.HEROES[0])));
        const sel = [{ slot: 0, dev: this.dev || G.Input.byId.kb1, hero }];
        sel.sandbox = game;
        this.loading = null;
        const sim = +new URLSearchParams(location.search).get('sbsim'); // test hook: straight in, then N ticks
        if (sim) { G.setScene('game', sel); G.simulate(sim); return; }
        G.transition(() => G.setScene('game', sel));
      } catch (e) {
        console.error(e); (G.errors || []).push('sandbox: ' + String(e.stack || e).slice(0, 300)); this.loading = null; this.msg = String(e.message || e).toUpperCase().slice(0, 70); this.msgT = 300;
      }
    },
    draw(ctx) {
      U().backdrop(ctx, this.t);
      const tw = W / TABS.length;
      TABS.forEach((t, i) => {
        const on = i === this.tab;
        ctx.fillStyle = on ? '#3a2278' : '#16102c'; ctx.fillRect(i * tw + 2, 6, tw - 4, 16);
        if (on) { ctx.fillStyle = '#ffd040'; ctx.fillRect(i * tw + 2, 21, tw - 4, 1); }
        G.text(ctx, t, i * tw + tw / 2, 10, { c: on ? '#fff27a' : '#b8a8d8', a: 'c', ol: '#0e081c' });
      });
      // list
      const L = this.rows;
      U().box(ctx, LIST.x - 4, LIST.y - 4, LIST.w + 8, LIST.row * LIST.rows + 8);
      for (let k = 0; k < LIST.rows && this.top + k < L.length; k++) {
        const i = this.top + k, r = L[i], y = LIST.y + k * LIST.row, p = picked(this.tab, r);
        if (i === this.sel) { ctx.fillStyle = '#3a2278'; ctx.fillRect(LIST.x, y - 1, LIST.w, LIST.row); }
        const mark = typeof p === 'number' ? (p ? p + 'X' : '') : p ? '>' : '';
        G.text(ctx, r.name.replace(/&/g, 'E').slice(0, 33), LIST.x + 14, y + 1, { c: p ? '#fff27a' : '#e6e2f4' });
        if (mark) G.text(ctx, mark, LIST.x + 2, y + 1, { c: '#80ff90' });
      }
      if (L.length > LIST.rows) { // scroll bar
        const h = LIST.row * LIST.rows, bh = Math.max(8, h * LIST.rows / L.length), by = LIST.y + (h - bh) * this.top / (L.length - LIST.rows);
        ctx.fillStyle = '#584490'; ctx.fillRect(LIST.x + LIST.w - 2, by, 2, bh);
      }
      if (!L.length) G.text(ctx, 'NADA AQUI AINDA', LIST.x + LIST.w / 2, LIST.y + 20, { c: '#8a7ab0', a: 'c' });
      // preview
      U().box(ctx, PREV.x - 4, PREV.y - 4, PREV.w + 8, PREV.h + 8, true);
      const r = L[this.sel];
      if (r) this.drawPreview(ctx, r);
      // what is picked + buttons
      const hero = cfg.hero.kind === 'cast' ? (C().byId(cfg.hero.id) || {}).name + (cfg.skin ? ' / ' + C().byId(cfg.hero.id).skins[cfg.skin - 1].name : '') : (G.HEROES[cfg.hero.i] || {}).name;
      const ne = Object.values(cfg.enemies).reduce((a, b) => a + b, 0);
      const stage = cfg.stage ? (G.CAST_STAGES.find((s) => s.id === cfg.stage) || {}).name : 'RUA NEON';
      G.text(ctx, 'HEROI: ' + String(hero).slice(0, 26), 6, 238, { c: '#e6e2f4', ol: '#0e081c' });
      G.text(ctx, 'CENARIO: ' + String(stage).slice(0, 24), 6, 248, { c: '#e6e2f4', ol: '#0e081c' });
      G.text(ctx, 'INIMIGOS: ' + ne + '  CHEFE: ' + (cfg.boss ? cfg.boss.id.slice(0, 16).toUpperCase() : '-') + '  NPCS: ' + cfg.npcs.length, 6, 258, { c: '#e6e2f4', ol: '#0e081c' });
      for (const [b, label, hot] of [[CLEAR, 'LIMPAR', false], [PLAY, 'JOGAR', true]]) {
        const over = G.Input.mouse.over(b.x, b.y, b.w, b.h);
        ctx.fillStyle = hot ? (over ? '#ffd040' : '#f2ae20') : over ? '#584490' : '#2c1858'; ctx.fillRect(b.x, b.y, b.w, b.h);
        G.text(ctx, label, b.x + b.w / 2, b.y + 7, { c: hot ? '#1a0e08' : '#ffffff', a: 'c' });
      }
      G.text(ctx, 'CLIQUE: ESCOLHER   DIREITO: TIRAR   Q/E: ABAS   SETAS: ANIMACAO   START: JOGAR', W / 2, 224, { c: '#8a7ab0', a: 'c' });
      if (this.msgT > 0) U().toast(ctx, this.msg, this.msgT);
      if (this.loading) { ctx.fillStyle = 'rgba(8,4,16,0.7)'; ctx.fillRect(0, 0, W, H); G.text(ctx, this.loading, W / 2, H / 2 - 6, Object.assign({ a: 'c' }, U().GOLD)); }
    },
    drawPreview(ctx, r) {
      const cx = PREV.x + PREV.w / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(PREV.x, PREV.y, PREV.w, PREV.h); ctx.clip();
      if (r.gal || r.stage) { // a picture
        const files = r.gal ? r.gal.files : r.stage.ground.concat(r.stage.back), f = files[this.galI % files.length];
        const im = picture(f[0]);
        if (im) { const k = Math.min(PREV.w / im.width, (PREV.h - 14) / im.height); ctx.imageSmoothingEnabled = k < 1; ctx.drawImage(im, cx - im.width * k / 2, PREV.y + (PREV.h - 14 - im.height * k) / 2, im.width * k, im.height * k); ctx.imageSmoothingEnabled = false; }
        else G.text(ctx, 'CARREGANDO...', cx, PREV.y + 70, { c: '#8a7ab0', a: 'c' });
        G.text(ctx, (this.galI % files.length + 1) + '/' + files.length + '  ' + f[0].split('/').pop().slice(0, 30), cx, PREV.y + PREV.h - 10, { c: '#b8a8d8', a: 'c' });
      } else if (r.cast) { // a character of the cast: its animations, one after the other
        const fr = frameSet(r.cast, TABS[this.tab] === 'HEROI' && cfg.hero.id === r.id ? cfg.skin : 0); // the picked hero in the picked skin
        const names = animsOf(r.cast, TABS[this.tab] === 'GALERIA');
        const [a, parts] = names[((this.animI % names.length) + names.length) % names.length];
        if (fr) {
          const list = (as) => [].concat(...as.map((p) => Object.keys(fr).filter((k) => k.replace(/_\d+$/, '') === p).sort())).map((k) => fr[k]);
          show(ctx, list(parts), list(r.cast.roles.idle ? [r.cast.roles.idle] : parts), Math.floor(this.t / 6), 0, this.t);
        } else G.text(ctx, 'CARREGANDO...', cx, PREV.y + 70, { c: '#8a7ab0', a: 'c' });
        G.text(ctx, '< ' + a.toUpperCase() + ' (' + (names.findIndex((n) => n[0] === a) + 1) + '/' + names.length + ') >', cx, PREV.y + PREV.h - 10, { c: '#fff27a', a: 'c' });
        if (r.cast.skins.length) G.text(ctx, 'SKINS: ' + (r.cast.skins.length + 1) + (TABS[this.tab] === 'HEROI' ? ' (CLIQUE DE NOVO)' : ''), cx, PREV.y + 4, { c: '#b8a8d8', a: 'c' });
      } else if (r.ranger || r.own) { // the game's own rangers and putties
        const def = r.ranger || r.own, an = def.anims.idle, tot = an.f.reduce((s, x) => s + x[1], 0);
        let t = this.t % tot, pose = an.f[0][0];
        for (const x of an.f) { if (t < x[1]) { pose = x[0]; break; } t -= x[1]; }
        const L = an.f.map((x) => def.frames[x[0]]).filter(Boolean);
        if (def.frames[pose]) show(ctx, L, L, L.indexOf(def.frames[pose]), r.ranger ? 2 : 0); // the rangers all at the same size
      } else G.text(ctx, r.name, cx, PREV.y + 70, { c: '#e6e2f4', a: 'c' });
      ctx.restore();
    },
  };
  // the animations to look through, [[label, parts], ...]: what the game uses (standing first), or every one in the gallery
  function animsOf(c, all) {
    const R = c.roles, out = [], used = new Set();
    const add = (parts) => { const k = parts.join('+'); if (parts[0] && !used.has(k)) { used.add(k); out.push([parts[0], parts]); } };
    for (const k of ['idle', 'walk', 'run', 'jump', 'jumpfall']) add([R[k]]);
    R.attacks.forEach(add);
    for (const k of ['block', 'hurt', 'hurt2', 'fall', 'bounce', 'down', 'getup', 'stun', 'death', 'taunt', 'warp']) add([R[k]]);
    if (all) for (const a of Object.keys(c.anims)) if (!/^fx_|fx\d*$/.test(a)) add([a]);
    return out;
  }
  // a drawing in the preview box, feet on its floor. The size comes from the usual standing drawing (the middle one of them, so
  // that a hop or an open wing does not make the whole character small), or is given (size); an animation that would leave the
  // box (a long whip, a jump) is drawn smaller. Each animation is in the middle of the box
  function show(ctx, L, idle, i, size, t = 0) {
    const f = L[((i % L.length) + L.length) % L.length];
    if (!f) return;
    const S = idle.length ? idle : L, mid = (F, k) => F.map(k).sort((a, b) => a - b)[(F.length - 1) >> 1];
    const B = L.reduce((b, g) => [Math.min(b[0], -g.ox), Math.max(b[1], g.w - g.ox), Math.max(b[2], g.oy), Math.max(b[3], g.h - g.oy)], [1e9, -1e9, 1, 0]);
    const top = PREV.y + 12, fy = PREV.y + PREV.h - 18, room = PREV.w - 8, tall = fy - top, K = Math.max(2, G.UIK || 1);
    let z = size || Math.min(3, tall * 0.94 / mid(S, (g) => g.oy), room * 0.94 / mid(S, (g) => g.w));
    z = Math.min(z, (tall + 4) / B[2], room / (B[1] - B[0]), B[3] > 0 ? 14 / B[3] : 9);
    if (z > 1) z = Math.floor(z * K + 0.01) / K; // whole screen pixels: every pixel of the drawing the same size
    const x = PREV.x + PREV.w / 2 - (B[0] + B[1]) / 2 * z;
    ctx.fillStyle = 'rgba(20,8,30,0.45)'; ctx.beginPath(); ctx.ellipse(Math.round(x), fy, Math.max(8, Math.min(60, mid(S, (g) => g.w) * z * 0.4)), 4, 0, 0, Math.PI * 2); ctx.fill();
    const br = L.length === 1 && idle.length === 1 && L[0] === idle[0] ? (1 + Math.sin(t * 0.075)) * z : 0; // one drawing: breathes, as in the game
    ctx.imageSmoothingEnabled = z < 1; ctx.imageSmoothingQuality = 'high';
    const y = fy - f.oy * z;
    ctx.drawImage(f.c, Math.round(x - f.ox * z), Math.round(y) + br * f.oy / f.h, f.w * z, f.h * z - br);
    ctx.imageSmoothingEnabled = false;
  }
  // pictures and frames for the preview, loaded in the background
  const pics = {}, fsets = {};
  function picture(src) {
    if (!(src in pics)) { pics[src] = null; C().img(src).then((im) => { pics[src] = im; }, () => {}); }
    return pics[src];
  }
  function frameSet(c, skin) {
    const k = c.id + ':' + skin;
    if (!(k in fsets)) { fsets[k] = null; C().frames(c, skin).then((f) => { fsets[k] = f; }, () => {}); }
    return fsets[k];
  }
  G.scenes.sandbox = S;

  // ---------- in the game ----------
  // everything the game needs, loaded: {stage, enemies: [[def, n]], boss: def, npcs: [def]}
  SB.prepare = async (c) => {
    const out = { stage: null, enemies: [], boss: null, npcs: [] };
    if (c.stage) out.stage = await C().stage(c.stage);
    for (const id in c.enemies) out.enemies.push([G.ENEMIES[id] || await C().enemy(id), c.enemies[id]]);
    if (c.boss) out.boss = c.boss.id === 'GOLDAR' ? G.BOSS : await C().enemy(c.boss.id, 'boss', c.boss.giant ? 1.7 : 1);
    for (const id of c.npcs) out.npcs.push(await C().npc(id));
    return out;
  };
  SB.setup = (sc, sb) => {
    sc.flat = sb.stage; sc.props = []; sc.waveI = 1e9;
    if (G.Achievements) { SB.ach = G.Achievements; G.Achievements = null; } // infinite lives: nothing counts here
    sc.banner = { title: 'SANDBOX', sub: sb.stage ? sb.stage.name : 'RUA NEON', t: 0, dur: 120 };
    sc.npcs = sb.npcs.map((d, i) => new G.Cast.Npc(d, sc.camX + 60 + ((i * 97) % 360), G.FLOOR_TOP + 10 + ((i * 37) % 70)));
    sc.sbT = 30;
    for (const p of sc.players) p.lives = 9;
  };
  // wave after wave of what was picked: a new one a little after the last one is beaten
  SB.update = (sc) => {
    for (const p of sc.players) if (p.lives < 9) p.lives = 9;
    for (const n of sc.npcs) n.update(sc);
    const sb = sc.sandbox, left = sc.enemies.filter((e) => e.state !== 'dying').length + sc.spawnQueue.length;
    if (left) { sc.sbT = 120; return; }
    if (--sc.sbT > 0) return;
    let i = 0;
    for (const [def, n] of sb.enemies) for (let k = 0; k < n; k++) sc.spawnQueue.push({ type: def, how: i % 3 === 2 ? 'warp' : i++ % 2 ? 'left' : 'right', delay: i * 18 });
    if (sb.boss && (!sc.boss || sc.boss.remove)) {
      const x = sc.camX + G.W * 0.72;
      sc.boss = sb.boss === G.BOSS ? new G.Boss(G.BOSS, x, 214) : new G.Enemy(sb.boss, x, 214);
      sc.boss.facing = -1; sc.boss.entering = false;
      if (!(sc.boss instanceof G.Boss)) sc.boss.startWarp();
      sc.enemies.push(sc.boss);
      G.Audio.sfx('warp');
    }
    sc.sbT = 120;
  };
})();
