# The coat of arms of the realm. Run it again whenever the sheet of symbols or any picture named in CLOTH is redrawn.
#   python scripts/crest-art.py            reads assets/camp/crest-symbols.png (its first row, 16 cells of 16x16) and the art of the camp
#   python scripts/crest-art.py --marks    first writes the hand-set symbols below into that sheet
# Out come:
#   constants/CrestSymbols.ts    the symbols as rows of pixels: 28x28 as drawn for a great cloth, 16x16 for the editor, 11x11 for a banner, 7x7 for a pennon or a shield
#   assets/camp/crest-cloth.png  what is cloth in each picture: red is the fold's light (100 = the plain colour), green and blue
#   constants/CrestCloth.ts      the place on the field, 0..255 across and down; and where each picture's piece lies on it
import colorsys, sys
import grid_art, grid_pass
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CAMP = ROOT / "assets/camp"
SHEET = CAMP / "crest-symbols.png"
NAMES = ["tower", "sword", "swords", "axe", "bow", "crown", "stag", "wolf", "griffin", "horse", "boar", "raven", "tree", "leaf", "sun", "moon"]

# Set by hand, pixel by pixel, after the drawings the user approved (scripts/art/siege/grid/crest-28.png), at the three sizes the
# arms are seen at: 16 on the page of the editor, 11 on the banner of the camp, 7 on a pennon or a shield.
BIG = {
"tower": """
...##..##..##...
...##..##..##...
...##########...
...##########...
....########....
....########....
....###..###....
....###..###....
....########....
....########....
....########....
....###..###....
...####..####...
...####..####...
...####..####...
...####..####...""",
"sword": """
.......##.......
......####......
......#.##......
......#.##......
......#.##......
......#.##......
......#.##......
......#.##......
......#.##......
......####......
..#..######..#..
..############..
.......##.......
.......##.......
......####......
.......##.......""",
"swords": """
##............##
###..........###
.###........###.
..###......###..
...###....###...
....###..###....
.....######.....
......####......
......####......
..#..######..#..
..##.##..##.##..
...###....###...
...####..####...
..###.#..#.###..
###..........###
##............##""",
"axe": """
....##....##....
...###....##....
..####....##....
.#####..####....
.##############.
################
################
.##############.
.#####..####....
..####....##....
...###....##....
....##....##....
..........##....
..........##....
..........##....
..........##....""",
"bow": """
.....####.......
.....#..###.....
....#.....##....
....#......##...
...#........##..
...#.........##.
..#..........##.
################
################
..#..........##.
...#.........##.
...#........##..
....#......##...
....#.....##....
.....#..###.....
.....####.......""",
"crown": """
................
.......##.......
......####......
.......##.......
#.....####.....#
##.#..####..#.##
##.##.####.##.##
.##.########.##.
.##############.
.######..######.
..#####..#####..
..############..
................
.##############.
.##############.
................""",
"stag": """
..#..........#..
.#.#...#..#.#.#.
.#.#..#....#.#.#
..##.##....##.#.
...###......###.
....##.#..#.##..
.##..######..##.
..####.##.####..
....########....
.....######.....
.....######.....
......####......
.....##..##.....
.....######.....
......####......
.......##.......""",
"wolf": """
.......#...##...
......##..###...
......##.###....
....########....
...##.########..
.#############..
###############.
####.###########
##.############.
...#############
..#############.
..####..#######.
.......#########
.......########.
......#########.
........####.#..""",
"griffin": """
.......##....##.
......###..####.
..#.#####.#####.
...#####.######.
.....###.#####..
##..########....
.###########..##
...##########..#
.############..#
##..#########.##
.#...##########.
.....###.#####..
....##....####..
....#......##...
...##.....###...
...........##...""",
"horse": """
.....##.........
....####........
...######.......
..########......
..##.######.....
......#####.....
..#########.....
.############...
##..##########..
#...###########.
#..##.########.#
..##....######.#
..#......####..#
........##.##.##
.......##...#...
......##...##...""",
"boar": """
................
................
.....#.#.#......
....########....
...###########..
..#############.
.##############.
###.############
################
#.#############.
.#.###########..
....####..####..
....##.#...##.#.
....#..#...#..#.
...##.##..##.##.
................""",
"raven": """
...####.........
..######........
###.####........
.########.......
...#######......
...#.######.....
...##.######....
...###.######...
....###.######..
.....###.#####..
......########..
.......########.
.......#.#..###.
......##.##..###
.....##.##....##
................""",
"tree": """
......####......
...##########...
..####.#######..
.######.##.####.
.#############..
##############..
###.###.########
.###.######.####
..####.##.#####.
.####.###.####..
..##...##...#...
.......##.......
.......##.......
......####......
.....######.....
....##.##.##....""",
"leaf": """
..........###.#.
........########
.......#####.##.
....##.####.###.
....######.####.
.....####.######
.##.####.#######
.######.####.#..
..####.#######..
.####.#########.
.###.######.....
..#.########....
.#.#######......
.#..###.##......
#...............
................""",
"sun": """
.......##.......
.......##.......
..##........##..
..##.######.##..
....########....
...##########...
...##########...
##.##########.##
##.##########.##
...##########...
...##########...
....########....
..##.######.##..
..##........##..
.......##.......
.......##.......""",
"moon": """
.....#####......
...#######......
..######........
.#####..........
.####...........
#####...........
#####...........
#####...........
#####...........
#####...........
######........##
.######......##.
.##############.
..############..
...##########...
.....######.....""",
}
MID = {
"tower": "#..##..##.#/##.###.####/###########/.#########./..###.###../..###.###../..#######../..#######../..###.###../.####.####./.####.####.",
"sword": ".....#...../....###..../....###..../....###..../....###..../....###..../....###..../.#..###..#./.#########./.....#...../....###....",
"swords": "##.......##/###.....###/.###...###./..###.###../...#####.../....###..../.#.#####.#./.####.####./..##...##../.####.####./##..#.#..##",
"axe": "..##..##.../.###..##.../####.###.../##########./###########/##########./####.###.../.###..##.../..##..##.../......##.../......##...",
"bow": "...###...../...#.###.../..#....##../..#.....##./.#.......##/###########/.#.......##/..#.....##./..#....##../...#.###.../...###.....",
"crown": ".........../.....#...../....###..../#...###...#/##.#####.##/###########/.#########./.#########./.........../.#########./.#########.",
"stag": "#.#.....#.#/#.#.....#.#/.###...###./..##...##../#..#####..#/.####.####./...#####.../...#####.../....###..../....###..../.....#.....",
"wolf": ".....#..#../....##.##../...######../.####.####./##########./###########/#..########/..########./....######./....#######/.....#####.",
"griffin": "....##...##/..####.####/.###.#####./...##.###../#.#######.#/.########.#/..#######.#/##.#######./.#.##.###../...#...##../..##..##...",
"horse": "...##....../..####...../.######..../.#..####.../.#######.../#..#######./..########./.##.######./.#...####.#/....##.##.#/...##..##..",
"boar": "...#.#.#.../..#######../.#########./.##########/#.#########/###########/#.########./.#.######../...##..##../...#...#.../..##..##...",
"raven": ".###......./#.###....../#####....../..#####..../..######.../..#######../...#######./....######./.....#..###/....##...##/...#.#.....",
"tree": "...#####.../.####.###../.########../####.######/###########/.###.#####./..##.#.##../.....#...../.....#...../....###..../...#.#.#...",
"leaf": ".......###./.....####../..#.###.##./..####.####/...##.#####/.###.####../.##.#######/.#.#####.../..####...../.#..#....../#..........",
"sun": ".....#...../.#...#...#./..#.....#../....###..../...#####.../##.#####.##/...#####.../....###..../..#.....#../.#...#...#./.....#.....",
"moon": "...####..../..###....../.###......./###......../###......../###......../####.....#./.####...##./.#########./..#######../....###....",
}
SMALL = {
"tower": "#.#.#.#/#######/.#####./.##.##./.#####./.##.##./###.###",
"sword": "...#.../...#.../...#.../...#.../.#####./...#.../...#...",
"swords": "#.....#/##...##/.##.##./..###../.##.##./##...##/#.#.#.#",
"axe": "..##.../.####../.#####./.####../..##.../..#..../..#....",
"bow": ".##..../.#.##../.#..##./#######/.#..##./.#.##../.##....",
"crown": "......./#..#..#/#.###.#/#######/#######/......./#######",
"stag": "#.#.#.#/##...##/.##.##./#.###.#/..###../..###../...#...",
"wolf": "...#.#./..####./.######/###.###/.#####./..####./...####",
"griffin": "##..##./.##.###/..#####/.####../#.###.#/..#..##/.##.##.",
"horse": "...#.../..###../.#####./####.##/##.####/...###./..#####",
"boar": "......./.#####./#######/#######/.#####./.#...#./.#...#.",
"raven": ".##..../###..../.####../.#####./..#####/...#.##/..##...",
"tree": "..###../.#####./#######/#######/.##.##./...#.../..###..",
"leaf": "...#.../.##.##./.##.##./###.###/.##.##./..#.#../...#...",
"sun": "#..#..#/.#...#./..###../#.###.#/..###../.#...#./#..#..#",
"moon": "..###../.##..../##...../##...../##....#/.#####./..###..",
}

