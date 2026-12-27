"""Helmets and uniforms drawn by hand in Aseprite, carried to every frame of a sheet.

    python tools/helmet_template.py export                        every season: previas/gabaritos/<season>/
    python tools/helmet_template.py export "Lost Galaxy"          one season; a template that exists is never overwritten
    python tools/helmet_template.py apply "Lost Galaxy"           before | after grid in previas/, the sheets are not touched
    python tools/helmet_template.py apply "Lost Galaxy" --write   writes the sheets (then run pack_rangers.py)

<Ranger>.png             47x15: helmet in 3/4 (x 0-14), front (16-30), back (32-46)
<Ranger> - uniforme.png  47x15: chest from the front (x 0-16), back (18-34) and, from x 36, one row of colours for each part (PARTS)
Only the pixels that differ from the last drawing applied (tools/gabaritos_base/, kept by this script) are carried over. Transparent pixels are never used.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from suit_engine import ROOT, P, Body

BODIES = ('Red', 'Blue', 'Black', 'Yellow', 'Pink', 'Green')
PARTS = ('sleeve', 'legs', 'gauntlet', 'hand', 'gcuff', 'boot', 'foot', 'bcuff', 'belt', 'buckle', 'holster', 'hem')
W, H, SW = 47, 15, 36  # SW: first column of the colours
_places = {}


def places(B):
    """where each pixel of the sheet is on the templates: helmet (position, cell), chest (position, cell), rest (position, part)"""
    if B.name not in _places:
        w = B.sheet.shape[1]; hel, tor, rest, seen = [], [], [], set()
        for n in B.cells:
            sl, s = B.frame(n)
            if s is None or (sl[0].start, sl[1].start) in seen: continue
            seen.add((sl[0].start, sl[1].start)); yy, xx = np.nonzero(s['part']); pos = (yy + sl[0].start) * w + xx + sl[1].start; part = s['part'][yy, xx]; v = s['view']
            if v in ('S', 'F', 'N', 'B'):
                m = part == P['helmet']; x = s['hu'][yy, xx] + 7 + {'S': 0, 'B': 32}.get(v, 16); hel.append(np.stack([pos[m], ((s['hv'][yy, xx] + 7) * W + x)[m]]))
            m = part == P['torso']; x = s['tc'][yy, xx] + 8 + (18 if v == 'B' else 0); tor.append(np.stack([pos[m], (s['tr'][yy, xx] * W + x)[m]]))
            for i, k in enumerate(PARTS): m = part == P[k]; rest.append(np.stack([pos[m], np.full(m.sum(), i)]))
        _places[B.name] = [np.unique(np.concatenate(z, 1), axis=1) for z in (hel, tor, rest)]
    return _places[B.name]


def code(p): return (p[:, 0].astype(np.int64) << 16) | (p[:, 1].astype(np.int64) << 8) | p[:, 2]


def rgb(c): return np.stack([c >> 16, (c >> 8) & 255, c & 255], -1).astype(np.uint8)


def common(cell, col):
    """for each cell, its colours from the most to the least used"""
    k, n = np.unique(cell.astype(np.int64) << 24 | col, return_counts=True); o = np.lexsort((-n, k >> 24)); return k[o] >> 24, k[o] & 0xffffff


def export(sheet, B):
    flat = sheet.reshape(-1, 4); out = []
    for pos, cell in places(B)[:2]:
        t = np.zeros((H * W, 4), np.uint8); on = flat[pos, 3] > 0; c, v = common(cell[on], code(flat[pos[on]])); first = np.unique(c, return_index=True)[1]
        t[c[first], :3] = rgb(v[first]); t[c[first], 3] = 255; out.append(t.reshape(H, W, 4))
    pos, part = places(B)[2]; on = flat[pos, 3] > 0; c, v = common(part[on], code(flat[pos[on]]))
    for i in range(len(PARTS)):
        q = rgb(v[c == i][:W - SW]); out[1][i, SW:SW + len(q), :3] = q; out[1][i, SW:SW + len(q), 3] = 255
    return out


def apply(sheet, B, old, new):
    """old, new: [helmet, uniform] templates"""
    out = sheet.copy(); src = sheet.reshape(-1, 4); dst = out.reshape(-1, 4)
    ch = [((a != b).any(-1) & (b[..., 3] > 0)) for a, b in zip(old, new)]
    pos, cell = places(B)[0]; m = ch[0].ravel()[cell] & (src[pos, 3] > 0); dst[pos[m], :3] = new[0].reshape(-1, 4)[cell[m], :3]
    pos, cell = places(B)[1]; m = ch[1].ravel()[cell] & (src[pos, 3] > 0); p, c = pos[m], cell[m]  # the chest keeps the light of each pose
    if len(p):
        lum = lambda q: q[:, :3].astype(float).dot([.3, .59, .11]) + 8
        k = np.clip(lum(src[p]) / lum(old[1].reshape(-1, 4)[c]), .5, 1.3); dst[p, :3] = np.clip(new[1].reshape(-1, 4)[c, :3] * k[:, None], 0, 255).astype(np.uint8)
    pos, part = places(B)[2]; col = code(src[pos])
    for i, x in zip(*np.nonzero(ch[1][:, SW:])):
        if i < len(PARTS) and old[1][i, SW + x, 3]: m = (part == i) & (col == code(old[1][i, SW + x][None])[0]) & (src[pos, 3] > 0); dst[pos[m], :3] = new[1][i, SW + x, :3]
    assert (out[..., 3] == sheet[..., 3]).all()
    return out


def load(folder):
    c = json.load(open(os.path.join(folder, '_modelo.json'), encoding='utf-8'))['template']; return Body(c if c in BODIES else 'Red')


def pose(im, B):
    q = im[B.frame('idle_01')[0]]; b = np.full(q.shape[:2] + (3,), (60, 58, 72), np.uint8); m = q[..., 3] > 0; b[m] = q[m][:, :3]; return Image.fromarray(b).resize((b.shape[1] * 5, b.shape[0] * 5), 0)


def season(what, team, write=False):
    base = os.path.join(ROOT, 'art', 'Rangers', team); name = team.lower().replace(' ', '_'); d = os.path.join(ROOT, 'previas', 'gabaritos', name); b = os.path.join(ROOT, 'tools', 'gabaritos_base', name + '.npz'); last = dict(np.load(b)) if os.path.exists(b) else {}; dirty = False; grid = []; made = kept = 0
    for who in sorted(os.listdir(base)):
        f = os.path.join(base, who, '_folha.png')
        if not os.path.exists(f): print('  %s/%s: sem _folha.png' % (team, who)); continue
        sheet = np.array(Image.open(f).convert('RGBA')); B = load(os.path.join(base, who)); names = [who + '.png', who + ' - uniforme.png']
        if sheet.shape != B.sheet.shape: print('  %s/%s: folha de outro formato, fica de fora' % (team, who)); continue
        if what == 'export':
            os.makedirs(d, exist_ok=True)
            for n, t in zip(names, export(sheet, B)):
                if os.path.exists(os.path.join(d, n)): kept += 1; continue
                Image.fromarray(t).save(os.path.join(d, n)); last[n[:-4]] = t; dirty = True; made += 1
            continue
        if not all(os.path.exists(os.path.join(d, n)) and n[:-4] in last for n in names): print('  %s: falta gabarito' % who); continue
        new, old = [np.array(Image.open(os.path.join(d, n)).convert('RGBA')) for n in names], [last[n[:-4]] for n in names]
        if any(x.shape != (H, W, 4) for x in new): print('  %s: tamanho errado, precisa ser %dx%d' % (who, W, H)); continue
        out = apply(sheet, B, old, new); k = int((out != sheet).any(-1).sum()); print('  %s: %d pixels mudados' % (who, k))
        if k: grid.append((who, pose(sheet, B), pose(out, B)))
        if k and write:
            Image.fromarray(out).save(f); dirty = True
            for n, x, y in zip(names, new, old): last[n[:-4]] = np.where(x[..., 3:] > 0, x, y)
    if dirty: os.makedirs(os.path.dirname(b), exist_ok=True); np.savez_compressed(b, **last)
    if what == 'export': print('%s: %d gabaritos criados, %d ja existiam' % (team, made, kept), flush=True)
    if grid:
        w, h = max(a.width for _, a, _ in grid), max(a.height for _, a, _ in grid) + 16; o = Image.new('RGB', (2 * w + 4, h * len(grid)), (20, 20, 26)); dr = ImageDraw.Draw(o)
        for i, (who, x, y) in enumerate(grid): dr.text((3, i * h + 2), who + '  antes | depois', fill='white'); o.paste(x, (0, i * h + 16)); o.paste(y, (w + 4, i * h + 16))
        p = os.path.join(ROOT, 'previas', name + '_antes_depois.png'); o.save(p); print(p)


if __name__ == '__main__':
    words = [x for x in sys.argv[2:] if x[:2] != '--']
    for t in words or sorted(x for x in os.listdir(os.path.join(ROOT, 'art', 'Rangers')) if x != 'templates'): season(sys.argv[1], t, '--write' in sys.argv)
