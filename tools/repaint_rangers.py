"""Paint the uniform of each season (suits.py) over the sheet of each ranger's colour: art/Rangers/<Team>/<Ranger>/_folha.png

    python tools/repaint_rangers.py            every ranger of suits.py
    python tools/repaint_rangers.py Zeo RPM    only the ones whose folder has one of these words

Then run python tools/pack_rangers.py. A sheet painted by hand is only kept if its ranger is not in suits.py.
"""
import json, os, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
import suits
from suit_engine import ROOT, TPL, paint_sheet

BODIES = ('Red', 'Blue', 'Black', 'Yellow', 'Pink', 'Green')


def one(k):
    d = os.path.join(ROOT, 'art', 'Rangers', *k.split('/'))
    with open(os.path.join(d, '_modelo.json'), encoding='utf-8') as f:
        c = json.load(f)['template']
    sheet = np.array(Image.open(os.path.join(d if suits.S[k].get('only') else os.path.join(TPL, c), '_folha.png')).convert('RGBA'))
    Image.fromarray(paint_sheet(sheet, c if c in BODIES else 'Red', suits.S[k])).save(os.path.join(d, '_folha.png'))
    return k


if __name__ == '__main__':
    todo = [k for k in suits.S if not sys.argv[1:] or any(w.lower() in k.lower() for w in sys.argv[1:])]
    with ProcessPoolExecutor(2) as ex:  # two at a time: each one holds a whole body in memory
        for k in ex.map(one, sorted(todo), chunksize=4):
            print(k, flush=True)
    print('%d folhas pintadas' % len(todo))
