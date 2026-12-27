"""Paint the ranger sheets in Aseprite, through its command line.

    python tools/aseprite.py abrir  leo lost galaxy        make desenhos/....aseprite from the ranger's _folha.png and open it
    python tools/aseprite.py salvar leo lost galaxy        send the drawing back to _folha.png and rebuild the game's packs
    python tools/aseprite.py lista  zeo                    sheets that match

The words are looked for in the folder names (season, name, colour, skin). A skin is only found when its name is given.
abrir: --novo starts again from _folha.png (the old drawing is kept as .bak.aseprite), --sem-janela does not open Aseprite.
salvar: --sem-pacote does not run pack_rangers.py.

In the .aseprite the layer "Guia" (boxes and names) is locked and never exported; every other visible layer is.
The program is looked for in Steam and Program Files, or in the ASEPRITE environment variable.
"""
import argparse, hashlib, json, os, re, subprocess, sys, unicodedata
import numpy as np
from PIL import Image
from ranger_table import template_of

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
RANGERS = os.path.join(ROOT, 'art', 'Rangers')
TEMPLATES = os.path.join(RANGERS, 'templates')
WORK = os.path.join(ROOT, 'desenhos')
LUA = os.path.join(TOOLS, 'aseprite')


def program():
    pf = [os.environ.get(k, '') for k in ('ProgramFiles(x86)', 'ProgramFiles')]
    for p in [os.environ.get('ASEPRITE', '')] + [os.path.join(d, s, 'Aseprite.exe') for d in pf for s in (r'Steam\steamapps\common\Aseprite', 'Aseprite')]:
        if os.path.isfile(p):
            return p
    sys.exit('nao achei o Aseprite; ponha o caminho do Aseprite.exe na variavel ASEPRITE')


def run_lua(script, out, **params):
    """run a script without a window; Aseprite may return 0 after a script error, so the file it writes is the proof"""
    if os.path.exists(out):
        os.remove(out)
    cmd = [program(), '-b'] + [a for k, v in dict(params, out=out).items() for a in ('--script-param', '%s=%s' % (k, v))]
    r = subprocess.run(cmd + ['--script', os.path.join(LUA, script)], capture_output=True, text=True, errors='replace', timeout=300)
    if r.returncode or not os.path.exists(out):
        sys.exit('o Aseprite falhou:\n' + (r.stdout + r.stderr).strip())


def plain(t):
    t = unicodedata.normalize('NFD', t.lower())
    return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in t if not unicodedata.combining(c))).strip()


def find(words):
    """folders with a _folha.png whose path has every word"""
    words, hits = plain(' '.join(words)).split(), []
    for d, subs, files in os.walk(RANGERS):
        subs[:] = sorted(s for s in subs if s not in ('templates', 'Convidados'))
        if '_folha.png' in files:
            parts = os.path.relpath(d, RANGERS).split(os.sep)
            names = plain(' '.join(p for p in parts if p != 'skins')).split()
            skin = plain(parts[3]).split() if len(parts) > 3 else None
            if all(w in names for w in words) and (skin is None or all(w in words for w in skin)):
                hits.append((d, skin is not None))
    if any(s for _, s in hits):  # the words name a skin: the ranger's own sheet is not what was asked for
        hits = [h for h in hits if h[1]]
    return [d for d, _ in hits]


def one(words):
    hits = find(words)
    if len(hits) == 1:
        return hits[0]
    if not hits:
        sys.exit('nenhuma folha encontrada (os seis primeiros de Mighty Morphin usam quadros soltos)')
    sys.exit('mais de uma folha; diga mais uma palavra:\n' + '\n'.join('  ' + os.path.relpath(h, RANGERS) for h in hits))


