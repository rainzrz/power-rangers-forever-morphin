"""Pack every character that is not a ranger (guests, enemies, bosses, NPCs, zords) and list the stages, cutscenes and
pictures for the game and the sandbox.

    python tools/pack_cast.py            (only what changed is rebuilt; --all rebuilds everything)

Reads (see README, "Elenco"):
    art/Rangers/Convidados/<Name>/01 [Default]/...      playable guests; the other numbered folders are skins
    art/Inimigos/Enemies - <Name>/, art/Bosses/Bosses - <Name>/, art/NPCs/<Name>/, art/Zords/<Name>/
    art/Cenarios/<Name>/, art/Cutscenes/<Name>/, art/Interface/<Name>/, art/Efeitos/<Name>/
A character is either a folder of named frames (idle_01.png, Attack2_05-06.png = frames 5 and 6 share one drawing) or one
sprite sheet (cut by tools/slice_sheet.py; each row becomes an animation r01, r02...; an optional _anims.json in the folder
renames them, e.g. {"r02": "idle", "r03": "walk", "r05": "attack"}).
Skins are not stored as pictures: a skin is a colour swap worked out by comparing its frames with the default ones.

Writes art/elenco/<id>.js (one atlas per character, loaded when needed) and art/elenco.js (the list).
Characters already packed by pack_enemies.py (the putties and Goldar) are skipped here.
"""
import base64, hashlib, io, json, os, re, sys
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from pack_rangers import ART, pack
from pack_enemies import SHEETS
from slice_sheet import slice_sheet

OUT_DIR = os.path.join(ART, 'elenco')
SLICER = 's5'  # bump when tools/slice_sheet.py cuts differently, so the sheets are cut again
TMNT_K = 0.85  # Shredder's Revenge sprites are drawn bigger than the Rita's Rewind ones the game is built on
INDEX = os.path.join(ART, 'elenco.js')
STATE = os.path.join(OUT_DIR, '_estado.json')
FRAME = re.compile(r'^(.+?)_((?:\d{2,}(?:-\d{2,})?_?)+)$')  # Name_03, Name_05-06, Name_00_04-07_09
SKIP_DIR = re.compile(r'(^\[(unused|pre-dlc|older)|older|unfinished|^cutscene|^ending|^intro$|^clones|^megazord|^rollercoaster|^00 \[placeholder\])', re.I)
# animations a fighter of this game has no use for (spawn gags of the levels, being grabbed by special enemies...)
SKIP_ANIM = re.compile(r'^(spawn|pickup|kite|grabbed|facegrabbed|held(lasso)?mash|heldlasso|tubularspin|sandwich|cheapskate|dropinhole|lightmote|'
                       r'hitstun(burnt|electrified|frozen)|knockdownsquished|swingingcharge|abovehold|aboveholdrun|walkengine|walkwheel|slip|portal|'
                       r'specialflyingkickthrown|flingslammed|flingtossed|shoulderthrown|supplexed|wallsplat|grabbedm3|revive)', re.I)


def slug(*t):
    return re.sub(r'[^a-z0-9]+', '-', '-'.join(t).lower()).strip('-')


def frame_names(stem):
    """file stem -> list of frame names: 'Attack2_05-06' -> ['attack2_05', 'attack2_06']"""
    m = FRAME.match(stem)
    if not m:
        return [stem.lower()]
    name, out = m.group(1).lower(), []
    for tok in m.group(2).strip('_').split('_'):
        a, _, b = tok.partition('-')
        for i in range(int(a), int(b or a) + 1):
            out.append('%s_%02d' % (name, i))
    return out


def pngs(d):
    return sorted(f for f in os.listdir(d) if f.lower().endswith('.png') and not f.startswith('_'))


