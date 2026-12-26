"""Pack every character that is not a ranger (guests, enemies, bosses, NPCs, zords) and list the stages, cutscenes and
pictures for the game and the sandbox.

    python tools/pack_cast.py            (only what changed is rebuilt; --all rebuilds everything)

Reads (see README, "Elenco"):
    art/Rangers/Convidados/<Name>/01 [Default]/...      playable guests; the other numbered folders are skins
    art/Inimigos/Enemies - <Name>/, art/Bosses/Bosses - <Name>/, art/NPCs/<Name>/, art/Zords/<Name>/
    art/Cenarios/<Name>/, art/Cutscenes/<Name>/, art/Interface/<Name>/, art/Efeitos/<Name>/
A character is either a folder of named frames (idle_01.png, Attack2_05-06.png = frames 5 and 6 share one drawing) or one
sprite sheet, cut by tools/slice_sheet.py in rows r01, r02... The _anims.json of its folder says which drawings make each
animation (see sheet_frames); what it does not pick (effects, credits, palettes) stays out of the game.
Skins are not stored as pictures: a skin is a colour swap worked out by comparing its frames with the default ones.

Writes art/elenco/<id>.js (one atlas per character, loaded when needed) and art/elenco.js (the list).
Characters already packed by pack_enemies.py (the putties and Goldar) are skipped here.
"""
import base64, hashlib, io, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor, as_completed
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from pack_rangers import ART, pack
from pack_enemies import SHEETS
from slice_sheet import slice_sheet

OUT_DIR = os.path.join(ART, 'elenco')
SLICER = 's7'  # bump when the frames are read or cut differently, so everything is packed again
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
    stem = re.sub(r'_fixed$', '', stem)  # a corrected drawing replaces the first one (it comes later in the folder)
    v = re.match(r'(.+_\d{2,})([a-z])$', stem)  # 05a, 05b...: versions of one frame; the first one is enough
    if v:
        stem = v.group(1) if v.group(2) == 'a' else ''
    if not stem or stem.endswith('_unfixed'):
        return []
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
    return arms(out)


def arms(frames):
    """bodies drawn without arms (Statue of Tyranny): <anim>fararm goes behind <anim> and <anim>arm in front"""
    for n in [n for n in frames if re.search(r'fararm_\d+$', n)]:
        body, near = n.replace('fararm_', '_'), n.replace('fararm_', 'arm_')
        far = frames.pop(n)
        if body in frames:
            im = Image.new('RGBA', frames[body].size)
            for layer in (far, frames[body], frames.pop(near, None)):
                if layer:
                    im.alpha_composite(layer)
            frames[body] = im
    # Krang splits in two: the body shoots its beam in the air (beam...) while the legs kick on the ground (splitkick)
    legs, beam = (sorted(n for n in frames if re.match(p, n)) for p in (r'splitkick_\d+$', r'beam(start|loop|end)_\d+$'))
    if legs and beam:
        for i, n in enumerate(sorted(beam, key=lambda n: ('start' not in n, 'loop' not in n, n))):
            im = frames[legs[i % len(legs)]].copy()
            im.alpha_composite(frames[n])
            frames[n] = im
        for n in legs:
            del frames[n]
    # Mondo Gecko's skateboard: <anim>skate is only the board, it goes under <anim>
    for n in [n for n in frames if re.search(r'skate_\d+$', n)]:
        body = n.replace('skate_', '_')
        if body in frames:
            im = frames.pop(n).copy()
            if im.size == frames[body].size:
                im.alpha_composite(frames[body])
                frames[body] = im
    return frames


def anim_of(name):
    m = re.match(r'(.+)_\d+$', name)
    return m.group(1) if m else name


# ---------- what each animation is for ----------
PART = r'(startup|start|antic|impulse|charging|hold|firststrike|loop|apex|ascending|ascendingloop|descending|landing|recovery|end)$'
ATTACK = re.compile(r'(attack|punch|kick|slash|swing|combo|bite|slap|throw|shoot|stab|smash|headbutt|claw|bash|charge|beam|breath|'
                    r'strike|whip|chop|slam|pound|uppercut|jab|lunge|spin|fire|blast|laser|stomp|tackle|rush|cut|thrust|quick|hammer|swipe|'
                    r'shot|arrow|shuriken|kunai|boomerang|dash|bolt|missile|ram|cone_arms|tail|r\d\d)', re.I)
