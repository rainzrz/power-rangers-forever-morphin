"""Helmets and uniforms drawn by hand in Aseprite, carried to every frame of a sheet.

    python tools/helmet_template.py export                        every season: art/Rangers/<Season>/<Ranger>/_gabarito.png
    python tools/helmet_template.py export "Lost Galaxy"          one season; a template that exists is never overwritten
    python tools/helmet_template.py apply "Lost Galaxy"           before | after grid in desenhos/, the sheets are not touched
    python tools/helmet_template.py apply "Lost Galaxy" --write   writes the sheets (then run pack_rangers.py)

One PNG per ranger, _gabarito.png, beside its _folha.png: helmet (3/4, front, back), chest, back, sleeve, glove, trousers and
boot to draw on (limbs.py wraps the last four around the arms and legs), and a row of colours for the belt, buckle, holster and skirt.
A colour square is taken as painted when any pixel of it changed. The names and the figure are only there to help.
Only the pixels that differ from the last drawing applied (tools/gabaritos_base/, kept by this script) are carried over.
"""
import hashlib, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from suit_engine import ROOT, TPL, P, Body
from limbs import LIMBS, WIDE, study_limbs

BODIES = ('Red', 'Blue', 'Black', 'Yellow', 'Pink', 'Green')
PARTS = ('sleeve', 'legs', 'gauntlet', 'hand', 'gcuff', 'boot', 'foot', 'bcuff', 'belt', 'buckle', 'holster', 'hem')
NAMES = ('MANGAS', 'PERNAS', 'ANTEBRACO', 'LUVAS', 'PUNHO LUVA', 'BOTAS', 'PES', 'PUNHO BOTA', 'CINTO', 'FIVELA', 'COLDRE', 'SAIA')
W, H, SW = 47, 15, 36  # the two inner tables (helmet; chest and colours); SW: first column of the colours
SIZE, BACK, LINE = (200, 154), (60, 58, 72), (96, 94, 112)
AREAS = [(0, 0, 15, 3, 14), (0, 16, 15, 22, 14), (0, 32, 15, 41, 14), (1, 0, 17, 3, 46), (1, 18, 17, 38, 46),
         (2, 0, 9, 86, 14), (2, 9, 9, 128, 14), (2, 18, 9, 86, 46), (2, 27, 9, 128, 46)]  # table, its column, width, place in the PNG
LH = 16  # height of the third table: sleeve, glove, trousers, boot side by side
TONE = np.array([.45, .72, 1, 1.15])  # a colour drawn on a limb is shaded by the light of each pose
DRAWN = 8  # the first parts are drawn, the others have squares
SQ = lambda i, j: (136 + 6 * j, 80 + 12 * (i - DRAWN))  # place of colour j of part i, 5x5
_places = {}