def write_sheet():
    out = Image.new("RGBA", (256, 16), (0, 0, 0, 0))
    for i, name in enumerate(NAMES):
        rows = BIG[name].strip().split("\n")
        assert len(rows) == 16 and all(len(r) == 16 for r in rows), (name, [len(r) for r in rows])
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c == "#": out.putpixel((i * 16 + x, y), (255, 255, 255, 255))
    out.save(SHEET)

def write_symbols():
    sheet = Image.open(SHEET).convert("RGBA")
    assert sheet.size == (256, 16), "sixteen cells of 16x16 in one row"
    big = [[int("".join("1" if sheet.getpixel((i * 16 + x, y))[3] > 127 else "0" for x in range(16)), 2) for y in range(16)] for i in range(16)]
    small = [[int(r.replace("#", "1").replace(".", "0"), 2) for r in SMALL[n].split("/")] for n in NAMES]
    mid = [[int(r.replace("#", "1").replace(".", "0"), 2) for r in MID[n].split("/")] for n in NAMES]
    drawn = np.array(Image.open(grid_art.GRID / "crest-28.png").convert("RGBA"))[:, :, 3] > 127; n = drawn.shape[0]
    great = [[int("".join("1" if v else "0" for v in drawn[y, i * n:(i + 1) * n]), 2) for y in range(n)] for i in range(16)]
    assert all(len(m) == 11 for m in mid) and all(len(r) == 11 for n in NAMES for r in MID[n].split("/"))
    assert all(len(r) == 7 for n in NAMES for r in SMALL[n].split("/")) and all(len(s) == 7 for s in small)
    line = lambda sets: "".join(f"\t[{', '.join(map(str, s))}], // {n}\n" for n, s in zip(NAMES, sets))
    (ROOT / "constants/CrestSymbols.ts").write_text(
        "// Made by scripts/crest-art.py from assets/camp/crest-symbols.png. Each number is a row of pixels, the leftmost in its highest bit.\n"
        f"/** 16 x 16 */\nexport const SYMBOLS_16: readonly (readonly number[])[] = [\n{line(big)}];\n"
        f"/** the drawings themselves, {n} x {n} */\nexport const SYMBOLS_{n}: readonly (readonly number[])[] = [\n{line(great)}];\n"
        f"/** 11 x 11, set by hand */\nexport const SYMBOLS_11: readonly (readonly number[])[] = [\n{line(mid)}];\n"
        f"/** 7 x 7, set by hand: a big one cannot be made this small */\nexport const SYMBOLS_7: readonly (readonly number[])[] = [\n{line(small)}];\n", encoding="utf8", newline="\n")

