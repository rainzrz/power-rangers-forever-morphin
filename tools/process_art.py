"""Turn the hand-generated Gemini images in art/raw/ into game-ready assets.

    python tools/process_art.py

- keys out the flat magenta background (with edge despill),
- splits sheets into separate sprites (connected blobs, row-major order),
- scales sprites to game units and finds their foot anchor,
- writes art/pack.js: data URLs + metadata in G.ARTPACK (works from file://, no CORS).
Characters are not handled here: see tools/pack_rangers.py and tools/pack_enemies.py.
Missing files are simply skipped: the game falls back to its procedural art for them.
"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'art', 'raw')
OUT = os.path.join(ROOT, 'art', 'pack.js')


def load(name):
    p = os.path.join(RAW, name + '.png')
    if not os.path.exists(p):
        for ext in ('.jpg', '.jpeg', '.webp'):
            if os.path.exists(os.path.join(RAW, name + ext)):
                p = os.path.join(RAW, name + ext)
                break
        else:
            return None
    return Image.open(p).convert('RGB')


def key_magenta(im):
    """RGBA array with the magenta background removed."""
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(border, axis=0)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # "magentaness": high red+blue, low green, relative to the sampled background
    d = np.sqrt(((a - bg) ** 2).sum(-1))
    mag = np.minimum(r, b) - g  # magenta-ish pixels have this large
    bg_mag = min(bg[0], bg[2]) - bg[1]
    alpha = np.clip((d - 70) / 70, 0, 1)
    # pixels strongly magenta-tinted relative to bg strength are background-ish even if a bit darker/lighter
    strong = (mag > bg_mag * 0.62) & (np.abs(r - b) < 70)
    alpha[strong] = np.minimum(alpha[strong], 0.0)
    m = alpha > 0.5
    m = ndimage.binary_opening(m, iterations=1)
    m = ndimage.binary_fill_holes(m) & (alpha > 0.15) | m
    # despill the outer ring: remove magenta cast from edge pixels
    ring = m & ~ndimage.binary_erosion(m, iterations=3)
    mm = np.minimum(r, b)
    spill = np.clip(mm - g, 0, None) * ring
    k = 0.85
    a[..., 0] -= spill * k * (r >= b) + spill * k * 0.6 * (r < b)
    a[..., 2] -= spill * k * (b >= r) + spill * k * 0.6 * (b < r)
    a = np.clip(a, 0, 255)
    rgba = np.dstack([a, m.astype(np.float32) * 255]).astype(np.uint8)
    return rgba, m


def blobs(mask, join=14, min_area=400):
    """Bounding boxes of separate objects, row-major. `join` merges nearby fragments (sparks, sword glow)."""
    big = ndimage.binary_dilation(mask, iterations=join)
    lab, n = ndimage.label(big)
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        sub = mask[sl] & (lab[sl] == i + 1)
        if sub.sum() < min_area:
            continue
        ys, xs = np.nonzero(sub)
        y0, y1, x0, x1 = sl[0].start + ys.min(), sl[0].start + ys.max() + 1, sl[1].start + xs.min(), sl[1].start + xs.max() + 1
        boxes.append([int(x0), int(y0), int(x1), int(y1), i + 1])
    if not boxes:
        return [], lab
    # rows: cluster by vertical center
    boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
    rows, cur = [], [boxes[0]]
    for b in boxes[1:]:
        cy = (b[1] + b[3]) / 2
        prev = np.mean([(c[1] + c[3]) / 2 for c in cur])
        hh = np.mean([c[3] - c[1] for c in cur])
        if abs(cy - prev) < hh * 0.5:
            cur.append(b)
        else:
            rows.append(cur); cur = [b]
    rows.append(cur)
    out = []
    for r in rows:
        out += sorted(r, key=lambda b: b[0])
    return out, lab


def crop(rgba, lab, b):
    x0, y0, x1, y1, li = b
    sub = rgba[y0:y1, x0:x1].copy()
    keep = lab[y0:y1, x0:x1] == li
    sub[..., 3] = sub[..., 3] * keep
    return sub


def png_url(arr_or_im, fmt='PNG', q=88):
    im = arr_or_im if isinstance(arr_or_im, Image.Image) else Image.fromarray(arr_or_im)
    buf = io.BytesIO()
    if fmt == 'JPEG':
        im.convert('RGB').save(buf, 'JPEG', quality=q, optimize=True)
        mime = 'image/jpeg'
    else:
        im.save(buf, 'PNG', optimize=True)
        mime = 'image/png'
    return 'data:%s;base64,%s' % (mime, base64.b64encode(buf.getvalue()).decode())


def resize(arr, scale):
    im = Image.fromarray(arr)
    w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    im = im.resize((w, h), Image.LANCZOS)
    a = np.asarray(im).copy()
    a[..., 3] = np.where(a[..., 3] > 110, 255, 0)  # crisp cutout (alphaTest friendly)
    return a


def sheet(name, names, target_w=None, join=12, scale_tex=None, fmt='PNG'):
    """Generic object sheet -> {name: {img, w, h}} with sizes in source px * scale."""
    im = load(name)
    if im is None:
        return None
    rgba, m = key_magenta(im)
    bx, lab = blobs(m, join=join)
    if len(bx) < len(names):
        print('  !! %s: found %d objects, expected %d' % (name, len(bx), len(names)))
    out = {}
    for nm, b in zip(names, bx):
        sub = crop(rgba, lab, b)
        k = scale_tex or 1.0
        t = resize(sub, k) if k != 1 else sub
        out[nm] = {'img': png_url(t), 'pw': sub.shape[1], 'ph': sub.shape[0]}
    print('  %s: %s' % (name, ', '.join(out)))
    return out


def backdrop(name, max_w=1600):
    im = load(name)
    if im is None:
        return None
    a = np.asarray(im).astype(np.float32)
    # crop a flat dark band at the bottom (prompt asked for "plain ground, will be covered")
    rows = a.std(axis=(1, 2)) + a.mean(axis=(1, 2)) * 0.0
    var = a.std(axis=1).mean(axis=1)
    cut = a.shape[0]
    while cut > a.shape[0] * 0.5 and var[cut - 1] < 4.0:
        cut -= 1
    if cut < a.shape[0]:
        cut = min(a.shape[0], cut + 2)
    im = im.crop((0, 0, im.width, cut))
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    print('  %s: %dx%d (cropped bottom at %d)' % (name, im.width, im.height, cut))
    return {'img': png_url(im, 'JPEG', 90), 'w': im.width, 'h': im.height}


def texture(name, size=256):
    im = load(name)
    if im is None:
        return None
    w = min(im.width, im.height)
    im = im.crop(((im.width - w) // 2, (im.height - w) // 2, (im.width - w) // 2 + w, (im.height - w) // 2 + w))
    # make it tile: blend with a half-offset copy across the seams
    a = np.asarray(im).astype(np.float32)
    sh = np.roll(np.roll(a, w // 2, 0), w // 2, 1)
    yy, xx = np.mgrid[0:w, 0:w] / (w - 1)
    edge = np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy))
    wgt = np.clip(edge / 0.12, 0, 1)[..., None]
    a = a * wgt + sh * (1 - wgt)
    im = Image.fromarray(a.astype(np.uint8)).resize((size, size), Image.LANCZOS)
    print('  %s: %d' % (name, size))
    return {'img': png_url(im, 'JPEG', 90), 'w': size, 'h': size}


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


BUST_DROP = {'portrait_green': 1 / 32, 'portrait_white': 1 / 32}  # part of the height to lower a portrait drawn higher than the others


def bust(name, width=432):
    """Character-select portrait, background included. Pixel art goes back to its real size (the game enlarges it without blur)."""
    im = load(name)
    if im is None:
        return None
    a = np.asarray(im).astype(np.float32)
    c = cell_size(a)
    if c:
        h, w = round(im.height / c), round(im.width / c)
        out = np.zeros((h, w, 3), np.uint8)
        for y in range(h):
            for x in range(w):  # median of the middle of the cell: ignores the soft edges
                y0, x0 = y * im.height / h, x * im.width / w
                out[y, x] = np.median(a[int(y0 + c * 0.25):int(y0 + c * 0.75) + 1, int(x0 + c * 0.25):int(x0 + c * 0.75) + 1].reshape(-1, 3), axis=0)
        d = round(h * BUST_DROP.get(name, 0))
        if d:  # the gap at the top mirrors the background
            out = np.vstack([out[:d][::-1], out[:-d]])
        im = Image.fromarray(out)
    else:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    print('  %s: %dx%d%s' % (name, im.width, im.height, '' if c else ' (no pixel grid found)'))
    return {'img': png_url(im), 'pw': im.width, 'ph': im.height}


def main():
    pack = {'bg': {}, 'tex': {}, 'obj': {}}
    print('backdrops')
    for b in ('street', 'docks', 'plaza', 'title'):
        d = backdrop('bg_' + b, 1344 if b == 'title' else 1600)
        if d: pack['bg'][b] = d
    print('textures')
    for t in ('wood', 'asphalt', 'sidewalk', 'plaza'):
        d = texture('tex_' + t)
        if d: pack['tex'][t] = d
    print('objects')
    for nm, names, k in [
        ('facades_shops', ['shop_ramen', 'shop_arcade', 'shop_music', 'shop_24h'], 0.6),
        ('facade_warehouse', ['warehouse'], 0.45),
        ('facade_plaza', ['plaza'], 0.8),
        ('containers', ['cont_green', 'cont_purple', 'cont_orange', 'cont_blue'], 0.35),
        ('props', ['crate', 'barrel', 'lamp', 'bollard', 'hydrant', 'palm', 'railing', 'bench', 'crate2', 'crate_broken'], 0.5),
        ('items_fx', ['coin', 'health', 'energy', 'gem', 'fx_spark', 'fx_boom', 'fx_slash', 'fx_dust', 'fx_burst', 'fx_bolt'], 0.5),
        ('logo', ['logo'], 0.55),
    ]:
        d = sheet(nm, names, join={'logo': 26, 'facades_shops': 3}.get(nm, 12), scale_tex=k)
        if d: pack['obj'].update(d)
    # portrait_<colour> = Mighty Morphin suit of that colour; portrait_<ranger id of art/rangers.js> = one ranger of any team (+ --<skin> for a skin)
    for n in sorted({os.path.splitext(f)[0] for f in os.listdir(RAW) if f.startswith('portrait_')}):
        d = bust(n)
        if d: pack['obj'][n] = d
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write("'use strict';\n// GENERATED by tools/process_art.py from art/raw/*.png. Do not edit by hand.\n")
        f.write('G.ARTPACK = ')
        json.dump(pack, f, separators=(',', ':'))
        f.write(';\n')
    print('wrote', OUT, '%.1f KB' % (os.path.getsize(OUT) / 1024))


if __name__ == '__main__':
    main()
