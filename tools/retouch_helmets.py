"""Finish of the helmets already painted on a sheet: relief on the flat trims, a shine inside the visor, shaded visor edge.
Only pixels of the helmet change, never the alpha or any other part.

    python tools/retouch_helmets.py "Lost Galaxy"          before | after grid in previas/, the sheets are not touched
    python tools/retouch_helmets.py "Lost Galaxy" --write  writes the sheets (then run pack_rangers.py)
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from suit_engine import ROOT, RAMP, P, Body

SHOW = ('idle_01', 'walk_03', 'block_01', 'win_01')
VISOR, SHINE, GLINT = (14, 12, 22), (58, 62, 78), (112, 122, 142)
TRIMS = 'gswG'


def finish(im, s):
    out = im.copy(); hel = (s['part'] == P['helmet']) & (im[..., 3] > 0)
    if not hel.any() or s['view'] in ('B', 'K'): return out
    rgb = im[..., :3].astype(int); H, W = hel.shape; own = np.full((H, W), '', '<U1'); tone = np.zeros((H, W), int)
    for k in TRIMS:
        for t in range(4):
            m = hel & (rgb == RAMP[k][t]).all(-1) & (own == ''); own[m] = k; tone[m] = t
    dark = hel & (rgb.max(-1) <= 24) & (s['hv'] >= 0) & (s['hv'] <= 3)

    def at(m, dy, dx):
        p = np.zeros((H + 2, W + 2), bool); p[1:-1, 1:-1] = m; return p[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx]
    for k in TRIMS:  # relief: light comes from above on the left, as on the rest of the body
        m = own == k; flat = m & (tone == 2); up, down = at(m, -1, 0), at(m, 1, 0); left, right = at(m, 0, -1), at(m, 0, 1)
        edge = flat & (s['hv'] >= -1) & (at(dark, 1, 0) | at(dark, -1, 0))
        lit = flat & ~edge & ~up & (~left | right); shade = flat & ~edge & ~lit & up & (~down | ~right)
        out[lit, :3] = RAMP[k][3]; out[shade, :3] = RAMP[k][1]
        out[edge & (abs(s['hu']) >= 4), :3] = RAMP[k][1]
    if dark.sum() >= 6:  # shine: a slanted streak in the near half of the visor
        x0 = s['hu'][dark].min(); d = s['hu'] - x0 + (s['hv'] - s['hv'][dark].min())
        out[dark & (d == 3), :3] = SHINE; out[dark & (d == 2) & (s['hv'] == s['hv'][dark].min()), :3] = GLINT
    return out


def body(folder):
    c = json.load(open(os.path.join(folder, '_modelo.json'), encoding='utf-8'))['template']
    return Body(c if c in ('Red', 'Blue', 'Black', 'Yellow', 'Pink', 'Green') else 'Red')


def crop(im, h, R=10):
    p = np.zeros((im.shape[0] + 2 * R, im.shape[1] + 2 * R, 4), np.uint8); p[R:-R, R:-R] = im; x, y = int(round(h[3])), int(round(h[4])); q = p[y:y + 2 * R + 1, x:x + 2 * R + 1]
    b = np.full(q.shape[:2] + (3,), (60, 58, 72), np.uint8); m = q[..., 3] > 0; b[m] = q[m][:, :3]; return Image.fromarray(b).resize((b.shape[1] * 11, b.shape[0] * 11), 0)


if __name__ == '__main__':
    team, write = sys.argv[1], '--write' in sys.argv; base = os.path.join(ROOT, 'art', 'Rangers', team); rows = []
    for who in sorted(os.listdir(base)):
        d = os.path.join(base, who); B = body(d); f = os.path.join(d, '_folha.png'); old = np.array(Image.open(f).convert('RGBA')); new = old.copy(); outside = 0
        for n in B.cells:
            sl, s = B.frame(n)
            if s is None: continue
            r = finish(old[sl], s); outside += int(((r != old[sl]).any(-1) & (s['part'] != P['helmet'])).sum()); new[sl] = r
        assert outside == 0 and (new[..., 3] == old[..., 3]).all() and new.shape == old.shape
        print(who, 'pixels mudados:', int((new != old).any(-1).sum()), '| fora do capacete: 0 | alfa igual')
        if write: Image.fromarray(new).save(f)
        rows.append((who, [(crop(old[B.frame(n)[0]], B.frame(n)[1]['h']), crop(new[B.frame(n)[0]], B.frame(n)[1]['h'])) for n in SHOW if n in B.cells and B.frame(n)[1] and B.frame(n)[1]['h']]))
    w, h = 231, 249; o = Image.new('RGB', (max(len(c) for _, c in rows) * (2 * w + 14), len(rows) * h), (20, 20, 26)); dr = ImageDraw.Draw(o)
    for i, (who, cs) in enumerate(rows):
        dr.text((3, i * h + 3), who + '   (antes | depois, em %d poses)' % len(cs), fill='white')
        for j, (a, b) in enumerate(cs): x = j * (2 * w + 14); o.paste(a, (x, i * h + 16)); o.paste(b, (x + w + 2, i * h + 16))
    out = os.path.join(ROOT, 'previas', team.lower().replace(' ', '_') + '_capacetes.png'); o.save(out); print(out, o.size)
