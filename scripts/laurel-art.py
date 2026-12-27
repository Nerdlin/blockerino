# The laurel of the plate that tells how long a reign lasted (components/camp/CrownPlate.tsx): two boughs tied at the foot,
# open at the top, the number of days between them. Drawn one pixel to one. python scripts/laurel-art.py
import math
from pathlib import Path
from PIL import Image

W, H = 72, 44
INK, DARK, MID, LIGHT, GLINT = (58, 34, 24, 255), (138, 90, 40, 255), (198, 144, 58, 255), (236, 190, 86, 255), (255, 230, 150, 255)
im = Image.new("RGBA", (W, H))
px = im.load()

def put(x, y, c):
    if 0 <= x < W and 0 <= y < H:
        px[x, y] = c

def leaf(x, y, angle, long):
    dx, dy = math.cos(angle), math.sin(angle)
    for i in range(long * 3 + 1):
        t = i / (long * 3)
        cx, cy = x + dx * long * t, y + dy * long * t
        wide = 1.7 * math.sin(math.pi * t)
        for j in range(-4, 5):
            s = j / 4 * wide
            put(int(math.floor(cx - dy * s)), int(math.floor(cy + dx * s)), LIGHT if s * -dx < 0 else MID)
    put(int(math.floor(x + dx * long * .55)), int(math.floor(y + dy * long * .55)), GLINT)

# the left bough, from the knot under the number up and out; the right one is its mirror
path = [(34, 36), (26, 35), (18, 31), (12, 25), (10, 18), (12, 11), (16, 6)]
for (ax, ay), (bx, by) in zip(path, path[1:]):
    heading = math.atan2(by - ay, bx - ax)
    x, y = (ax + bx) / 2, (ay + by) / 2
    leaf(x, y, heading - .75, 8)
    leaf(x, y, heading + .75, 6)
leaf(*path[-1], math.atan2(-5, 4), 6)
for (ax, ay), (bx, by) in zip(path, path[1:]):
    for i in range(33):
        t = i / 32
        put(round(ax + (bx - ax) * t), round(ay + (by - ay) * t), DARK)
for x in range(W // 2):
    for y in range(H):
        if px[x, y][3]:
            px[W - 1 - x, y] = px[x, y]
# the knot
for x in range(33, 39):
    for y in range(34, 38):
        put(x, y, (168, 44, 52, 255) if y > 34 else (214, 70, 74, 255))
# a dark line round it all, so that it reads on any sky
edge = [(x, y) for x in range(W) for y in range(H) if not px[x, y][3] and any(0 <= x + a < W and 0 <= y + b < H and px[x + a, y + b][3] and px[x + a, y + b] != INK for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
for x, y in edge:
    px[x, y] = INK
im.save(Path(__file__).resolve().parent.parent / "assets/camp/laurel.png")