# ---- cloth ----
def hsl(p): 
    h, l, s = colorsys.rgb_to_hls(p[0] / 255, p[1] / 255, p[2] / 255)
    return h * 360, s, l
lum = lambda p: p[0] * .3 + p[1] * .55 + p[2] * .15
near = lambda h, to, by: abs((h - to + 180) % 360 - 180) <= by

place_ = {}  # level of a banner drawn one to one -> how far its cloth sinks, and the rows of the piece its sign lies in
pieces = []  # (name, x, y, w, h, {(x, y): (shade, u, v)}, pair)
def add(name, im, cloth, charge=(), pair=None, box=None, place=None, plain=0):
    """`cloth`: pixels with folds of their own; `charge`: what was painted or sewn on it, which takes the folds of its neighbours.
    `place`: where each pixel hangs on the still cloth, 0..1 across and down: the sign is then laid into the folds and waves with them."""
    cloth = {q for q in cloth}
    if not cloth: raise SystemExit(name + ": no cloth found")
    tones = sorted(lum(im.getpixel(q)) for q in cloth)
    whole = tones[len(tones) * 6 // 10]
    shade = {q: lum(im.getpixel(q)) / whole for q in cloth}
    if pair:  # two cloths side by side: each has its own plain tone
        for side in (0, 1):
            of = [q for q in cloth if pair(q) == side]
            if of:
                mid = sorted(lum(im.getpixel(q)) for q in of)[len(of) * 6 // 10]
                for q in of: shade[q] = lum(im.getpixel(q)) / mid
    left = set(charge) - cloth
    while left:
        done = {}
        for (x, y) in left:
            by = [shade[q] for q in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1), (x - 1, y - 1), (x + 1, y - 1)) if q in shade]
            if by: done[(x, y)] = sum(by) / len(by)
        if not done: break
        shade.update(done); left -= set(done)
    xs, ys = [q[0] for q in shade], [q[1] for q in shade]
    x0, y0 = min(xs), min(ys); w, h = max(xs) - x0 + 1, max(ys) - y0 + 1
    if place: x0, y0, w, h = box  # the still cloth and the rows it may sink by, the same for every frame
    fx, fy, fw, fh = box or (x0, y0, w, h)
    cell = {}
    for (x, y), s in shade.items():
        u = (64 if pair((x, y)) == 0 else 192) if pair else round(max(0, min(1, (x - fx + .5) / fw)) * 255)
        if place: u, v = place[(x, y)]; cell[(x - x0, y - y0)] = (max(1, min(255, round(s * 100))), round(u * 255), round(v * 255)); continue
        cell[(x - x0, y - y0)] = (max(1, min(255, round(s * 100))), u, round(max(0, min(1, (y - fy + .5) / fh)) * 255))
    pieces.append((name, x0, y0, w, h, cell, plain or 1 if plain or pair else 3 if place and name.endswith(f"-{grid_art.PENNANT}") else 2 if place else 0))

