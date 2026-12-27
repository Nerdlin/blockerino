"""The four huts of the hermits: assets/camp/huts.png. Our own art, put together from the pieces of spots-art.py.
Run scripts/grid_pass.py after it.

A low cabin of field stone under a roof of turf, a lean-to beside it, a lantern on a post, and at the door the trade of the
one who lives there: a ballista, an oven with loaves, a war horn under its banner, a trough with hay and a horseshoe.
Columns: watch, baker, guard, groom, each dark and with a light in the windows. Rows: spring, summer, autumn, winter.
"""
from pathlib import Path
from PIL import Image
import random

ROOT = Path(__file__).resolve().parents[1]
# painted at six pixels to a cell; scripts/grid_pass.py brings the huts to the grid
SIX = ROOT / "scripts/art/siege/six"
SRC = Image.open(SIX / "spots.png").convert("RGBA")
ROW = 249
# the house it takes its cabin from has since moved to houses.png: scripts/art/siege/six/huts.png is the original now
if not SRC.crop((0, 64, 66, 108)).getbbox(): raise SystemExit("no cabin on the sheet of spots: huts.png stays as it is")
W, H = 90, 56
TURF = {0: ["#24452b", "#34633a", "#4b8547", "#79ab55"], 1: ["#1f3d28", "#2e5833", "#437a40", "#6b9c4b"],
        2: ["#3f3a22", "#655329", "#8d7432", "#b99a45"], 3: ["#5f7393", "#8ea6c4", "#c3d5e8", "#f1f7fd"]}
WOOD = ["#2c1b16", "#4a2e20", "#6d4529", "#925f35"]


def rgb(code, a=255):
    return tuple(int(code[i:i + 2], 16) for i in (1, 3, 5)) + (a,)


def cut(season, x, y, w, h, frame=0):
    left = x + frame * (w + 2)
    return SRC.crop((left, y + season * ROW, left + w, y + season * ROW + h))


def lum(p):
    return .3 * p[0] + .59 * p[1] + .11 * p[2]


def rect(im, x, y, w, h, code):
    im.paste(rgb(code), (x, y, x + w, y + h))


def cabin(season, lit):
    """The stone house with its slates taken off and turf laid instead."""
    house = cut(season, 0, 64, 66, 44, 1 if lit else 0)
    src = cut(0 if season == 3 else season, 0, 64, 66, 44, 1 if lit else 0)
    px, base, tones = house.load(), src.load(), TURF[season]
    rng = random.Random(7)
    for y in range(24):
        for x in range(66):
            p = base[x, y]
            if not p[3]:
                continue
            # slate is cold and dark; the stones of the gable and of the chimney are warmer or lighter
            if p[2] >= p[0] and lum(p) < 105 and not (x < 16 and y < 12):
                k = min(3, int(lum(p) / 24))
                if rng.random() < .13:
                    k = min(3, k + 1)
                px[x, y] = rgb(tones[k])
    return house


def grass(im, season, x0, x1, top):
    """Blades along the ridge."""
    rng, tones, px = random.Random(3), TURF[season], im.load()
    for x in range(x0, x1):
        y = next((y for y in range(H) if px[x, y][3] and px[x, y][:3] in [rgb(t)[:3] for t in tones]), None)
        if y is None:
            continue
        for i in range(rng.choice([0, 0, 1, 1, 2, 3])):
            if y - 1 - i >= top:
                px[x, y - 1 - i] = rgb(tones[2 + (i % 2)])


def leanto(im, season, x, w):
    """Posts and a sloping roof of boards against the west wall."""
    floor = H - 1
    for px in (x + 1, x + w - 4):
        rect(im, px, floor - 19, 2, 19, WOOD[1])
        rect(im, px, floor - 19, 1, 19, WOOD[2])
    for i in range(w):
        y = floor - 20 - i * 7 // w
        rect(im, x + i, y, 1, 3, WOOD[2])
        im.putpixel((x + i, y), rgb(TURF[3][3] if season == 3 else WOOD[3]))
        im.putpixel((x + i, y + 2), rgb(WOOD[0]))
    # the dark under it
    for yy in range(floor - 17, floor):
        for xx in range(x + 3, x + w - 4):
            im.putpixel((xx, yy), (22, 17, 24, 150))


