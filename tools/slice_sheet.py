"""Cut a sprite sheet (one big picture with many drawings, as ripped sheets come) into frames, grouped in rows.

Two kinds of sheet:
  - boxed (Shredder's Revenge): every drawing sits in a light box of one colour with a strip of floor colour along its
    bottom. Each box is a frame; its feet are the middle of the top of that strip, so the drawings keep their places.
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


def _common(a, mask=None):
    px = a.reshape(-1, a.shape[-1]) if mask is None else a[mask]
    cols, n = np.unique(px, axis=0, return_counts=True)
    order = np.argsort(-n)
    return cols[order], n[order]


def _rows(frames):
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
            if L[i]['box'][0] - L[i - 1]['box'][2] > 3 * wd + 40:  # the panel of another skin
                L = L[:i]
                break
        out.append(L)
    return out


def slice_sheet(path, min_size=12):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im)
    rgb = a[..., :3].astype(np.int32)
    key = (rgb[..., 0] << 16) | (rgb[..., 1] << 8) | rgb[..., 2]
    key[a[..., 3] < 8] = -1  # transparent
    cols, n = np.unique(key, return_counts=True)
    order = np.argsort(-n)
    cols, n = cols[order], n[order]
    bg = cols[0]
    total = key.size
    # boxed sheet: one of the commonest colours fills many separate rectangles of a frame's size (the boxes); the
    # commonest other one is around them. Sheets with several skins side by side have big panels: those are not boxes.
    best = None
    for box in cols[:3]:
        if box == -1 or n[list(cols).index(box)] < 0.08 * total:  # transparent holes are not boxes
            continue
        lab, k = ndimage.label(key == box)
        boxes = []
        for i, sl in enumerate(ndimage.find_objects(lab), 1):
            h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
            if 30 <= h <= 420 and 30 <= w <= 420:
                boxes.append((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop))
        if len(boxes) >= 3 and (not best or len(boxes) > len(best[1])):
            best = (box, boxes)
    if best:
        out = next(c for c in cols if c != best[0])
        return _boxed(a, key, out, best[0], best[1])
    return _loose(a, key, bg, min_size)


def _first_panel(key, bg, boxes):
    """sheets with the same character in several colours put them in panels side by side / one under the other: a wide
    band near the middle that no box touches. Keep the first panel."""
    H, W = key.shape
    cov_x, cov_y = np.zeros(W, bool), np.zeros(H, bool)
    for x0, y0, x1, y1 in boxes:
        cov_x[x0:x1] = True
        cov_y[y0:y1] = True
    def cut(cov, n):
        best, i = None, int(n * 0.35)
        while i < n * 0.65:
            if not cov[i]:
                j = i
                while j < n and not cov[j]:
                    j += 1
                if j - i >= 10 and (best is None or abs((i + j) / 2 - n / 2) < abs(best - n / 2)):
                    best = (i + j) // 2
                i = j
            i += 1
        return best
    def same(c, i):  # a copy of the panel: about as many boxes on each side
        if c is None:
            return None
        a = sum(1 for b in boxes if b[i + 2] <= c)
        return c if a >= 3 and 0.6 <= a / max(1, len(boxes) - a) <= 1.6 else None
    cx, cy = same(cut(cov_x, W), 0), same(cut(cov_y, H), 1)
    kept = [b for b in boxes if (cx is None or b[2] <= cx) and (cy is None or b[3] <= cy)]
    return kept if len(kept) >= 3 else boxes


def _boxed(a, key, bg, box, boxes):
    frames = []
    boxes = _first_panel(key, bg, boxes)
    for (x0, y0, x1, y1) in boxes:
        # the box may be cut by drawings that stick out of it: take the full rectangle that is not outer background
        sub = key[y0:y1, x0:x1]
        # floor strip: the most common colour of the last row that is not the box colour
        last = sub[-1]
        floor = np.bincount(np.unique(last, return_inverse=True)[1]).argmax()
        floor_col = np.unique(last)[floor]
        fy = y1
        if floor_col != box:
            while fy > y0 and (key[fy - 1, x0:x1] == floor_col).mean() > 0.6:
                fy -= 1
        cell = a[y0:fy, x0:x1].copy()
        ck = key[y0:fy, x0:x1]
        cell[(ck == box) | (ck == bg) | (ck == floor_col) | (ck == -1)] = 0
        img = Image.fromarray(cell, 'RGBA')
        if not img.getbbox():
            continue
        frames.append({'img': img, 'feet': ((x1 - x0) / 2, fy - y0), 'box': (x0, y0, x1, y1)})
    return _rows(frames)


def _loose(a, key, bg, min_size):
    fg = (key != bg) & (key != -1)
    # pixels a couple apart belong to the same drawing (thin swords, loose effects)
    lab, k = ndimage.label(ndimage.binary_dilation(fg, iterations=2))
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
        frames.append({'img': img, 'feet': ((b[0] + b[2]) / 2, b[3]), 'box': (x0, y0, x1, y1)})
    return _rows(frames)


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
