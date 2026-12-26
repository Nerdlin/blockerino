"""The fence behind the yard, both of its stretches: assets/camp/fence.png (stakes and two rails) and assets/camp/fence-stone.png
(the low wall of stone of a camp that builds in stone). A hundred and nine cells long and four high, `CELL` pixels to a cell as in
siege-engine/grid.ts, and their ends meet when they are laid in a row.
Run from the root of the project: python scripts/fence-art.py
"""
import random
from PIL import Image

CELL = 8
W, H = 109 * CELL, 4 * CELL
STONE = [(29, 31, 43, 255), (52, 58, 73, 255), (82, 92, 108, 255), (108, 119, 133, 255), (140, 152, 162, 255), (172, 182, 186, 255)]
MOSS = [(62, 92, 52, 255), (92, 128, 60, 255)]
# quiet and dark: the folk stand in front of it
INK, RAIL = (37, 29, 38, 255), [(35, 28, 36, 255), (80, 61, 54, 255), (94, 72, 62, 255)]
WOOD = [(92, 70, 57), (88, 68, 60), (77, 57, 51), (103, 81, 66)]


def shade(c, f):
    return tuple(min(255, round(v * f)) for v in c) + (255,)


def stakes():
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = out.load()
    r = random.Random(9)

    def box(x, y, w, h, c):
        for j in range(max(0, y), min(H, y + h)):
            for i in range(x, x + w):
                px[i % W, j] = c

    for y in (12, 23):
        box(0, y, W, 5, RAIL[0])
        box(0, y + 1, W, 3, RAIL[1])
        box(0, y + 1, W, 1, RAIL[2])
    # a stake is eight pixels wide with two of air beside it; the last ones take up what is left over
    count = W // 11
    for i in range(count):
        x, top = i * W // count, (3, 5, 1, 3, 2, 5, 4)[i % 7]
        c = WOOD[i % 4]
        # the point, then the board with its lit and its dark side
        for row, (a, b) in enumerate(((3, 5), (2, 6), (1, 7))):
            box(x + a, top + row, b - a, 1, INK)
            if row: box(x + a + 1, top + row, b - a - 2, 1, shade(c, 1.32))
        box(x, top + 3, 8, H - top - 3, INK)
        box(x + 1, top + 3, 6, H - top - 3, shade(c, 1))
        box(x + 1, top + 3, 1, H - top - 9, shade(c, 1.27))
        box(x + 6, top + 4, 1, H - top - 4, shade(c, .67))
        box(x + 2, top + 3, 3, 2, shade(c, 1.32))
        # the grain of the wood, a stroke or two to a board, and the nails over the rails
        for _ in range(2):
            at, long = r.randint(top + 7, H - 9), r.randint(3, 6)
            box(x + r.choice((3, 4, 5)), at, 1, long, shade(c, .8))
        for nail in (14, 25):
            box(x + 3, nail, 1, 1, (39, 31, 36, 255))
            box(x + 4, nail, 1, 1, shade(c, 1.2))
    out.save("assets/camp/fence.png", optimize=True)


def stones():
    r = random.Random(17)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = out.load()
    # merlons of an uneven height, then the courses
    x, tops = 0, []
    while x < W:
        w = r.choice((9, 11, 12))
        tops += [r.choice((4, 5, 5))] * w + [11] * 5
        x += w + 5
    tops = tops[:W]
    for y0 in range(4, H, 7):
        x = -r.randint(0, 8)
        while x < W:
            w, tone = r.randint(9, 17), r.choice((2, 3, 3, 4))
            chip = r.random() < .3
            for i in range(w):
                for j in range(7):
                    X, Y = (x + i) % W, y0 + j
                    if Y >= H or Y < tops[X]: continue
                    joint = i == w - 1 or j == 6
                    t = 1 if joint else min(5, tone + 1) if j == 0 or i == 0 and j < 4 else tone if j < 4 else tone - 1
                    if chip and not joint and (i, j) in ((w - 2, 0), (w - 3, 0), (w - 2, 1)): t = 1
                    px[X, Y] = STONE[t]
            x += w
    for X in range(W):
        t = tops[X]
        px[X, t] = STONE[5]
        px[X, t - 1] = STONE[0]
        for side in (-1, 1):
            other = tops[(X + side) % W]
            if other > t:
                for Y in range(t, other): px[X, Y] = STONE[0]
    for _ in range(60):   # moss in the joints near the ground
        X, Y = r.randrange(W), r.choice((24, 25, 29, 30, 31))
        for i in range(r.randint(3, 7)): px[(X + i) % W, Y] = MOSS[r.randrange(2)]
    out.save("assets/camp/fence-stone.png", optimize=True)


stakes()
stones()