NOT_ATTACK = re.compile(r'(fx|hit|hurt|knock|death|idle|walk|run|jump|fall|getup|block|taunt|turn|land)', re.I)

# pieces that go on top of another drawing, ends of a move with nothing in them, scenes of the original games: not a blow
JUNK = re.compile(r'(cutscene|levelcomplete|ammo|spawn|unbolting|jumpspin|weapon|teleport|crystal|barrier|summon|defect|skate$|fx\d*$|miss$|turn$|recover$|stuck$|drag$|cycle$|land\d$)')


def roles(anims):
    """{role: animation name(s)} from the names (Rita's Rewind: hit_high; Shredder's Revenge: HitstunStomach...)"""
    # names that start with who it is (bulk_idle, megaputty_walk): read without it
    pre = next((m.group(1) for m in (re.match(r'(.+_)(idle|walk_right|walk)$', a) for a in sorted(anims)) if m), '')
    real = {(a[len(pre):] if pre and a.startswith(pre) else a): a for a in anims}
    R = read_roles(sorted(real))
    back = lambda v: [back(x) for x in v] if isinstance(v, list) else real.get(v)
    return {k: back(v) for k, v in R.items()}


def read_roles(A):
    def first(*pats, avoid=None):
        for p in pats:
            for a in A:
                if re.fullmatch(p, a) and not (avoid and re.search(avoid, a)) and not a.startswith('fx_'):
                    return a
        return None
    R = {
        'idle': first(r'idle', r'idle_?1', r'idle\w*', r'stand\w*', r'r01', avoid='wait|hold|carry|arm$'),
        'walk': first(r'walk', r'walk_right', r'walkforward', r'walk_?forward', r'walk\w*', r'flying', avoid='up|back|engine|wheel|carry'),
        'run': first(r'run', r'sprint', r'run\w*', r'dash', avoid='kick|attack|stop|abovehold'),
        'jump': first(r'jumpup', r'jump_?up', r'jump', r'jump_?start', r'jump_?leap'),
        'jumpfall': first(r'jumpfall', r'jump_?fall', r'fall_?loop'),
        'hurt': first(r'hitstun1', r'hitstun', r'hit_?high', r'hithigh', r'hitstunstomachlight', r'hit', r'hurt', r'damage\w*', r'hit\w*', avoid='back|behind|fx'),
        'hurt2': first(r'hitstun2', r'hit_?low', r'hitlow', r'hitstunstomach', r'hurt2', avoid='fx'),
        'hurtback': first(r'hitstunhitfrombehind', r'hit_?back', r'hitback', r'\w*behind\w*'),
        'fall': first(r'knockdownfall', r'knockdown_?fall', r'knockdownascending', r'knockdowndescending', r'launchedloop', r'knockdown', r'fall', r'knockback'),
        'bounce': first(r'knockdownbounce', r'knockdown_?bounce', r'bounce\w*'),
        'down': first(r'knockdowndown', r'down', r'knockdown_?down', r'lying\w*'),
        'getup': first(r'knockdowngetup', r'getup', r'get_?up', r'knockdownup'),
        'death': first(r'death', r'knockdownko', r'ko', r'die\w*', r'defeat\w*', r'deathstart', r'death\w*'),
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
    R['hurt'] = R['hurt'] or R['hurtback']
    if not R['idle']:  # one loop and nothing else (the bird, the cat, Baboo...), or only a run
        R['idle'] = R['walk'] or R['run'] or next((a for a in A if not a.startswith('fx_')), None)
        R['walk'] = R['walk'] or R['run']
    used = {v for v in R.values() if v}
    # attacks: the Startup / Loop / Recovery pieces of one move go together, in that order
    order = ['startup', 'start', 'antic', 'impulse', 'charging', 'hold', 'firststrike', '', 'ascending', 'ascendingloop', 'loop', 'apex', 'descending', 'landing', 'recovery', 'end']
    moves = {}
    for a in A:
        if a.startswith('fx_') or a in used or JUNK.search(a) or re.match(r'(hitstun|knockdown|hit_|death|held|grabbed)', a) or a.endswith('fx') or NOT_ATTACK.search(re.sub(r'(attack|kick|punch)', '', a)) and not ATTACK.search(a):
            continue
        base = re.sub(PART, '', a) or a
        if not ATTACK.search(base) and not ATTACK.search(a):
            continue
        part = a[len(base):]
        moves.setdefault(base, []).append((order.index(part) if part in order else 7, a))
    R['attacks'] = [[n for _, n in sorted(v)] for k, v in sorted(moves.items(), key=lambda kv: kv[0]) if max(v)[0] > 6]  # not only a wind-up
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

    def pack(self, units):
        """art/elenco/<id>.js of every unit whose files changed, two at a time. {id: frame table}, {id: error}"""
        keys, bad = {u['id']: key_of(u) for u in units}, {}
        ok = lambda u: not self.force and self.state.get(u['id'], {}).get('key') == keys[u['id']] and os.path.exists(os.path.join(OUT_DIR, u['id'] + '.js'))
        todo = [u for u in units if not ok(u)]
        with ProcessPoolExecutor(2) as pool:  # few on purpose: each one holds whole sheets in memory
            jobs = {pool.submit(build, u): u['id'] for u in todo}
            for job in as_completed(jobs):
                pid = jobs[job]
                try:
                    table, kb = job.result()
                except Exception as e:
                    bad[pid] = e
                    print('!! %s: %s' % (pid, e))
                    continue
                self.state[pid] = {'key': keys[pid], 'frames': table}
                self.built += 1
                print('  %s: %d quadros, %.0f KB' % (pid, len(table), kb))
        self.used |= set(keys)
        return {i: self.state[i]['frames'] for i in keys if i not in bad}

    def finish(self):
        for f in os.listdir(OUT_DIR):
            if f.endswith('.js') and f[:-3] not in self.used:
                os.remove(os.path.join(OUT_DIR, f))
        self.state = {k: v for k, v in self.state.items() if k in self.used}
        json.dump(self.state, open(STATE, 'w', encoding='utf-8'), separators=(',', ':'))


def key_of(u):
    if 'gif' in u:
        return dir_key(files=[u['gif']])
    if 'sheet' in u:
        return dir_key(os.path.dirname(u['sheet'])) + SLICER
    board = '+skate' if any(re.search(r'skate_', f, re.I) for d in u['dirs'] for f in os.listdir(d)) else ''
    return dir_key(*u['dirs'], files=[u['pal']] if 'foot' in u else pngs_of(u.get('fx'))) + SLICER + board


def frames_of(u):
    """{name: (image, feet)} of a unit"""
    if 'gif' in u:
        return gif_frames(u['gif'])
    if 'sheet' in u:
        return sheet_frames(u['sheet'])
    if 'foot' in u:
        return foot_frames(*u['foot'], u['pal'])
    fr = merge(read_frames(d) for d in u['dirs'])
    if u.get('fx'):  # effect pictures loose in the hero folder
        fr.update({'fx_' + n: im for n, im in read_frames(u['fx']).items()})
    return anchored(fr)


def build(u):
    """art/elenco/<id>.js: the atlas and the frame table"""
    atlas, table = pack(frames_of(u))
    buf = io.BytesIO()
    atlas.save(buf, 'PNG', optimize=True)
    with open(os.path.join(OUT_DIR, u['id'] + '.js'), 'w', encoding='utf-8') as f:
        f.write('G.PACKS[%s] = ' % json.dumps(u['id']))
        json.dump({'img': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), 'frames': table}, f, separators=(',', ':'))
        f.write(';\n')
    return table, buf.tell() / 1024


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