LOOKS = {"classic": 212, "ember": 0, "jade": 145, "bone": 212, "royal": 290, "crystal": 180}
# the cloth itself below its bar, by level: left, top, right, bottom; and how far in the hem and the trimmings reach
BODY = {1: (20, 59, 41, 89, 0), 2: (17, 52, 43, 88, 0), 3: (16, 41, 44, 93, 2), 4: (14, 36, 46, 92, 4), 5: (11, 29, 49, 90, 5), 6: (11, 25, 49, 90, 6)}

def waving(name, look, level):
    """A banner drawn one to one (scripts/grid_art.py): plain cloth, and each frame knows which pixel of it hangs where."""
    plain, cloth = grid_art.banner(look, level)
    x0, y0, x1, y1 = grid_art.field(cloth); w, h = x1 - x0, y1 - y0
    at = plain.copy()  # the same wave, of places instead of colours
    for y in range(h):
        for x in range(w): at[y0 + y, x0 + x, :3] = (x, y, 0)
    top, end = grid_art.body(cloth); place_[str(level)] = (grid_art.SINK, top - y0, end - top)
    folds = grid_art.ripples(plain, cloth)
    for f, (q, where) in enumerate(zip(folds, grid_art.ripples(at, cloth, lee=1))):
        im = Image.fromarray(np.concatenate(folds, 1)); left = f * q.shape[1]
        moved = grid_art.ripples(np.where(cloth[..., None], np.uint8(255), np.uint8(0)).repeat(4, 2), cloth, lee=1)[f][..., 0] > 0
        body = {(left + int(x), int(y)) for y, x in zip(*np.where(moved))}
        add(name, im, body, box=(left + int(x0), int(y0), int(w), int(h) + grid_art.SINK), place={(left + int(x), int(y)): ((where[y, x, 0] + .5) / w, (where[y, x, 1] + .5) / h) for y, x in zip(*np.where(moved))})