def read_frames(d, prefix=''):
    """named frames of a folder (and its Effects / Projectiles / Explosions folders as fx_)"""
    out = {}
    for f in pngs(d):
        im = Image.open(os.path.join(d, f)).convert('RGBA')
        for n in frame_names(f[:-4]):
            if SKIP_ANIM.match(n):
                continue
            out[prefix + n] = im
    for sub in sorted(os.listdir(d)):
        p = os.path.join(d, sub)
        if os.path.isdir(p) and re.match(r'(effects|projectiles|explosions|vfx)$', sub, re.I):
            out.update(read_frames(p, 'fx_'))
    return out


def anim_of(name):
    m = re.match(r'(.+)_\d+$', name)
    return m.group(1) if m else name


# ---------- what each animation is for ----------
PART = r'(startup|start|antic|impulse|charging|hold|firststrike|loop|apex|ascending|ascendingloop|descending|landing|recovery|end)$'
ATTACK = re.compile(r'(attack|punch|kick|slash|swing|combo|bite|slap|throw|shoot|stab|smash|headbutt|claw|bash|charge|beam|breath|'
                    r'strike|whip|chop|slam|pound|uppercut|jab|lunge|spin|fire|blast|laser|stomp|tackle|rush|cut|thrust|quick|hammer|swipe|'
                    r'shot|arrow|shuriken|kunai|boomerang|dash|bolt|missile|ram|cone_arms|tail|r\d\d)', re.I)
NOT_ATTACK = re.compile(r'(fx|hit|hurt|knock|death|idle|walk|run|jump|fall|getup|block|taunt|turn|land)', re.I)


def roles(anims):
    """{role: animation name(s)} from the names (Rita's Rewind: hit_high; Shredder's Revenge: HitstunStomach...)"""
    A = sorted(anims)
    def first(*pats, avoid=None):
        for p in pats:
            for a in A:
                if re.fullmatch(p, a) and not (avoid and re.search(avoid, a)) and not a.startswith('fx_'):
                    return a
        return None
    R = {
        'idle': first(r'idle', r'idle_?1', r'idle\w*', r'stand\w*', r'r01', avoid='wait|hold|carry'),
        'walk': first(r'walk', r'walkforward', r'walk_?forward', r'walk\w*', r'r02', avoid='up|back|engine|wheel|carry'),
        'run': first(r'run', r'sprint', r'run\w*', r'dash', avoid='kick|attack|stop|abovehold'),
        'jump': first(r'jumpup', r'jump_?up', r'jump', r'jump_?start'),
        'jumpfall': first(r'jumpfall', r'jump_?fall', r'fall_?loop'),
        'hurt': first(r'hitstun1', r'hitstun', r'hit_?high', r'hithigh', r'hitstunstomachlight', r'hit', r'hurt', r'damage\w*', r'hit\w*', avoid='back|behind|fx'),
        'hurt2': first(r'hitstun2', r'hit_?low', r'hitlow', r'hitstunstomach', avoid='fx'),
        'hurtback': first(r'hitstunhitfrombehind', r'hit_?back', r'hitback', r'\w*behind\w*'),
        'fall': first(r'knockdownfall', r'knockdown_?fall', r'knockdownascending', r'knockdowndescending', r'launchedloop', r'knockdown', r'fall', r'knockback'),
        'bounce': first(r'knockdownbounce', r'knockdown_?bounce', r'bounce\w*'),
        'down': first(r'knockdowndown', r'down', r'knockdown_?down', r'lying\w*'),
        'getup': first(r'knockdowngetup', r'getup', r'get_?up', r'knockdownup'),
        'death': first(r'death', r'knockdownko', r'ko', r'die\w*', r'defeat\w*', r'death\w*'),
        'taunt': first(r'taunt', r'laugh', r'levelcompleteloop', r'win', r'taunt\w*', r'laugh\w*', r'cheerup'),
        'block': first(r'block', r'block\w*', r'guard\w*', r'shield\w*', avoid='hit|drop'),
        'stun': first(r'hitstundizzyloop', r'knockdownstunned', r'stun\w*', r'dizzy\w*'),
        'turn': first(r'turn'),
        'backflip': first(r'backflip', r'rollbackward', r'roundoff'),
        'grab': first(r'grab', r'grab_?front', r'grab\w*', avoid='grabbed'),
        'throw': first(r'shoulderthrow', r'flingtoss', r'throw', r'throw\w*'),
        'warp': first(r'warp', r'teleport', r'portal'),
        'entrance': first(r'entrance\w*', r'intro\w*', r'spawnjump'),
    }
    used = {v for v in R.values() if v}
    # attacks: the Startup / Loop / Recovery pieces of one move go together, in that order
    order = ['startup', 'start', 'antic', 'impulse', 'charging', 'hold', 'firststrike', '', 'loop', 'apex', 'ascending', 'ascendingloop', 'descending', 'landing', 'recovery', 'end']
    moves = {}
    for a in A:
        if a.startswith('fx_') or a in used or re.match(r'(hitstun|knockdown|hit_|death|held|grabbed)', a) or a.endswith('fx') or NOT_ATTACK.search(re.sub(r'(attack|kick|punch)', '', a)) and not ATTACK.search(a):
            continue
        base = re.sub(PART, '', a) or a
        if not ATTACK.search(base) and not ATTACK.search(a):
            continue
        part = a[len(base):]
        moves.setdefault(base, []).append((order.index(part) if part in order else 7, a))
    R['attacks'] = [[n for _, n in sorted(v)] for k, v in sorted(moves.items(), key=lambda kv: kv[0])]
    return R


