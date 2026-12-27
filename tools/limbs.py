"""Where each pixel of an arm or leg is on the limb, so a flat drawing can be wrapped around it in any pose. Used by helmet_template.py.

Four drawings, one for both arms or both legs: sleeve, glove, trousers, boot. Row 0 is the end nearest to the body; the last
column is the side the ranger faces when the limb hangs down.
"""
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from suit_engine import P, K8

WIDE = 9
# name: height, {part: (first row, rows)}
LIMBS = {'sleeve': (10, {'sleeve': (0, 10)}), 'glove': (12, {'gcuff': (0, 2), 'gauntlet': (2, 5), 'hand': (7, 5)}),
         'legs': (16, {'legs': (0, 16)}), 'boot': (14, {'bcuff': (0, 2), 'boot': (2, 7), 'foot': (9, 5)})}


def reach(m, seed):
    """distance from the seed walking inside the mask (inf outside it)"""
    H, W = m.shape; idx = np.full((H + 2, W + 2), -1); n = int(m.sum()); idx[1:-1, 1:-1][m] = np.arange(n); I, J, D = [], [], []
    for dy, dx, w in ((0, 1, 1.), (1, 0, 1.), (1, 1, 1.414), (1, -1, 1.414)):
        a, b = idx[1:-1, 1:-1], idx[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx]; k = (a >= 0) & (b >= 0); I.append(a[k]); J.append(b[k]); D.append(np.full(k.sum(), w))
    out = np.full((H, W), np.inf); s = idx[1:-1, 1:-1][seed & m]
    if len(s): out[m] = dijkstra(coo_matrix((np.concatenate(D), (np.concatenate(I), np.concatenate(J))), (n, n)).tocsr(), directed=False, indices=s, min_only=True)
    return out


def touching(m, other):
    return m & nd.binary_dilation(other, K8, iterations=2)


def across(m, t, flip):
    """-1..1 over the width; t: 0..1 along the limb"""
    yy, xx = np.nonzero(m); v = t[m]; X = np.stack([xx, yy], 1).astype(float); out = np.zeros(len(v))
    q = np.linspace(0, 1, 7); C = np.array([np.average(X, axis=0, weights=np.exp(-((v - c) / .14) ** 2) + 1e-9) for c in q]); d = np.gradient(C, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]
    i = np.stack([np.interp(v, q, d[:, 0]), np.interp(v, q, d[:, 1])], 1); c = np.stack([np.interp(v, q, C[:, 0]), np.interp(v, q, C[:, 1])], 1)
    s = ((X - c)[:, 0] * i[:, 1] - (X - c)[:, 1] * i[:, 0]) * flip
    for k in range(len(v)):
        z = s[abs(v - v[k]) < .1]; lo, hi = z.min(), z.max(); out[k] = (2 * (s[k] - lo) / (hi - lo) - 1) if hi - lo > 1 else 0
    r = np.zeros(m.shape); r[m] = out; return r


def study_limbs(s):
    """one frame -> for each drawing: (ys, xs, row, column, tone 0-3)"""
    part = s['part']; H, W = part.shape; yy, xx = np.mgrid[:H, :W]; is_ = lambda *k: np.isin(part, [P[z] for z in k]); body = is_('torso', 'belt', 'buckle'); res = {}
    if not body.any(): body = is_('helmet')
    if body.any(): cy, cx = yy[body].mean(), xx[body].mean()
    else: cy, cx = 0, W / 2
    glove, boot, sleeve, legs = is_('gcuff', 'gauntlet', 'hand'), is_('bcuff', 'boot', 'foot'), is_('sleeve'), is_('legs', 'hem')
    for name, m, near, end in (('sleeve', sleeve, body, glove), ('glove', glove, sleeve, None), ('legs', is_('legs'), is_('belt', 'buckle', 'hem') if is_('belt').any() else body, boot), ('boot', boot, legs, None)):
        h, parts = LIMBS[name]; got = []; lab, k = nd.label(m, K8); pieces = []
        ends, ne = nd.label(end, K8) if end is not None else (None, 0)
        for i in range(1, k + 1):
            c = lab == i
            if c.sum() < 3: continue
            tips = [e for e in range(1, ne + 1) if touching(c, ends == e).any() and (ends == e).sum() > 5]
            if len(tips) > 1:  # two legs in one piece: each pixel goes to the nearest boot
                d = np.stack([reach(c, touching(c, ends == e)) for e in tips]); w = d.argmin(0); pieces += [(c, c & (w == j), d[j]) for j in range(len(tips))]
            else: pieces.append((c, c, reach(c, touching(c, ends == tips[0])) if tips else None))
        for whole, c, d1 in pieces:
            if not c.any(): continue
            seed = touching(whole, near)
            if not seed.any(): f = np.where(whole, np.hypot(yy - cy, xx - cx), np.inf); seed = f <= f.min() + 1.5
            d0 = reach(whole, seed); d0 = np.where(np.isfinite(d0), d0, 0)
            if name == 'glove':  # a blade held in the hand is thin and goes far: not glove
                c = c & (d0 < 30) & ~((d0 > 12) & ~nd.binary_opening(c, K8))
                if not c.any(): continue
            if d1 is not None: t = d0 / np.maximum(d0 + np.where(np.isfinite(d1), d1, 0), 1e-6)
            else: t = d0 / max(np.percentile(d0[c], 98), 1 if name in ('glove', 'boot') else h)
            t = np.clip(np.where(c, t, 0), 0, 1); a = across(c, t, s['flip']); col = np.clip(np.rint(a * (WIDE // 2)).astype(int) + WIDE // 2, 0, WIDE - 1); row = np.zeros((H, W), int)
            for p, (r0, n) in parts.items():
                z = c & (part == P[p])
                if not z.any(): continue
                u = t[z]; lo, hi = (0, 1) if len(parts) == 1 else np.percentile(u, [2, 98]); row[z] = r0 + np.clip(((u - lo) / max(hi - lo, .02) * n).astype(int), 0, n - 1)
            ys, xs = np.nonzero(c); got.append(np.stack([ys, xs, row[c], col[c], (s['tone'] if name in ('sleeve', 'legs') else s['limb'])[c]]))
        res[name] = np.concatenate(got, 1) if got else np.zeros((5, 0), int)
    return res