def places(B):
    """where each pixel of the sheet is on the templates: helmet (position, cell), chest (position, cell), rest (position, part), limbs (position, cell, tone)"""
    if B.name not in _places:
        key = hashlib.sha1(b''.join(open(f, 'rb').read() for f in [os.path.join(TPL, B.name, '_partes.png'), os.path.join(TPL, B.name, '_cabecas.json'), os.path.join(TPL, B.name, '_folha.png'), os.path.join(TPL, '_pernas.json')] + [os.path.join(os.path.dirname(os.path.abspath(__file__)), x) for x in ('limbs.py', 'suit_engine.py')])).hexdigest()[:12]
        memo = os.path.join(os.path.dirname(os.path.abspath(__file__)), '__pycache__', 'gabarito_%s_%s.npz' % (B.name, key))
        if os.path.exists(memo): z = np.load(memo); _places[B.name] = [z[k] for k in 'abcd']; return _places[B.name]
        lim = []; w = B.sheet.shape[1]; hel, tor, rest, seen = [], [], [], set()
        for n in B.cells:
            sl, s = B.frame(n)
            if s is None or (sl[0].start, sl[1].start) in seen: continue
            seen.add((sl[0].start, sl[1].start)); yy, xx = np.nonzero(s['part']); pos = (yy + sl[0].start) * w + xx + sl[1].start; part = s['part'][yy, xx]; v = s['view']
            if v in ('S', 'F', 'N', 'B'):
                m = part == P['helmet']; x = s['hu'][yy, xx] + 7 + {'S': 0, 'B': 32}.get(v, 16); hel.append(np.stack([pos[m], ((s['hv'][yy, xx] + 7) * W + x)[m]]))
            m = part == P['torso']; x = s['tc'][yy, xx] + 8 + (18 if v == 'B' else 0); tor.append(np.stack([pos[m], (s['tr'][yy, xx] * W + x)[m]]))
            for i, k in enumerate(PARTS): m = part == P[k]; rest.append(np.stack([pos[m], np.full(m.sum(), i)]))
            for i, (y, x, row, col, tone) in enumerate(study_limbs(s).values()): lim.append(np.stack([(y + sl[0].start) * w + x + sl[1].start, row * W + i * WIDE + col, tone]))
        _places[B.name] = [np.unique(np.concatenate(z, 1), axis=1) for z in (hel, tor, rest, lim)]; os.makedirs(os.path.dirname(memo), exist_ok=True); np.savez(memo, **dict(zip('abcd', _places[B.name])))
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
    pos, cell, tone = places(B)[3]; t = np.zeros((LH * W, 4), np.uint8)
    for on in (flat[pos, 3] > 0, (flat[pos, 3] > 0) & (tone == 2)):  # the plain colour, without the light, wherever it shows
        c, v = common(cell[on], code(flat[pos[on]])); first = np.unique(c, return_index=True)[1]; t[c[first], :3] = rgb(v[first]); t[c[first], 3] = 255
    return out + [t.reshape(LH, W, 4)]


def apply(sheet, B, old, new):
    """old, new: [helmet, uniform, limbs] tables"""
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
    pos, cell, tone = places(B)[3]; m = ch[2].ravel()[cell] & (src[pos, 3] > 0); dst[pos[m], :3] = np.clip(new[2].reshape(-1, 4)[cell[m], :3] * TONE[tone[m]][:, None], 0, 255).astype(np.uint8)
    assert (out[..., 3] == sheet[..., 3]).all()
    return out