# ---------- skins: a colour swap ----------
def colour_map(base, skin, names):
    """{default colour: skin colour}, from the pixels of frames both have"""
    votes = {}
    for n in names:
        if n not in base or n not in skin:
            continue
        a, b = np.asarray(base[n]), np.asarray(skin[n])
        if a.shape != b.shape:
            continue
        m = (a[..., 3] > 0) & (b[..., 3] > 0)
        ca = (a[m][:, 0].astype(np.int64) << 16) | (a[m][:, 1].astype(np.int64) << 8) | a[m][:, 2]
        cb = (b[m][:, 0].astype(np.int64) << 16) | (b[m][:, 1].astype(np.int64) << 8) | b[m][:, 2]
        diff = ca != cb
        pairs, cnt = np.unique(np.stack([ca[diff], cb[diff]], 1), axis=0, return_counts=True)
        for (x, y), c in zip(pairs.tolist(), cnt.tolist()):
            votes.setdefault(x, {}).setdefault(y, 0)
            votes[x][y] += c
        if len(votes) > 400:
            break
    return [[x, max(v, key=v.get)] for x, v in votes.items()]


# ---------- writing ----------
class Out:
    def __init__(self, force):
        os.makedirs(OUT_DIR, exist_ok=True)
        try:
            self.state = json.load(open(STATE, encoding='utf-8'))
        except Exception:
            self.state = {}
        self.force, self.used, self.built = force, set(), 0

    def pack(self, pid, key, make):
        """art/elenco/<pid>.js from make() -> {name: (image, feet)}; rebuilt only when key changed. Returns the frame table."""
        self.used.add(pid)
        path = os.path.join(OUT_DIR, pid + '.js')
        if not self.force and self.state.get(pid, {}).get('key') == key and os.path.exists(path):
            return self.state[pid]['frames']
        atlas, table = pack(make())
        buf = io.BytesIO()
        atlas.save(buf, 'PNG', optimize=True)
        with open(path, 'w', encoding='utf-8') as f:
            f.write('G.PACKS[%s] = ' % json.dumps(pid))
            json.dump({'img': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), 'frames': table}, f, separators=(',', ':'))
            f.write(';\n')
        self.state[pid] = {'key': key, 'frames': table}
        self.built += 1
        print('  %s: %d quadros, %.0f KB' % (pid, len(table), buf.tell() / 1024))
        return table

    def finish(self):
        for f in os.listdir(OUT_DIR):
            if f.endswith('.js') and f[:-3] not in self.used:
                os.remove(os.path.join(OUT_DIR, f))
        self.state = {k: v for k, v in self.state.items() if k in self.used}
        json.dump(self.state, open(STATE, 'w', encoding='utf-8'), separators=(',', ':'))