def flags():
    for look, hue in LOOKS.items():
        for level, (l, t, r, b, hem) in BODY.items():
            name = f"flag-{look}-{level}"
            if grid_art.there(f"banner-{level}"): waving(name, look, level); continue
            im = Image.open(CAMP / (name + ".png")).convert("RGBA")
            cloth, charge = set(), set()
            for y in range(t - (7 if level > 1 else 0), b):  # the loops it hangs on are of the same cloth
                row = [x for x in range(l, r) if im.getpixel((x, y))[3] > 200]
                if not row: continue
                for x in row:
                    p = im.getpixel((x, y)); h, s, li = hsl(p)
                    if li < .13: continue
                    wood = level == 1 and look == "classic" and s > .45
                    own = (near(h, 40, 22) and not wood) if (look, level) == ("classic", 1) else near(h, 70 if (look, level) == ("jade", 1) else hue, 34 if level > 1 else 60) and s > (.12 if level > 1 or look != "crystal" else .02) and li < (.72 if look != "crystal" else .66)
                    inside = row[0] + hem + 1 < x < row[-1] - hem - 1 and t + hem < y < b - 12
                    if own: cloth.add((x, y))
                    elif inside and li > .16: charge.add((x, y))
            tones = sorted(lum(im.getpixel(q)) for q in cloth)
            plain = tones[len(tones) * 6 // 10]
            # a charge or a braid of nearly the cloth's own colour is told by its light: no fold is that bright
            for q in [q for q in cloth if lum(im.getpixel(q)) > plain * (1.26 if level > 1 else 1.5)]:
                cloth.discard(q)
                if l + hem + 2 < q[0] < r - hem - 2 and t + hem + (4 if level > 3 else 2) < q[1] < b - 14: charge.add(q)
            add(name, im, cloth, charge)

def pennants():
    for look in LOOKS:
        im = Image.open(CAMP / f"flag-{look}-0.png").convert("RGBA")
        red = {(x, y) for x in range(17, im.width) for y in range(0, 40) if im.getpixel((x, y))[3] > 200 and hsl(im.getpixel((x, y)))[2] > .13}
        add(f"flag-{look}-0", im, red)
    im = Image.open(CAMP / "keep-5.png").convert("RGBA")
    red = {(x, y) for x in range(im.width) for y in range(0, 14) if im.getpixel((x, y))[3] > 200 and near(hsl(im.getpixel((x, y)))[0], 350, 30) and hsl(im.getpixel((x, y)))[1] > .2 and hsl(im.getpixel((x, y)))[2] > .13}
    for side in (0, 1): add("keep-5", im, {q for q in red if (q[0] > im.width // 2) == bool(side)})

def spots():
    im = Image.open(grid_pass.SIX / "spots.png").convert("RGBA")
    sheet = grid_pass.spots()[0]
    new = Image.fromarray(sheet.px)
    for row in range(4):
        dy = row * 249
        # the painted shield of a squad: all of it inside its steel rim
        body = set()
        for y in range(1, 13):
            at = [x for x in range(488, 498) if im.getpixel((x, 192 + dy + y))[3] > 128]
            body |= {(x, 192 + dy + y) for x in at[1:-1]}
        gold = {q for q in body if near(hsl(im.getpixel(q))[0], 36, 25) and hsl(im.getpixel(q))[1] > .12}
        add("spots", new, sheet.lift(body - gold), sheet.lift(gold))
        # the banner on the border, four frames: the wind goes along the cloth
        for f in range(4):
            x0, y0 = 77 + f * 36, 110 + dy
            cloth, charge = set(), set()
            for y in range(6, 19):
                for x in range(2, 24):
                    p = im.getpixel((x0 + x, y0 + y))
                    if p[3] < 128: continue
                    h, s, li = hsl(p)
                    if near(h, 320, 42) and s > .1 and li > .13 and not (x < 4 and s < .13): cloth.add((x0 + x, y0 + y))
                    elif 5 < x < 13 and near(h, 36, 24): charge.add((x0 + x, y0 + y))
            # what is closed in by cloth is cloth too, whatever its colour: a seam, a stitch, a deep fold
            for _ in range(3):
                whole = cloth | charge
                charge |= {(x, y) for y in range(y0 + 6, y0 + 19) for x in range(x0 + 4, x0 + 22) if (x, y) not in whole and im.getpixel((x, y))[3] > 128
                    and sum(q in whole for q in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))) >= 3}
            flat = sheet.lift((x0 + x, y0 + y) for x in range(4, 15) for y in range(7, 17))  # the arms are on the flat part by the pole
            xs, ys = [q[0] for q in flat], [q[1] for q in flat]
            add("spots", new, sheet.lift(cloth), sheet.lift(charge), box=(min(xs), min(ys), max(xs) - min(xs) + 1, max(ys) - min(ys) + 1))

def shields():
    """The soldiers, drawn one to one (scripts/grid_folk.py). A knight has the arms on the blue field of his kite shield: it is four
    pixels wide, so the sign is a dab of its colour there. A squire wears the two colours on his tabard."""
    SIDE = 32
    def blue(p, least): return p[3] > 128 and p[2] - p[0] >= least and p[2] >= p[1] and lum(p) >= 26
    def largest(on):
        left, best = set(on), set()
        while left:
            stack = [left.pop()]; piece = set(stack)
            while stack:
                x, y = stack.pop()
                for q in ((x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                    if q in left: left.discard(q); piece.add(q); stack.append(q)
            if len(piece) > len(best): best = piece
        return best
    for name in ("knight-walk", "knight-attack", "rest-knight"):
        im = Image.open(CAMP / "grid" / f"{name}.png").convert("RGBA")
        for f in range(im.width // SIDE):
            face = largest((x, y) for x in range(f * SIDE + 17, f * SIDE + 25) for y in range(12, 26) if blue(im.getpixel((x, y)), 24))
            add("grid/" + name, im, face, plain=4)
    for name in ("squire-walk", "squire", "rest-squire"):
        im = Image.open(CAMP / "grid" / f"{name}.png").convert("RGBA")
        coats = [{(x, y) for x in range(f * SIDE + 7, f * SIDE + 22) for y in range(12, 28) if blue(im.getpixel((x, y)), 20)} for f in range(im.width // SIDE)]
        # he stands in the middle of every frame: the two halves of his coat never change places
        within = sorted(x % SIDE for coat in coats for x, _ in coat); mid = within[len(within) // 2]
        for f, coat in enumerate(coats): add("grid/" + name, im, coat, box=(f * SIDE + mid - 5, min(y for _, y in coat), 11, 14), plain=3)

def ship():
    # the original is saved twice as large as it is painted: `half` leads to the pixels grid_pass knows
    im = Image.open(grid_pass.SIX / "campaign-ship.png").convert("RGBA")
    sheet = grid_pass.campaign("ship")
    new = Image.fromarray(sheet.px)
    half = lambda q: (q[0] // 2, q[1] // 2)
    def lift(cloth, side):
        sides = {half(q): side(q) for q in cloth}
        up = sheet.lift(sides)
        return up, lambda q: sides[tuple(int(v) for v in sheet.src[q[1], q[0]])]
    at = lambda x, y: im.getpixel((x, y))
    red = lambda p: near(hsl(p)[0], 0, 16) and hsl(p)[1] > .45
    white = lambda p: hsl(p)[2] > .6 and near(hsl(p)[0], 35, 25) and hsl(p)[1] < .75
    # the sail, furled on its yard, and the rag of the wreck: its stripes are the two colours of the field
    for box in ((1296, 37, 1410, 58), (184, 103, 232, 152)):
        l, t, r, b = box
        cloth = {(x, y) for x in range(l, r) for y in range(t, b) if at(x, y)[3] > 200 and (red(at(x, y)) or white(at(x, y)) or (l == 1296 and near(hsl(at(x, y))[0], 20, 30) and hsl(at(x, y))[1] < .35 and hsl(at(x, y))[2] > .4)) and hsl(at(x, y))[2] > .2}
        up, pair = lift(cloth, lambda q: 0 if hsl(at(*q))[1] > .5 and near(hsl(at(*q))[0], 0, 16) else 1)
        add("campaign-ship", new, up, pair=pair)
    pennant = {(x, y) for x in range(1358, 1406) for y in range(3, 21) if at(x, y)[3] > 200 and hsl(at(x, y))[2] > .2 and near(hsl(at(x, y))[0], 15, 32) and hsl(at(x, y))[1] > .6}
    up, pair = lift(pennant, lambda q: 1 if near(hsl(at(*q))[0], 42, 12) else 0)
    add("campaign-ship", new, up, pair=pair)

def sails():
    """The ship's own sail (scripts/grid_art.py): dark stripes take the first colour of the field and light ones the second; the whole
    sail bears the sign. What is rolled up is plain canvas."""
    im = Image.open(CAMP / "ship-sail.png").convert("RGBA"); frames, marks = grid_art.sail_frames(); W = frames[0].shape[1]
    for f, mark in enumerate(marks):
        side = {(f * W + int(x), int(y)): int(mark[y, x, 0]) - 1 for y, x in zip(*mark[..., 3].nonzero())}
        if side: add("ship-sail", im, set(side), pair=side.__getitem__, plain=5 if f > 2 else 0)

def write_cloth():
    W, x, y, high = 512, 0, 0, 0
    spots_, place = {}, []
    for (name, sx, sy, w, h, cell, pair) in sorted(pieces, key=lambda p: -p[4]):
        if x + w > W: x, y, high = 0, y + high, 0
        place.append((name, sx, sy, w, h, x, y, pair, cell)); x += w; high = max(high, h)
    atlas = Image.new("RGBA", (W, y + high), (0, 0, 0, 0))
    for (name, sx, sy, w, h, ax, ay, pair, cell) in place:
        for (cx, cy), v in cell.items(): atlas.putpixel((ax + cx, ay + cy), (*v, 255))
        spots_.setdefault(name, []).append([sx, sy, w, h, ax, ay] + ([pair] if pair else []) + (list(place_[name.rsplit("-", 1)[1]]) if pair == 2 else []))
    atlas.save(CAMP / "crest-cloth.png", optimize=True)
    body = "".join(f'\t"{n}": [{", ".join("[" + ", ".join(map(str, s)) + "]" for s in sorted(spots_[n]))}],\n' for n in sorted(spots_))
    (ROOT / "constants/CrestCloth.ts").write_text(
        "// Made by scripts/crest-art.py: the cloth and the shields of each picture that bear the coat of arms.\n"
        "/** left, top, width, height in the picture; left, top on assets/camp/crest-cloth.png; 1: only the two colours of the field, side by side; 2: the sign is laid into the folds; 3: the field without a sign; 4: a dab of the colour of the sign; then by how many rows a column may sink, and the first row and the number of rows it lies in; 3: no sign, only the field */\n"
        "export type Cloth = readonly [number, number, number, number, number, number, number?, number?, number?, number?];\n"
        f"export const CREST_CLOTH: Readonly<Record<string, readonly Cloth[]>> = {{\n{body}}};\n", encoding="utf8", newline="\n")
    print(len(pieces), "pieces", atlas.size)

if __name__ == "__main__":
    if "--marks" in sys.argv: write_sheet()
    write_symbols()
    flags(); pennants(); spots(); shields(); ship(); sails()
    write_cloth()
