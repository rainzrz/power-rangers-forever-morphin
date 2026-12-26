"""Cut a sprite sheet (one big picture with many drawings, as ripped sheets come) into frames, grouped in rows.

Two kinds of sheet:
  - grid (the rips with a dark blue #1b5999 grid, SNES and Shredder's Revenge): every frame is a cell between grid lines, with
    a reference box of one colour; the middle of the box is the middle of the character and the ground is where its idle
    pose stands. Drawings that stick out of the box are still in one piece.
  - loose (SNES / Genesis rips): drawings on one background colour. Each blob of pixels (with near neighbours merged) is a
    frame; its feet are the middle of its bottom.
Frames are grouped in rows (drawings side by side at the same height). Text labels and credit boxes are left out by size.

    python tools/slice_sheet.py <sheet.png> [preview.png]     # prints the rows; the preview numbers each row

Used by tools/pack_cast.py; a row becomes an animation called r01, r02... (art/<...>/_anims.json can rename them).
"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage


def _rows(frames, panels=True):
    """group frames (dicts with box = x0, y0, x1, y1) into rows of drawings that overlap vertically, top to bottom"""
    rows = []
    for f in sorted(frames, key=lambda f: (f['box'][1] + f['box'][3]) / 2):
        y0, y1 = f['box'][1], f['box'][3]
        for r in rows:
            ov = min(y1, r['y1']) - max(y0, r['y0'])
            if ov > 0.5 * min(y1 - y0, r['y1'] - r['y0']):
                r['f'].append(f); r['y0'] = min(r['y0'], y0); r['y1'] = max(r['y1'], y1)
                break
        else:
            rows.append({'y0': y0, 'y1': y1, 'f': [f]})
    rows.sort(key=lambda r: r['y0'])
    out = []
    for r in rows:
        L = sorted(r['f'], key=lambda f: f['box'][0])
        wd = sorted(f['box'][2] - f['box'][0] for f in L)[len(L) // 2]
        for i in range(1, len(L)):
            if panels and L[i]['box'][0] - L[i - 1]['box'][2] > 3 * wd + 40:  # the panel of another skin
                L = L[:i]
                break
        out.append(L)
    return out


GRID = 0x1b5999
BOXES = (0x54a54b, 0x93bbec, 0x267bda)  # reference boxes; 0x3a6f33 = floor and what sticks out of the box
CLEAR = BOXES + (0x3a6f33,)


def _grid(a, key):
    """frames of a sheet with the dark blue grid: each connected piece between the lines"""
    lab, _ = ndimage.label(key != GRID)
    n = {c: int((key == c).sum()) for c in BOXES}
    box = max(n, key=n.get)
    cells = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        if y1 - y0 < 14 or x1 - x0 < 14:  # letters of the labels
            continue
        ck, own = key[y0:y1, x0:x1], lab[y0:y1, x0:x1] == i
        clear = np.isin(ck, CLEAR) | ~own | (ck == -1)
        if (np.isin(ck, CLEAR) & own).sum() < 0.05 * own.size or (~clear).sum() < 12:  # credits; empty cells
            continue
        cells.append((x0, y0, x1, y1, ck == box, clear))
    # the reference box has one size in the whole sheet: where a drawing hides one of its sides, the other one tells
    span = lambda m: (np.flatnonzero(m.any(0))[[0, -1]], np.flatnonzero(m.any(1))[[0, -1]]) if m.any() else None
    ws = [int(s[0][1] - s[0][0] + 1) for s in (span(c[4]) for c in cells) if s]
    bw = max(set(ws), key=ws.count) if ws else 0
    frames = []
    for x0, y0, x1, y1, bm, clear in cells:
        s = span(bm)
        if s:
            l, r = int(s[0][0]), int(s[0][1]) + 1
            if r - l < bw:  # one side hidden: the side that touches the edge of the cell is the good one
                l, r = (r - bw, r) if l > 0 and r >= x1 - x0 else (l, l + bw)
            feet = ((l + r) / 2, int(s[1][1]) + 1)
        else:
            feet = ((x1 - x0) / 2, y1 - y0)
        cell = a[y0:y1, x0:x1].copy()
        cell[clear] = 0
        frames.append({'img': Image.fromarray(cell, 'RGBA'), 'feet': feet, 'box': (x0, y0, x1, y1), 'grid': True})
    return _rows(frames, panels=False)


def slice_sheet(path, min_size=12, clear=(), gap=2):
    """clear: more colours (0xRRGGBB) that are background, not drawing
    gap: loose drawings this close (x2) are one piece"""
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im)
    rgb = a[..., :3].astype(np.int32)
    key = (rgb[..., 0] << 16) | (rgb[..., 1] << 8) | rgb[..., 2]
    key[a[..., 3] < 8] = -1  # transparent
    if (key == GRID).mean() > 0.1:
        for c in clear:
            key[key == c] = -1
        return _grid(a, key)
    cols, n = np.unique(key, return_counts=True)
    order = np.argsort(-n)
    bg = cols[order][0]
    for c in clear:
        key[key == c] = bg
    return _loose(a, key, bg, min_size, gap)


def _loose(a, key, bg, min_size, gap=2):
    fg = (key != bg) & (key != -1)
    # pixels a couple apart belong to the same drawing (thin swords, loose effects)
    lab, k = ndimage.label(ndimage.binary_dilation(fg, iterations=gap) if gap else fg)
    frames = []
    H, W = key.shape
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        h, w = y1 - y0, x1 - x0
        if h < min_size and w < min_size:
            continue
        m = (lab[y0:y1, x0:x1] == i) & fg[y0:y1, x0:x1]
        if m.sum() < 40:
            continue
        # credit boxes and text: wide flat strips, or a solid block of one colour
        if h < 16 and w > 4 * h:
            continue
        cell = a[y0:y1, x0:x1].copy()
        cell[~m] = 0
        img = Image.fromarray(cell, 'RGBA')
        b = img.getbbox()
        if not b:
            continue
        frames.append({'img': img, 'feet': (_stance(m, b), b[3]), 'box': (x0, y0, x1, y1)})
    return _rows(frames)


def _stance(m, b):
    """x of the feet of a loose drawing: the middle of its lowest quarter, so a sword or an arm stretched to one side does
    not push the body to the other. Lying or curled up drawings (wider than tall): their middle."""
    h, w = b[3] - b[1], b[2] - b[0]
    if w > h * 1.25:
        return (b[0] + b[2]) / 2
    x = np.flatnonzero(m[b[3] - max(3, h // 4):b[3]].any(0))
    return (x[0] + x[-1] + 1) / 2 if len(x) else (b[0] + b[2]) / 2


def preview(path, rows, out):
    im = Image.open(path).convert('RGB')
    d = ImageDraw.Draw(im)
    for r, fr in enumerate(rows, 1):
        for j, f in enumerate(fr):
            x0, y0, x1, y1 = f['box']
            d.rectangle((x0, y0, x1 - 1, y1 - 1), outline=(255, 0, 255))
        x0, y0 = fr[0]['box'][0], fr[0]['box'][1]
        d.rectangle((x0, y0, x0 + 26, y0 + 13), fill=(0, 0, 0))
        d.text((x0 + 2, y0 + 1), 'r%02d' % r, fill=(255, 255, 0))
    im.save(out)


if __name__ == '__main__':
    rows = slice_sheet(sys.argv[1])
    for i, r in enumerate(rows, 1):
        print('r%02d: %d frames, %s' % (i, len(r), ' '.join('%dx%d' % f['img'].size for f in r[:6])))
    if len(sys.argv) > 2:
        preview(sys.argv[1], rows, sys.argv[2])