def pngs_of(d):
    return [os.path.join(d, f) for f in pngs(d)] if d else []


def dir_key(*dirs, files=()):
    h = hashlib.sha1()
    for p in files:
        st = os.stat(p)
        h.update(('%s%d%d' % (os.path.basename(p), st.st_size, int(st.st_mtime))).encode())
    for d in dirs:
        for r, _, fs in os.walk(d):
            for f in sorted(fs):
                p = os.path.join(r, f)
                st = os.stat(p)
                h.update(('%s%d%d' % (os.path.relpath(p, d), st.st_size, int(st.st_mtime))).encode())
    return h.hexdigest()[:16]


def anchored(frames):
    """frames on 256x256 (or bigger) canvases share one anchor: the bottom centre of the idle pose"""
    idle = next((frames[n] for n in sorted(frames) if re.match(r'idle(_?1)?_\d+$', n)), None) or next(iter(frames.values()))
    b = idle.getbbox() or (0, 0, idle.width, idle.height)
    fx, fy = (b[0] + b[2]) / 2, b[3]
    out = {}
    for n, im in frames.items():
        # bigger canvases (512x256, 256x288) keep the same feet relative to their own centre / bottom
        out[n] = (im, (fx + (im.width - idle.width) / 2, fy + (im.height - idle.height)))
    return out


def summary(table):
    anims = {}
    for n in table:
        a = anim_of(n)
        anims[a] = anims.get(a, 0) + 1
    return anims


# ---------- the cast ----------
def characters():
    """(category, id, name, kind, info) for every character folder"""
    out = []
    pack_enemies = set(SHEETS)
    guests = os.path.join(ART, 'Rangers', 'Convidados')
    for d in sorted(os.listdir(guests)) if os.path.isdir(guests) else []:
        p = os.path.join(guests, d)
        if os.path.isdir(p):
            out.append(('hero', d, p))
    for cat, folder, pat in (('enemy', 'Inimigos', r'Enemies - (.+)'), ('boss', 'Bosses', r'Bosses - (.+)'), ('npc', 'NPCs', r'(.+)'), ('zord', 'Zords', r'(.+)')):
        root = os.path.join(ART, folder)
        if not os.path.isdir(root):
            continue
        for d in sorted(os.listdir(root)):
            m = re.match(pat, d)
            p = os.path.join(root, d)
            if not m or not os.path.isdir(p) or re.search(r' \(\d+\)$', d):
                continue
            if any(os.path.isdir(os.path.join(p, k)) and k in pack_enemies for k in os.listdir(p)):
                continue  # packed by pack_enemies.py
            out.append((cat, m.group(1), p))
    return out


def has_named(d):
    return any(FRAME.match(f[:-4]) for f in pngs(d))


