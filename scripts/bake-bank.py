"""What the camp stands on by the water: assets/camp/bank.png, the cobbled bank (a grass lip over rows of brown stones, as the ground
of Kingdom Two Crowns is), and assets/camp/jetty.png, the planks and piles of the pier. In the camp's own palette, `CELL` pixels to a
cell as in siege-engine/grid.ts; both repeat to the side.
Run from the root of the project: python scripts/bake-bank.py
"""
import random
from PIL import Image

CELL = 8
GRASS = [(54, 76, 44), (70, 96, 52), (88, 112, 60)]
STONE = [(96, 70, 52), (110, 80, 58), (124, 92, 66), (84, 60, 46)]
JOINT = (52, 36, 28)


def bank(w=20 * CELL, h=28):
    rnd, img = random.Random(7), Image.new("RGBA", (20 * CELL, 28), (0, 0, 0, 0))
    px = img.load()
    # rows of stones, each row offset from the one above; the last stone of a row runs into the first
    y, row = 3, 0
    while y < h:
        tall = min(h - y, rnd.choice((7, 8, 9)))
        if h - y - tall < 4: tall = h - y
        x, start = 0, rnd.randrange(16)
        while x < w:
            wide = rnd.choice((13, 15, 17, 20))
            if w - x - wide < 10: wide = w - x
            base = STONE[rnd.randrange(len(STONE))]
            worn = rnd.random() < .35
            for i in range(wide):
                for j in range(tall):
                    edge = i == 0 or j == tall - 1
                    light = 18 if j == 0 else 8 if i == 1 else -8 if j == tall - 2 or i == wide - 1 else 0
                    if worn and i in (wide - 1, wide - 2) and j == 0: edge = True
                    c = JOINT if edge else tuple(max(0, min(255, v + light + rnd.randrange(-4, 5))) for v in base)
                    px[(start + x + i) % w, y + j] = (*c, 255)
            x += wide
        y += tall
        row += 1
    for x in range(w):
        deep = 3 + (rnd.random() < .4)
        for y in range(deep):
            px[x, y] = (*(GRASS[2] if y == 0 and rnd.random() < .55 else GRASS[1] if y < 2 and rnd.random() < .7 else GRASS[0]), 255)
    img.save("assets/camp/bank.png", optimize=True)


def jetty(w=16 * CELL, h=3 * CELL):
    rnd, img = random.Random(21), Image.new("RGBA", (16 * CELL, 3 * CELL), (0, 0, 0, 0))
    px = img.load()
    rgb = lambda c: (c >> 16, c >> 8 & 255, c & 255, 255)
    for x in range(w):
        b = x % 32
        plank = [rgb(c) for c in (0x936140, 0x895b3b, 0x9a6845)][x // 16 * 5 % 3]
        for y in range(h):
            if y < 8:
                c = rgb(0x2e2026) if x % 16 == 0 or y == 7 else rgb(0xc08a59) if y == 0 else plank if y < 4 else rgb(0x513131)
                if 1 <= y < 4 and x % 16 not in (0, 1) and (x * 7 + y * 31) % 13 == 0: c = rgb(0x7a5034)
            elif b < 7:
                c = rgb(0x291e26) if b in (0, 6) else rgb(0x443139) if y < 11 or y > 21 else rgb(0x86553e) if b < 3 else rgb(0x644335)
                if 11 <= y <= 21 and b == 4 and rnd.random() < .3: c = rgb(0x4e3430)
            elif abs(b - y * .98 + 1.5) < 1.6: c = rgb(0x6e4a3c) if abs(b - y * .98 + 1.5) < .6 else rgb(0x593b32)
            else: continue
            px[x, y] = c
        if b == 3: px[x, 3] = px[x, 10] = rgb(0xe2bb79)
    img.save("assets/camp/jetty.png", optimize=True)


bank()
jetty()
