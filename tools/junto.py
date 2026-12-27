"""Paint a ranger's _gabarito.png together: the user in Aseprite, Claude by command line, both on the same open drawing.

    python tools/junto.py abrir leo lost galaxy     opens Aseprite on the template and keeps the preview of the poses up to date (runs until it is closed)
    python tools/junto.py pintar steps.json         [["name of the step", [[x, y, "#rrggbb"], ...]], ...]; each step is one undo in Aseprite
    python tools/junto.py salvar                    saves the open drawing
    python tools/junto.py estado                    is it open? desenhos/junto/agora.png is the drawing as it is now

Nothing here writes the sheets: that is helmet_template.py apply --write.
"""
import json, os, subprocess, sys, time
import numpy as np
from PIL import Image
import aseprite as A
import helmet_template as h

DIR = os.path.join(A.ROOT, 'desenhos', 'junto')
at = lambda n: os.path.join(DIR, n)
POSES = ('idle_01', 'combo_1_02', 'run_02', 'jump_attack_02')


def text(n):
    try:
        with open(at(n), encoding='utf-8', errors='replace') as f: return f.read()
    except OSError: return ''


def put(n, t):
    with open(at(n + '.tmp'), 'w', encoding='utf-8', newline='\n') as f: f.write(t)
    os.replace(at(n + '.tmp'), at(n))


def alive():
    s = text('estado.txt').split()
    return len(s) > 1 and time.time() - int(s[1]) < 6


def send(lines, wait=60):
    if not alive(): sys.exit('o Aseprite nao esta ligado; use "abrir"')
    if os.path.exists(at('pedido.txt')): sys.exit('ainda ha um pedido na fila')
    i = '%d' % (time.time() * 1000); put('pedido.txt', '\n'.join(['id ' + i] + lines + ['fim', '']))
    end = time.time() + wait
    while time.time() < end:
        if text('estado.txt').split()[2:] == [i]: print('feito'); return
        time.sleep(.3)
    sys.exit('sem resposta do Aseprite')


class Preview:
    """the drawing on some poses, without touching the sheet"""

    def __init__(s, d):
        s.who = os.path.basename(d); team = os.path.basename(os.path.dirname(d)); s.B = h.load(d); s.sheet = np.array(Image.open(os.path.join(d, '_folha.png')).convert('RGBA'))
        z = np.load(os.path.join(A.TOOLS, 'gabaritos_base', team.lower().replace(' ', '_') + '.npz')); s.old = [z[s.who + k] for k in ('', ' - uniforme', ' - membros')]
        s.names = [n for n in POSES if n in s.B.cells and s.B.frame(n)[1] is not None]

    def draw(s, im):
        out = h.apply(s.sheet, s.B, s.old, h.parse(im, s.old)); o = Image.new('RGB', (330, 190), h.BACK); x = 4
        for n in s.names:
            q = Image.fromarray(out[s.B.frame(n)[0]]); q = q.crop(q.getbbox()); k = 2 if n != 'idle_01' else 3; q = q.resize((q.width * k, q.height * k), 0)
            if x + q.width > 330: continue
            o.paste(q, (x, 186 - q.height), q); x += q.width + 6
        return o


def watch(d, running):
    p, last = Preview(d), None
    while running():
        try:
            m = os.stat(at('agora.png')).st_mtime_ns
            if m != last:
                im = Image.open(at('agora.png')); im.load()
                if im.size == h.SIZE: p.draw(im).save(at('previa_.png')); os.replace(at('previa_.png'), at('previa.png')); put('previa.txt', str(m))
                last = m
        except OSError: pass  # being written: next round
        time.sleep(.3)


def main():
    act, words = sys.argv[1], sys.argv[2:]; os.makedirs(DIR, exist_ok=True)
    if act == 'abrir':
        if alive(): sys.exit('ja esta aberto')
        d = A.one(words); f = os.path.join(d, '_gabarito.png')
        for n in ('pedido.txt', 'estado.txt', 'agora.png', 'previa.png', 'previa.txt', 'erro.txt'):
            if os.path.exists(at(n)): os.remove(at(n))
        q = subprocess.Popen([A.program(), f, '--script-param', 'dir=' + DIR, '--script-param', 'tag=junto', '--script', os.path.join(A.LUA, 'junto.lua')])
        print('aberto:', f, flush=True); watch(d, lambda: q.poll() is None and text('estado.txt') != 'fechado'); print('fechado')
    elif act == 'pintar':
        with open(words[0], encoding='utf-8') as f: steps = json.load(f)
        lines = []
        for name, px in steps: lines += ['passo ' + name] + ['%d %d %d %d %d' % ((x, y) + tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))) for x, y, c in px]
        send(lines)
    elif act == 'salvar': send(['salvar'])
    else: print('ligado' if alive() else 'desligado', text('estado.txt'), text('erro.txt'))


if __name__ == '__main__': main()