def lantern(im, x, lit):
    floor = H - 1
    rect(im, x, floor - 21, 2, 21, WOOD[1])
    rect(im, x, floor - 21, 1, 21, WOOD[3])
    rect(im, x - 4, floor - 21, 6, 1, WOOD[2])
    rect(im, x - 5, floor - 20, 1, 2, "#8c8f99")
    rect(im, x - 7, floor - 18, 5, 6, "#3a3f4d")
    rect(im, x - 6, floor - 17, 3, 4, "#ffd66b" if lit else "#a98644")
    if lit:
        im.putpixel((x - 5, floor - 16), rgb("#fff6c8"))


def trade(im, season, who, lit):
    floor = H - 1

    def put(piece, x, lift=0):
        im.alpha_composite(piece, (x, floor - piece.height + 1 - lift))

    if who == 0:  # the ballista under the roof, its bolts beside it
        put(cut(season, 269, 192, 30, 24), 0)
        for i in range(3):
            put(cut(season, 459, 224, 16, 7).rotate(90, expand=True), 58 + i * 4 - 28)
    elif who == 1:  # a clay oven with fire in its mouth, loaves on the board
        tones = ["#5b3b30", "#8a5a44", "#b07a58", "#cf9d73"]
        for y in range(16):
            half = [4, 6, 7, 8, 9, 9, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10][y]
            rect(im, 11 - half, floor - 15 + y, half * 2, 1, tones[2])
            rect(im, 11 - half, floor - 15 + y, 2, 1, tones[3])
            rect(im, 11 + half - 3, floor - 15 + y, 3, 1, tones[1])
        rect(im, 6, floor - 8, 10, 8, "#241419")
        rect(im, 7, floor - 5, 8, 5, "#b3401f")
        rect(im, 8, floor - 4, 6, 4, "#f28a2e")
        rect(im, 10, floor - 3, 2, 3, "#ffe08a")
        loaf = cut(season, 0, 241, 9, 6)
        rect(im, 23, floor - 9, 13, 2, WOOD[3])
        rect(im, 24, floor - 7, 1, 7, WOOD[1])
        rect(im, 34, floor - 7, 1, 7, WOOD[1])
        im.alpha_composite(loaf, (23, floor - 14))
        im.alpha_composite(loaf, (28, floor - 15))
    elif who == 2:  # the horn on its post, a red pennant over it
        put(cut(season, 169, 192, 18, 26), 3)
        rect(im, 22, floor - 36, 2, 36, WOOD[1])
        rect(im, 22, floor - 36, 1, 36, WOOD[3])
        for i in range(12):
            rect(im, 24 + i, floor - 35 + i // 3, 1, 8 - (i * 2) // 3, "#a62f35" if i % 4 else "#cf4a45")
    else:  # hay in a trough, a horseshoe on the wall
        for y in range(9):
            for x in range(3 + (8 - y) // 2, 23 - (8 - y) // 2):
                im.putpixel((x, floor - 14 + y), rgb(["#8c6a22", "#bb9331", "#dfbd55", "#f1dc86"][(x * 7 + y * 5) % 4]))
        rect(im, 1, floor - 6, 24, 5, WOOD[2])
        rect(im, 1, floor - 6, 24, 1, WOOD[3])
        rect(im, 3, floor - 1, 2, 1, WOOD[0])
        rect(im, 21, floor - 1, 2, 1, WOOD[0])
        for x, y in [(0, 0), (0, 1), (0, 2), (1, 3), (2, 4), (3, 4), (4, 3), (5, 2), (5, 1), (5, 0)]:
            im.putpixel((27 + x, floor - 19 + y), rgb("#7f8898"))
            im.putpixel((26 + x, floor - 19 + y), rgb("#e3e8f0"))


sheet = Image.new("RGBA", (8 * (W + 2), 4 * (H + 2)))
for season in range(4):
    for who in range(4):
        for lit in range(2):
            im = Image.new("RGBA", (W, H))
            leanto(im, season, 2, 24)
            im.alpha_composite(cabin(season, lit), (18, H - 44))
            grass(im, season, 34, 80, 4)
            lantern(im, 87, lit)
            trade(im, season, who, lit)
            sheet.paste(im, ((who * 2 + lit) * (W + 2), season * (H + 2)))
sheet.save(SIX / "huts.png", optimize=True)
print(sheet.size)
