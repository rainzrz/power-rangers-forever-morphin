"""Pack the ranger sprite folders in art/Rangers/Mighty Morphin/ into art/rangers.js (one PNG atlas + frame table per ranger).

    python tools/pack_rangers.py

Expected layout (same as the Jason template):
    art/Rangers/Mighty Morphin/<Name> _ <Color> Ranger/<any folder>/idle_01.png, walk_01.png, ... plus Effects/, Rollercoaster/, Thunderbike/
    art/Rangers/Mighty Morphin/<Name> _ <Color> Ranger/skins/<SKIN NAME>/...   same file names, only the frames that change
Every character frame is a fixed-size canvas: feet at (width/2, height-66). Frames are only cropped, never rescaled.
The colour word is stripped from effect names (badge_red.png -> badge.png), so all rangers share the same names.
"""
import base64, io, json, os, re
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'art')
TEAM = os.path.join(ART, 'Rangers', 'Mighty Morphin')  # other teams need their own key in the pack: the game looks rangers up by colour
OUT = os.path.join(ART, 'rangers.js')
COLORS = ['red', 'blue', 'yellow', 'pink', 'black', 'green', 'white']
ATLAS_W = 2048
# animations the game uses; missing ones fall back to the idle pose in game
NEEDED = ['idle', 'walk', 'run', 'runningkick', 'jump', 'fall', 'land', 'pivot', 'slide', 'backflip', 'combo_1', 'combo_2',
          'combo_3', 'combo_4', 'combo_5', 'combo_moving', 'jump_attack', 'dive_attack', 'downsmash_attack', 'desperation',
          'grab', 'grab_punch', 'throw', 'hit_high', 'hit_low', 'hit_back', 'stun', 'knockdown', 'getup',
          'entrance', 'taunt', 'teen_idle', 'teen_morph']


def collect(base, color):
    """name -> (image, kind); kind: 'body' frames are anchored at the feet, 'fx' frames at their canvas centre."""
    out = {}
    for d, subs, files in os.walk(base):
        if d == base:
            subs[:] = [s for s in subs if s.lower() != 'skins']  # packed on their own
        for f in sorted(files):
            if not f.lower().endswith('.png') or f.startswith('_'):  # _folha.png, _guia.png: see skin_sheet.py
                continue
            stem = re.sub(r'(^|_)%s(?=_|$)' % color, r'\1', f[:-4].lower()).replace('__', '_').strip('_')
            m = re.match(r'(.+?)_(\d+)(-\d*)?$', stem)  # "taunt_05-06" = frames 5 and 6 share one drawing
            name = '%s_%02d' % (m.group(1), int(m.group(2))) if m else stem
            sub = os.path.basename(d).lower()
            kind = 'fx' if sub in ('effects', 'rollercoaster', 'thunderbike', 'boss') else 'body'
            if kind == 'fx' and sub != 'effects':
                name = {'rollercoaster': 'rc_', 'thunderbike': 'tb_', 'boss': 'boss_'}[sub] + name
            im = Image.open(os.path.join(d, f)).convert('RGBA')
            if im.size == (256, 256):  # character poses, also the ones stored in Boss/
                kind = 'body'
            out[name] = (im, kind)
    return out


def pack(imgs):
    items, seen, frames = [], {}, {}
    for name, (im, kind) in imgs.items():
        b = im.getbbox()
        if not b:
            continue
        c = im.crop(b)
        # kind: 'body' = ranger feet, 'fx' = canvas centre, or an explicit (x, y) anchor
        ax, ay = kind if isinstance(kind, tuple) else (im.width / 2, im.height - 66) if kind == 'body' else (im.width / 2, im.height / 2)
        key = (c.size, c.tobytes())
        if key not in seen:
            seen[key] = len(items)
            items.append(c)
        frames[name] = [seen[key], c.width, c.height, ax - b[0], ay - b[1]]
    order = sorted(range(len(items)), key=lambda i: -items[i].height)
    pos, x, y, rowh = {}, 0, 0, 0
    for i in order:
        c = items[i]
        if x + c.width + 1 > ATLAS_W:
            x, y, rowh = 0, y + rowh + 1, 0
        pos[i] = (x, y)
        x += c.width + 1
        rowh = max(rowh, c.height)
    atlas = Image.new('RGBA', (ATLAS_W, y + rowh))
    for i, p in pos.items():
        atlas.paste(items[i], p)
    table = {n: [pos[i][0], pos[i][1], w, h, ox, oy] for n, (i, w, h, ox, oy) in frames.items()}
    return atlas, table


def main():
    out, jobs = {}, []
    for d in sorted(os.listdir(TEAM)):
        m = re.match(r'(.+?)\s*_\s*(\w+) Ranger$', d, re.I)
        if not m or not os.path.isdir(os.path.join(TEAM, d)):
            continue
        name, color = m.group(1).strip(), m.group(2).lower()
        if color not in COLORS:
            print('!! %s: unknown colour "%s" (use %s)' % (d, color, ', '.join(COLORS)))
            continue
        base = os.path.join(TEAM, d)
        jobs.append((name, color, None, base))
        skins = os.path.join(base, 'skins')
        for s in sorted(os.listdir(skins)) if os.path.isdir(skins) else []:
            if os.path.isdir(os.path.join(skins, s)):
                sheet = os.path.exists(os.path.join(skins, s, '_mapa.json'))  # painted on a sheet: only the cut frames count
                jobs.append((name, color, s.strip().upper(), os.path.join(skins, s, 'frames') if sheet else os.path.join(skins, s)))
    for name, color, skin, base in jobs:
        imgs = collect(base, color)
        if not imgs:
            print('!! %s: no PNG files, skipped' % os.path.relpath(base, ART))
            continue
        atlas, table = pack(imgs)
        buf = io.BytesIO()
        # few colours: a palette PNG is lossless here and much smaller
        n = len(atlas.getcolors(1 << 24))
        atlas.save(buf, 'PNG', optimize=True)
        key = color + ('#' + skin if skin else '')
        out[key] = {'name': name, 'img': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), 'frames': table}
        miss = [a for a in NEEDED if a + '_01' not in table]
        print('%s (%s): %d frames, atlas %dx%d, %d colours, %.0f KB' % (name, key, len(table), atlas.width, atlas.height, n, buf.tell() / 1024))
        if miss:  # skins borrow missing frames from the base ranger, rangers fall back to the idle pose
            print('   missing animations:', ', '.join(miss))
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write("'use strict';\n// GENERATED by tools/pack_rangers.py from art/Rangers/Mighty Morphin/. Do not edit by hand.\nG.RANGERPACK = ")
        json.dump(out, f, separators=(',', ':'))
        f.write(';\n')
    print('wrote', OUT, '%.0f KB' % (os.path.getsize(OUT) / 1024))


if __name__ == '__main__':
    main()