def picks(txt):
    """'r03:1,2,5-7, r04' -> [('r03', 1), ('r03', 2), ('r03', 5), ... ('r04', None)]; None = the whole row"""
    out, row = [], None
    for tok in re.split(r'[,\s]+', txt.strip()):
        m = re.fullmatch(r'(?:(r\d\d)(:)?)?(?:(\d+)(?:-(\d+))?)?', tok)
        if not m or not tok:
            raise ValueError('_anims.json: nao entendi "%s"' % txt)
        row = m.group(1) or row
        if not m.group(3):
            out.append((row, None))
            continue
        a, b = int(m.group(3)), int(m.group(4) or m.group(3))
        out += [(row, k) for k in (range(a, b + 1) if a <= b else range(a, b - 1, -1))]
    return out


def sheet_frames(path):
    """{name: (image, feet)} of a sheet.
    _anims.json: {"walk": "r01:3-8", "attack1": "r03:1,2,5", "idle": "r04:1-5 + r12:1-3", ...}: the drawings of each animation, in
    order. "A + B" draws B behind A (wings), "A ^ B" in front (a rider), over again if it has fewer. "_flip": true for sheets
    that look to the left; "_gap": 1 for sheets whose drawings almost touch. Without the file, every row is an animation.
    _key.json: more colours to clear (marker fills some rips put behind the frames), as "#rrggbb"."""
    here = os.path.dirname(path)
    def read(f, none):
        f = os.path.join(here, f)
        return json.load(open(f, encoding='utf-8')) if os.path.exists(f) else none
    A = read('_anims.json', {})
    rows = slice_sheet(path, clear=[int(h.lstrip('#'), 16) for h in read('_key.json', [])], gap=A.get('_gap', 2))
    R = {'r%02d' % i: r for i, r in enumerate(rows, 1)}
    spec = {k: v for k, v in A.items() if not k.startswith('_')} or {k: k for k in R}
    def get(txt):
        L = []
        for r, k in picks(txt):
            if r not in R or k and k > len(R[r]):
                raise ValueError('%s:%s nao existe em %s' % (r, k, os.path.basename(path)))
            L += R[r] if k is None else [R[r][k - 1]]
        return L
    out = {}
    for a, txt in spec.items():
        body, op, other = re.match(r'([^+^]+)([+^]?)(.*)', txt).groups()
        main_, more = get(body), get(other) if op else []
        for j, f in enumerate(main_):
            im, feet = f['img'], f['feet']
            if more:
                g = more[j % len(more)]
                im, feet = over(*((g, f) if op == '+' else (f, g)))
            if A.get('_flip'):
                im, feet = im.transpose(Image.FLIP_LEFT_RIGHT), (im.width - feet[0], feet[1])
            out['%s_%02d' % (a, j + 1)] = (im, feet)
    # cells of a grid: the ground is where the standing pose touches it (the box may end a little lower). Who hovers stays up
    if rows and rows[0][0].get('grid'):
        im, feet = next((out[n] for n in out if anim_of(n) == 'idle'), next(iter(out.values())))
        up = feet[1] - (im.getbbox() or (0, 0, 0, feet[1]))[3]
        if -80 <= up <= 24:
            out = {n: (im, (fx, fy - up)) for n, (im, (fx, fy)) in out.items()}
    return out


