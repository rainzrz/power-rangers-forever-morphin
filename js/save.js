'use strict';
// Story saves: 3 slots in localStorage, each with its date, play time, progress and the "morph" options chosen when it was made.
// Screens: 'saves' (choose / erase a slot) and 'morph' (options of a new save, then READY).
(function () {
  const KEY = 'forevermorphin.saves';
  const W = G.W, H = G.H, I = () => G.Input, U = G.UI;
  const SV = G.Save = { slots: [null, null, null], cur: -1 };
  try { const L = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(L)) L.slice(0, 3).forEach((s, i) => (SV.slots[i] = s || null)); } catch (_) { /* nothing saved */ }
  SV.store = () => { try { localStorage.setItem(KEY, JSON.stringify(SV.slots)); } catch (_) { /* storage blocked */ } };
  SV.active = () => SV.slots[SV.cur] || null;
  const today = () => new Date().toISOString().slice(0, 10);
  // game time: counted while playing, written now and then and when the match ends
  SV.tick = () => { const s = SV.active(); if (!s) return; s.ticks++; if (s.ticks % 600 === 0) SV.store(); };
  SV.finish = (won) => { const s = SV.active(); if (!s) return; s.date = today(); if (won) s.pct = 100; SV.store(); };
  SV.clock = (ticks) => { const t = Math.floor(ticks / 6), d = t % 10, s = Math.floor(t / 10); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') + '.' + d; };

  // options of a save; read in the game with G.mod('name')
  const MODS = [
    { k: 'onehitRangers', label: 'RANGERS DE 1 GOLPE', icon: 'X', tip: 'QUALQUER GOLPE DERRUBA UM RANGER DE UMA VEZ.' },
    { k: 'onehitEnemies', label: 'INIMIGOS DE 1 GOLPE', icon: '!', tip: 'QUALQUER GOLPE DERROTA UM INIMIGO, ATE O CHEFE.' },
    { k: 'moon', label: 'GRAVIDADE DA LUA', icon: 'o', tip: 'PULOS MAIS ALTOS E QUEDAS MAIS LENTAS.' },
    { k: 'tough', label: 'INIMIGOS MAIS FORTES', icon: '+', tip: 'OS INIMIGOS TEM 50% A MAIS DE VIDA.' },
    { k: 'infinite', label: 'VIDAS INFINITAS', icon: '~', tip: 'NINGUEM PERDE VIDAS. BOM PARA TREINAR.' },
    { k: 'swarm', label: 'MAXIMO DE INIMIGOS', icon: '#', tip: 'MAIS INIMIGOS ATACAM AO MESMO TEMPO.' },
  ];
  G.mod = (k) => { const s = G.sceneName === 'game' && !G.scene.versus && SV.active(); return !!(s && s.opts && s.opts[k]); };

  const sky = (ctx, t) => (U.menuBg ? U.menuBg(ctx, t) : U.backdrop(ctx, t));
  const wrap = (str, n) => str.split(' ').reduce((L, w) => { const l = L[L.length - 1]; if (l && (l + ' ' + w).length <= n) L[L.length - 1] = l + ' ' + w; else L.push(w); return L; }, []);

  // ---------------- choose a slot ----------------
  const BX = 36, BY = 16, BW = 408, BH = 238, SY = 50, SH = 50, SG = 6;
  G.scenes.saves = {
    enter() { this.t = 0; this.sel = Math.max(0, SV.cur); this.erase = -1; this.delPrev = true; },
    update() {
      this.t++;
      if (G.fade.dir) return;
      const M = I().mouse;
      const del = !!(I().keys.Delete || I().keys.KeyX), delHit = del && !this.delPrev; this.delPrev = del;
      if (I().any('up')) { this.sel = (this.sel + 2) % 3; this.erase = -1; G.Audio.sfx('select'); }
      if (I().any('down')) { this.sel = (this.sel + 1) % 3; this.erase = -1; G.Audio.sfx('select'); }
      const over = M.row(BX + 14, SY, BW - 28, SH + SG, 3);
      if (over >= 0) M.hot = true;
      if ([this.okR, this.delR, this.backR].some(U.hit)) M.hot = true;
      if (over >= 0 && (M.moved || M.click) && over !== this.sel) { this.sel = over; this.erase = -1; if (!M.click) G.Audio.sfx('select'); }
      if (I().any('cancel') || M.right || (M.click && U.hit(this.backR))) { G.Audio.sfx('back'); G.transition(() => G.setScene('title')); return; }
      if (delHit || (M.click && U.hit(this.delR))) { // erase: press twice
        if (!SV.slots[this.sel]) return;
        if (this.erase === this.sel) { SV.slots[this.sel] = null; SV.store(); this.erase = -1; G.Audio.sfx('hit'); } else { this.erase = this.sel; G.Audio.sfx('select'); }
        return;
      }
      if (I().any('confirm') || (M.click && (over >= 0 || U.hit(this.okR)))) {
        G.Audio.sfx('confirm'); SV.cur = this.sel;
        const s = SV.slots[this.sel];
        if (s) G.transition(() => G.setScene('select'));
        else G.transition(() => G.setScene('morph'));
      }
    },
    draw(ctx) {
      sky(ctx, this.t);
      ctx.fillStyle = 'rgba(10,6,24,0.45)'; ctx.fillRect(0, 0, W, H);
      U.box(ctx, BX, BY, BW, BH);
      U.title(ctx, 'ESCOLHA O SAVE', BY + 12);
      for (let i = 0; i < 3; i++) {
        const s = SV.slots[i], on = i === this.sel, x = BX + 14, y = SY + i * (SH + SG), w = BW - 28;
        ctx.fillStyle = '#0e081c'; ctx.fillRect(x, y, w, SH);
        ctx.fillStyle = s ? '#6028b0' : '#3a1c70'; ctx.fillRect(x + 2, y + 2, 34, SH - 4);
        ctx.fillStyle = s ? '#201638' : '#163834'; ctx.fillRect(x + 36, y + 2, w - 38, SH - 4);
        G.text(ctx, String(i + 1), x + 19, y + 18, s ? { c: '#ffffff', s: 2, a: 'c', ol: '#0e081c', ol1: true } : { c: '#6e58a8', s: 2, a: 'c' });
        if (s) {
          G.text(ctx, s.stage || 'PORTO NEON', x + 42, y + 6, U.WHITE);
          G.text(ctx, s.date, x + 42, y + 25, { c: '#e0d8f0', ol: '#0e081c' });
          G.text(ctx, SV.clock(s.ticks), x + 42, y + 36, { c: '#e0d8f0', ol: '#0e081c' });
          G.text(ctx, (s.pct || 0) + '%', x + w - 6, y + 6, Object.assign({ a: 'r' }, U.WHITE));
          const n = MODS.filter((m) => s.opts && s.opts[m.k]).length;
          if (n) G.text(ctx, n + (n > 1 ? ' OPCOES' : ' OPCAO'), x + w - 6, y + 36, { c: '#fff27a', a: 'r', ol: '#0e081c' });
        } else G.text(ctx, 'VAZIO', x + 42, y + 18, { c: '#a8c0b8', s: 2, ol: '#0c2420', ol1: true });
        if (this.erase === i) G.text(ctx, 'APERTE DEL DE NOVO PARA APAGAR', x + w / 2 + 18, y + 30, { c: '#ff6080', a: 'c', ol: '#0e081c' });
        if (on) { ctx.strokeStyle = '#ffd040'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, SH - 2); }
      }
      this.okR = U.hint(ctx, BX + 14, BY + BH - 22, 'ENTER', 'ESCOLHER');
      this.delR = U.hint(ctx, BX + 166, BY + BH - 22, 'DEL', 'APAGAR');
      this.backR = U.hint(ctx, BX + BW - 14, BY + BH - 22, 'ESC', 'VOLTAR', true);
    },
  };

  // ---------------- options of a new save ----------------
  const MX = 52, MY = 12, MW = 376, MH = 246, RY = 50, RH = 19, CBX = 236, TIP = { x: 258, y: 46, w: 160, h: 112 };
  const READY = MODS.length, READY_Y = 184;
  G.scenes.morph = {
    enter() { this.t = 0; this.sel = 0; this.opts = {}; },
    update() {
      this.t++;
      if (G.fade.dir) return;
      const M = I().mouse, n = MODS.length + 1;
      if (I().any('up')) { this.sel = (this.sel + n - 1) % n; G.Audio.sfx('select'); }
      if (I().any('down')) { this.sel = (this.sel + 1) % n; G.Audio.sfx('select'); }
      let over = M.row(MX + 10, RY - 4, CBX + 12 - MX - 10, RH, MODS.length);
      if (M.over(W / 2 - 80, READY_Y - 4, 160, 18)) over = READY;
      if (over >= 0) M.hot = true;
      if (U.hit(this.okR) || U.hit(this.backR)) M.hot = true;
      if (over >= 0 && (M.moved || M.click) && over !== this.sel) { this.sel = over; if (!M.click) G.Audio.sfx('select'); }
      if (I().any('cancel') || M.right || (M.click && U.hit(this.backR))) { G.Audio.sfx('back'); G.transition(() => G.setScene('saves')); return; }
      if (I().any('confirm') || (M.click && (over >= 0 || U.hit(this.okR)))) {
        if (this.sel < READY) { const k = MODS[this.sel].k; this.opts[k] = !this.opts[k]; G.Audio.sfx('select'); return; }
        SV.slots[SV.cur] = { created: today(), date: today(), ticks: 0, pct: 0, stage: 'PORTO NEON', opts: this.opts };
        SV.store();
        G.Audio.sfx('confirm');
        G.transition(() => G.setScene('story'));
      }
    },
    draw(ctx) {
      sky(ctx, this.t);
      ctx.fillStyle = 'rgba(10,6,24,0.45)'; ctx.fillRect(0, 0, W, H);
      U.box(ctx, MX, MY, MW, MH);
      U.title(ctx, 'OPCOES DO SAVE', MY + 12);
      MODS.forEach((m, i) => {
        const y = RY + i * RH, on = i === this.sel;
        G.text(ctx, m.label, CBX - 22, y, { c: on ? '#fff27a' : '#e0d8f0', a: 'r', ol: '#140a24' });
        G.text(ctx, m.icon, CBX - 12, y, { c: '#c8c0e0', a: 'c', ol: '#140a24' });
        ctx.fillStyle = on ? '#fff27a' : '#e0d8f0'; ctx.fillRect(CBX - 2, y - 3, 13, 13);
        ctx.fillStyle = '#0c0618'; ctx.fillRect(CBX, y - 1, 9, 9);
        if (this.opts[m.k]) G.text(ctx, '*', CBX + 5, y, { c: '#fff27a', a: 'c' }); // ticked
      });
      // explanation of the highlighted line
      ctx.fillStyle = '#1a0a30'; ctx.fillRect(TIP.x, TIP.y, TIP.w, TIP.h);
      ctx.strokeStyle = '#f4f0ff'; ctx.lineWidth = 1; ctx.strokeRect(TIP.x + 0.5, TIP.y + 0.5, TIP.w - 1, TIP.h - 1);
      const tip = this.sel < READY ? MODS[this.sel].tip : 'QUANDO ESTIVER FELIZ COM AS SUAS ESCOLHAS, APERTE PRONTO PARA COMECAR.';
      wrap(tip, 24).forEach((l, i) => G.text(ctx, l, TIP.x + 7, TIP.y + 8 + i * 11, { c: '#e0d8f0' }));
      if (this.sel === READY) U.brush(ctx, W / 2, READY_Y - 4, 160);
      G.text(ctx, 'PRONTO!', W / 2, READY_Y, Object.assign({ a: 'c' }, this.sel === READY ? U.GOLD : U.WHITE));
      this.okR = U.hint(ctx, MX + 20, MY + MH - 26, 'ENTER', 'ESCOLHER');
      this.backR = U.hint(ctx, MX + MW - 20, MY + MH - 26, 'ESC', 'VOLTAR', true);
    },
  };
})();
