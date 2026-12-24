'use strict';
// Story mode: choose the phase to play (after the select screen). Every phase can be chosen; the cursor starts on the
// phase of the save, phases already beaten in this save are marked. From the chosen phase the story goes on as usual.
// arg: the select screen's choice (the rangers); ESC goes back to it with the same rangers.
(function () {
  const W = G.W, H = G.H, I = () => G.Input, U = G.UI;
  const BX = 8, BY = 6, BW = W - 16, BH = H - 12;
  const LX = BX + 12, LY = 40, RH = 25, LW = 196;           // the list
  const PX = LX + LW + 10, PY = 36, PW = BX + BW - 12 - PX, PH = Math.round(PW * 9 / 16); // the preview
  const shots = {};                                          // chapter -> {im, sx, sy, sw, sh} once loaded

  const short = (P) => P.name.replace(/^NEON HARBOR - /, '');
  const bossOf = (P, i) => P.bossName || (i === 0 ? 'GOLDAR' : '?');
  // the picture of a phase: its stage at the stretch that is played (the first phase: the painted Neon Harbor street)
  const shot = (i) => {
    if (shots[i] !== undefined) return shots[i];
    shots[i] = null;
    const P = G.CHAPTERS[i];
    const st = P.stage && (G.CAST_STAGES || []).find((s) => s.id === P.stage);
    const src = st ? 'art/' + st.ground[0][0].split('/').map(encodeURIComponent).join('/') : G.ARTPACK && G.ARTPACK.bg && G.ARTPACK.bg.street && G.ARTPACK.bg.street.img;
    if (!src) return null;
    G.loadImg(src).then((im) => {
      const sh = st ? Math.min(im.height, im.width < 700 ? im.height : 300) : im.height, sw = Math.min(im.width, sh * PW / PH);
      const sx = Math.min(im.width - sw, Math.max(0, st ? (P.from || 0) * sh / H + 40 : 0));
      shots[i] = { im, sx, sy: im.height - sh, sw, sh };
    }).catch(() => {});
    return null;
  };

  G.scenes.phases = {
    enter(sel) {
      this.t = 0; this.sel = sel || []; this.loading = false; this.ready = null;
      const sv = G.Save.active();
      this.cur = Math.min(G.CHAPTERS.length - 1, (sv && sv.chapter) || 0);
      this.done = new Set((sv && sv.cleared) || []);
      const q = new URLSearchParams(location.search); // test hooks: &ph=N cursor on phase N, &phgo=1 plays it
      if (q.get('ph')) this.cur = +q.get('ph');
      if (q.get('phgo') && !G.phgo) { G.phgo = 1; const any = G.Input.any; G.Input.any = (k) => (k === 'confirm' && G.sceneName === 'phases') || any.call(G.Input, k); }
      G.CHAPTERS.forEach((_, i) => shot(i));
    },
    update() {
      this.t++;
      if (this.ready && !G.fade.dir) { const r = this.ready; this.ready = null; G.transition(() => G.Story.go(r.sel, r.ch, r.prep)); } // loaded: go (a transition is ignored during a fade)
      if (G.fade.dir || this.loading) return;
      const M = I().mouse, n = G.CHAPTERS.length;
      if (I().any('up')) { this.cur = (this.cur + n - 1) % n; G.Audio.sfx('select'); }
      if (I().any('down')) { this.cur = (this.cur + 1) % n; G.Audio.sfx('select'); }
      const over = M.row(LX, LY - 4, LW, RH, n);
      if (over >= 0) M.hot = true;
      if ([this.okR, this.backR].some(U.hit)) M.hot = true;
      if (over >= 0 && (M.moved || M.click) && over !== this.cur) { this.cur = over; if (!M.click) G.Audio.sfx('select'); }
      if (I().any('cancel') || M.right || (M.click && U.hit(this.backR))) { G.Audio.sfx('back'); G.transition(() => G.setScene('select', { back: true })); return; }
      if (I().any('confirm') || (M.click && (over >= 0 || U.hit(this.okR)))) {
        G.Audio.sfx('go');
        const ch = this.cur, sel = this.sel;
        if (!ch) { G.transition(() => G.setScene('game', sel)); return; }
        this.loading = true; // the phase loads first, then the fade
        G.sync(G.Story.prep(ch)).then((prep) => { this.ready = { ch, sel, prep }; }, (e) => { G.errors && G.errors.push(String(e)); this.loading = false; });
      }
    },
    draw(ctx) {
      U.menuBg ? U.menuBg(ctx, this.t) : U.backdrop(ctx, this.t);
      ctx.fillStyle = 'rgba(10,6,24,0.45)'; ctx.fillRect(0, 0, W, H);
      U.box(ctx, BX, BY, BW, BH);
      U.title(ctx, 'ESCOLHA A FASE', BY + 12);
      // the list
      G.CHAPTERS.forEach((P, i) => {
        const on = i === this.cur, y = LY + i * RH;
        ctx.fillStyle = on ? '#3a2278' : '#0e081c'; ctx.fillRect(LX, y - 4, LW, RH - 3);
        if (on) { ctx.fillStyle = '#ffd040'; ctx.fillRect(LX, y - 4, 2, RH - 3); ctx.fillRect(LX + LW - 2, y - 4, 2, RH - 3); }
        G.text(ctx, String(i + 1), LX + 10, y + 1, on ? { c: '#fff27a', s: 2, a: 'c', ol: '#0e081c', ol1: true } : { c: '#8a78c0', s: 2, a: 'c' });
        G.text(ctx, short(P), LX + 22, y + 1, { c: on ? '#ffffff' : '#c8c0e0', ol: '#0e081c' });
        G.text(ctx, bossOf(P, i) + (P.giant ? ' + ZORD' : ''), LX + 22, y + 10, { c: on ? '#ffb0d0' : '#7a6aa0', ol: '#0e081c' });
        if (this.done.has(i)) G.text(ctx, 'OK', LX + LW - 6, y + 5, { c: '#70ff90', a: 'r', ol: '#0e081c' });
      });
      // the preview
      const P = G.CHAPTERS[this.cur], s = shots[this.cur];
      ctx.fillStyle = '#05030c'; ctx.fillRect(PX - 2, PY - 2, PW + 4, PH + 4);
      if (s) {
        const pan = (Math.sin(this.t / 90) * 0.5 + 0.5) * Math.max(0, Math.min(s.im.width - s.sx - s.sw, s.sw * 0.4)); // slow look along the stage
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(s.im, s.sx + pan, s.sy, s.sw, s.sh, PX, PY, PW, PH);
        ctx.imageSmoothingEnabled = false;
      } else G.text(ctx, '...', PX + PW / 2, PY + PH / 2 - 4, { c: '#8a78c0', a: 'c' });
      ctx.strokeStyle = '#ffd040'; ctx.lineWidth = 1; ctx.strokeRect(PX - 1.5, PY - 1.5, PW + 3, PH + 3);
      let y = PY + PH + 8;
      G.text(ctx, 'FASE ' + (this.cur + 1), PX, y, U.GOLD); y += 18;
      G.text(ctx, P.name, PX, y, { c: '#ffffff', ol: '#0e081c' }); y += 11;
      G.text(ctx, 'CHEFE: ' + bossOf(P, this.cur), PX, y, { c: '#ffb0d0', ol: '#0e081c' }); y += 11;
      if (P.giant) { G.text(ctx, 'BATALHA DE ZORD: ' + P.giant.zordName, PX, y, { c: '#80d0ff', ol: '#0e081c' }); y += 11; }
      if (this.done.has(this.cur)) G.text(ctx, 'JA CONCLUIDA NESTE SAVE', PX, y, { c: '#70ff90', ol: '#0e081c' });
      if (this.loading) U.toast(ctx, 'CARREGANDO...', 30);
      this.okR = U.hint(ctx, BX + 14, BY + BH - 22, 'ENTER', 'JOGAR');
      this.backR = U.hint(ctx, BX + BW - 14, BY + BH - 22, 'ESC', 'VOLTAR', true);
    },
  };
})();