def over(low, top):
    """two frames as one picture, feet on feet"""
    x = max(low['feet'][0], top['feet'][0])
    y = max(low['feet'][1], top['feet'][1])
    at = [(round(x - f['feet'][0]), round(y - f['feet'][1])) for f in (low, top)]
    im = Image.new('RGBA', tuple(max(p[k] + f['img'].size[k] for p, f in zip(at, (low, top))) for k in (0, 1)))
    for p, f in zip(at, (low, top)):
        im.alpha_composite(f['img'], p)
    return im, (x, y)


def main():
    force = '--all' in sys.argv
    O = Out(force)
    cast = []
    found = [(cat, path, u) for cat, name, path in characters() for u in units(cat, name, path)]
    tables = O.pack([u for _, _, u in found])
    for cat, path, u in found:
        if u['id'] in tables:
            anims = summary(tables[u['id']])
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
                         'packs': [u['id']], 'anims': anims, 'roles': roles(anims), 'skins': skins, 'sheet': 'sheet' in u, 'k': u.get('k', TMNT_K if '(TMNT)' in path else 1), 'tier': u.get('tier', 1)})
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
        im = Image.fromarray(a[y:y + h, x:x + w])
        if not os.path.exists(f) or not np.array_equal(np.asarray(Image.open(f).convert('RGBA')), np.asarray(im)):
            im.save(f, optimize=True)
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
