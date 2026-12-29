"""Build everything the game needs from the ranger folders (only what changed since the last run).

    python tools/pack_rangers.py

art/Rangers/<Team>/<Name> _ <Title>/        one ranger; empty folders get the sheet of their colour
    _folha.png                              the sheet to paint (see skin_sheet.py)
    _modelo.json                            template it came from; a sheet nobody edited follows changes of its template
    _painel.png                             its picture in the character select (optional; also inside a skin folder)
    skins/<SKIN NAME>/                      a new, empty folder gets a copy of the ranger's sheet; loose frames work too;
                                            a sheet painted over the template of another colour keeps that one's poses and moves
art/Rangers/templates/<Colour>/             sheet of each colour, plus _guia.png and _mapa.json (valid for every ranger of it)
art/Rangers/Mighty Morphin/ (first six)     the drawn rangers: single frames (idle_01.png, ... Effects/, Rollercoaster/, Thunderbike/)

Output: art/rangers.js (index of teams and rangers) and art/packs/<id>.js (PNG atlas + frame table), loaded on demand. A pack
only has the frames that differ from the ones below it: drawn ranger < template < ranger < skin.
Body frames are anchored at the feet: (width/2, height-66). Frames are only cropped, never rescaled.
The colour word is stripped from frame names (badge_red.png -> badge.png), so all rangers share the same names.
"""
import base64, hashlib, io, json, os, re, shutil, sys
import numpy as np
from PIL import Image
from ranger_table import TEAMS, BODIES, RAMPS, template_of
from skin_sheet import SheetError, cut, export, frames
import panel

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'art')
RANGERS = os.path.join(ART, 'Rangers')
TEMPLATES = os.path.join(RANGERS, 'templates')
OUT = os.path.join(ART, 'rangers.js')
PACKS = os.path.join(ART, 'packs')
STATE = os.path.join(PACKS, '_state.json')
MAIN = 'Mighty Morphin'
VERSION = 1  # raise it to rebuild every pack
ATLAS_W = 2048
PANEL_DROP = {'mighty-morphin-tommy-green-ranger': 1 / 32, 'mighty-morphin-tommy-white-ranger': 1 / 32}  # panels drawn higher than the others


def norm(path, color, size):
    """file path of a frame -> (name used by the game, anchor kind)"""
    folder, f = os.path.split(path)
    stem = re.sub(r'(^|_)%s(?=_|$)' % color.lower(), r'\1', f[:-4].lower()).replace('__', '_').strip('_')
    m = re.match(r'(.+?)_(\d+)(-\d*)?$', stem)  # "taunt_05-06" = frames 5 and 6 share one drawing
    name = '%s_%02d' % (m.group(1), int(m.group(2))) if m else stem
    sub = os.path.basename(folder).lower()
    kind = 'fx' if sub in ('effects', 'rollercoaster', 'thunderbike', 'boss') else 'body'
    if kind == 'fx' and sub != 'effects':
        name = {'rollercoaster': 'rc_', 'thunderbike': 'tb_', 'boss': 'boss_'}[sub] + name
    if size == (256, 256):  # character poses, also the ones stored in Boss/
        kind = 'body'
    return name, kind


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


def recolor(im, ramp, name):
    """swap the reds of the red ranger for another ramp (outline, dark, base, light, pale)"""
    a = np.array(im)
    rows, inv = np.unique(a.reshape(-1, 4), axis=0, return_inverse=True)
    r, g, b = (rows[:, i].astype(float) for i in range(3))
    mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)
    df = mx - mn
    hue = np.where(df > 0, (g - b) / np.maximum(df, 1), 0)  # 0 = red, 1 = yellow, -1 = magenta
    sat = df / np.maximum(mx, 1)
    fire = re.match(r'(desperation_0[4-8]|super_(base|flame|spiral)|combofx|divekick|warp)', name)
    if name.startswith('teen'):  # keep skin and hair
        hit = ((sat > np.where(mx > 180, 0.6, 0.8)) & (hue > -0.8) & (hue < 0.2)) | ((np.abs(hue) < 0.05) & (sat > 0.12))
    else:
        hit = (sat > np.where(np.abs(hue) < 0.05, 0.12, 0.35)) & (hue > -0.8) & (hue < (1.01 if fire else 0.25))
    hit &= (r == mx) & (rows[:, 3] > 0)
    stops = [27, 51, 91, 148, 214]  # luminance of the reds
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    cols = [[int(c[i:i + 2], 16) for c in ramp] for i in (1, 3, 5)]
    new = np.stack([np.round(np.interp(lum, stops, c)) for c in cols], 1).astype(np.uint8)
    rows[hit, :3] = new[hit]
    return Image.fromarray(rows[inv.reshape(-1)].reshape(a.shape))


