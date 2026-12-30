"""Paints the uniform of each season over the sheet of a template, pixel by pixel: same poses, same outline.

art/Rangers/templates/<Body>/_partes.png     what each pixel of the sheet is (1 helmet, 2 suit, 3 yoke, 4 glove or boot,
                                             5 cuff, 6 belt, 7 holster, 8 chest stripes, 0 not touched: weapon, effect, civilian)
art/Rangers/templates/<Body>/_cabecas.json   frame: [view, mirror, angle, x, y(, angle of the body)]; view S 3/4, F front,
                                             N front stretched, B back, K lying
art/Rangers/templates/_pernas.json           thighs (x, y, x, y, radius) of the poses where the leg cannot be told from the body;
                                             negative radius: the glove at that point belongs to an arm
The suits are in suits.py. A helmet is drawn by hand on a 15x15 stencil seen from the front (only the right half when it is
symmetrical); in the 3/4 view the columns are taken as they show on a turned head (SIDE), or from a stencil of its own.
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TPL = os.path.join(ROOT, 'art', 'Rangers', 'templates')
K8 = np.ones((3, 3), bool)
hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
# tones of each body: outline, dark, base, light
PAL = {'Red': ['#4b002e', '#960038', '#e12222', '#f06d6d'], 'Blue': ['#0d1149', '#001593', '#004cc6', '#2a6edd'],
       'Black': ['#141417 #0e0e10', '#26232a #22221f', '#3e3a3e #33332f', '#575257 #61615c'], 'Yellow': ['#9c5e0f #4c3b33', '#cf9700', '#ead018', '#f6e886'],
       'Pink': ['#821832', '#ca2a70 #d12d70', '#ee4e94 #f55296', '#f3afcc'], 'Green': ['#003711 #073415 #003a18', '#047b0c #0b7210', '#1eac0f #1e9c11', '#38da4b #0bce22']}
GOLD = ['#7a4007 #794210', '#cf9700 #ce9500', '#ead018 #e9cf1e']
# ramps by letter: outline, dark, base, light
RAMP = {'r': '#4b002e #960038 #e12222 #f06d6d', 'b': '#0d1149 #001593 #004cc6 #2a6edd', 'y': '#8a500c #cf9700 #ead018 #f6e886', 'n': '#073415 #0b7210 #1e9c11 #38da4b',
        'p': '#821832 #ca2a70 #ee4e94 #f9a8c8', 'K': '#08080c #17161c #2b2930 #4a4750', 'w': '#49535e #abb6c3 #e6eaee #ffffff', 's': '#3a424c #6f7b88 #a3afbc #d8e0e8',
        'g': '#5a3408 #a87412 #dba827 #f7dc6a', 'G': '#4a2c10 #80571c #bd8f35 #ecd078', 'o': '#6e2400 #b84a08 #f07a14 #fcb060', 'v': '#26104a #4a1f8c #7a3cc8 #ac7cec',
        'c': '#0b4a5e #0d86a6 #25b8d8 #86e4f0', 'N': '#080c26 #111a4a #20307c #4058b0', 'R': '#30040e #5e0a1c #98142c #c84458', 't': '#0a3c40 #0c7078 #1cb0b0 #7ce4dc',
        'm': '#1c1f24 #3c4148 #646b74 #8a929c', 'k': '#08080c #0b0a12 #0e0c16 #16141f', '#': '#1c2032 #2c3350 #46507a #6c78a8', 'e': '#5a0010 #b00818 #ff2828 #ff8070',
        'u': '#4a3018 #7a5228 #a87a44 #d0a870', 'h': '#7a5a30 #c9a45c #ecd9a0 #fdf3cf', 'a': '#1e2a34 #34506a #5a86a8 #9cc4dc'}
RAMP = {k: np.array([hx(z) for z in v.split()], np.uint8) for k, v in RAMP.items()}
SIDE = [None, -7, -7, -6, -5, -5, -4, -3, -2, -1, 0, 1, 2, 3, 6]  # column of the front that shows at each column of the 3/4 view
P = dict(helmet=1, torso=2, sleeve=3, legs=4, gauntlet=5, hand=6, boot=7, foot=8, gcuff=9, bcuff=10, belt=11, buckle=12, holster=13, hem=14)


def classes(a, C):
    q = a[..., :3].astype(int); mx = q.max(-1); sp = np.ptp(q, -1); o = np.full(a.shape[:2], 11)
    grey = (sp < 40) & (mx > 25); o[grey] = np.clip(2 + (mx[grey] > 100) + (mx[grey] > 170) + (mx[grey] > 215), 2, 5); o[mx <= 25] = 1
    if C == 'Red': r, g, b = q[..., 0], q[..., 1], q[..., 2]; o[(r > g + 40) & (abs(g - b) < 60) & (r >= b + 20)] = 7
    for i, h in enumerate(PAL[C]):
        for z in h.split(): o[(q == hx(z)).all(-1)] = 6 + i
    for z in ('#ffc800', '#c25421', '#a0793a', '#ad8800'): o[(q == hx(z)).all(-1)] = 10
    if C == 'Green':
        for i, h in enumerate(GOLD):
            for z in h.split(): o[(q == hx(z)).all(-1)] = 6 + i
    o[a[..., 3] == 0] = 0
    return o


def smooth(t, m):
    z = np.where(m, t, -1); o = t.copy()
    for y, x in zip(*np.nonzero(m)):
        w = z[max(0, y - 1):y + 2, max(0, x - 1):x + 2]; o[y, x] = int(np.median(w[w >= 0]))
    return o


def study(a, o, h, C, thighs=()):
    """one frame -> part, tone and coordinates of every pixel"""
    H, W = o.shape; yy, xx = np.mgrid[:H, :W].astype(float); c = classes(a, C); vis = c > 0
    t = np.zeros((H, W), int); grey = (c >= 1) & (c <= 5); t[grey] = np.clip(c[grey] - 2, 0, 3); col = (c >= 6) & (c <= 9); t[col] = c[col] - 6; t[c >= 10] = 2
    part = np.zeros((H, W), np.uint8); tone = t.copy(); hu = np.zeros((H, W), int); hv = hu.copy(); tr = np.full((H, W), -1); tc = hu.copy(); view = h[0] if h else ''; wide = None
    part[o == 6] = P['belt']; part[(o == 6) & (c == 10)] = P['buckle']; part[(o == 7)] = P['holster']
    if h:
        X, Y = xx - h[3], yy - h[4]; g = np.radians(h[2]); u, v = (X * np.cos(g) + Y * np.sin(g)) * h[1], -X * np.sin(g) * 1 + Y * np.cos(g)
        hel = o == 1; part[hel] = P['helmet']; un = u * 1.6 if view == 'N' else u; wide = np.rint(un + 1e-6).astype(int) + 7, np.rint(v + 1e-6).astype(int) + 7
        if view in 'BK' and len(h) > 5: a_ = np.radians(h[5]); wide = [np.rint(z + 1e-6).astype(int) + 7 for z in ((X * np.cos(a_) + Y * np.sin(a_)) * h[1], Y * np.cos(a_) - X * np.sin(a_))]  # seen from the back the head turns with the body
        hu, hv = np.clip(np.rint(un + 1e-6), -7, 7).astype(int), np.clip(np.rint(v + 1e-6), -7, 7).astype(int); f = np.hypot(u, v)
        z = np.full((H, W), 2); z[(v > 4.4) | (u < -5.2) | (u > 5.4)] = 1; z[f > 6.4] = np.where(v[f > 6.4] > -2, 1, 2)
        z[(v > -5.6) & (v < -2.6) & (u > -3.6) & (u < -.6) & ((u + v) < -4.4)] = 3
        edge = hel & nd.binary_dilation(~hel, nd.generate_binary_structure(2, 1)); z[edge & ((c == 6) | (c == 1) | (c == 2))] = 0; tone[hel] = z[hel]
        a_ = np.radians(h[5] if len(h) > 5 else h[2]); gx, gy = -np.sin(a_), np.cos(a_); D = 23.
        b = o == 6
        if b.sum() >= 4:
            bx, by = np.median(xx[b]) - h[3], np.median(yy[b]) - h[4]; d = np.hypot(bx, by)
            if 11 < d < 48: D = d; gx, gy = bx / d, by / d
        pp = X * gx + Y * gy; qq = X * gy - Y * gx; yoke = np.isin(o, (3, 8)); suit = np.isin(o, (2, 3, 8)); q0 = 0.
        m8 = (o == 8) & (abs(qq) < 9); m3 = (o == 3) & (abs(qq) < 11)
        if m8.sum() >= 5: q0 = np.median(qq[m8]) * .6
        elif m3.sum() >= 12: q0 = np.percentile(qq[m3], [12, 88]).mean()
        q0 = float(np.clip(q0, -3.5, 3.5)); row = np.rint((pp - 7) / max(D - 8, 8) * 14).astype(int)
        lim = np.where(row <= 3, 9.2, 7.2); reg = suit & (row >= -1) & (row <= 15) & (abs(qq - q0) < lim)
        lab, k = nd.label(reg & ((t > 0) | yoke)); tor = np.zeros((H, W), bool)
        for i in range(1, k + 1):
            m = lab == i
            if (m & yoke).any() or (abs(qq[m] - q0) < 4).mean() > .5: tor |= m
        tor |= yoke; tor |= reg & (t == 0) & (nd.uniform_filter(tor.astype(float), 3) > .4)
        part[tor] = P['torso']; tr = np.clip(row, 0, 14); tc = np.clip(np.rint(qq - q0 + 1e-6), -8, 8).astype(int) * (-1 if view == 'B' else 1)
        g_ = tor & grey; tone[g_] = np.clip(t[g_], 0, 2)
        far = np.full((H, W), 99.) if D is None else pp / D
    else:
        tor = np.zeros((H, W), bool); far = np.full((H, W), 2.); D = 23.
    rest = np.isin(o, (2, 3, 8)) & (part == 0); lab, k = nd.label(rest & (t > 0)); kind = np.zeros(k + 1, int)
    for i in range(1, k + 1): m = lab == i; kind[i] = P['sleeve'] if far[m].mean() < 1 else P['legs']
    if k: I = nd.distance_transform_edt(lab == 0, return_indices=True)[1]; part[rest] = kind[lab[tuple(I)]][rest]
    for x0, y0, x1, y1, r in thighs:
        if r < 0: continue
        dx, dy = x1 - x0, y1 - y0; w = np.clip(((xx - x0) * dx + (yy - y0) * dy) / max(dx * dx + dy * dy, 1), 0, 1)
        part[(np.hypot(xx - x0 - w * dx, yy - y0 - w * dy) <= r) & (o == 2)] = P['legs']
    # gloves and boots: by the suit they touch
    limb = np.isin(o, (4, 5)); lab, k = nd.label(limb, K8); red = limb & col
    tone[red] = np.where(t[red] >= 2, 3, np.where(t[red] == 1, 2, 1))
    if red.any(): w = nd.binary_dilation(red, K8) & limb & (nd.distance_transform_edt(limb) > 1.5); tone = np.where(w, smooth(tone, limb & ((c >= 3) | red)), tone)
    raw = tone.copy()
    for i in range(1, k + 1):
        m = lab == i; ring = nd.binary_dilation(m, K8, iterations=2) & ~m; ns, nl = (part[ring] == P['sleeve']).sum() + (part[ring] == P['torso']).sum() * .4, (part[ring] == P['legs']).sum()
        fm = far[m].mean(); leg = nl > ns if ns + nl > 5 else fm > 1.25
        if fm > 1.7: leg = True
        if m.sum() > 60 and fm < (.72 if C == 'Pink' else .5): leg = False
        if any(r < 0 and (m & (np.hypot(xx - x0, yy - y0) <= -r)).any() for x0, y0, _, _, r in thighs): leg = False  # negative radius: this is an arm
        cu = m & (o == 5)
        if C == 'Pink' and .95 < fm < 1.75 and m.sum() < 26 and nl > 8 and not cu.any(): part[m] = P['hem']; continue
        part[m] = P['foot' if leg else 'hand']; part[cu] = P['bcuff' if leg else 'gcuff']
        if cu.any() and m.sum() > 14:
            d = nd.distance_transform_edt(~cu); mx = d[m].max(); part[m & ~cu & (d < (mx * .62 if leg else min(mx * .5, 5)))] = P['boot' if leg else 'gauntlet']
        elif not leg and m.sum() > 30:  # no cuff in sight: the forearm is the side of the sleeve
            sv = part == P['sleeve']
            if (sv & ring).sum() > 5: part[m & (nd.distance_transform_edt(~sv) < 4.5)] = P['gauntlet']
    hi = limb & (raw == 3); core = nd.binary_erosion(hi, nd.generate_binary_structure(2, 1)); lt = np.where(raw == 3, 2, np.where(raw >= 1, 1, 0)); lt[core] = 3
    part[~vis] = 0; cu = np.isin(part, (P['gcuff'], P['bcuff'])); mid = cu & ~nd.binary_dilation(vis & ~cu, nd.generate_binary_structure(2, 1))
    return dict(part=part, tone=tone, raw=raw, mid=mid, limb=lt, hu=hu, hv=hv, tr=tr, tc=tc, view=view, flip=h[1] if h else 1, xy=(xx + yy).astype(int), h=h, wide=wide)


class Body:
    _all = {}

    def __new__(cls, C):
        if C not in cls._all:
            s = super().__new__(cls); d = os.path.join(TPL, C); s.name = C; s.sheet = np.array(Image.open(os.path.join(d, '_folha.png')).convert('RGBA')); s.map = np.array(Image.open(os.path.join(d, '_partes.png')))
            s.heads = json.load(open(os.path.join(d, '_cabecas.json'))); s.cells = {k.split('/', 1)[1][:-4]: m for k, m in json.load(open(os.path.join(d, '_mapa.json'), encoding='utf-8'))['cells'].items()}; s.memo = {}; t = json.load(open(os.path.join(TPL, '_pernas.json'))); s.thighs = {**t['*'], **t.get(C, {})}; cls._all[C] = s
        return cls._all[C]

    def frame(s, n):
        if n not in s.memo:
            m = s.cells[n]; x0, y0, x1, y1 = m['box']; sl = np.s_[m['y']:m['y'] + y1 - y0, m['x']:m['x'] + x1 - x0]; o = s.map[sl]; h = s.heads.get(n)
            if h: h = h[:3] + [h[3] - x0, h[4] - y0] + h[5:]
            s.memo[n] = (sl, study(s.sheet[sl], o, h, s.name, [(a - x0, b - y0, c - x0, d - y0, r) for a, b, c, d, r in s.thighs.get(n, ())]) if o.any() else None)
        return s.memo[n]


def rows(t, w):
    """stencil text -> matrix; half stencils (first column in the middle) are mirrored"""
    r = t.replace('/', ' ').split(); out = []
    for x in r:
        if len(x) <= w // 2 + 1: x = x.ljust(w // 2 + 1, '.'); x = x[:0:-1] + x
        out.append(list(x.ljust(w, '.')))
    while len(out) < 15: out.append(['.'] * w)
    return np.array(out[:15])


def turned(F):
    S = np.full_like(F, '.')
    for i, k in enumerate(SIDE): S[:, i] = '.' if k is None else F[:, k + 7]
    return S


def fit(F, vis='k'):
    """brings a helmet drawn with a large visor to the proportion of the original sprites: a visor 7 wide and 3 high (rows 8 to
    10), its upper edge on row 7 and the lower one, darker, on row 11. The crest above is stretched, the mouthpiece moves along"""
    m = np.isin(F, list(vis)); big = [r for r in range(3, 13) if m[r, 3:12].sum() >= 4]
    if not big: return F
    runs = np.split(big, np.where(np.diff(big) > 1)[0] + 1); R = max(runs, key=len); r0, r1 = int(R[0]), int(R[-1]); n = r1 - r0 + 1; G = np.full_like(F, '.')
    if n < 3: return F
    half = lambda r, s: F[r, 7::s]  # from the middle to one side
    wide = max(max([j + 1 for j in range(8) if m[r, 7 + s * j]] or [0]) for r in R for s in (1, -1)); cut = max(0, wide - 4)

    def narrow(r, s, edge):
        x = list(half(r, s)); w = max([j + 1 for j in range(8) if m[r, 7 + s * j]] or [0]) if not edge else max([j + 1 for j in range(8) if x[j] != '.'] or [0])
        k = max(1, w - cut) if w else 0; y = x[:k] + ([] if edge else x[w:]); y = (y + ['.'] * 8)[:8]
        if not edge and k < 8 and y[k] == 'w': y[k] = 's'
        return y
    src = [(r0 - 1, 7, True), (r0, 8, False), (r0 + n // 2, 9, False), (r1, 10, False), (r1 + 1, 11, True)]
    for old, new, edge in src:
        if not 0 <= old < 15: continue
        for s in (1, -1):
            y = narrow(old, s, edge)
            if new == 11: y = ['s' if c == 'w' else c for c in y]
            G[new, 7::s] = y
    top = max(r0 - 1, 1)
    for i in range(7): G[i] = F[min(top - 1, int(i * top / 7))]
    for i in range(12, 15):
        if r1 + 2 + i - 12 < 15: G[i] = F[r1 + 2 + i - 12]
    return G


SHINE = '#08080c #20222c #4a4e60 #4a4e60'  # the reflection on a black visor


def glint(f, G):
    """a soft reflection, two or three dark grey pixels (letter !), on the upper left of a visor that is all black; helmets that
    already have a grey one (letters q and #), or shine=False, stay as they are"""
    if f.get('shine') is False: return G
    if 'q' in f.get('ramps', {}): f['ramps'] = {**f['ramps'], 'q': SHINE}
    if np.isin(G, ['q', '#', '!']).any(): return G
    own = f.get('ramps', {}); black = [k for k in np.unique(G) if k not in '.dl' and k != f['helmet'] and (max(hx(own[k].split()[2])) if k in own else int(RAMP[k][2].max())) <= 32]
    m = np.isin(G, black); m[:5] = False; m[12:] = False; lab, n = nd.label(m)  # from row 5 on: a black dome or crest is not the visor
    if not n: return G
    size = np.bincount(lab.ravel())[1:]; G = G.copy(); f['ramps'] = {**own, '!': SHINE}
    for i in range(1, n + 1):
        if size[i - 1] < 4 or size[i - 1] * 2 < size.max(): continue
        z = lab == i; r = next((r for r in range(5, 11) if z[r].sum() >= 3), None)
        if r is None: r = int(np.nonzero(z.any(1))[0][0])
        c = int(np.nonzero(z[r])[0][0]) + (z[r].sum() >= 3)
        for y, x in ((r, c), (r, c + 1), (r + 1, c)) if z[r].sum() >= 6 else ((r, c), (r + 1, c)):
            if z[y, x] and z[y].sum() > 1: G[y, x] = '!'
    return G


def suit_rules(f):
    """fills what a suit leaves out"""
    f = dict(f); F = rows(f['F'], 15); F = fit(F, f.get('visor', 'k')) if f.get('fit', True) else F; f['F_'] = F; f['S_'] = rows(f['S'], 15) if f.get('S') else turned(F); f['B_'] = rows(f['B'], 15) if f.get('B') else np.full((15, 15), '.')
    f.setdefault('helmet', f['main']); f['F_'], f['S_'] = glint(f, f['F_']), glint(f, f['S_'])
    T = rows(f.get('T', ''), 17); f['T_'] = T; f['TB_'] = rows(f['TB'], 17) if f.get('TB') else np.where(np.isin(T, list(f.get('emblem', ''))), '.', T); m = f['main']
    for k, d in (('helmet', m), ('sleeve', m), ('sleeve2', None), ('legs', m), ('hand', 'w'), ('gauntlet', None), ('foot', 'w'), ('boot', None), ('gcuff', 'w'), ('bcuff', None), ('belt', 'w'), ('buckle', 'g'), ('holster', 'w'), ('hem', m)): f.setdefault(k, d)
    f['sleeve2'] = f['sleeve2'] or f['sleeve']; f['gauntlet'] = f['gauntlet'] or f['hand']; f['boot'] = f['boot'] or f['foot']; f['bcuff'] = f['bcuff'] or f['gcuff']
    return f


def colour(f, ch, tone, xy):
    """letters -> RGB; d and l are the darker and the lighter tone of the base colour"""
    out = np.zeros(ch.shape + (3,), np.uint8); own = f.get('ramps', {})
    for k in np.unique(ch):
        m = ch == k; r = own.get(k); r = RAMP[k] if r is None else np.array([hx(z) for z in r.split()], np.uint8); t = tone[m]
        if k == 'm' and k not in own: t = np.where((t >= 1) & (xy[m] % 2 == 0), 1, t)  # mesh
        out[m] = r[t]
    return out


def paint(a, s, f):
    """a: pixels of the frame; s: study(); f: suit_rules()"""
    q = a.copy(); part, tone = s['part'], s['tone']; H, W = part.shape; ch = np.full((H, W), '', dtype='<U1'); tn = tone.copy()

    def put(m, k, t=None):
        if m.any(): ch[m] = k if isinstance(k, str) else k[m]; tn[m] = (tone if t is None else t)[m]
    hel = part == P['helmet']
    if hel.any():
        G = {'S': f['S_'], 'B': f['B_']}.get(s['view'], f['F_']) if s['view'] != 'K' else f['B_']
        g = (G[np.clip(s['wide'][1], 0, 14), np.clip(s['wide'][0], 0, 14)] if f.get('out') else G[s['hv'] + 7, s['hu'] + 7]).copy(); t = tone.copy(); dk, lt = g == 'd', g == 'l'; g[dk | lt | (g == '.')] = f['helmet']; t[dk & (t > 0)] = 1; t[dk & (tone == 1)] = 0; t[lt & (t > 0)] = 3
        fine = ~np.isin(g, [f['helmet']]) & (t == 3) & ~lt; t[fine] = 2
        put(hel, g, t)
        if s['view'] == 'K': put(hel & (a[..., :3].max(-1) < 26), 'k')
    tor = part == P['torso']
    if tor.any():
        G = f['TB_'] if s['view'] == 'B' else f['T_']; g = G[np.clip(s['tr'], 0, 14), s['tc'] + 8].copy(); t = tone.copy(); dk, lt = g == 'd', g == 'l'; g[dk | lt | (g == '.')] = f['main']; t[dk & (t > 0)] = 1; t[dk & (tone == 1)] = 0; t[lt & (t > 0)] = 3
        put(tor, g, t)
    m = part == P['sleeve']; put(m & (s['tc'] <= 0), f['sleeve']); put(m & (s['tc'] > 0), f['sleeve2'])
    put(part == P['legs'], f['legs'])
    for k in ('hand', 'gauntlet', 'foot', 'boot'):
        m = part == P[k]; r = f[k]; put(m, r if len(r) == 1 else np.where(s['xy'] % 5 < 2, r[1], r[0]), s['limb'])
        if r == 'w' and 'w' not in f.get('ramps', {}): ch[m] = '='; tn[m] = s['raw'][m]  # white gloves keep the greys of the drawing
    for k in ('gcuff', 'bcuff'):
        m = part == P[k]; r = f[k]
        if len(r) == 1: put(m, r, s['limb'])
        elif len(r) == 2: put(m, np.where(s['mid'], r[1], r[0]), s['limb'])  # two letters: edge and middle
        else: put(m, np.where(s['xy'] % 3 == 0, r[1], r[0]), s['limb'])  # with a star: small pattern
    m = part == P['hem']; put(m, f['hem'], s['limb'])
    m = part == P['belt']; put(m, f['belt'], np.where(s['raw'] == 3, 2, np.maximum(s['raw'], 0))); put(part == P['buckle'], f['buckle']); m = part == P['holster']; put(m, f['holster'], np.clip(s['raw'], 0, 2))
    on = ch != ''; f = dict(f, ramps={**f.get('ramps', {}), '=': '#49535e #808e9e #abb6c3 #ececec'}); q[..., :3][on] = colour(f, ch[on], tn[on], s['xy'][on])
    return q


def crest(q, s, f):
    """horns, fins and ears (f['out']) that leave the outline of the head: only over empty pixels, so arms and weapons stay in front"""
    out = f.get('out', {}).get({'S': 'S', 'B': 'B', 'K': 'B'}.get(s['view'], 'F')); hel = s['part'] == P['helmet']
    if not out or not hel.any(): return q
    if s['view'] != 'S': out = out + [(r, 15 - c - len(t), t[::-1]) for r, c, t in out]  # front and back: the left half, mirrored
    q = q.copy(); free = q[..., 3] == 0; rim = hel & (s['tone'] == 0); col, row = s['wide']; ch = np.full(free.shape, '', dtype='<U1')
    for r, c, t in out:
        for i, k in enumerate(t): ch[(free | rim) & (row == r) & (col == c + i)] = k
    lab, n = nd.label((ch != '') | hel, K8); ch[~np.isin(lab, np.unique(lab[hel]))] = ''  # nothing floats when the head is covered
    on = ch != ''; edge = free & ~on & nd.binary_dilation(on, nd.generate_binary_structure(2, 1)); ch[edge] = f.get('edge', f['helmet']); on |= edge
    q[..., :3][on] = colour(f, ch[on], np.where(edge, f.get('rim', 0), 2)[on], s['xy'][on]); q[..., 3][on] = 255
    return q


DOME = {'S': ((5, 9), (4, 11), (3, 12), (2, 13), (1, 13)), 'F': ((5, 9), (3, 11), (2, 12), (1, 13), (1, 13))}  # columns of the round head, rows 0 to 4


def crown(s):
    """f['crown']: s with the shine on top of the head, which the map of the pink body takes for the chest, given back to the helmet"""
    part = s['part']; hel = part == P['helmet']
    if not hel.any() or s['view'] not in 'SFB': return s
    col, row = s['wide']; dome = np.zeros(hel.shape, bool)
    for r, (a, b) in enumerate(DOME['S' if s['view'] == 'S' else 'F']): dome |= (row == r) & (col >= a) & (col <= b)
    lab, n = nd.label(part == P['torso'], K8); add = np.zeros(hel.shape, bool)
    for i in range(1, n + 1):
        m = lab == i
        if (m & dome).sum() * 2 > m.sum() and (nd.binary_dilation(m, K8) & hel).any(): add |= m  # an island on the head, not the shoulder behind it
    top = (row >= -5) & (row <= 4) & (col >= 0) & (col <= 14); lab, n = nd.label(np.isin(part, [P[k] for k in ('hand', 'gauntlet', 'sleeve')]) & ~add, K8)
    for i in range(1, n + 1):  # with the head down the wings of the helmet look like a hand: one that touches nothing but the head
        m = lab == i; ring = nd.binary_dilation(m, K8) & ~m
        if top[m].all() and (hel | add)[ring].sum() >= 4 and np.isin(part[ring], (0, P['helmet'], P['torso'])).all() and not (s['solid'] & (part == 0))[ring].any(): add |= m
    return dict(s, part=np.where(add, P['helmet'], part), tone=np.where(add, 2, s['tone']))


def rounded(s):
    """f['round']: s without the ears and the crest of the yellow and green bodies above the round head, and what was cut"""
    hel = s['part'] == P['helmet']; cut = np.zeros(hel.shape, bool)
    if not hel.any() or s['view'] == 'N': return s, cut
    col, row = s['wide']; cut |= hel & (row < 0)
    for r, (a, b) in enumerate(DOME['S' if s['view'] == 'S' else 'F']): cut |= hel & (row == r) & ((col < a) | (col > b))
    lab, n = nd.label(cut | (s['part'] == 0), K8); cut &= np.isin(lab, np.unique(lab[s['part'] == 0]))  # only from the outside in
    lab, n = nd.label(hel & ~cut)
    for i in range(1, n + 1):  # crumbs left by the cut
        m = lab == i
        if m.sum() < 6 and (nd.binary_dilation(m, K8) & cut).any(): cut |= m
    return dict(s, part=np.where(cut, 0, s['part'])), cut


def paint_sheet(target, C, f):
    """target: sheet of the ranger's colour (keeps effects, civilian and weapon); C: body it was drawn on"""
    B = Body(C); f = suit_rules(f); A = target.copy(); done = {}
    for n in B.cells:
        sl, s = B.frame(n)
        if s is None: continue
        key = B.sheet[sl].tobytes() + s['part'].tobytes()
        if f.get('crown'): s = crown(dict(s, solid=B.sheet[sl][..., 3] > 0))
        if f.get('round'): s, cut = rounded(s)
        src = np.where((s['part'] > 0)[..., None], B.sheet[sl], target[sl]); new = paint(src, s, f)
        A[sl] = np.where((s['part'] == P[f['only']])[..., None], new, target[sl]) if f.get('only') else new
        if f.get('round'): A[sl][cut] = 0
        if f.get('out'): A[sl] = crest(A[sl], s, f)
    if f.get('round'): return A
    assert ((A[..., 3] == target[..., 3]) | (target[..., 3] == 0)).all() if f.get('out') else (A[..., 3] == target[..., 3]).all()
    return A