def tall(k, c): return H if k < 2 else list(LIMBS.values())[c // WIDE][0]


def compose(t, fig):
    """the two tables and the figure -> the PNG to paint"""
    im = Image.new('RGB', SIZE, BACK); dr = ImageDraw.Draw(im); dr.fontmode = '1'
    for x, y, n in ((3, 0, 'CAPACETE'), (3, 32, 'PEITO'), (38, 32, 'COSTAS'), (3, 64, 'REFERENCIA'), (86, 0, 'MANGA'), (128, 0, 'LUVA'), (86, 32, 'CALCA'), (128, 32, 'BOTA')): dr.text((x, y), n, fill='white')
    for k, c, w, x, y in AREAS: dr.rectangle((x - 1, y - 1, x + w, y + tall(k, c)), outline=LINE)
    for i, n in enumerate(NAMES):
        if i >= DRAWN and t[1][i, SW, 3]: dr.text((86, SQ(i, 0)[1] - 3), n, fill='white')
    fig = fig.crop(fig.getbbox()); im.paste(fig, (3, SIZE[1] - 2 - fig.height), fig); q = np.array(im)
    for k, c, w, x, y in AREAS: n = tall(k, c); z = t[k][:n, c:c + w]; m = z[..., 3] > 0; q[y:y + n, x:x + w][m] = z[m][:, :3]
    for i in range(DRAWN, len(PARTS)):
        for j in range(W - SW):
            x, y = SQ(i, j)
            if t[1][i, SW + j, 3]: q[y:y + 5, x:x + 5] = t[1][i, SW + j, :3]
    return Image.fromarray(q)


def parse(im, last):
    """the painted PNG -> the two tables; last: the tables it is compared with"""
    q = np.array(im.convert('RGBA')); back = np.array(BACK); t = [x.copy() for x in last]
    for k, c, w, x, y in AREAS:
        n = tall(k, c); z = q[y:y + n, x:x + w]; on = (z[..., 3] > 127) & (z[..., :3] != back).any(-1); t[k][:n, c:c + w][on] = np.dstack([z[..., :3], np.full(z.shape[:2], 255, np.uint8)])[on]
    for i in range(DRAWN, len(PARTS)):
        for j in range(W - SW):
            if not last[1][i, SW + j, 3]: continue
            x, y = SQ(i, j); z = q[y:y + 5, x:x + 5].reshape(-1, 4); z = z[(z[:, 3] > 127) & (z[:, :3] != back).any(-1) & (z[:, :3] != last[1][i, SW + j, :3]).any(-1), :3]
            if len(z): u, n = np.unique(z, axis=0, return_counts=True); t[1][i, SW + j, :3] = u[n.argmax()]
    return t


def figure(sheet, B): return Image.fromarray(sheet[B.frame('idle_01')[0]])


def load(folder):
    c = json.load(open(os.path.join(folder, '_modelo.json'), encoding='utf-8'))['template']; return Body(c if c in BODIES else 'Red')


def pose(im, B):
    q = im[B.frame('idle_01')[0]]; b = np.full(q.shape[:2] + (3,), (60, 58, 72), np.uint8); m = q[..., 3] > 0; b[m] = q[m][:, :3]; return Image.fromarray(b).resize((b.shape[1] * 5, b.shape[0] * 5), 0)


def season(what, team, write=False):
    base = os.path.join(ROOT, 'art', 'Rangers', team); name = team.lower().replace(' ', '_'); b = os.path.join(ROOT, 'tools', 'gabaritos_base', name + '.npz'); last = dict(np.load(b)) if os.path.exists(b) else {}; dirty = False; grid = []; made = kept = 0
    for who in sorted(os.listdir(base)):
        f = os.path.join(base, who, '_folha.png')
        if not os.path.exists(f): print('  %s/%s: sem _folha.png' % (team, who)); continue
        sheet = np.array(Image.open(f).convert('RGBA')); B = load(os.path.join(base, who)); names = [who, who + ' - uniforme', who + ' - membros']; png = os.path.join(base, who, '_gabarito.png')
        if sheet.shape != B.sheet.shape: print('  %s/%s: folha de outro formato, fica de fora' % (team, who)); continue
        if what == 'export':
            if os.path.exists(png): kept += 1; continue
            t = export(sheet, B); compose(t, figure(sheet, B)).save(png); last.update(zip(names, t)); dirty = True; made += 1
            continue
        if not os.path.exists(png) or names[0] not in last: print('  %s: falta gabarito' % who); continue
        im = Image.open(png); old = [last[n] for n in names]
        if im.size != SIZE: print('  %s: tamanho errado, precisa ser %dx%d' % ((who,) + SIZE)); continue
        new = parse(im, old); out = apply(sheet, B, old, new); k = int((out != sheet).any(-1).sum()); print('  %s: %d pixels mudados' % (who, k))
        if k: grid.append((who, pose(sheet, B), pose(out, B)))
        if k and write:
            Image.fromarray(out).save(f); dirty = True
            last.update(zip(names, new)); compose(new, figure(out, B)).save(png)  # squares filled and figure up to date
    if dirty: os.makedirs(os.path.dirname(b), exist_ok=True); np.savez_compressed(b, **last)
    if what == 'export': print('%s: %d gabaritos criados, %d ja existiam' % (team, made, kept), flush=True)
    if grid:
        w, h = max(a.width for _, a, _ in grid), max(a.height for _, a, _ in grid) + 16; o = Image.new('RGB', (2 * w + 4, h * len(grid)), (20, 20, 26)); dr = ImageDraw.Draw(o)
        for i, (who, x, y) in enumerate(grid): dr.text((3, i * h + 2), who + '  antes | depois', fill='white'); o.paste(x, (0, i * h + 16)); o.paste(y, (w + 4, i * h + 16))
        p = os.path.join(ROOT, 'desenhos', name + '_antes_depois.png'); os.makedirs(os.path.dirname(p), exist_ok=True); o.save(p); print(p)


if __name__ == '__main__':
    words = [x for x in sys.argv[2:] if x[:2] != '--']
    for t in words or sorted(x for x in os.listdir(os.path.join(ROOT, 'art', 'Rangers')) if x not in ('templates', 'Convidados')): season(sys.argv[1], t, '--write' in sys.argv)