def units(cat, name, path):
    """split a character folder in what the game uses: [(id, name, frames dir(s) or sheet, skins dirs)]"""
    subs = [s for s in sorted(os.listdir(path)) if os.path.isdir(os.path.join(path, s)) and not SKIP_DIR.search(s)]
    sheets = [f for f in pngs(path) if not FRAME.match(f[:-4])] + [f for f in os.listdir(path) if f.lower().endswith('.gif') and not animated(os.path.join(path, f))]
    U = []
    if cat == 'hero':  # skin folders: "01 [Default]", "02", ... "11 [GB]"
        skins = [s for s in subs if re.match(r'\d\d', s)]
        default = next((s for s in skins if 'default' in s.lower()), skins[0] if skins else None)
        if default:
            U.append({'id': slug('conv', name), 'name': name, 'dirs': [os.path.join(path, default)], 'fx': path, 'k': TMNT_K,
                      'skins': [(s, os.path.join(path, s)) for s in skins if s != default], 'skinfile': os.path.join(path, '_skins.json')})
        return U
    if 'Foot' in subs and os.path.exists(os.path.join(path, '_paletas.json')):
        # Foot Soldiers: each tier's body ("Foot", "Foot, Tier 2", "Foot, Tier 3") in the colours of each weapon (_paletas.json),
        # plus that tier's "[Weapon, Merged]": the poses of that weapon with the weapon already drawn on.
        # The "(Armor)" folders have no weapon poses: only another palette of the same body, so they are left out
        for tier, tname in (('Foot', ''), ('Foot, Tier 2', ' T2'), ('Foot, Tier 3', ' T3')):
            body = os.path.join(path, tier)
            if not os.path.isdir(body):
                continue
            t = int(tname[2:]) if tname else 1
            for w in sorted(x for x in os.listdir(body) if re.match(r'\[.+, Merged', x)):
                m = re.match(r'\[(.+?), Merged(?: \((.+)\))?\]', w)
                wn = m.group(2) or m.group(1)
                U.append({'id': slug('foot', wn) + ('-t%d' % t if t > 1 else ''), 'name': 'FOOT ' + wn + tname, 'tier': t,
                          'foot': (body, os.path.join(body, w), m.group(1), tier),
                          'dirs': [body, os.path.join(body, w)], 'skins': [], 'k': TMNT_K, 'pal': os.path.join(path, '_paletas.json')})
        return U
    if has_named(path):
        U.append({'id': slug(cat, name), 'name': name, 'dirs': [path], 'skins': []})
        for s in subs:  # phases (Bones) are characters of their own
            if re.match(r'phase', s, re.I) and has_named(os.path.join(path, s)):
                U.append({'id': slug(cat, name, s), 'name': name + ' ' + s, 'dirs': [os.path.join(path, s)], 'skins': []})
        return U
    for s in subs:  # one folder per character inside (Rita's Rewind zips with two putties, NPC groups)
        if has_named(os.path.join(path, s)):
            U.append({'id': slug(cat, name, s), 'name': s, 'dirs': [os.path.join(path, s)], 'skins': []})
    for f in sorted(x for x in os.listdir(path) if x.lower().endswith('.gif') and animated(os.path.join(path, x))):  # animated GIFs: one animation
        U.append({'id': slug(cat, name) + ('' if len(sheets) == 0 else '-gif'), 'name': name, 'gif': os.path.join(path, f), 'skins': []})
    for f in sheets:
        U.append({'id': slug(cat, name) + ('' if len(sheets) == 1 else '-' + slug(os.path.splitext(f)[0])[-20:]), 'name': name, 'sheet': os.path.join(path, f), 'skins': []})
    return U


def silhouette(row):
    """rows of black shapes (the shadows some sheets draw first) are not poses"""
    px = np.concatenate([np.asarray(f['img'])[..., :3][np.asarray(f['img'])[..., 3] > 0] for f in row] or [np.zeros((0, 3))])
    return len(px) > 0 and px.mean() < 28


def sheet_frames(path):
    rows = slice_sheet(path)
    rename = {}
    jf = os.path.join(os.path.dirname(path), '_anims.json')
    if os.path.exists(jf):
        rename = json.load(open(jf, encoding='utf-8'))
    # _key.json: more colours to clear (marker fills some rips put behind a few frames), as "#rrggbb"
    kf = os.path.join(os.path.dirname(path), '_key.json')
    if os.path.exists(kf):
        cols = [tuple(int(h.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)) for h in json.load(open(kf, encoding='utf-8'))]
        for r in rows:
            for f in r:
                px = np.asarray(f['img']).copy()
                for c in cols:
                    px[(px[..., 0] == c[0]) & (px[..., 1] == c[1]) & (px[..., 2] == c[2])] = 0
                f['img'] = Image.fromarray(px, 'RGBA')
    out = {}
    rows = [r for r in rows if not silhouette(r)]
    for i, r in enumerate(rows, 1):
        a = rename.get('r%02d' % i, 'r%02d' % i)
        k = sum(1 for n in out if anim_of(n) == a)  # two rows with one name continue its numbering
        for j, f in enumerate(r, k + 1):
            out['%s_%02d' % (a, j)] = (f['img'], f['feet'])
    return out


