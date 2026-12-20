"""Sheets: every frame of a ranger in one image, to paint in an image editor. Used by pack_rangers.py.

A sheet is _folha.png (the frames, transparent), _guia.png (same size: boxes and names, to put behind the sheet) and
_mapa.json (where each frame sits). Rollercoaster/ and Thunderbike/ are left out.
"""
import json, os, re
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SKIP = ('rollercoaster', 'thunderbike', 'skins')
WIDTH, MARGIN, GAP, LABEL = 3000, 14, 4, 16


class SheetError(Exception):
    pass


def frames(base, skip=SKIP):
    """relative path -> image, for every frame under a folder"""
    out = {}
    for d, subs, files in os.walk(base):
        subs[:] = sorted(s for s in subs if s.lower() not in skip)
        for f in sorted(files):
            if f.lower().endswith('.png') and not f.startswith('_'):
                p = os.path.join(d, f)
                out[os.path.relpath(p, base).replace(os.sep, '/')] = Image.open(p).convert('RGBA')
    return out


def export(imgs, out):
    """lay the frames out and write the three files"""
    groups = {}
    for p, im in imgs.items():
        folder, f = os.path.split(p)
        groups.setdefault((folder, re.sub(r'_\d+(-\d+)?$', '', f[:-4]), im.size), []).append(p)
    cells, labels, heads = {}, [], []
    x = y = rowh = 0
    section = None
    fx = lambda folder: folder.lower().endswith(('effects', 'boss'))
    for (folder, anim, size), paths in sorted(groups.items(), key=lambda g: (fx(g[0][0]), 'teen' in g[0][1], g[0])):
        sec = 'EFEITOS' if fx(folder) else 'SEM UNIFORME / TRANSFORMACAO' if 'teen' in anim else 'PERSONAGEM'
        if sec != section:
            y += rowh + (20 if section else 0)
            heads.append((y, sec)); section = sec
            x, y, rowh = 0, y + 40, 0
        # every frame of an animation is cut with the same box, so the poses stay aligned
        bs = [b for b in (imgs[p].getbbox() for p in paths) if b] or [(0, 0) + size]
        bx = (max(0, min(b[0] for b in bs) - MARGIN), max(0, min(b[1] for b in bs) - MARGIN),
              min(size[0], max(b[2] for b in bs) + MARGIN), min(size[1], max(b[3] for b in bs) + MARGIN))
        w, h = bx[2] - bx[0], bx[3] - bx[1]
        if x and x + len(paths) * (w + GAP) > WIDTH:
            x, y, rowh = 0, y + rowh, 0
        labels.append((x, y, anim))
        for p in paths:
            if x + w + GAP > WIDTH:
                x, y, rowh = 0, y + rowh, 0
            cells[p] = {'x': x + GAP // 2, 'y': y + LABEL, 'box': bx, 'size': size}
            x += w + GAP
            rowh = max(rowh, h + LABEL + GAP)
        x += 16
    W, H = WIDTH, y + rowh
    sheet, guide = Image.new('RGBA', (W, H)), Image.new('RGB', (W, H), '#3a3f4a')
    d = ImageDraw.Draw(guide)
    for p, c in cells.items():
        cut = imgs[p].crop(c['box'])
        sheet.paste(cut, (c['x'], c['y']))
        d.rectangle([c['x'] - 1, c['y'] - 1, c['x'] + cut.width, c['y'] + cut.height], fill='#59606e', outline='#8a93a5')
    small, big = (ImageFont.truetype('arialbd.ttf', s) for s in (12, 28))
    for lx, ly, t in labels:
        d.text((lx + 2, ly), t, fill='#ffe070', font=small)
    for hy, t in heads:
        d.text((6, hy + 2), t, fill='#ffffff', font=big)
    os.makedirs(out, exist_ok=True)
    sheet.save(os.path.join(out, '_folha.png'), optimize=True)
    guide.save(os.path.join(out, '_guia.png'), optimize=True)
    with open(os.path.join(out, '_mapa.json'), 'w', encoding='utf-8') as f:
        json.dump({'size': [W, H], 'cells': cells}, f, indent=0)


def cut(sheet_file, map_file, base, label):
    """frames of a sheet that differ from `base` (relative path -> image)"""
    with open(map_file, encoding='utf-8') as f:
        m = json.load(f)
    try:
        sheet = Image.open(sheet_file).convert('RGBA')
    except Exception as e:
        raise SheetError('nao consegui abrir a _folha.png (%s)' % e)
    if list(sheet.size) != m['size']:
        raise SheetError('a _folha.png esta com %dx%d, mas precisa ter %dx%d (nao corte nem redimensione)' % (*sheet.size, *m['size']))
    outside, changed, soft = np.array(sheet)[..., 3] > 0, {}, 0
    if outside.mean() > 0.9:
        raise SheetError('a _folha.png esta sem transparencia: esconda a guia/fundo antes de exportar')
    semi = lambda a: ((a[..., 3] > 0) & (a[..., 3] < 255)).sum()
    for p, c in m['cells'].items():
        x0, y0, x1, y1 = c['box']
        part = sheet.crop((c['x'], c['y'], c['x'] + x1 - x0, c['y'] + y1 - y0))
        outside[c['y']:c['y'] + part.height, c['x']:c['x'] + part.width] = False
        new = Image.new('RGBA', tuple(c['size']))
        new.paste(part, (x0, y0))
        a = np.array(new)
        b = np.array(base[p]) if p in base else np.zeros_like(a)
        a[a[..., 3] == 0] = 0; b[b[..., 3] == 0] = 0  # the colour under transparent pixels does not matter
        if not np.array_equal(a, b):
            changed[p] = Image.fromarray(a)
            soft += int(semi(a) > semi(b))
    if outside.any():
        ys, xs = np.nonzero(outside)
        print('!! %s: %d pixels pintados fora das caixas foram ignorados (o primeiro em x=%d, y=%d)' % (label, len(xs), xs[0], ys[0]))
    if soft:
        print('!! %s: %d quadros com pixels meio transparentes (pincel suave?)' % (label, soft))
    return changed