def sha(*parts):
    h = hashlib.sha1()
    for p in parts:
        if os.path.isfile(p):
            with open(p, 'rb') as f:
                h.update(f.read())
        else:
            h.update(p.encode())
        h.update(b'|')
    return h.hexdigest()


def folder_sha(d):
    parts = []
    for q, subs, files in os.walk(d):
        subs[:] = sorted(s for s in subs if s.lower() != 'skins')
        for f in sorted(files):
            if f.lower().endswith('.png') and not f.startswith('_'):
                parts += [os.path.relpath(os.path.join(q, f), d).replace(os.sep, '/') + ':', os.path.join(q, f)]
    return sha(*parts)


def has_frames(d):
    return any(f.lower().endswith('.png') and not f.startswith('_') for _, _, fs in os.walk(d) for f in fs)


def dirs(d):
    return sorted(s for s in os.listdir(d) if os.path.isdir(os.path.join(d, s))) if os.path.isdir(d) else []


class Builder:
    def __init__(self):
        self.state, self.used, self.built = {}, {}, 0
        self.cache = {}
        if os.path.exists(STATE):
            with open(STATE, encoding='utf-8') as f:
                self.state = json.load(f)
        os.makedirs(PACKS, exist_ok=True)

    def body(self, color):
        """all frames of a drawn ranger"""
        if color not in self.cache:
            self.cache[color] = frames(os.path.join(RANGERS, MAIN, BODIES[color]), ('skins',))
        return self.cache[color]

    def pack(self, pid, key, make, color, label):
        """write art/packs/<pid>.js if its key changed. make() -> relative path -> image. Returns [pid], or [] if nothing differs"""
        key = sha(key, str(VERSION))
        old = self.state.get(pid)
        if old and old['key'] == key and (old['empty'] or os.path.exists(os.path.join(PACKS, pid + '.js'))):
            self.used[pid] = old
            return [] if old['empty'] else [pid]
        try:
            imgs = make()
        except SheetError as e:
            print('!! %s: %s' % (label, e))
            if old:  # keep the last good version
                self.used[pid] = old
            return [pid] if old and not old['empty'] else []
        self.used[pid] = {'key': key, 'empty': not imgs}
        if not imgs:
            return []
        atlas, table = pack({n: (im, k) for (n, k), im in ((norm(p, color, im.size), im) for p, im in imgs.items())})
        buf = io.BytesIO()
        atlas.save(buf, 'PNG', optimize=True)
        with open(os.path.join(PACKS, pid + '.js'), 'w', encoding='utf-8') as f:
            f.write('G.PACKS[%s] = ' % json.dumps(pid))
            json.dump({'img': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), 'frames': table}, f, separators=(',', ':'))
            f.write(';\n')
        self.built += 1
        print('%s: %d quadros, %.0f KB' % (label, len(table), buf.tell() / 1024))
        return [pid]

    def panel(self, rid, d, label):
        """write art/packs/painel-<rid>.js from the panel in folder d. Returns its id, or None if there is no panel"""
        file, pid, drop = panel.find(d), 'painel-' + rid, PANEL_DROP.get(rid, 0)
        if not file:
            return None
        key, out = sha(file, str(drop)), os.path.join(PACKS, pid + '.js')
        if self.state.get(pid, {}).get('key') != key or not os.path.exists(out):
            try:
                im = panel.load(file, drop)
            except Exception as e:
                print('!! %s: nao consegui ler o painel (%s)' % (label, e))
                return None
            buf = io.BytesIO()
            im.save(buf, 'PNG', optimize=True)
            with open(out, 'w', encoding='utf-8') as f:
                f.write('G.PACKS[%s] = {"img":"data:image/png;base64,%s"};\n' % (json.dumps(pid), base64.b64encode(buf.getvalue()).decode()))
            self.built += 1
            print('%s: painel %dx%d, %.0f KB' % (label, im.width, im.height, buf.tell() / 1024))
        self.used[pid] = {'key': key, 'empty': False}
        return pid

    def finish(self, teams):
        for f in os.listdir(PACKS):
            if f.endswith('.js') and f[:-3] not in self.used:
                os.remove(os.path.join(PACKS, f))
        with open(STATE, 'w', encoding='utf-8') as f:
            json.dump(self.used, f, indent=0, sort_keys=True)
        with open(OUT, 'w', encoding='utf-8') as f:
            f.write("'use strict';\n// GENERATED by tools/pack_rangers.py from art/Rangers/. Do not edit by hand.\nG.PACKS = {};\nG.RANGERTEAMS = ")
            json.dump(teams, f, indent=1, ensure_ascii=False)
            f.write(';\n')