def main():
    force = '--all' in sys.argv
    O = Out(force)
    cast = []
    for cat, name, path in characters():
        for u in units(cat, name, path):
            label = '%s / %s' % (cat, u['name'])
            try:
                if 'gif' in u:
                    table = O.pack(u['id'], dir_key(files=[u['gif']]), lambda u=u: gif_frames(u['gif']))
                    packs = [u['id']]
                elif 'sheet' in u:
                    key = dir_key(os.path.dirname(u['sheet'])) + SLICER
                    table = O.pack(u['id'], key, lambda u=u: sheet_frames(u['sheet']))
                    packs = [u['id']]
                elif 'foot' in u:
                    table = O.pack(u['id'], dir_key(*u['dirs'], files=[u['pal']]), lambda u=u: foot_frames(*u['foot'], u['pal']))
                    packs = [u['id']]
                else:
                    def make(u=u):
                        fr = merge(read_frames(d) for d in u['dirs'])
                        if u.get('fx'):  # effect pictures loose in the hero folder
                            fr.update({'fx_' + n: im for n, im in read_frames(u['fx']).items()})
                        return anchored(fr)
                    table = O.pack(u['id'], dir_key(*u['dirs'], files=pngs_of(u.get('fx'))), make)
                    packs = [u['id']]
            except Exception as e:
                print('!! %s: %s' % (label, e))
                continue
            anims = summary(table)
            skins = []
            for sn, sd in u['skins']:
                skins.append({'name': re.sub(r'^\d+\s*', '', sn).strip('[] ') or 'SKIN ' + sn, 'map': skin_map(O, u, sd)})
            if u.get('skinfile'):  # the skin folders stay on the computer that has them: their colour maps go to git
                if skins:
                    with open(u['skinfile'], 'w', encoding='utf-8') as f:
                        json.dump(skins, f, separators=(',', ':'))
                elif os.path.exists(u['skinfile']):
                    skins = json.load(open(u['skinfile'], encoding='utf-8'))
            cast.append({'id': u['id'], 'name': u['name'].upper(), 'cat': cat, 'src': os.path.relpath(path, ART).replace('\\', '/'),
                         'packs': packs, 'anims': anims, 'roles': roles(anims), 'skins': skins, 'sheet': 'sheet' in u, 'k': u.get('k', TMNT_K if '(TMNT)' in path else 1), 'tier': u.get('tier', 1)})
    stages, galleries = scenery()
    O.finish()
    with open(INDEX, 'w', encoding='utf-8') as f:
        f.write("'use strict';\n// GENERATED by tools/pack_cast.py. Do not edit by hand.\nG.CAST = ")
        json.dump(cast, f, separators=(',', ':'), ensure_ascii=False)
        f.write(';\nG.CAST_STAGES = ')
        json.dump(stages, f, separators=(',', ':'), ensure_ascii=False)
        f.write(';\nG.CAST_GALLERY = ')
        json.dump(galleries, f, separators=(',', ':'), ensure_ascii=False)
        f.write(';\n')
    print('%d personagens, %d cenarios, %d galerias, %d pacotes refeitos' % (len(cast), len(stages), len(galleries), O.built))


def animated(path):
    return getattr(Image.open(path), 'n_frames', 1) > 1


