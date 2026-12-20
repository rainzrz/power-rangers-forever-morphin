"""One editable sheet with every frame of a ranger, to paint a skin in Photoshop.

    python tools/skin_sheet.py export "Jason _ Red Ranger" "Armored Red Ranger"
    python tools/skin_sheet.py import "Jason _ Red Ranger" "Armored Red Ranger"
    python tools/skin_sheet.py update        (import every sheet + pack_rangers.py; same as ATUALIZAR_SKINS.bat)

export writes into skins/<skin>/: _folha.png (the frames, transparent), _guia.png (same size: boxes and names, to put
behind the sheet) and _mapa.json (where each frame sits). import cuts the edited _folha.png back into frames, saving only
the ones that changed. Then run tools/pack_rangers.py. Rollercoaster/ and Thunderbike/ are left out.
"""
import json, os, re, shutil, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEAM = os.path.join(ROOT, 'art', 'Rangers', 'Mighty Morphin')
SKIP = ('rollercoaster', 'thunderbike', 'skins')
WIDTH, MARGIN, GAP, LABEL = 3000, 14, 4, 16


def frames(base):
    """relative path -> image"""
    out = {}
    for d, subs, files in os.walk(base):
        subs[:] = sorted(s for s in subs if s.lower() not in SKIP)
        for f in sorted(files):
            if f.lower().endswith('.png'):
                p = os.path.join(d, f)
                out[os.path.relpath(p, base).replace(os.sep, '/')] = Image.open(p).convert('RGBA')
    return out


def export(base, out):
    if os.path.exists(os.path.join(out, '_folha.png')):
        sys.exit('_folha.png already exists in %s: move or rename it first (it may hold edits)' % out)
    imgs, groups = frames(base), {}
    for p, im in imgs.items():
        folder, f = os.path.split(p)
        groups.setdefault((folder, re.sub(r'_\d+(-\d+)?$', '', f[:-4]), im.size), []).append(p)
    cells, labels, heads = {}, [], []
    x = y = rowh = 0
    section = None
    for (folder, anim, size), paths in sorted(groups.items(), key=lambda g: (g[0][0].lower().endswith('effects'), 'teen' in g[0][1], g[0])):
        sec = 'EFEITOS' if folder.lower().endswith('effects') else 'SEM UNIFORME / TRANSFORMACAO' if 'teen' in anim else 'PERSONAGEM'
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
    print('%d frames, %dx%d -> %s' % (len(cells), W, H, out))


def import_(base, out):
    with open(os.path.join(out, '_mapa.json'), encoding='utf-8') as f:
        m = json.load(f)
    sheet = Image.open(os.path.join(out, '_folha.png')).convert('RGBA')
    if list(sheet.size) != m['size']:
        sys.exit('a _folha.png esta com %dx%d, mas precisa ter %dx%d (nao corte nem redimensione)' % (*sheet.size, *m['size']))
    imgs, outside, changed, soft = frames(base), np.array(sheet)[..., 3] > 0, {}, 0
    if outside.mean() > 0.9:
        sys.exit('a _folha.png esta sem transparencia: esconda a guia/fundo antes de exportar')
    for p, c in m['cells'].items():
        x0, y0, x1, y1 = c['box']
        cut = sheet.crop((c['x'], c['y'], c['x'] + x1 - x0, c['y'] + y1 - y0))
        outside[c['y']:c['y'] + cut.height, c['x']:c['x'] + cut.width] = False
        new = Image.new('RGBA', tuple(c['size']))
        new.paste(cut, (x0, y0))
        a, b = np.array(new), np.array(imgs[p])
        a[a[..., 3] == 0] = 0; b[b[..., 3] == 0] = 0  # the colour under transparent pixels does not matter
        if not np.array_equal(a, b):
            changed[p] = Image.fromarray(a)
            soft += int(((a[..., 3] > 0) & (a[..., 3] < 255)).sum() > ((b[..., 3] > 0) & (b[..., 3] < 255)).sum())
    if outside.any():
        ys, xs = np.nonzero(outside)
        print('!! %d pixels pintados fora das caixas foram ignorados (o primeiro em x=%d, y=%d)' % (len(xs), xs[0], ys[0]))
    if soft:
        print('!! %d quadros com pixels meio transparentes (pincel suave?)' % soft)
    shutil.rmtree(os.path.join(out, 'frames'), ignore_errors=True)  # from an earlier import
    for p, im in changed.items():
        q = os.path.join(out, 'frames', p)
        os.makedirs(os.path.dirname(q), exist_ok=True)
        im.save(q, optimize=True)
    print('%d of %d frames changed' % (len(changed), len(m['cells'])))


def update():
    for ranger in sorted(os.listdir(TEAM)):
        skins = os.path.join(TEAM, ranger, 'skins')
        for s in sorted(os.listdir(skins)) if os.path.isdir(skins) else []:
            if os.path.exists(os.path.join(skins, s, '_mapa.json')) and os.path.exists(os.path.join(skins, s, '_folha.png')):
                print('%s / %s' % (ranger, s))
                import_(os.path.join(TEAM, ranger), os.path.join(skins, s))
    import pack_rangers
    pack_rangers.main()


if __name__ == '__main__':
    if sys.argv[1:] == ['update']:
        sys.exit(update())
    if len(sys.argv) != 4 or sys.argv[1] not in ('export', 'import'):
        sys.exit(__doc__)
    b = os.path.join(TEAM, sys.argv[2])
    (export if sys.argv[1] == 'export' else import_)(b, os.path.join(b, 'skins', sys.argv[3]))
