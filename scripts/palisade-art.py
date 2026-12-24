"""The first wall of the camp: sharpened stakes in a bank of earth, tied together, with a plank to stand on behind them.

Paints the first tile (level 1, the classic look) of assets/camp/ramparts.png. The outer face looks west, the deck is 30 pixels up,
like the sizes in components/camp/Rampart.tsx. Run from the root of the project: python scripts/palisade-art.py
"""
from PIL import Image

SHEET, W, H = "assets/camp/ramparts.png", 96, 108
DARK = (40, 24, 40, 255)
WOOD = [(74, 47, 32, 255), (112, 72, 45, 255), (150, 98, 60, 255), (190, 130, 82, 255), (226, 178, 120, 255)]
EARTH = [(62, 40, 34, 255), (92, 60, 44, 255), (124, 84, 56, 255), (152, 108, 70, 255)]
GRASS = [(66, 98, 48, 255), (104, 142, 62, 255), (150, 184, 84, 255)]
ROPE = [(150, 120, 74, 255), (208, 178, 118, 255)]


def main():
    sheet = Image.open(SHEET).convert("RGBA")
    tile = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = tile.load()

    def put(x, up, color):
        if 0 <= x < W and 0 <= up < H:
            px[x, H - 1 - up] = color

    def block(x0, x1, lo, hi, shades):
        for x in range(x0, x1 + 1):
            for up in range(lo, hi + 1):
                edge = x in (x0, x1) or up in (lo, hi)
                put(x, up, DARK if edge else shades[0] if up == lo + 1 else shades[2] if up == hi - 1 else shades[1])

    # behind: two posts, the plank the archers stand on and a ladder of three rungs
    for x in (17, 37):
        block(x, x + 4, 4, 28, WOOD[:3])
    block(10, 43, 27, 31, WOOD[1:4])
    for step, (x, up) in enumerate(((42, 20), (44, 13), (46, 6))):
        block(x - 3, x + 4, up, up + 3, WOOD[1:4])
    # the stakes: each its own height, sharpened, with light on the west side
    for x, high, wide in ((3, 27, 5), (8, 34, 6), (14, 30, 5), (19, 37, 6), (25, 32, 5), (30, 36, 6), (36, 29, 5)):
        for i in range(wide):
            tip = abs(i - (wide - 1) / 2)
            top = high - int(round(tip * 2.2))
            for up in range(3, top + 1):
                shade = WOOD[3] if i == 1 else WOOD[2] if i < wide / 2 else WOOD[1]
                if up > high - 7:
                    shade = WOOD[4] if i <= wide / 2 else WOOD[3]
                if (up * 5 + x * 3 + i) % 23 == 0 and up < high - 8:
                    shade = WOOD[0]
                if i in (0, wide - 1) or up >= top:
                    shade = DARK
                put(x + i, up, shade)
    # tied with rope in two places
    for lo in (13, 22):
        for x in range(3, 41):
            put(x, lo, DARK)
            put(x, lo + 1, ROPE[1] if x % 6 not in (0, 1) else ROPE[0])
            put(x, lo + 2, ROPE[0] if x % 6 not in (0, 1) else DARK)
    # the bank they stand in
    for x in range(0, 50):
        u = (x - 22) / 28
        top = int(round(9 * max(0, 1 - u * u) ** .7 + (x * 7 % 3 == 0)))
        for up in range(0, top + 1):
            tone = EARTH[3] if up >= top - 1 else EARTH[2] if up > top * .55 else EARTH[1]
            if (x * 5 + up * 11) % 17 == 0:
                tone = EARTH[0]
            put(x, up, tone)
        if top > 0:
            put(x, top, GRASS[1] if x % 3 else GRASS[2])
            if x % 4 == 1:
                put(x, top + 1, GRASS[1])
            if x % 7 == 3:
                put(x, top - 1, GRASS[0])
    for x, up in ((12, 3), (27, 5), (38, 2)):
        for dx, dy, tone in ((0, 0, (120, 112, 108, 255)), (1, 0, (120, 112, 108, 255)), (2, 0, (84, 78, 80, 255)), (0, 1, (166, 158, 150, 255)), (1, 1, (166, 158, 150, 255))):
            put(x + dx, up + dy, tone)
    sheet.paste(tile, (0, 0))
    sheet.save(SHEET, optimize=True)


main()