def gif_frames(path):
    im, out, i = Image.open(path), {}, 0
    try:
        while True:
            f = im.convert('RGBA')
            b = f.getbbox()
            if b:
                i += 1
                out['idle_%02d' % i] = (f, ((b[0] + b[2]) / 2, b[3]))
            im.seek(im.tell() + 1)
    except EOFError:
        pass
    return out


def merge(dicts):
    out = {}
    for d in dicts:
        out.update(d)
    return out


def recolour(im, cmap):
    a = np.array(im)
    c = (a[..., 0].astype(np.int64) << 16) | (a[..., 1].astype(np.int64) << 8) | a[..., 2]
    out = a.copy()
    for x, y in cmap:
        m = (c == x) & (a[..., 3] > 0)
        out[m, 0], out[m, 1], out[m, 2] = y >> 16, (y >> 8) & 255, y & 255
    return Image.fromarray(out)


def foot_frames(body, merged, weapon, tier, pal):
    """the tier's generic body in the weapon's colours + the weapon's own poses; the weapon idle / walk / run replace the bare ones"""
    cols = json.load(open(pal, encoding='utf-8')).get(weapon, {})
    cmap = cols.get(tier) or cols.get('Foot', [])
    fr = {n: recolour(im, cmap) for n, im in read_frames(body).items()}
    own = read_frames(merged)
    key = re.sub(r'[^a-z]', '', weapon.lower())
    for n, im in own.items():
        m = re.match(key + r'(idle|walk|run)_(\d+)$', n)
        fr[m.group(1) + '_' + m.group(2) if m else n] = im
    ref = read_idle_ref(body)
    return anchored_with(fr, ref)


def read_idle_ref(body):
    f = next((f for f in pngs(body) if re.match(r'idle_0*0?\.png$|idle_00|idle_01', f, re.I)), None)
    return Image.open(os.path.join(body, f)).convert('RGBA') if f else None


def anchored_with(frames, ref):
    """weapon frames: same canvas as the body, so the same anchor as its idle pose"""
    if not ref:
        return anchored(frames)
    b = ref.getbbox()
    fx, fy = (b[0] + b[2]) / 2, b[3]
    return {n: (im, (fx + (im.width - ref.width) / 2, fy + (im.height - ref.height))) for n, im in frames.items()}


_skin_cache = {}


def skin_map(O, u, sd):
    key = 'skin:' + u['id'] + ':' + os.path.basename(sd)
    k = dir_key(sd) + dir_key(u['dirs'][0])
    st = O.state.get(key)
    O.used.add(key)
    if st and st.get('key') == k and not O.force:
        return st['map']
    base = read_frames(u['dirs'][0])
    pick = [n for n in sorted(base) if re.match(r'(idle|walk|attack|hitstun1|knockdown|taunt|run|sprint|death|getup|jump)', n)][:60]
    skin = {}
    for f in pngs(sd):
        for n in frame_names(f[:-4]):
            if n in pick:
                skin[n] = Image.open(os.path.join(sd, f)).convert('RGBA')
    m = colour_map({n: base[n] for n in pick}, skin, pick)
    O.state[key] = {'key': k, 'map': m}
    return m


# ---------- stages, cutscenes, pictures ----------
def cut_layers(path, sid, rects, key):
    """art/elenco/cenarios/<stage>-<n>.png: each layer cut out, the key colour made transparent"""
    d = os.path.join(OUT_DIR, 'cenarios')
    os.makedirs(d, exist_ok=True)
    a = np.array(Image.open(path).convert('RGBA'))
    if key >= 0:
        a[(a[..., 0] == key >> 16) & (a[..., 1] == (key >> 8) & 255) & (a[..., 2] == key & 255)] = 0
    out = []
    for i, (x, y, w, h) in enumerate(rects):
        f = os.path.join(d, '%s-%d.png' % (sid, i))
        Image.fromarray(a[y:y + h, x:x + w]).save(f, optimize=True)
        out.append([os.path.relpath(f, ART).replace('\\', '/'), w, h])
    return out


