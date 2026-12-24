"""The low wall of stone behind the yard of a camp that builds in stone: the inner stretch of the fence, once the outer one is of
stakes. As long and as high as assets/camp/fence.png (654x24, six pixels to a cell), and its ends meet when it is laid in a row.
Run from the root of the project: python scripts/fence-art.py
"""
import random
from PIL import Image

W, H = 654, 24
STONE = [(29, 31, 43, 255), (52, 58, 73, 255), (82, 92, 108, 255), (108, 119, 133, 255), (140, 152, 162, 255), (172, 182, 186, 255)]
MOSS = [(62, 92, 52, 255), (92, 128, 60, 255)]


def main():
    r = random.Random(17)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = out.load()
    # merlons of an uneven height, then the courses
    x, tops = 0, []
    while x < W:
        w = r.choice((7, 8, 9))
        tops += [r.choice((3, 4, 4))] * w + [8] * 4
        x += w + 4
    tops = tops[:W]
    for row, y0 in enumerate(range(3, H, 5)):
        x = -r.randint(0, 6)
        while x < W:
            w, tone = r.randint(7, 13), r.choice((2, 3, 3, 4))
            for i in range(w):
                for j in range(5):
                    X, Y = (x + i) % W, y0 + j
                    if Y >= H or Y < tops[X]: continue
                    joint = i == w - 1 or j == 4
                    px[X, Y] = STONE[1 if joint else min(5, tone + 1) if j == 0 else tone if j < 3 else tone - 1]
            x += w
    for X in range(W):
        t = tops[X]
        px[X, t] = STONE[5]
        px[X, t - 1] = STONE[0]
        for side in (-1, 1):
            other = tops[(X + side) % W]
            if other > t:
                for Y in range(t, other): px[X, Y] = STONE[0]
    for _ in range(46):   # moss in the joints near the ground
        X, Y = r.randrange(W), r.choice((17, 18, 21, 22, 23))
        for i in range(r.randint(2, 5)): px[(X + i) % W, Y] = MOSS[r.randrange(2)]
    out.save("assets/camp/fence-stone.png", optimize=True)


main()
