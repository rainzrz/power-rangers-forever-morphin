'use strict';
// Small sprites drawn from text rows (items, crates, barrels), with an automatic dark outline
(function () {
  G.pixelArt = (rows, pal, scale = 1, outline = true) => {
    const c = G.makeCanvas(rows[0].length * scale + 2, rows.length * scale + 2), x = c.getContext('2d');
    const each = (fn) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.' && pal[ch]) fn(1 + i * scale, 1 + j * scale, pal[ch]); }));
    if (outline) {
      x.fillStyle = '#120a1a';
      each((px, py) => { x.fillRect(px - 1, py, scale + 2, scale); x.fillRect(px, py - 1, scale, scale + 2); });
    }
    each((px, py, col) => { x.fillStyle = col; x.fillRect(px, py, scale, scale); });
    return c;
  };
})();
