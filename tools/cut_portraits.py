"""Cuts a sheet of character-select pictures (one ranger per cell, no gaps) into the _painel.png of each folder.
usage: python tools/cut_portraits.py sheet.png 3x3 "RPM/Flynn" "RPM/Gemma" ...   (cells from left to right, "-" skips one)
Each picture is a bust: chest up, 5 wide by 6 tall, cut from the middle of the cell. The game knows it by this shape (js/rangers.js: im.bust).
A folder that already has a picture is left alone, unless --replace is given. Then run tools/pack_rangers.py."""
import glob, os, sys
from PIL import Image
import panel

RANGERS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', 'Rangers')


def main(args):
    new = '--replace' in args
    args = [a for a in args if a != '--replace']
    im = Image.open(args[0]).convert('RGB')
    cols, rows = map(int, args[1].split('x'))
    cw, ch = im.width / cols, im.height / rows
    todo = []
    for i, who in enumerate(args[2:]):
        if who == '-':
            continue
        team, name = who.split('/')
        d = [x for x in glob.glob(os.path.join(RANGERS, team, '*')) if os.path.basename(x).startswith(name)]
        if len(d) != 1:
            sys.exit('!! %s: %d pastas com esse nome' % (who, len(d)))
        if panel.find(d[0]) and not new:
            sys.exit('!! %s ja tem foto (use --replace)' % who)
        todo.append((i, d[0]))
    for i, d in todo:
        y0, y1 = round(i // cols * ch) + 1, round((i // cols + 1) * ch) - 1  # the edge pixels mix with the neighbour
        w = min(round((y1 - y0) * 5 / 6), round(cw) - 2)
        x0 = round((i % cols + 0.5) * cw - w / 2)
        im.crop((x0, y0, x0 + w, y1)).save(os.path.join(d, '_painel.png'), optimize=True)
        print(os.path.relpath(d, RANGERS), w, 'x', y1 - y0)


main(sys.argv[1:])
