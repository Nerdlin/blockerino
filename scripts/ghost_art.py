"""The spirit of the old king, from scripts/art/siege/ghost.png (SpriteCook): no bigger than the living, his robe adrift.

    python scripts/ghost_art.py      -> assets/camp/campaign-ghost.png, 12 frames: 0-7 he waits, 8-11 he leads
"""
import math
from PIL import Image
from rider_sheets import shrink

W, H, K = 54, 48, .224      # eight pixels to a cell (siege-engine/grid.ts)
SHEET = Image.open("scripts/art/siege/ghost.png").convert("RGBA")
POSES = [(15, 105), (120, 225), (235, 372), (350, 500)]


def pose(n):
    x0, x1 = POSES[n]
    im = SHEET.crop((x0, 45, x1, 250))
    # a neighbour's wisp or finger may reach into the box: keep what hangs together with the body
    a = im.getchannel("A").point(lambda v: 255 if v > 90 else 0)
    px, seen, body = a.load(), set(), []
    for sx in range(im.width):
        for sy in range(0, im.height, 7):
            if px[sx, sy] and (sx, sy) not in seen:
                part, todo = [], [(sx, sy)]
                seen.add((sx, sy))
                while todo:
                    x, y = todo.pop()
                    part.append((x, y))
                    for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                        if 0 <= u < im.width and 0 <= v < im.height and px[u, v] and (u, v) not in seen:
                            seen.add((u, v))
                            todo.append((u, v))
                body = max(body, part, key=len)
    only = Image.new("RGBA", im.size)
    src, to = im.load(), only.load()
    for x, y in body:
        to[x, y] = src[x, y]
    im = shrink(only.crop(only.getbbox()), K)
    return faced(im)


GOLD, PALE, GLOOM, EDGE = (244, 206, 110, 255), (255, 240, 190, 255), (52, 74, 122, 255), (70, 98, 150, 255)


def faced(im):
    """At this size the crown and the eyes are drawn by hand, and a darker edge keeps the pale robe off a pale sky."""
    out = Image.new("RGBA", (im.width + 2, im.height + 3))
    out.paste(im, (1, 3))
    px = out.load()
    row = [x for x in range(out.width) if px[x, 8][3]]
    x0, x1 = min(row), max(row)
    for y in range(6):
        for x in range(out.width):
            px[x, y] = (0, 0, 0, 0)
    for x in range(x0, x1 + 1):
        px[x, 5] = (196, 142, 62, 255) if x < x1 else GOLD
        px[x, 4] = GOLD if x < x1 else PALE
        if (x - x0) % 2 == 0:
            px[x, 3] = GOLD if x < x1 else PALE
            px[x, 2] = PALE
    px[(x0 + x1) // 2, 3 if (x1 - x0) % 4 else 1] = PALE
    # the eye under the brow
    px[x1 - 1, 7] = px[x1 - 2, 7] = GLOOM
    px[x1, 7] = PALE
    was = out.copy().load()
    for y in range(6, out.height):
        for x in range(out.width):
            if was[x, y][3] and (x == 0 or not was[x - 1, y][3]) and y < out.height * .8:
                px[x, y] = EDGE
    return out


def frame(im, f, of, axis):
    """The hem swings after the waist; the head and the hands stay."""
    out = Image.new("RGBA", (W, H))
    src, to = im.load(), out.load()
    waist = im.height * .5
    for y in range(im.height):
        t = max(0, (y - waist) / (im.height - waist))
        dx = round(2 * t * math.sin(f / of * math.tau - t * 2.4))
        for x in range(im.width):
            if src[x, y][3]:
                u, v = 23 - axis + x + dx, H - im.height + y
                if 0 <= u < W and 0 <= v < H:
                    to[u, v] = src[x, y]
    return out


def head(im):
    row = [x for y in range(6, 10) for x in range(im.width) if im.getpixel((x, y))[3]]
    return round(sum(row) / len(row))


still, leads = pose(0), pose(3)
sheet = Image.new("RGBA", (W * 12, H))
for f in range(12):
    im = frame(still, f, 8, head(still)) if f < 8 else frame(leads, f - 8, 4, head(leads))
    sheet.paste(im, (f * W, 0))
sheet.save("assets/camp/campaign-ghost.png", optimize=True)
print(still.size, leads.size)