def bands(path):
    """layers of a stage sheet: bands of rows split by rows of the key colour (the colour of the corner).
    -> ([(x, y, w, h), ...] top to bottom, key as 0xRRGGBB) or None"""
    a = np.asarray(Image.open(path).convert('RGBA'))
    k = a[0, 0]
    key = a[..., 3] == 0 if k[3] == 0 else (a[..., :3] == k[:3]).all(-1)
    if key.mean() < 0.08:
        return None
    free = key.mean(1) > 0.985
    out, y = [], 0
    while y < len(free):
        if free[y]:
            y += 1
            continue
        y0 = y
        while y < len(free) and not free[y]:
            y += 1
        if y - y0 >= 40:
            cols = np.where(~key[y0:y].all(0))[0]
            out.append((int(cols[0]), y0, int(cols[-1] - cols[0] + 1), y - y0))
    if not out:
        return None
    return out, -1 if k[3] == 0 else int(k[0]) << 16 | int(k[1]) << 8 | int(k[2])



def scenery():
    stages, gal = [], []
    root = os.path.join(ART, 'Cenarios')
    for d in sorted(os.listdir(root)) if os.path.isdir(root) else []:
        p = os.path.join(root, d)
        if not os.path.isdir(p):
            continue
        files = []
        for r, ds, fs in os.walk(p):
            ds[:] = [x for x in ds if not SKIP_DIR.search(x) and not re.search(r'animated|objects', x, re.I)]
            for f in fs:
                if f.lower().endswith('.png'):
                    files.append(os.path.join(r, f))
        rel = lambda f: os.path.relpath(f, ART).replace('\\', '/')
        size = {f: Image.open(f).size for f in files}
        ground = sorted(f for f in files if re.search(r'ground|main', os.path.basename(f), re.I) and not re.search(r'cover|puddle|light|ol|texture|pit', os.path.basename(f), re.I))
        if not ground:  # one picture: the whole stage (SNES strips, the arenas of the fighting game)
            ground = sorted(files, key=lambda f: -size[f][0] * size[f][1])[:1]
        back = sorted(f for f in files if f not in ground and re.search(r'bg|sky|horizon|buildings|cloud|backwall|city|night', os.path.basename(f), re.I)
                      and size[f][0] >= 300)
        if len(files) == 1 and bands(files[0]):  # one sheet with the layers one under the other on a key colour
            B, key = bands(files[0])
            f = files[0]
            g = max(B, key=lambda b: b[2] * b[3])  # the biggest layer is the one they fight on
            L = [g] + sorted((b for b in B if b != g), key=lambda b: -b[2])[:3]
            out = cut_layers(f, slug(d), L, key)  # pictures of their own: the browser cannot read pixels from file://
            stages.append({'id': slug(d), 'name': d.upper(), 'ground': out[:1], 'back': out[1:]})
        elif ground:
            stages.append({'id': slug(d), 'name': d.upper(), 'ground': [[rel(f), *size[f]] for f in ground], 'back': [[rel(f), *size[f]] for f in back[:3]]})
        gal.append({'cat': 'cenario', 'name': d.upper(), 'files': [[rel(f), *size[f]] for f in sorted(files)]})
    for cat, folder in (('cutscene', 'Cutscenes'), ('interface', 'Interface'), ('efeito', 'Efeitos')):
        root = os.path.join(ART, folder)
        for d in sorted(os.listdir(root)) if os.path.isdir(root) else []:
            p = os.path.join(root, d)
            files = []
            for r, ds, fs in os.walk(p):
                for f in sorted(fs):
                    if f.lower().endswith(('.png', '.gif')):
                        fp = os.path.join(r, f)
                        files.append([os.path.relpath(fp, ART).replace('\\', '/'), *Image.open(fp).size])
            if files:
                gal.append({'cat': cat, 'name': d.upper(), 'files': files})
    return stages, gal


if __name__ == '__main__':
    main()