def menu():
    """art/menu.js: the pictures of the main menu, art/Menu/fundo.png, art/Menu/Fundos/*.jpg and art/Menu/Personagens/*.png (?v= so F5 picks up a new version)"""
    d, out = os.path.join(ART, 'Menu'), {'bg': None, 'chars': []}
    url = lambda *p: '/'.join(('art', 'Menu') + p) + '?v=%d' % int(os.path.getmtime(os.path.join(d, *p)))
    pics = lambda q: sorted(f for f in os.listdir(q) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp'))) if os.path.isdir(q) else []
    bg = next((f for f in pics(d) if os.path.splitext(f)[0].lower() == 'fundo'), None)
    out['bg'] = bg and url(bg)
    out['chars'] = [url('Personagens', f) for f in pics(os.path.join(d, 'Personagens'))]
    out['bgs'] = [url('Fundos', f) for f in pics(os.path.join(d, 'Fundos'))]  # backgrounds that take turns, with the drawn sky (tools/make_menu_bgs.py)
    with open(os.path.join(ART, 'menu.js'), 'w', encoding='utf-8') as f:
        f.write("'use strict';\n// GENERATED by tools/pack_rangers.py from art/Menu/. Do not edit by hand.\nG.MENU = ")
        json.dump(out, f, ensure_ascii=False)
        f.write(';\n')


def main():
    B = Builder()
    slug = lambda *t: re.sub(r'[^a-z0-9]+', '-', '_'.join(t).lower().replace('_', '~')).strip('-')
    sheet = lambda d: os.path.join(d, '_folha.png')
    for d, _, _ in os.walk(RANGERS):  # fix the panel names before the loose frames are read
        panel.find(d)
    # 1. drawn rangers and one template sheet per colour
    body_of = lambda c: c if c in BODIES else 'Red'
    tpl = {}  # colour -> {packs, sha, frames()}
    body_sha, body_pack = {}, {}
    for c, folder in BODIES.items():
        d = os.path.join(RANGERS, MAIN, folder)
        body_sha[c] = folder_sha(d)
        body_pack[c] = B.pack('body-' + c.lower(), body_sha[c], lambda c=c: B.body(c), c, folder)
    for c in list(BODIES) + list(RAMPS):
        d, bc = os.path.join(TEMPLATES, c), body_of(c)
        if not os.path.exists(sheet(d)) or not os.path.exists(os.path.join(d, '_mapa.json')):
            imgs = {p: im for p, im in B.body(bc).items() if not re.search(r'(^|/)(Rollercoaster|Thunderbike)/', p, re.I)}
            if c in RAMPS:
                imgs = {p: recolor(im, RAMPS[c], norm(p, bc, im.size)[0]) for p, im in imgs.items()}
            export(imgs, d)
            print('template criado: ' + c)
        s = sha(sheet(d))
        packs = B.pack('template-' + c.lower(), s + body_sha[bc], lambda d=d, bc=bc, c=c: cut(sheet(d), os.path.join(d, '_mapa.json'), B.body(bc), 'template ' + c), bc, 'template ' + c)
        tpl[c] = {'dir': d, 'sha': s, 'body': bc, 'packs': body_pack[bc] + packs, 'map': os.path.join(d, '_mapa.json')}

    def below(c):  # frames of a template, for the comparison with the sheets painted over it
        t = tpl[c]
        if 'frames' not in t:
            t['frames'] = dict(B.body(t['body']), **cut(sheet(t['dir']), t['map'], B.body(t['body']), 'template ' + c))
        return t['frames']

    map_size = {}
    for c in BODIES:
        with open(tpl[c]['map'], encoding='utf-8') as f:
            map_size[c] = json.load(f)['size']

    def other_base(file, T):  # which other template a sheet was painted over, told by its size (None = the ranger's own)
        try:
            with Image.open(file) as im:
                size = list(im.size)
        except Exception:
            return None
        return None if size == map_size[T['body']] else next((c for c in BODIES if map_size[c] == size), None)

    # 2. rangers and skins
    order = [n for n, _ in TEAMS]
    short = dict(TEAMS)
    teams, colors, filled = [], list(BODIES) + list(RAMPS), 0
    for team in sorted((t for t in dirs(RANGERS) if t not in ('templates', 'Convidados')), key=lambda t: (order.index(t) if t in order else 99, t)):
        L = []
        for d in dirs(os.path.join(RANGERS, team)):
            path = os.path.join(RANGERS, team, d)
            if ' _ ' not in d:
                print('!! %s/%s: o nome da pasta precisa ser "Nome _ Cor Ranger"' % (team, d))
                continue
            name, title = (x.strip() for x in d.split(' _ ', 1))
            label, mark = '%s / %s' % (team, d), os.path.join(path, '_modelo.json')
            drawn = team == MAIN and d in BODIES.values()
            model = template_of(title)
            if os.path.exists(mark):
                with open(mark, encoding='utf-8') as f:
                    made = json.load(f)
                # an untouched sheet follows its template (new version, or another colour chosen in ranger_table.py)
                if os.path.exists(sheet(path)) and sha(sheet(path)) == made['sha']:
                    if not model or made == {'template': model, 'sha': tpl[model]['sha']}:
                        model = made['template']
                    else:
                        os.remove(sheet(path))
                elif os.path.exists(sheet(path)):
                    model = made['template']
            if not model:
                print('!! %s: cor desconhecida; usei o template vermelho (veja TITLES em tools/ranger_table.py)' % label)
                model = 'Red'
            os.makedirs(os.path.join(path, 'skins'), exist_ok=True)
            T = tpl[model]
            if not drawn and not os.path.exists(sheet(path)):
                shutil.copyfile(sheet(T['dir']), sheet(path))
                with open(mark, 'w', encoding='utf-8') as f:
                    json.dump({'template': model, 'sha': T['sha']}, f)
                filled += 1
            elif not drawn and sha(sheet(path)) != T['sha']:
                # painted over the sheet of another drawn ranger (White Tommy over the green one): told by its size, it
                # keeps that one's poses and moves; the colour stays its own
                base = other_base(sheet(path), T)
                if base:
                    T = tpl[base]
            rid, packs = slug(team, d), body_pack[T['body']] if drawn else T['packs']
            own_sha, under = body_sha[model] if drawn else T['sha'], (lambda m=model: B.body(m)) if drawn else (lambda m=model: below(m))
            full = under
            if not drawn:
                s = sha(sheet(path))
                if s != T['sha']:
                    packs = packs + B.pack(rid, s + T['sha'] + body_sha[T['body']], lambda: cut(sheet(path), T['map'], under(), label), T['body'], label)
                    full = lambda u=under, p=path, t=T, l=label: dict(u(), **cut(sheet(p), t['map'], u(), l))
                    own_sha = s + own_sha
            skins = []
            for k in dirs(os.path.join(path, 'skins')):
                sd, sl = os.path.join(path, 'skins', k), '%s / skin %s' % (label, k)
                if not os.path.exists(sheet(sd)) and not has_frames(sd):  # new skin: start from the ranger's own sheet
                    shutil.copyfile(sheet(T['dir'] if drawn else path), sheet(sd))
                    print('folha criada: ' + sl)
                sid = rid + '--' + slug(k)
                base, below_skin = None, packs
                if os.path.exists(sheet(sd)):
                    own_map = os.path.join(sd, '_mapa.json')
                    base = None if os.path.exists(own_map) else other_base(sheet(sd), T)
                    if base:  # painted over the template of another drawn ranger: it has that one's poses and moves
                        make, key, below_skin = (lambda: cut(sheet(sd), tpl[base]['map'], below(base), sl)), sha(sheet(sd)) + tpl[base]['sha'] + body_sha[base], tpl[base]['packs']
                    else:
                        make = lambda: cut(sheet(sd), own_map if os.path.exists(own_map) else T['map'], full(), sl)
                        key = sha(sheet(sd)) + own_sha
                else:
                    make, key = (lambda: frames(sd)), folder_sha(sd) + own_sha
                body = tpl[base]['body'] if base else T['body']
                skins.append({'name': k.upper(), 'body': body.lower(), 'packs': below_skin + B.pack(sid, key, make, body, sl), 'panel': B.panel(sid, sd, sl)})
            L.append({'id': rid, 'name': name.upper(), 'title': re.sub(r' Ranger$', '', title).upper(), 'color': model.lower(), 'body': T['body'].lower(), 'packs': packs, 'panel': B.panel(rid, path, label), 'skins': skins, 'drawn': drawn})
        if L:
            L.sort(key=lambda r: (not r['drawn'], [c.lower() for c in colors].index(r['color']), r['title'].lower() != r['color'], r['name']))  # in a colour, the Red Ranger comes before the Quantum Ranger
            for r in L:
                if team == MAIN and not r['panel']:  # same suit: Rocky shows Jason's panel until he has his own
                    r['panel'] = next((o['panel'] for o in L if o['drawn'] and o['color'] == r['color']), None)
            for r in L:
                del r['drawn']
            teams.append({'name': team, 'short': short.get(team, team.upper()[:8]), 'rangers': L})
    B.finish(teams)
    menu()
    if filled:
        print('%d rangers receberam o template da sua cor' % filled)
    print('%d times, %d rangers, %d pacotes refeitos' % (len(teams), sum(len(t['rangers']) for t in teams), B.built))


if __name__ == '__main__':
    main()
