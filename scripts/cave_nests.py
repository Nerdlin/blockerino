"""The second and the third incubator of the cave, from scripts/art/siege/nests-new.png; their cores and curtains are those of
the first in other colours.

    python scripts/cave_nests.py

1: a hive of wax and chitin on roots, its mouth sealed with plates.
2: a fist of thorns on a cracked mound, which opens like a flower.
"""
import colorsys
from PIL import Image
from rider_sheets import shrink

CELL, FRAMES = (128, 104), 11
HUES = {1: (0.30, 0.27), 2: (0.06, 0.09)}         # body, glow


def hued(im, n):
    """Violet becomes the hue of the body, the pink that shines the hue of the glow."""
    body, glow = HUES[n]
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            shines = h > .84 or h < .05
            r, g, b = colorsys.hls_to_rgb(glow if shines else body, min(1, l * (1.0 if shines else 1.2)), s * (.95 if shines else .72))
            px[x, y] = (round(r * 255), round(g * 255), round(b * 255), a)
    return out


def pixels(name):
    im = Image.open(f"assets/camp/cave-{name}.png").convert("RGBA")
    return im


SHEET = Image.open("scripts/art/siege/nests-new.png").convert("RGBA")
ROWS = {1: (0, 146), 2: (160, 272)}               # the rows of the sheet a nest stands in; its closed state left, open right
SIZE = {1: .82, 2: .86}
MOUTH = {1: 52, 2: 38}                            # how high over the ground the middle of its mouth is


def states(n):
    y0, y1 = ROWS[n]
    out = []
    for x0, x1 in ((90, 250), (270, 430)):
        im = SHEET.crop((x0, y0, x1, y1))
        out.append(shrink(im.crop(im.getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox()), SIZE[n]))
    return out


def standing(im, tall=1.0, wide=1.0, dim=1.0, warm=1.0):
    """The nest on the ground of a frame, sunk to `tall` of its height and dimmed; `warm`: how much its lights still burn."""
    w, h = min(CELL[0], round(im.width * wide)), max(1, round(im.height * tall))
    im = im.resize((w, h), Image.NEAREST)
    px = im.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if not a:
                continue
            lamp = (g > 150 and g > r * 1.05) if warm != 1 else False
            k = dim * (warm if lamp else 1)
            px[x, y] = (round(r * k), round(g * k), round(b * k), 255)
    out = Image.new("RGBA", CELL)
    out.paste(im, ((CELL[0] - w) // 2, CELL[1] - h), im)
    return out


def nest(n):
    shut, wide = states(n)
    half = Image.blend(shut.resize(wide.size, Image.NEAREST), wide, 0)
    # half open: the seal has drawn back to a black hole in the middle
    px, cx, cy = half.load(), half.width / 2, half.height - MOUTH[n]
    rx, ry = (9, 9) if n == 1 else (13, 9)
    for y in range(half.height):
        for x in range(half.width):
            e = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2
            if e < 1 and px[x, y][3]:
                px[x, y] = (12, 9, 14, 255) if e < .72 else (34, 26, 32, 255)
    frames = [standing(shut, 1 - d / shut.height) for d in (0, 1, 2, 1)] + [standing(half), standing(wide)]
    frames += [standing(wide, t, w, d, d) for t, w, d in ((.86, 1.02, .92), (.66, 1.05, .8), (.46, 1.08, .68), (.32, 1.1, .56))]
    frames.append(standing(shut, .26, 1.1, .42, .5))
    out = Image.new("RGBA", (CELL[0] * FRAMES, CELL[1]))
    for f, im in enumerate(frames):
        out.paste(im, (f * CELL[0], 0))
    out.save(f"assets/camp/cave-incubator-{n}.png", optimize=True)


for n in (1, 2):
    nest(n)
    for name in ("core", "curtain"):
        hued(pixels(name), n).save(f"assets/camp/cave-{name}-{n}.png", optimize=True)
