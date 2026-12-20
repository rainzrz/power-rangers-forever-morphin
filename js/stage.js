'use strict';
// Procedurally painted pixel-art stage: sky, parallax skyline, street / docks / plaza, dynamic neon
(function () {
  const S = { L: 3600, built: false, signs: [], screens: [], waters: [] };
  // layout records (used by the three.js renderer)
  let REC = false;
  const L3 = {};
  S.L3 = L3;
  G.Stage = S;
  const SEC_A = 1320, SEC_B = 2460;
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const ri = (a, b) => Math.floor(a + rand() * (b - a + 1));

  function rect(x, c, X, Y, W, H) { x.fillStyle = c; x.fillRect(Math.round(X), Math.round(Y), Math.round(W), Math.round(H)); }
  function ditherVFast(x, X, Y, W, H, cols) {
    const n = cols.length - 1;
    for (let yy = 0; yy < H; yy++) {
      const t = (yy / H) * n;
      const i = Math.min(n - 1, Math.floor(t)), f = t - i;
      x.fillStyle = cols[i]; x.fillRect(X, Y + yy, W, 1);
      if (f > 0.25) {
        x.fillStyle = cols[i + 1];
        const step = f > 0.75 ? 1 : 2;
        for (let xx = (yy & 1); xx < W; xx += step * 2) x.fillRect(X + xx, Y + yy, step === 1 ? 1 : 1, 1);
        if (f > 0.75) for (let xx = (yy & 1) ^ 1; xx < W; xx += 2) x.fillRect(X + xx, Y + yy, 1, 1);
      }
    }
  }

  // ---------------- Sky ----------------
  function buildSky() {
    const c = G.makeCanvas(G.W, 180), x = c.getContext('2d');
    ditherVFast(x, 0, 0, G.W, 180, ['#1c1240', '#341a5c', '#5a2470', '#8e2f7c', '#c84478', '#f06a66', '#ff9a5a', '#ffc46e']);
    // stars
    for (let i = 0; i < 40; i++) rect(x, rand() < 0.3 ? '#fff' : '#b8a8e8', ri(0, G.W), ri(0, 50), 1, 1);
    // retro sun with stripes
    const cx = 340, cy = 128, r = 38;
    for (let yy = -r; yy <= r; yy++) {
      const w = Math.floor(Math.sqrt(r * r - yy * yy));
      const tt = (yy + r) / (2 * r);
      const col = tt < 0.35 ? '#fff3a0' : tt < 0.6 ? '#ffd060' : tt < 0.8 ? '#ffa040' : '#ff7038';
      if (yy > 0 && (yy % 7) < Math.min(4, 1 + yy / 9)) continue;
      rect(x, col, cx - w, cy + yy, w * 2, 1);
    }
    // clouds
    for (let i = 0; i < 7; i++) {
      const X = ri(0, G.W), Y = ri(40, 110), Wd = ri(40, 90);
      rect(x, '#e2608c', X, Y, Wd, 3); rect(x, '#ff8aa0', X + 6, Y - 2, Wd - 18, 2); rect(x, '#b04078', X + 4, Y + 3, Wd - 8, 1);
    }
    return c;
  }

  // ---------------- Far skyline (parallax 0.3) ----------------
  function buildFar() {
    const W = Math.ceil(G.W + (S.L - G.W) * 0.3) + 40;
    const c = G.makeCanvas(W, 180), x = c.getContext('2d');
    // back row
    let X = -10;
    while (X < W) {
      const w = ri(24, 50), h = ri(40, 90);
      rect(x, '#3a2060', X, 150 - h, w, h + 30);
      if (rand() < 0.4) rect(x, '#3a2060', X + w / 2 - 1, 150 - h - ri(6, 16), 2, 20);
      X += w + ri(-4, 4);
    }
    X = -20;
    while (X < W) {
      const w = ri(20, 44), h = ri(26, 70);
      rect(x, '#2a1648', X, 156 - h, w, h + 30);
      rect(x, '#43286e', X, 156 - h, 2, h);
      for (let wy = 156 - h + 5; wy < 150; wy += 6)
        for (let wx = X + 4; wx < X + w - 4; wx += 5) if (rand() < 0.35) rect(x, rand() < 0.7 ? '#ffcf6a' : '#8ad8ff', wx, wy, 2, 2);
      X += w + ri(2, 10);
    }
    return c;
  }

  // ---------------- Near layer ----------------
  const FT = 172; // floor top
  function line(x, c, x0, y0, x1, y1, t = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) rect(x, c, x0 + ((x1 - x0) * i) / n - t / 2, y0 + ((y1 - y0) * i) / n - t / 2, t, t);
  }
  function palm(x, X, Y) {
    if (REC) L3.palms.push({ x: X, y: Y });
    // trunk
    for (let i = 0; i < 60; i += 3) {
      const ox = Math.sin(i / 22) * 6;
      rect(x, '#5a3a2a', X + ox - 3, Y - i - 3, 7, 3);
      rect(x, '#8a5a3a', X + ox - 2, Y - i - 3, 4, 2);
      rect(x, '#3a2418', X + ox + 3, Y - i - 3, 1, 3);
    }
    const tx = X + Math.sin(60 / 22) * 6, ty = Y - 62;
    const fr = [[-28, 10], [-20, -6], [-6, -14], [12, -12], [26, 2], [30, 14], [-14, 18], [14, 16]];
    for (const [dx, dy] of fr) {
      line(x, '#1e6a3a', tx, ty, tx + dx, ty + dy + 8, 4);
      line(x, '#34a050', tx, ty - 1, tx + dx * 0.9, ty + dy + 5, 2);
    }
    rect(x, '#5a3a2a', tx - 3, ty - 2, 6, 5);
  }
  function lamp(x, X) {
    if (REC) L3.lamps.push({ x: X });
    rect(x, '#2a2438', X, 92, 3, 82);
    rect(x, '#4a4460', X + 1, 92, 1, 82);
    rect(x, '#2a2438', X - 8, 90, 14, 3);
    rect(x, '#fff2b0', X - 9, 93, 6, 3);
    rect(x, '#2a2438', X - 2, 170, 7, 3);
  }
  function shop(x, X, w, h, body, awn, sign) {
    const top = FT - h;
    if (REC) L3.shops.push({ x: X, w, h, body, awn, sign });
    rect(x, body, X, top, w, h);
    rect(x, G.shade(body, 1.2), X, top, 2, h);
    rect(x, G.shade(body, 0.7), X + w - 3, top, 3, h);
    // cornice
    rect(x, G.shade(body, 0.6), X - 2, top - 4, w + 4, 5);
    rect(x, G.shade(body, 1.3), X - 2, top - 4, w + 4, 1);
    // upper windows
    for (let wy = top + 8; wy < FT - 70; wy += 20)
      for (let wx = X + 8; wx < X + w - 18; wx += 20) {
        rect(x, G.shade(body, 0.55), wx - 1, wy - 1, 14, 15);
        rect(x, '#3a3a7a', wx, wy, 12, 13);
        rect(x, '#5a6aaa', wx, wy, 12, 5);
        line(x, '#9ab0e8', wx + 2, wy + 10, wx + 8, wy + 2, 1);
        if (rand() < 0.35) rect(x, '#ffcf6a', wx, wy + 6, 12, 7);
      }
    // storefront
    const sfY = FT - 46;
    rect(x, G.shade(body, 0.45), X + 4, sfY - 2, w - 8, 48);
    rect(x, '#26304a', X + 6, sfY + 8, w - 12, 38);
    for (let i = 0; i < w - 12; i += 3) rect(x, i % 9 === 0 ? '#3a4a70' : '#2c3858', X + 6 + i, sfY + 8, 1, 38);
    line(x, '#6a8ac0', X + 10, sfY + 40, X + 28, sfY + 12, 2);
    line(x, '#6a8ac0', X + w - 40, sfY + 40, X + w - 24, sfY + 16, 1);
    // door
    const dx = X + Math.floor(w / 2) - 8;
    rect(x, '#18142a', dx, sfY + 12, 16, 34);
    rect(x, '#3a3460', dx + 2, sfY + 14, 12, 14);
    rect(x, '#ffcf6a', dx + 12, sfY + 30, 2, 2);
    // awning
    for (let i = 0; i < w - 4; i += 8) {
      rect(x, awn[0], X + 2 + i, sfY - 2, 4, 9);
      rect(x, awn[1], X + 6 + i, sfY - 2, 4, 9);
    }
    rect(x, G.shade(awn[0], 0.6), X + 2, sfY + 7, w - 4, 2);
    for (let i = 0; i < w - 4; i += 4) rect(x, G.shade(awn[0], 0.6), X + 3 + i, sfY + 9, 2, 1);
    // sign board
    if (sign) {
      rect(x, '#1a1426', X + 8, sfY - 22, w - 16, 18);
      rect(x, '#3a3050', X + 8, sfY - 22, w - 16, 1);
      if (REC) S.signs.push({ x: X + w / 2, y: sfY - 18, text: sign.t, c: sign.c, flick: rand() < 0.4 });
    }
  }
  function sidewalkAndRoad(x, X0, X1) {
    // sidewalk
    rect(x, '#c88a98', X0, FT, X1 - X0, 28);
    for (let yy = FT; yy < FT + 28; yy += 9) {
      rect(x, '#a86a80', X0, yy, X1 - X0, 1);
      const off = ((yy - FT) / 9) % 2 ? 12 : 0;
      for (let xx = X0 + off; xx < X1; xx += 24) rect(x, '#a86a80', xx, yy, 1, 9);
    }
    for (let xx = X0; xx < X1; xx += 24) rect(x, '#e0a8b4', xx + 2, FT + 2, 10, 1);
    rect(x, '#3a2040', X0, FT, X1 - X0, 2);
    // curb
    rect(x, '#d8d0e0', X0, FT + 28, X1 - X0, 3);
    rect(x, '#6a6080', X0, FT + 31, X1 - X0, 3);
    // road
    rect(x, '#4a4058', X0, FT + 34, X1 - X0, G.H - FT - 34);
    for (let i = 0; i < (X1 - X0) * 0.6; i++) rect(x, rand() < 0.5 ? '#544a64' : '#40384e', X0 + rand() * (X1 - X0), FT + 34 + rand() * 64, 2, 1);
    for (let xx = X0 + 10; xx < X1; xx += 56) { rect(x, '#e8c040', xx, FT + 63, 26, 3); rect(x, '#a88420', xx, FT + 66, 26, 1); }
    rect(x, '#3a3048', X0, FT + 34, X1 - X0, 2);
  }

  function sectionA(x) {
    sidewalkAndRoad(x, 0, SEC_A + 40);
    const shops = [
      { w: 150, h: 128, body: '#e86a8a', awn: ['#ffffff', '#ff4060'], sign: { t: 'ARCADE', c: '#ff60d0' } },
      { w: 120, h: 108, body: '#40a8a0', awn: ['#ffe070', '#ff8a30'], sign: { t: 'JUICE BAR', c: '#60ffe0' } },
      { w: 140, h: 140, body: '#8a6ad0', awn: ['#ffffff', '#4060ff'], sign: { t: 'NOODLES', c: '#ffd040' } },
      { w: 130, h: 116, body: '#e8a050', awn: ['#ffffff', '#30a060'], sign: { t: 'NOVA MART', c: '#80ff60' } },
      { w: 150, h: 132, body: '#4a70c8', awn: ['#ffe070', '#e83050'], sign: { t: 'COMICS', c: '#ff5050' } },
      { w: 120, h: 112, body: '#d05a9a', awn: ['#ffffff', '#8040e0'], sign: { t: 'DINER', c: '#40c8ff' } },
      { w: 140, h: 124, body: '#3a9a70', awn: ['#ffffff', '#ff9020'], sign: { t: 'KARAOKE', c: '#ff80ff' } },
    ];
    let X = 8, i = 0;
    while (X < SEC_A - 40) {
      const s = shops[i % shops.length];
      shop(x, X, s.w, s.h, s.body, s.awn, s.sign);
      X += s.w;
      if (i % 2 === 1) { palm(x, X + 14, FT + 4); X += 28; } else X += 6;
      i++;
    }
    for (let lx = 100; lx < SEC_A; lx += 260) lamp(x, lx);
    // trash bins / hydrants as decoration
    for (let hx = 60; hx < SEC_A; hx += 330) { L3.hydrants.push(hx); rect(x, '#e03040', hx, FT + 8, 6, 12); rect(x, '#ff7080', hx + 1, FT + 8, 2, 10); rect(x, '#e03040', hx - 2, FT + 12, 10, 3); }
  }

  function sectionB(x) {
    const X0 = SEC_A, X1 = SEC_B;
    // sea
    ditherVFast(x, X0, 104, X1 - X0, FT - 104, ['#3a5aa8', '#2a4890', '#1e3878', '#182c60']);
    for (let i = 0; i < 120; i++) rect(x, rand() < 0.5 ? '#6a90e0' : '#ff9a8a', X0 + rand() * (X1 - X0), 106 + rand() * 60, ri(4, 12), 1);
    S.waters.push({ x0: X0, x1: X1, y0: 106, y1: FT - 8 });
    // distant cranes
    for (let cx = X0 + 120; cx < X1 - 60; cx += 380) {
      L3.cranes.push(cx);
      rect(x, '#2a1a40', cx, 40, 6, 66);
      rect(x, '#2a1a40', cx - 30, 40, 90, 5);
      for (let i = 0; i < 90; i += 6) line(x, '#2a1a40', cx - 30 + i, 45, cx - 27 + i, 40, 1);
      rect(x, '#2a1a40', cx + 50, 45, 1, 30); rect(x, '#2a1a40', cx + 46, 75, 9, 6);
      rect(x, '#ff4050', cx + 2, 38, 2, 2);
    }
    // containers
    const cc = ['#d04040', '#3a70c0', '#e0a030', '#40a070', '#a050c0'];
    let X = X0 + 40;
    while (X < X1 - 140) {
      const stack = ri(1, 3);
      for (let s = 0; s < stack; s++) {
        const col = cc[ri(0, cc.length - 1)], y = FT - 30 - s * 28, w = ri(70, 100);
        L3.containers.push({ x: X, w, s, col });
        rect(x, col, X, y, w, 28);
        rect(x, G.shade(col, 1.3), X, y, w, 2);
        rect(x, G.shade(col, 0.6), X, y + 26, w, 2);
        for (let k = X + 4; k < X + w - 2; k += 5) rect(x, G.shade(col, 0.75), k, y + 3, 2, 22);
        rect(x, G.shade(col, 0.5), X, y, 2, 28); rect(x, G.shade(col, 0.5), X + w - 2, y, 2, 28);
      }
      X += ri(110, 200);
    }
    // warehouse
    const wx = X0 + 520;
    L3.warehouse = { x: wx, w: 180, h: FT - 70 };
    rect(x, '#6a6a8a', wx, 70, 180, FT - 70);
    rect(x, '#8a8aa8', wx, 70, 180, 3);
    for (let k = wx + 4; k < wx + 176; k += 6) rect(x, '#5a5a78', k, 74, 2, FT - 74);
    rect(x, '#2a2438', wx + 50, 112, 80, 60);
    for (let k = 114; k < FT; k += 5) rect(x, '#3e3654', wx + 52, k, 76, 2);
    S.signs.push({ x: wx + 90, y: 84, text: 'DOCK 7', c: '#ffd040', flick: false });
    // planks floor
    rect(x, '#8a5a3e', X0, FT, X1 - X0, G.H - FT);
    for (let yy = FT; yy < G.H; yy += 7) {
      rect(x, '#5a3626', X0, yy, X1 - X0, 1);
      rect(x, '#a2704c', X0, yy + 1, X1 - X0, 1);
      const off = ri(0, 40);
      for (let xx = X0 + off; xx < X1; xx += ri(50, 90)) { rect(x, '#5a3626', xx, yy, 1, 7); rect(x, '#3a2418', xx + 3, yy + 3, 1, 1); }
    }
    rect(x, '#3a2418', X0, FT, X1 - X0, 3);
    // railing at back
    for (let px = X0 + 6; px < X1; px += 40) { rect(x, '#d8d0e0', px, FT - 22, 3, 22); rect(x, '#8a8098', px + 2, FT - 22, 1, 22); }
    rect(x, '#d8d0e0', X0, FT - 22, X1 - X0, 3); rect(x, '#d8d0e0', X0, FT - 12, X1 - X0, 2);
    // bollards
    for (let bx = X0 + 90; bx < X1; bx += 300) { L3.bollards.push(bx); rect(x, '#2a2438', bx, FT + 2, 10, 10); rect(x, '#4a4460', bx + 1, FT + 2, 3, 9); rect(x, '#2a2438', bx - 2, FT, 14, 3); }
    // transition gate between A and B
    rect(x, '#3a3050', X0 - 6, 60, 12, FT - 60 + 30);
    rect(x, '#5a5078', X0 - 6, 60, 3, FT - 30);
  }

  function sectionC(x) {
    const X0 = SEC_B, X1 = S.L;
    // tall plaza building
    rect(x, '#5a4a8a', X0, 20, X1 - X0, FT - 20);
    for (let k = X0; k < X1; k += 70) {
      rect(x, '#6a5aa0', k + 4, 20, 22, FT - 20);
      rect(x, '#8a7ac8', k + 4, 20, 3, FT - 20);
      rect(x, '#46386e', k + 23, 20, 3, FT - 20);
    }
    rect(x, '#3a2e5e', X0, 14, X1 - X0, 8);
    rect(x, '#9a8ad8', X0, 14, X1 - X0, 1);
    // giant screen
    const sx = X0 + 380, sw = 300;
    L3.screen = { x: sx, w: sw };
    rect(x, '#1a1426', sx - 6, 30, sw + 12, 96);
    rect(x, '#3a3050', sx - 6, 30, sw + 12, 2);
    S.screens.push({ x: sx, y: 36, w: sw, h: 84 });
    // stairs + fountain
    for (let i = 0; i < 4; i++) { rect(x, i % 2 ? '#b0a0c8' : '#c8b8e0', X0, FT - 16 + i * 4, X1 - X0, 4); }
    for (const fx of [X0 + 140, X1 - 160]) {
      L3.fountains.push(fx);
      rect(x, '#8a7ab0', fx - 30, FT - 30, 60, 14); rect(x, '#c8b8e0', fx - 30, FT - 30, 60, 2);
      rect(x, '#5ab8f0', fx - 26, FT - 28, 52, 4);
      rect(x, '#8a7ab0', fx - 4, FT - 60, 8, 30); rect(x, '#c8b8e0', fx - 12, FT - 62, 24, 4);
      S.waters.push({ fountain: true, x: fx, y: FT - 64 });
    }
    // floor tiles
    for (let yy = FT; yy < G.H; yy += 12)
      for (let xx = X0; xx < X1; xx += 24) {
        const odd = ((xx - X0) / 24 + (yy - FT) / 12) % 2;
        rect(x, odd ? '#b8a8c8' : '#a898bc', xx, yy, 24, 12);
        rect(x, '#d8c8e8', xx, yy, 24, 1);
        rect(x, '#887898', xx, yy + 11, 24, 1);
      }
    // emblem in the arena center
    const ex = X0 + 530, ey = 218;
    L3.emblem = { x: ex, y: ey };
    for (let r = 46; r > 0; r -= 1) {
      const col = r > 44 ? '#ffd860' : r > 40 ? '#6a4ab0' : r > 38 ? '#ffd860' : null;
      if (!col) continue;
      x.fillStyle = col;
      for (let a = 0; a < Math.PI * 2; a += 0.01) x.fillRect(Math.round(ex + Math.cos(a) * r * 2), Math.round(ey + Math.sin(a) * r * 0.9), 2, 1);
    }
    // star
    x.fillStyle = '#ffd860';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      line(x, '#ffd860', ex, ey, ex + Math.cos(a) * 60, ey + Math.sin(a) * 26, 3);
    }
    rect(x, '#3a2850', X0, FT, X1 - X0, 2);
    // gate between B and C
    rect(x, '#3a3050', X0 - 8, 10, 16, FT + 10);
    rect(x, '#6a5a98', X0 - 8, 10, 4, FT);
  }

  S.paint = { rect, line, palm, shop, ditherVFast, rand, ri, setSeed: (v) => { seed = v; } };

  S.build = () => {
    if (S.built) return;
    seed = 7;
    S.signs = []; S.screens = []; S.waters = [];
    Object.assign(L3, { shops: [], palms: [], lamps: [], hydrants: [], cranes: [], containers: [], bollards: [], fountains: [], warehouse: null, screen: null, emblem: null, SEC_A, SEC_B, FT });
    REC = true;
    S.sky = buildSky();
    S.far = buildFar();
    const c = G.makeCanvas(S.L, G.H), x = c.getContext('2d');
    sectionA(x);
    sectionB(x);
    sectionC(x);
    REC = false;
    S.near = c;
    S.built = true;
  };

  S.draw = (ctx, camX, t) => {
    ctx.drawImage(S.sky, 0, 0);
    const fx = Math.floor(camX * 0.3);
    ctx.drawImage(S.far, fx, 0, G.W, 180, 0, 0, G.W, 180);
    const cx = Math.floor(camX);
    ctx.drawImage(S.near, cx, 0, G.W, G.H, 0, 0, G.W, G.H);
    // water shimmer
    for (const w of S.waters) {
      if (w.fountain) {
        const X = w.x - cx;
        if (X < -40 || X > G.W + 40) continue;
        for (let i = 0; i < 10; i++) {
          const p = ((t * 0.8 + i * 9) % 30) / 30;
          const dir = i % 2 ? 1 : -1;
          ctx.fillStyle = i % 3 ? '#8ad8ff' : '#e8f8ff';
          ctx.fillRect(Math.round(X + dir * p * 22), Math.round(w.y + p * p * 34 - Math.sin(p * Math.PI) * 14), 2, 2);
        }
        continue;
      }
      if (w.x1 < cx || w.x0 > cx + G.W) continue;
      ctx.fillStyle = 'rgba(200,230,255,0.5)';
      for (let i = 0; i < 26; i++) {
        const X = ((i * 97 + t * (0.3 + (i % 3) * 0.15)) % (G.W + 40)) - 20;
        const Y = w.y0 + ((i * 37) % (w.y1 - w.y0));
        const wx = X + cx;
        if (wx < w.x0 || wx > w.x1) continue;
        ctx.fillRect(Math.round(X), Y, 6 + (i % 4) * 2, 1);
      }
    }
    // neon signs
    for (const s of S.signs) {
      const X = s.x - cx;
      if (X < -80 || X > G.W + 80) continue;
      const on = !s.flick || ((t / 6) | 0) % 37 > 2;
      if (on) {
        ctx.globalAlpha = 0.28 + 0.06 * Math.sin(t * 0.1);
        ctx.fillStyle = s.c;
        const w = G.textW(s.text) + 10;
        ctx.fillRect(Math.round(X - w / 2), s.y - 3, w, 13);
        ctx.globalAlpha = 1;
        G.text(ctx, s.text, X, s.y, { c: G.shade(s.c, 1.5), a: 'c', ol: s.c });
      } else G.text(ctx, s.text, X, s.y, { c: '#3a3050', a: 'c' });
    }
    // giant screen
    for (const sc of S.screens) {
      const X = sc.x - cx;
      if (X > G.W || X + sc.w < 0) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(X, sc.y, sc.w, sc.h); ctx.clip();
      const alert = G.scene && G.scene.bossActive;
      ctx.fillStyle = alert ? (((t / 15) | 0) % 2 ? '#3a0818' : '#200410') : '#101c3a';
      ctx.fillRect(X, sc.y, sc.w, sc.h);
      for (let yy = 0; yy < sc.h; yy += 3) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(X, sc.y + yy, sc.w, 1); }
      const msg = alert ? 'ALERTA! FENDA ABERTA! ALERTA! FENDA ABERTA! ' : 'NEON HARBOR PLAZA  *  POWER RANGERS PROTEGEM A CIDADE  *  ';
      const tw = G.textW(msg, 2);
      const off = (t * 0.8) % (tw + 12);
      G.text(ctx, msg, X + sc.w - off, sc.y + 34, { c: alert ? '#ff4060' : '#60e0ff', s: 2 });
      G.text(ctx, msg, X + sc.w - off + tw + 12, sc.y + 34, { c: alert ? '#ff4060' : '#60e0ff', s: 2 });
      ctx.restore();
    }
  };
})();
