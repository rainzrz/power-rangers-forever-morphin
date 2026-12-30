'use strict';
// In-game HUD: up to 6 player panels (portrait, lives, score, segmented HP, special meter), boss bar, banners
(function () {
  const H = {};
  G.HUD = H;
  const PW = 78;

  function panelX(i) { return 3 + i * 79.5; }

  H.drawPlayers = (ctx, scene) => {
    const ps = scene.players;
    const slots = 6;
    let shownJoin = false;
    for (let i = 0; i < slots; i++) {
      const x = Math.round(panelX(i)), y = 3;
      const p = ps.find((q) => q.slot === i);
      if (!p) {
        if (!shownJoin && scene.canJoin()) {
          shownJoin = true;
          ctx.fillStyle = 'rgba(18,10,26,0.55)'; ctx.fillRect(x, y, PW, 24);
          if ((G.frame >> 5) % 2) G.text(ctx, 'P' + (i + 1) + ' START', x + PW / 2, y + 9, { c: '#ffffff', a: 'c', ol: '#120a1a' });
        }
        continue;
      }
      const col = p.def.color;
      // backdrop
      ctx.fillStyle = 'rgba(18,10,26,0.6)'; ctx.fillRect(x, y, PW, 25);
      // portrait box
      ctx.fillStyle = '#120a1a'; ctx.fillRect(x, y + 4, 21, 21);
      ctx.fillStyle = col; ctx.fillRect(x + 1, y + 5, 19, 19);
      ctx.fillStyle = G.shade(col, 0.45); ctx.fillRect(x + 2, y + 6, 17, 17);
      if (p.def.panel) H.drawPanel(ctx, p.def.panel, x + 1, y + 5, 19);
      else { ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 6, 17, 17); ctx.clip(); G.drawArt(ctx, p.def.portrait, x + 1, y + 5, 20, 20); ctx.restore(); }
      if (scene.versus) { ctx.fillStyle = G.VS.colors[p.side]; ctx.fillRect(x, y + 25, 21, 2); }
      if (p.out) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x + 1, y + 5, 19, 19); }
      // lives + score
      G.text(ctx, 'x' + Math.max(0, p.lives), x + 1, y - 1, { c: '#ffffff', ol: '#120a1a' });
      if (p.def.save) G.text(ctx, 'N' + p.def.save.lv, x + 16, y - 1, { c: '#fff27a', ol: '#120a1a' }); // level (inventory.js)
      G.text(ctx, String(p.score).padStart(6, '0'), x + PW - 1, y + 1, { c: '#ffffff', a: 'r', ol: '#120a1a' });
      // HP segmented bar
      const bx = x + 23, by = y + 10, segs = 10, sw = 5;
      ctx.fillStyle = '#120a1a'; ctx.fillRect(bx - 1, by - 1, segs * (sw + 1) + 1, 7);
      const hpSeg = (p.hp / p.maxHp) * segs;
      const low = p.hp / p.maxHp < 0.3 && (G.frame >> 3) % 2;
      for (let s = 0; s < segs; s++) {
        const fill = G.clamp(hpSeg - s, 0, 1);
        ctx.fillStyle = '#3a2a40'; ctx.fillRect(bx + s * (sw + 1), by, sw, 5);
        if (fill > 0) {
          const w = Math.max(1, Math.round(sw * fill));
          ctx.fillStyle = low ? '#ffffff' : col; ctx.fillRect(bx + s * (sw + 1), by, w, 5);
          ctx.fillStyle = low ? '#ffffff' : G.shade(col, 1.4); ctx.fillRect(bx + s * (sw + 1), by, w, 1);
          ctx.fillStyle = G.shade(col, 0.6); ctx.fillRect(bx + s * (sw + 1), by + 4, w, 1);
        }
      }
      // special meter (2 charges)
      const my = y + 18;
      for (let s = 0; s < 2; s++) {
        const mx = bx + s * 30;
        ctx.fillStyle = '#120a1a'; ctx.fillRect(mx - 1, my - 1, 30, 5);
        ctx.fillStyle = '#2a2448'; ctx.fillRect(mx, my, 28, 3);
        const f = G.clamp((p.meter - s * 50) / 50, 0, 1);
        if (f > 0) {
          const full = f >= 1;
          ctx.fillStyle = full ? ((G.frame >> 2) % 2 ? '#fff6a0' : '#ffc030') : '#4a90ff';
          ctx.fillRect(mx, my, Math.round(28 * f), 3);
          ctx.fillStyle = full ? '#ffffff' : '#a0d0ff'; ctx.fillRect(mx, my, Math.round(28 * f), 1);
        }
      }
      if (p.brain && p.hitCount < 3) G.text(ctx, 'CPU', x + 1, y + 27, { c: '#b0a8d0', ol: '#120a1a' });
      if (p.meter >= 100 && (G.frame >> 4) % 2) G.text(ctx, 'SUPER', x + PW - 1, y + 27, { c: '#fff27a', a: 'r', ol: '#c02040' });
      // combo counter
      if (p.hitCount >= 3) {
        const s = 1;
        G.text(ctx, p.hitCount + ' HITS!', x + 4, y + 29, { c: '#fff27a', ol: '#c02040', s });
      }
    }
  };

  // a bust (tools/cut_portraits.py) is only the top of the square picture: 1 / BUST of its height
  const BUST = H.BUST = 128 / 98;
  // the ranger's select-screen picture (its _painel.png), cut to the head and shoulders, in a size x size square
  H.drawPanel = (ctx, img, x, y, size) => {
    const w = img.width, h = img.height, cw = img.bust ? h * BUST * 0.56 : w * 0.56, sx = (w - cw) / 2, sy = h * (img.bust ? BUST : 1) * 0.04;
    const sm = ctx.imageSmoothingEnabled;
    // pixel-art panels (a few art pixels per screen pixel) stay sharp; painted ones are filtered
    ctx.imageSmoothingEnabled = cw > size * G.UIK * 1.5; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, cw, cw, x, y, size, size);
    ctx.imageSmoothingEnabled = sm;
  };

  H.drawBoss = (ctx, boss) => {
    const x = 90, y = 250, w = 300;
    G.text(ctx, boss.def.name, x, y - 11, { c: '#ffcc30', ol: '#120a1a' });
    ctx.fillStyle = '#120a1a'; ctx.fillRect(x - 2, y - 2, w + 4, 10);
    ctx.fillStyle = '#3a1020'; ctx.fillRect(x, y, w, 6);
    const f = boss.hp / boss.maxHp;
    // layered bars: each layer = 1/3 of hp
    const layers = ['#ff3050', '#ff8a20', '#ffd040'];
    const per = 1 / 3;
    const li = Math.min(2, Math.floor(f / per - 1e-6));
    if (li > 0) { ctx.fillStyle = G.shade(layers[li - 1], 0.8); ctx.fillRect(x, y, w, 6); }
    const lf = (f - li * per) / per;
    ctx.fillStyle = layers[Math.max(0, li)]; ctx.fillRect(x, y, Math.round(w * lf), 6);
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.5; ctx.fillRect(x, y, Math.round(w * lf), 1); ctx.globalAlpha = 1;
    if (boss.rage && (G.frame >> 3) % 2) G.text(ctx, 'FURIA!', x + w, y - 11, { c: '#ff3050', a: 'r', ol: '#120a1a' });
  };

  H.drawGo = (ctx) => {
    if ((G.frame >> 4) % 2) return;
    const x = G.W - 70, y = 110;
    G.text(ctx, 'GO!', x, y, { c: '#fff27a', s: 3, ol: '#c02040' });
    ctx.fillStyle = '#fff27a';
    for (let i = 0; i < 9; i++) ctx.fillRect(x + 54 + i, y + 10 - (9 - i), 2, (9 - i) * 2 + 1);
  };

  H.drawBanner = (ctx, title, sub, t, dur) => {
    // slide-in banner
    const k = t < 20 ? t / 20 : t > dur - 20 ? (dur - t) / 20 : 1;
    const h = Math.round(46 * k);
    ctx.fillStyle = 'rgba(18,10,26,0.8)';
    ctx.fillRect(0, 112 - h / 2, G.W, h);
    ctx.fillStyle = '#ff4080'; ctx.fillRect(0, 112 - h / 2, G.W, 2); ctx.fillRect(0, 112 + h / 2 - 2, G.W, 2);
    if (k > 0.9) {
      G.text(ctx, title, G.W / 2, 96, { grad: ['#ffffff', '#fff27a', '#ff8a20'], s: 3, a: 'c', ol: '#120a1a' });
      if (sub) G.text(ctx, sub, G.W / 2, 122, { c: '#80e8ff', s: 1, a: 'c', ol: '#120a1a' });
    }
  };

  H.drawCutIn = (ctx, ci) => {
    const t = ci.t, dur = ci.dur;
    const k = t < 8 ? t / 8 : t > dur - 8 ? (dur - t) / 8 : 1;
    const y = 70, h = Math.round((ci.sup ? 54 : 40) * k);
    ctx.fillStyle = G.shade(ci.p.def.color, 0.5);
    ctx.fillRect(0, y - h / 2, G.W, h);
    ctx.fillStyle = ci.p.def.glowColor;
    for (let i = 0; i < 12; i++) {
      const lx = ((i * 53 + t * 9) % (G.W + 40)) - 20;
      ctx.fillRect(lx, y - h / 2 + ((i * 7) % Math.max(1, h)), 22, 1);
    }
    if (k > 0.8) {
      const px = Math.round(G.lerp(-60, 30, Math.min(1, t / 10)));
      const D = ci.p.def;
      if (ci.sup) { // spinning ring + badge + glint
        const bx = G.W - 70;
        G.drawIcon(ctx, D, G.badgeOf(D), bx, y, 62);
        G.drawIcon(ctx, D, 'empty_badge_ring', bx, y, 62 + Math.max(0, 24 - t) * 3, Math.min(1, t / 14));
        ctx.save(); ctx.beginPath(); ctx.arc(bx, y, 30, 0, 7); ctx.clip(); G.drawIcon(ctx, D, 'schwing_badge', bx - 90 + t * 5, y, 90, 0.55); ctx.restore();
      }
      if (!ci.sup && D.weapon) { // the ranger's weapon comes in lying down, from the other side
        const cx = Math.round(G.lerp(G.W + 110, G.W - 92, Math.min(1, t / 12))), F = G.Forge3D;
        // in 3D it spins fast and slows down; without WebGL, the flat drawing
        const solid = F.ok() && F.draw(ctx, D.worn || D, D.weapon.tier, cx - 88, y - 44, 176, 88, 46 + t, F.idle(0, -Math.PI / 2 + 0.1).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 12 * Math.pow(1 - Math.min(1, t / dur), 2))), { air: false, wide: true });
        const w = solid ? null : D.weapon.icon();
        if (w) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(G.lerp(G.W + 90, G.W - 74, Math.min(1, t / 12))), y); ctx.rotate(-Math.PI / 2); ctx.drawImage(w, -Math.round(w.width / 2), -Math.round(w.height / 2)); ctx.restore(); }
      }
      G.drawArt(ctx, D.portraitBig, px, y - 24, 48, 48);
      G.text(ctx, ci.sup ? D.superName : D.spName, px + 60, y - 8, { grad: ['#ffffff', ci.p.def.glowColor], s: 2, ol: '#120a1a' });
    }
  };

  H.drawTalk = (ctx, talk, portrait) => {
    const y = 44, h = 30;
    ctx.fillStyle = 'rgba(18,10,26,0.8)'; ctx.fillRect(60, y, G.W - 120, h);
    ctx.fillStyle = '#ffcc30'; ctx.fillRect(60, y, G.W - 120, 1); ctx.fillRect(60, y + h - 1, G.W - 120, 1);
    if (portrait) { ctx.save(); ctx.beginPath(); ctx.rect(62, y + 1, 40, h - 2); ctx.clip(); G.drawArt(ctx, portrait, 58, y - 8, 48, 48); ctx.restore(); }
    const chars = Math.floor(talk.t * 0.8);
    let shown = 0;
    talk.lines.forEach((l, i) => {
      const s = l.slice(0, Math.max(0, chars - shown));
      shown += l.length;
      G.text(ctx, s, 108, y + 6 + i * 11, { c: i === 0 ? '#ffcc30' : '#ffffff', ol: '#120a1a' });
    });
  };
})();
