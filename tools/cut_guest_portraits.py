"""art/Rangers/Convidados/<Name>/_painel.png: each guest's portrait, cut from the TMNT character select sheet
(art/Interface/Character Select (TMNT)), the blue background made transparent. Run by hand: python tools/cut_guest_portraits.py"""
import os, glob
from collections import deque
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEET = glob.glob(os.path.join(ROOT, 'art', 'Interface', 'Character Select (TMNT)', '*.png'))
OUT = os.path.join(ROOT, 'art', 'Rangers', 'Convidados')
# the columns of the portrait grid, left to right, and the row of the coloured portraits (cells of 128 + a 1 px line)
NAMES = ['Leonardo', 'Michelangelo', 'Raphael', 'Donatello', "April O'Neil", 'Splinter', 'Casey Jones', 'Miyamoto Usagi', 'Karai', 'Mondo Gecko', 'Mona Lisa']
X0, Y0, CELL = 1, 3576, 129


def main():
    a = np.array(Image.open(SHEET[0]).convert('RGBA'))
    for i, name in enumerate(NAMES):
        x, y = X0 + i * CELL, Y0
        c = a[y:y + CELL - 2, x:x + CELL - 2].copy()  # without the grid lines
        h, w = c.shape[:2]
        bg = tuple(c[2, 2, :3])
        same = (c[..., :3] == bg).all(-1)
        seen = np.zeros((h, w), bool)
        q = deque([(yy, xx) for yy in range(h) for xx in (0, w - 1)] + [(yy, xx) for xx in range(w) for yy in (0, h - 1)])
        while q:  # the background is what the border reaches through the same colour
            yy, xx = q.popleft()
            if yy < 0 or xx < 0 or yy >= h or xx >= w or seen[yy, xx] or not same[yy, xx]:
                continue
            seen[yy, xx] = True
            q.extend(((yy + 1, xx), (yy - 1, xx), (yy, xx + 1), (yy, xx - 1)))
        c[seen, 3] = 0
        im = Image.fromarray(c)
        d = os.path.join(OUT, name)
        if os.path.isdir(d):
            im.crop(im.getbbox()).save(os.path.join(d, '_painel.png'))
            print(name)


if __name__ == '__main__':
    main()
