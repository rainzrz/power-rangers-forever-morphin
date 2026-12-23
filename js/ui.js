'use strict';
// Look shared by the menu panels (options, bonus modes, online): patterned backdrop, framed box, big title,
// purple brush behind the chosen row, key hints at the bottom. Plus G.UI.list(): a scene that is just a list of choices.
(function () {
  const W = G.W, H = G.H, U = G.UI = {};
  const I = () => G.Input;
  const T = { title: { c: '#ffffff', s: 2, a: 'c', ol: '#0e081c', ol1: true } };
  U.WHITE = { c: '#f2f0fa', s: 2, ol: '#0e081c', ol1: true };
  U.GOLD = { grad: ['#fff48a', '#f2ae20'], s: 2, ol: '#1a0e08', ol1: true };
  const style = (on, a) => Object.assign({}, on ? U.GOLD : U.WHITE, { a });

  // dark violet with big faded shards (cached)
  let pat = null;
  U.backdrop = (ctx, t = 0) => {
    if (!pat) {
      pat = G.makeCanvas(160, 120); const g = pat.getContext('2d');
      g.fillStyle = '#140a28'; g.fillRect(0, 0, 160, 120);
      g.fillStyle = '#201040';
      for (const [x, y] of [[20, 0], [100, 60]]) { g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + 34, y + 24); g.lineTo(x + 22, y + 58); g.lineTo(x + 4, y + 50); g.closePath(); g.fill(); }
    }
    const o = Math.round(t * 0.15) % 160;
    for (let x = -o; x < W; x += 160) for (let y = 0; y < H; y += 120) ctx.drawImage(pat, x, y);
  };
  // framed box: high-contrast deep dark indigo interior with clean double border
  U.box = (ctx, x, y, w, h, dark) => {
    ctx.fillStyle = dark ? 'rgba(12,16,30,0.95)' : '#16102c'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#e8e4f6'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
    ctx.strokeStyle = dark ? '#4a5678' : '#584490'; ctx.lineWidth = 1; ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  };
  U.title = (ctx, str, y) => G.text(ctx, str, W / 2, y, T.title);
  // clean high-contrast selection pill with gold side accents
  U.brush = (ctx, cx, y, w, h = 18) => {
    const x0 = Math.round(cx - w / 2);
    ctx.fillStyle = '#3a2278'; ctx.fillRect(x0, y, w, h);
    ctx.fillStyle = '#7c52d8'; ctx.fillRect(x0, y, w, 1);
    ctx.fillStyle = '#ffd040'; ctx.fillRect(x0, y, 2, h); ctx.fillRect(x0 + w - 2, y, 2, h);
  };
  // key cap + word; returns the area, so a click on it can work like the key
  U.hint = (ctx, x, y, key, word, right) => { // right: x is where it ends
    const kw = Math.max(13, G.textW(key) + 6);
    if (right) x -= kw + 6 + G.textW(word, 1) + 2;
    ctx.fillStyle = '#181226'; ctx.fillRect(x, y + 1, kw, 13);
    ctx.fillStyle = '#8c8aa0'; ctx.fillRect(x, y, kw, 12);
    ctx.fillStyle = '#b4b2c8'; ctx.fillRect(x + 1, y + 1, kw - 2, 3);
    G.text(ctx, key, x + kw / 2, y + 3, { c: '#1c1630', a: 'c' });
    const tw = G.text(ctx, word, x + kw + 6, y + 3, { c: '#e6e2f4', s: 1, ol: '#0e081c' });
    return { x, y: y - 2, w: kw + 6 + tw, h: 18 };
  };
  U.hit = (r) => r && I().mouse.over(r.x, r.y, r.w, r.h);
  // short message in the middle of the box ("EM BREVE")
  U.toast = (ctx, msg, t) => {
    if (!msg || t <= 0) return;
    ctx.globalAlpha = Math.min(1, t / 15);
    const w = G.textW(msg, 2) + 28;
    ctx.fillStyle = '#140a24'; ctx.fillRect(W / 2 - w / 2, H / 2 - 13, w, 26);
    ctx.strokeStyle = '#fff27a'; ctx.lineWidth = 1; ctx.strokeRect(W / 2 - w / 2 + 0.5, H / 2 - 12.5, w - 1, 25);
    G.text(ctx, msg, W / 2, H / 2 - 6, style(true, 'c'));
    ctx.globalAlpha = 1;
  };

  // a scene that is a list of choices. o: { title, items: [{ label, go: scene } | { label, soon: true }], dark, box: [x, y, w, h] }
  U.list = (o) => ({
    enter() { this.t = 0; this.sel = 0; this.msg = 0; },
    rowY(i) { return o.rowsY + i * 22; },
    update() {
      this.t++; if (this.msg > 0) this.msg--;
      if (G.fade.dir) return;
      const M = I().mouse, n = o.items.length;
      if (I().any('up')) { this.sel = (this.sel + n - 1) % n; G.Audio.sfx('select'); }
      if (I().any('down')) { this.sel = (this.sel + 1) % n; G.Audio.sfx('select'); }
      const over = M.row(W / 2 - 100, this.rowY(0) - 4, 200, 22, n);
      if (over >= 0) M.hot = true;
      if (over >= 0 && (M.moved || M.click) && over !== this.sel) { this.sel = over; if (!M.click) G.Audio.sfx('select'); }
      if (U.hit(this.backR) || U.hit(this.okR)) M.hot = true;
      if (I().any('cancel') || M.right || (M.click && U.hit(this.backR))) { G.Audio.sfx('back'); G.transition(() => G.setScene(o.back || 'title')); return; }
      if (I().any('confirm') || (M.click && (over >= 0 || U.hit(this.okR)))) {
        const it = o.items[this.sel];
        if (it.go) { G.Audio.sfx('confirm'); G.transition(() => G.setScene(it.go, it.arg)); } else { G.Audio.sfx('back'); this.msg = 70; }
      }
    },
    draw(ctx) {
      const [x, y, w, h] = o.box;
      if (o.dark) { ctx.fillStyle = '#0c1020'; ctx.fillRect(0, 0, W, H); } else U.backdrop(ctx, this.t);
      U.box(ctx, x, y, w, h, o.dark);
      U.title(ctx, o.title, y + 12);
      o.items.forEach((it, i) => {
        const on = i === this.sel, ry = this.rowY(i);
        if (on && !o.dark) U.brush(ctx, W / 2, ry - 3, 250);
        G.text(ctx, it.label, W / 2, ry, style(on, 'c'));
      });
      this.okR = U.hint(ctx, x + 24, y + h - 22, 'ENTER', 'ESCOLHER');
      this.backR = U.hint(ctx, x + w - 22, y + h - 22, 'ESC', 'VOLTAR', true);
      U.toast(ctx, this.msg > 0 && 'EM BREVE', this.msg);
    },
  });

  G.scenes.bonus = U.list({ title: 'MODOS BONUS', box: [90, 56, 300, 152], rowsY: 98, items: [{ label: 'VERSUS (ATE 3 X 3)', go: 'select', arg: { versus: true } }, { label: 'SANDBOX (TESTAR TUDO)', go: 'sandbox' }, { label: 'SPEED RUN' }] });
  G.scenes.online = U.list({ title: 'JOGAR ONLINE', dark: true, box: [8, 6, W - 16, H - 12], rowsY: 120, items: [{ label: 'PARTIDA RAPIDA' }, { label: 'CONVIDAR' }] });
})();
