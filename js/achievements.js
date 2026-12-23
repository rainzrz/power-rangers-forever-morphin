'use strict';
// Achievements system: persistent stats + 10 unlockable trophies in localStorage,
// top-right unlock toast notification, and modern dark-slate Achievements screen.
(function () {
  const KEY = 'forevermorphin.achievements';
  const W = G.W, H = G.H, I = () => G.Input;

  const LIST = [
    { id: 'morph1',    num: '01', title: 'É hora de morfar!',           desc: 'Morfe pela primeira vez',                 stat: 'morphs',         goal: 1 },
    { id: 'kills100',  num: '02', title: 'Defensor de Alameda dos Anjos', desc: 'Vença 100 inimigos comuns',             stat: 'enemies',        goal: 100 },
    { id: 'kills500',  num: '03', title: 'Patrulheiro experiente',      desc: 'Vença 500 inimigos comuns',               stat: 'enemies',        goal: 500 },
    { id: 'kills1000', num: '04', title: 'Exército de um homem só',     desc: 'Vença 1.000 inimigos comuns',             stat: 'enemies',        goal: 1000 },
    { id: 'boss1',     num: '05', title: 'Primeira vitória',            desc: 'Vença seu primeiro chefe',                stat: 'bosses',         goal: 1 },
    { id: 'boss20',    num: '06', title: 'Caçador de monstros',         desc: 'Vença 20 chefes',                         stat: 'bosses',         goal: 20 },
    { id: 'boss50',    num: '07', title: 'Pesadelo de Rita',            desc: 'Vença 50 chefes',                         stat: 'bosses',         goal: 50 },
    { id: 'super1',    num: '08', title: 'Poder Máximo!',               desc: 'Use um golpe Super com 2 barras',         stat: 'supers',         goal: 1 },
    { id: 'nodmg',     num: '09', title: 'Invencível',                  desc: 'Complete uma fase sem sofrer dano',       stat: 'noDamageClears', goal: 1 },
    { id: 'combo10',   num: '10', title: 'Combinação perfeita',         desc: 'Acerte 10 golpes seguidos sem sofrer dano', stat: 'maxStreak',    goal: 10 },
  ];

  const A = G.Achievements = {
    list: LIST,
    data: { stats: { morphs: 0, enemies: 0, bosses: 0, supers: 0, noDamageClears: 0, maxStreak: 0 }, unlocked: {} },
    queue: [],
    toast: null,
  };

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && typeof raw === 'object') {
        if (raw.stats && typeof raw.stats === 'object') Object.assign(A.data.stats, raw.stats);
        if (raw.unlocked && typeof raw.unlocked === 'object') A.data.unlocked = raw.unlocked;
      }
    } catch (_) { /* no saved achievements */ }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(A.data)); } catch (_) { /* storage blocked */ }
  }
  function todayBR() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return dd + '/' + mm + '/' + d.getFullYear();
  }
  load();

  function check() {
    let changed = false;
    for (const item of LIST) {
      if (A.data.unlocked[item.id]) continue;
      if ((A.data.stats[item.stat] || 0) >= item.goal) {
        A.data.unlocked[item.id] = todayBR();
        A.queue.push(item);
        if (G.Audio && G.Audio.sfx) G.Audio.sfx('power');
        changed = true;
      }
    }
    return changed;
  }

  A.add = (stat, delta = 1) => {
    A.data.stats[stat] = (A.data.stats[stat] || 0) + delta;
    check();
    save();
  };
  A.setMax = (stat, val) => {
    if (val > (A.data.stats[stat] || 0)) {
      A.data.stats[stat] = val;
      check();
      save();
    }
  };
  A.unlockedCount = () => LIST.filter((it) => !!A.data.unlocked[it.id]).length;

  A.updateToast = () => {
    if (A.toast) {
      A.toast.t++;
      if (A.toast.t >= A.toast.dur) A.toast = null;
    }
    if (!A.toast && A.queue.length) {
      A.toast = { item: A.queue.shift(), t: 0, dur: 210 };
    }
  };

  function drawTrophy(ctx, x, y, num, unlocked, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const body = unlocked ? '#f09438' : '#5e6e8a';
    const shade = unlocked ? '#b85c18' : '#3a4862';
    const inner = unlocked ? '#1e120a' : '#101828';
    // handles
    ctx.fillStyle = shade;
    ctx.fillRect(0, 3, 2, 7);
    ctx.fillRect(16, 3, 2, 7);
    ctx.fillRect(0, 3, 4, 2);
    ctx.fillRect(14, 3, 4, 2);
    ctx.fillRect(1, 8, 4, 2);
    ctx.fillRect(13, 8, 4, 2);
    // cup
    ctx.fillStyle = body;
    ctx.fillRect(3, 1, 12, 11);
    ctx.fillStyle = shade;
    ctx.fillRect(4, 12, 10, 2);
    ctx.fillRect(7, 14, 4, 3);
    ctx.fillStyle = body;
    ctx.fillRect(5, 17, 8, 2);
    ctx.fillRect(3, 19, 12, 2);
    // inner badge for number
    ctx.fillStyle = inner;
    ctx.fillRect(4.5, 3, 9, 7);
    G.uiText(ctx, num, 9, 3.2, { size: 6.2, bold: true, c: unlocked ? '#ffd28a' : '#96a8c6', a: 'c' });
    ctx.restore();
  }

  A.drawToast = (ctx) => {
    if (!A.toast) return;
    const { item, t, dur } = A.toast;
    const slideIn = Math.min(1, t / 18);
    const slideOut = t > dur - 22 ? Math.max(0, (dur - t) / 22) : 1;
    const e = Math.min(1 - Math.pow(1 - slideIn, 3), slideOut);
    const tw = 168, th = 32;
    const x = Math.round(W - 8 - tw + (1 - e) * (tw + 16)), y = 8;
    ctx.save();
    ctx.fillStyle = 'rgba(12,18,34,0.96)';
    ctx.fillRect(x, y, tw, th);
    ctx.strokeStyle = '#f08830';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
    ctx.fillStyle = '#f08830';
    ctx.fillRect(x, y, 2.5, th);
    drawTrophy(ctx, x + 7, y + 5.5, item.num, true, 1);
    G.uiText(ctx, 'CONQUISTA DESBLOQUEADA', x + 31, y + 5, { size: 6.2, bold: true, c: '#f4a24c', maxW: tw - 36 });
    G.uiText(ctx, item.title, x + 31, y + 15, { size: 7.5, bold: true, c: '#eef2fb', maxW: tw - 36 });
    ctx.restore();
  };

  // ---------------- Achievements Scene ----------------
  G.scenes.achievements = {
    enter() { this.t = 0; },
    update() {
      this.t++;
      if (G.fade.dir) return;
      const M = I().mouse;
      if (G.UI.hit(this.backR)) M.hot = true;
      if (I().any('cancel') || M.right || (M.click && G.UI.hit(this.backR))) {
        G.Audio.sfx('back');
        G.transition(() => G.setScene('title'));
      }
    },
    draw(ctx) {
      // deep navy-slate background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0b1222');
      bg.addColorStop(1, '#070c18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // header
      G.uiText(ctx, 'CONQUISTAS', 12, 8, { size: 13, bold: true, c: '#eef2fb' });
      const done = A.unlockedCount();
      G.uiText(ctx, done + ' / ' + LIST.length + ' DESBLOQUEADAS', W - 12, 12, { size: 7.5, bold: true, c: '#f4a24c', a: 'r' });
      ctx.fillStyle = '#1e2a44';
      ctx.fillRect(12, 27, W - 24, 1);

      // 2 columns x 5 rows grid
      const startX = 12, startY = 34, cardW = 224, cardH = 38, colGap = 8, rowGap = 4;
      LIST.forEach((item, idx) => {
        const col = Math.floor(idx / 5), row = idx % 5;
        const x = startX + col * (cardW + colGap);
        const y = startY + row * (cardH + rowGap);
        const date = A.data.unlocked[item.id];
        const unlocked = !!date;
        const val = Math.min(item.goal, A.data.stats[item.stat] || 0);
        const ratio = item.goal > 0 ? val / item.goal : 0;

        // card surface
        ctx.fillStyle = unlocked ? '#182136' : '#131b2e';
        ctx.fillRect(x, y, cardW, cardH);
        ctx.strokeStyle = unlocked ? '#2c3d5e' : '#202d48';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cardW - 1, cardH - 1);
        if (unlocked) {
          ctx.fillStyle = '#f08830';
          ctx.fillRect(x, y, 2, cardH);
        }

        // trophy icon
        drawTrophy(ctx, x + 7, y + 8, item.num, unlocked, 1);

        // texts
        const tx = x + 31;
        const rightText = unlocked ? date : (val.toLocaleString('pt-BR') + ' / ' + item.goal.toLocaleString('pt-BR'));
        G.uiText(ctx, item.title, tx, y + 6, { size: 7.8, bold: true, c: unlocked ? '#f4a24c' : '#eef2fb', maxW: 138 });
        G.uiText(ctx, rightText, x + cardW - 8, y + 7, { size: 6.5, c: unlocked ? '#f0b878' : '#8a9ab8', a: 'r' });
        G.uiText(ctx, item.desc, tx, y + 18, { size: 6.6, c: '#98a8c4', maxW: cardW - 39 });

        // progress bar
        const bx = tx, by = y + cardH - 6, bw = cardW - 39, bh = 2.5;
        ctx.fillStyle = '#232f48';
        ctx.fillRect(bx, by, bw, bh);
        if (ratio > 0) {
          ctx.fillStyle = unlocked ? '#f08830' : '#e8b838';
          ctx.fillRect(bx, by, Math.max(2, bw * ratio), bh);
        }
      });

      this.backR = G.UI.hint(ctx, W - 12, H - 20, 'ESC', 'VOLTAR', true);
    },
  };
})();