def guide_of(d):
    """the guide with the same size as the sheet: the skin's own, the ranger's colour, or the colour it was painted over"""
    with Image.open(os.path.join(d, '_folha.png')) as im:
        size = im.size
    ranger = os.path.dirname(os.path.dirname(d)) if os.path.basename(os.path.dirname(d)) == 'skins' else d
    colors = [template_of(os.path.basename(ranger).split(' _ ', 1)[1])]
    mark = os.path.join(ranger, '_modelo.json')
    if os.path.exists(mark):
        with open(mark, encoding='utf-8') as f:
            colors.insert(0, json.load(f)['template'])
    colors += sorted(os.listdir(TEMPLATES))
    for g in [os.path.join(d, '_guia.png')] + [os.path.join(TEMPLATES, c, '_guia.png') for c in colors if c]:
        if os.path.isfile(g):
            with Image.open(g) as im:
                if im.size == size:
                    return g
    sys.exit('nao achei um _guia.png do tamanho desta folha (%dx%d)' % size)


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()


def pixels(p):
    a = np.array(Image.open(p).convert('RGBA'))
    a[a[..., 3] == 0] = 0  # the colour under transparent pixels does not matter
    return a


def note(mark, sheet):
    with open(mark, 'w', encoding='utf-8') as f:
        json.dump({'folha': sha(sheet)}, f)


def same(mark, sheet):
    if not os.path.exists(mark):
        return False
    with open(mark, encoding='utf-8') as f:
        return json.load(f)['folha'] == sha(sheet)


CHANGED = 'a _folha.png mudou por fora depois que este desenho foi criado.\nUse "abrir --novo" para recomecar da folha atual (o desenho antigo fica guardado como .bak.aseprite)'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('acao', choices=('abrir', 'salvar', 'lista'))
    ap.add_argument('palavras', nargs='+')
    for o in ('--novo', '--sem-janela', '--sem-pacote'):
        ap.add_argument(o, action='store_true')
    a = ap.parse_args()
    if a.acao == 'lista':
        print('\n'.join(os.path.relpath(h, RANGERS) for h in find(a.palavras)) or 'nenhuma folha encontrada')
        return
    d = one(a.palavras)
    sheet = os.path.join(d, '_folha.png')
    label = ' - '.join(p for p in os.path.relpath(d, RANGERS).split(os.sep) if p != 'skins')
    work = os.path.join(WORK, label + '.aseprite')
    mark = work[:-9] + '.json'
    os.makedirs(WORK, exist_ok=True)

    if a.acao == 'abrir':
        if os.path.exists(work) and not a.novo:
            if not same(mark, sheet):
                sys.exit(CHANGED)
            print('continuando o desenho que ja existe')
        else:
            tmp = os.path.join(WORK, '_novo.aseprite')
            run_lua('open.lua', tmp, sheet=sheet, guide=guide_of(d))
            if os.path.exists(work):
                os.replace(work, work[:-9] + '.bak.aseprite')
            os.replace(tmp, work)
            note(mark, sheet)
        print(work)
        if not a.sem_janela:
            subprocess.Popen([program(), work])
        return

    if not os.path.exists(work):
        sys.exit('ainda nao ha desenho deste ranger; use "abrir" primeiro')
    if not same(mark, sheet):
        sys.exit(CHANGED)
    tmp = os.path.join(WORK, '_saida.png')
    run_lua('save.lua', tmp, work=work)
    new, old = pixels(tmp), pixels(sheet)
    if new.shape != old.shape:
        sys.exit('o desenho esta com %dx%d, mas precisa ter %dx%d; nada foi salvo' % (new.shape[1], new.shape[0], old.shape[1], old.shape[0]))
    if (new[..., 3] > 0).mean() > 0.9 or not new[..., 3].any():
        sys.exit('o desenho esta vazio ou sem transparencia (fundo pintado?); nada foi salvo')
    n = int((new != old).any(axis=2).sum())
    if not n:
        os.remove(tmp)
        print('nada mudou em ' + label)
        return
    os.replace(tmp, sheet)
    note(mark, sheet)
    print('%s: %d pixels mudaram' % (label, n))
    if not a.sem_pacote:
        sys.stdout.flush()
        sys.exit(subprocess.run([sys.executable, os.path.join(TOOLS, 'pack_rangers.py')], cwd=ROOT).returncode)


if __name__ == '__main__':
    main()
