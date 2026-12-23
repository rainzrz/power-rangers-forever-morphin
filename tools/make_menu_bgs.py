"""art/Menu/Fundos/*.jpg: the main menu backgrounds, one picture each (the menu changes background with each character).
From the TMNT stages (art/Cenarios/*(TMNT)*: a screen of the first ground strip, the sky layer behind it if there is one)
and the old backgrounds (art/antigos/bg_title.png, art/raw/bg_*.png). Run by hand: python tools/make_menu_bgs.py"""
import os, re, sys, json
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'art')
OUT = os.path.join(ART, 'Menu', 'Fundos')
W, H = 960, 540
# the TMNT stages whose first strip makes a full screen; the others are thin strips or loose tiles (they look broken alone)
GOOD = ('Dark Tomorrow', 'Edo', 'Omnichannel', 'The Void', 'Episode 01', 'Episode 02', 'Episode 05', 'Episode 07', 'Episode 12', 'Episode 13')


def cover(im, x_at=0.0):
    """scaled to fill W x H, cut at x_at (0 left .. 1 right) of what is left over"""
    k = max(W / im.width, H / im.height)
    im = im.resize((max(W, round(im.width * k)), max(H, round(im.height * k))), Image.LANCZOS)
    x = round((im.width - W) * x_at)
    y = (im.height - H) // 2
    return im.crop((x, y, x + W, y + H))


def stage_shot(d):
    """a 16:9 screen from the first ground strip of a TMNT stage, over its sky if the strip is see-through"""
    pngs = sorted(f for f in os.listdir(d) if f.lower().endswith('.png'))
    if not pngs:
        subs = sorted(s for s in os.listdir(d) if os.path.isdir(os.path.join(d, s)))
        return stage_shot(os.path.join(d, subs[0])) if subs else None
    ims = {f: Image.open(os.path.join(d, f)).convert('RGBA') for f in pngs}
    grounds = [f for f in pngs if re.search(r'ground|main', f, re.I)] or sorted(pngs, key=lambda f: -ims[f].width * ims[f].height)
    g = ims[grounds[0]]
    h = g.height
    w = round(h * 16 / 9)
    x = min(max(0, g.width // 5), max(0, g.width - w))
    shot = Image.new('RGBA', (w, h), (20, 12, 40, 255))
    for f in pngs:  # sky / far layers: full-width pictures with no holes, drawn first
        if f != grounds[0] and re.search(r'sky|back|bg|far', f, re.I):
            shot.alpha_composite(cover_to(ims[f], w, h))
    shot.alpha_composite(g.crop((x, 0, x + w, h)) if g.width >= w else cover_to(g, w, h))
    return shot.convert('RGB')


def cover_to(im, w, h):
    k = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    return im.crop((0, 0, w, h))


def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        os.remove(os.path.join(OUT, f))
    n = 0
    # the old title picture has the rangers standing in it: last, so it is not the first one under the first portrait
    old = [os.path.join(ART, 'raw', f) for f in ('bg_street.png', 'bg_plaza.png', 'bg_docks.png')]
    for p in old:
        if os.path.exists(p):
            n += 1
            cover(Image.open(p).convert('RGB')).save(os.path.join(OUT, '%02d-antigo-%s.jpg' % (n, os.path.basename(p)[3:-4])), quality=86)
    cen = os.path.join(ART, 'Cenarios')
    for d in sorted(os.listdir(cen)):
        if '(TMNT)' not in d or not any(k in d for k in GOOD):
            continue
        shot = stage_shot(os.path.join(cen, d))
        if shot:
            n += 1
            name = re.sub(r'[^a-z0-9]+', '-', d.lower().replace('(tmnt)', '')).strip('-')[:40]
            cover(shot).save(os.path.join(OUT, '%02d-%s.jpg' % (n, name)), quality=86)
    p = os.path.join(ART, 'antigos', 'bg_title.png')
    if os.path.exists(p):
        n += 1
        cover(Image.open(p).convert('RGB')).save(os.path.join(OUT, '%02d-antigo-title.jpg' % n), quality=86)
    print(n, 'fundos em', OUT)


if __name__ == '__main__':
    main()
