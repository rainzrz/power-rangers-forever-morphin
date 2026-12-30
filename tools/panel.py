"""Character-select panel of a ranger or skin: the _painel.png inside its folder (see pack_rangers.py)."""
import os, re
import numpy as np
from PIL import Image

NAME = re.compile(r'_?painel(\.(png|jpe?g|webp))+$', re.I)  # also "painel.png" and "_painel.png.png" (Windows hides the extension)


def find(d):
    """path of the panel of a folder, or None; a name without the "_" is corrected (it would be taken for a frame)"""
    for f in sorted(os.listdir(d)):
        if NAME.match(f):
            good = '_painel' + os.path.splitext(f)[1].lower()
            if f != good and not os.path.exists(os.path.join(d, good)):
                os.rename(os.path.join(d, f), os.path.join(d, good))
                f = good
            return os.path.join(d, f)
    return None


def cell_size(a):
    """Side of one "art pixel" in an upscaled pixel-art image (colour changes repeat at that period), or 0 if there is no grid."""
    size = []
    for ax in (0, 1):
        g = np.abs(np.diff(a, axis=ax)).sum(-1).sum(1 - ax)
        base = g.mean()
        g = g - base
        x = np.arange(1, len(g) + 1)
        score, p = max((abs((g * np.exp(-2j * np.pi * x / p)).sum()) / np.abs(g).sum(), p) for p in np.arange(3.5, 20, 0.01))
        if score < 0.35:
            return 0
        edge = g[np.round(np.arange(p, len(g), p)).astype(int) - 1].mean()
        mid = g[np.round(np.arange(p / 2, len(g), p)).astype(int) - 1].mean()
        if p > 6 and mid + base > 0.12 * (edge + base):  # finer details (half-size pixels) mixed in
            p /= 2
        size.append(p)
    return sum(size) / 2 if abs(size[0] - size[1]) < 0.1 else 0


def load(path, drop=0, width=432):
    """Panel, background included. Pixel art goes back to its real size (the game enlarges it without blur).
    drop = part of the height to lower a drawing that sits higher than the others"""
    with Image.open(path) as im:
        im = im.convert('RGB')
    if im.width < im.height * 0.95 and im.width < width:  # a bust cut by cut_portraits.py: already in its size
        return im
    a = np.asarray(im).astype(np.float32)
    c = cell_size(a)
    if not c:
        return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    h, w = round(im.height / c), round(im.width / c)
    out = np.zeros((h, w, 3), np.uint8)
    for y in range(h):
        for x in range(w):  # median of the middle of the cell: ignores the soft edges
            y0, x0 = y * im.height / h, x * im.width / w
            out[y, x] = np.median(a[int(y0 + c * 0.25):int(y0 + c * 0.75) + 1, int(x0 + c * 0.25):int(x0 + c * 0.75) + 1].reshape(-1, 3), axis=0)
    d = round(h * drop)
    if d:  # the gap at the top mirrors the background
        out = np.vstack([out[:d][::-1], out[:-d]])
    return Image.fromarray(out)
