# Places and signs of the Siege, drawn from scratch: the mound a wall is raised on, the boulder under a tower, the spring by
# which a farm is built, the tall grass the hares live in, the mark on a tree, its stump, the post at the border, the shield,
# the banner and the sword, the house for hire, the hare. One pixel of art is one pixel of the scene (a sixth of a cell).
# The sheet has a row for each season: only the grass and the snow on things differ.   python scripts/spots-art.py
import math, random
from PIL import Image
OUT, TS = "assets/camp/spots.png", "constants/SpotArt.ts"
hexc = lambda h, a=255: (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), a)
ramp = lambda s: [hexc(c) for c in s.split()]
GRASS = dict(spring=ramp("#1f3d2a #2f6335 #4f8f3c #86bd4c #c3e27a"), summer=ramp("#1d3a26 #2b5c2e #43803a #72a744 #aed063"),
             autumn=ramp("#3a2a1c #6a4a22 #96702c #c89a3c #ecca6a"), winter=ramp("#3f536e #7f99b4 #b4cbdf #e0edf7 #ffffff"))
EARTH = ramp("#22151a #3c2621 #5a3a2a #7a5236 #a07448 #c39a66")
STONE = ramp("#1d1f2b #343a49 #525c6c #76828f #9eabb2 #c9d3d3")
SOOT = ramp("#1d1f2b #2f3340 #474c58 #636a70 #7f8684 #9fa59c")
WOOD = ramp("#24141a #43281f #6b4128 #925f35 #ba8548 #dcb06c")
WATER = ramp("#174a63 #2b7f9e #5cb9cf #a6e6ee #ffffff")
GOLD = ramp("#4a2413 #a3611c #e2a02a #ffd45a #fff3b0")
CLOTH = ramp("#26133a #45236a #6b3a9c #935bc8 #c59af0")
RED = ramp("#3a1020 #6f1c2c #a8323a #d95a4c #f6967a")
IRON = ramp("#1c2030 #39425a #66738e #9aa9bf #dbe6ee")
B4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

class Pic:
    def __init__(s, w, h): s.w, s.h, s.im = w, h, Image.new("RGBA", (w, h)); s.p = s.im.load()
    def put(s, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < s.w and 0 <= y < s.h: s.p[x, y] = c
    def on(s, x, y): return 0 <= x < s.w and 0 <= y < s.h and s.p[x, y][3] > 0
    def tone(s, x, y, r, v, lo=1, dither=.5):
        v = lo + max(0, min(1, v)) * (len(r) - 1 - lo); i = int(v)
        if v - i > .5 + (B4[int(y) % 4][int(x) % 4] / 15 - .5) * dither: i += 1
        s.put(x, y, r[min(len(r) - 1, i)])
    def rect(s, x, y, w, h, c):
        for j in range(h):
            for i in range(w): s.put(x + i, y + j, c)
    def rows(s, x, y, text, table):
        for j, row in enumerate(text.strip("\n").split("\n")):
            for i, ch in enumerate(row):
                if ch in table: s.put(x + i, y + j, table[ch])
    def outline(s, c, below=False):
        src = s.im.copy().load()
        for y in range(s.h):
            for x in range(s.w):
                if src[x, y][3]: continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if dy == -1 and not below and y == s.h - 1: continue
                    if 0 <= x + dx < s.w and 0 <= y + dy < s.h and src[x + dx, y + dy][3]: s.p[x, y] = c; break

def blade(pic, x, y, h, lean, g, light):
    # one leaf of grass, a pixel wide, bent more toward its tip
    for i in range(h):
        t = i / max(1, h - 1)
        pic.put(round(x + lean * t * t), y - i, g[min(4, 1 + int(t * 2.4 + light))])

def mound(season):
    rnd = random.Random(5); g = GRASS[season]; p = Pic(44, 15); base = 14
    for x in range(1, 43):
        u = (x - 21.5) / 21
        top = 11.2 * max(0, 1 - abs(u) ** 2.1) ** .8 + .7 * math.sin(x * .9)
        for y in range(int(round(top))):
            v = .3 + .5 * (y / 11) - .28 * u
            p.tone(x, base - y, EARTH, v + (rnd.random() - .5) * .22)
        # a thin cap of turf, worn through on the crown where the stakes will go
        if abs(u) > .3 or season == "winter":
            for k in range(2): p.put(x, base - int(round(top)) + k, g[3 - k])
    for x, y, w in ((8, 11, 3), (14, 8, 2), (28, 9, 3), (34, 12, 2), (21, 12, 2)):
        for i in range(w): p.put(x + i, y, STONE[4 if i < w - 1 else 3]); p.put(x + i, y + 1, STONE[2])
    p.outline(EARTH[0])
    # two pegs with a string: the line the wall will follow
    for x in (15, 28):
        for y in range(5): p.put(x, y, WOOD[4 if y else 5]); p.put(x + 1, y, WOOD[2])
    for i in range(16, 28): p.put(i, 2 + round(1.2 * math.sin((i - 16) / 12 * math.pi)), hexc("#e8dcb4"))
    for _ in range(9): blade(p, rnd.choice((2, 4, 6, 37, 39, 41, 33, 10)), base, rnd.randint(3, 6), rnd.choice((-2, 1, 2)), g, .4)
    return p

def boulder(season):
    rnd = random.Random(11); g = GRASS[season]; p = Pic(32, 25); base = 24
    lumps = ((14.5, 11.5, 11.2, 12.2), (22.5, 7.6, 8.2, 8.2), (6.8, 5.5, 6, 6))   # x, height of the middle, radii
    for y in range(25):
        for x in range(32):
            best = None
            for i, (cx, cy, rx, ry) in enumerate(lumps):
                dx, dy = (x - cx) / rx, (base - y - cy) / ry
                # facets: the distance is measured in a mixed norm, so the stone has flat faces and corners
                d = max(abs(dx) * .82 + abs(dy) * .5, abs(dy) * .95, abs(dx + dy) * .74)
                if d < 1 and (best is None or i < best[0]): best = (i, dx, dy, d)
            if not best: continue
            i, dx, dy, d = best
            v = .46 + .36 * dy - .4 * dx - (.16 if d > .9 else 0) - .06 * i
            v += .13 if (dx * .9 + dy) > .38 and dx < .2 else 0
            p.tone(x, y, STONE, v, dither=.35)
            # moss creeps over the top and down the shaded side
            if dy + .32 * math.sin(x * .8 + i) > (.58 if dx < .35 else .3): p.put(x, y, g[3 if dy > .8 and dx < .1 else 2 if dx < .4 else 1])
    for pts in (((16, 6), (15, 8), (16, 10), (14, 13), (15, 16)), ((23, 14), (22, 17), (24, 20)), ((9, 13), (10, 16))):
        for (a, b), (c, d) in zip(pts, pts[1:]):
            n = max(abs(c - a), abs(d - b))
            for k in range(n): p.put(a + (c - a) * k / n, b + (d - b) * k / n, STONE[1])
    p.outline(STONE[0])
    for _ in range(11): blade(p, rnd.randint(1, 30), base, rnd.randint(2, 5), rnd.choice((-1, 1, 2)), g, .5)
    return p

FRAMES = 6
def stream(season, f):
    # row 12 is the grass, row 30 the water of the river: a spring breaks out between stones and falls down the bank
    rnd = random.Random(3); g = GRASS[season]; p = Pic(34, 32)
    for cx, cy, rx, ry in ((7, 9.5, 6, 5.4), (26.5, 10, 6, 5), (11, 6.5, 4.4, 4.2), (22.5, 7, 4.2, 3.8), (16.8, 5.2, 4.8, 3.6), (4.5, 15, 3.6, 3), (29, 15.4, 3.6, 3),
                           (6.5, 20, 3.2, 2.6), (27.5, 21, 3.4, 2.8), (7.5, 26.5, 3.6, 3), (26.4, 27, 3.6, 3)):
        for y in range(32):
            for x in range(34):
                dx, dy = (x + .5 - cx) / rx, (y + .5 - cy) / ry
                if abs(dx) * .7 + abs(dy) * .7 < 1 and max(abs(dx), abs(dy)) < 1:
                    p.tone(x, y, STONE, .5 - .34 * dy - .3 * dx, dither=.3)
                    if dy < -.45 and y < 13: p.put(x, y, g[3 if dx < 0 else 2])
    p.outline(STONE[0])
    # the water: threads that run down, each at its own pace, white where it breaks on the ledges
    for y in range(6, 32):
        half = 2.4 + min(1, (y - 6) / 7) * 2.6 + (1.6 if y > 25 else 0) + .6 * math.sin(y * .8)
        for x in range(34):
            dx = x - 16.5
            if abs(dx) > half: continue
            run = (y - f * (12 / FRAMES) * (1 if x % 3 else .5) + (x * 7) % 11) % 12
            c = WATER[2] if run < 5 else WATER[1] if run < 9 else WATER[3]
            if abs(dx) > half - 1: c = WATER[1] if run < 6 else WATER[0]
            if y in (6, 13, 14, 21) and (x + f) % 3: c = WATER[4 if (x + y + f) % 2 else 3]
            p.put(x, y, c)
    for i in range(16):   # foam where it meets the river
        x = 8 + (i * 5 + f * 2) % 18; p.put(x, 30 + (i + f // 2) % 2, WATER[4 if (i + f) % 3 else 3])
    for i in range(3): p.put(12 + (i * 4 + f) % 10, 4 - (i + f) % 3 + 1, WATER[4])   # spray over the spring
    for _ in range(12): blade(p, rnd.choice((0, 1, 2, 3, 30, 31, 32, 33, 9, 24)), 13, rnd.randint(3, 7), rnd.choice((-2, -1, 1, 2)), g, .5)
    return p

def tuft(season, kind):
    rnd = random.Random(20 + kind); g = GRASS[season]; w = (30, 24)[kind]; p = Pic(w, 17); base = 16
    # a cushion of leaves first, then the tall blades over it
    for x in range(1, w - 1):
        u = (x - w / 2) / (w / 2 - 1); top = 7.5 * (1 - abs(u) ** 2.4) + 1.2 * math.sin(x * 1.3 + kind)
        for y in range(int(max(0, top))): p.tone(x, base - y, g, .08 + .5 * y / 8 - .16 * u + (rnd.random() - .5) * .2)
    for _ in range(26 - 6 * kind):
        x = rnd.gauss(w / 2, w / 5); u = (x - w / 2) / (w / 2)
        blade(p, x, base - 2, int(9 + 4 * (1 - abs(u)) + rnd.random() * 2), u * 5 + rnd.choice((-1, 0, 1)), g, .3 + rnd.random() * .9)
    p.outline(g[0])
    if season != "winter":
        for _ in range(4): x = rnd.randint(5, w - 6); p.put(x, rnd.randint(4, 9), hexc(("#fff1c8", "#f2b6d0")[kind]) if season != "autumn" else hexc("#fff0b4"))
    # the dark hollow the hares come out of
    for x in range(-3, 4):
        for y in range(4 - abs(x) // 2 - (abs(x) == 3)): p.put(w // 2 + x, base - y, hexc("#151a1c") if y < 3 - abs(x) // 2 else g[0])
    return p

def cross(season):
    p = Pic(11, 11); edge, ink = hexc("#ffe9a8"), hexc("#1a0f16")
    for i in range(9):
        for a, b in ((i, i), (i, 8 - i)):
            for dx in (0, 1): p.put(1 + a + dx - (a > 7), 1 + b, ink)
    p.outline(edge, True)
    return p

def stump(season):
    p = Pic(18, 10); g = GRASS[season]
    for y in range(3, 10):
        half = 5.4 + max(0, y - 7) * 1.1
        for x in range(18):
            dx = x - 8.5
            if abs(dx) <= half: p.tone(x, y, WOOD, .5 - .4 * dx / half + (.12 if (x * 3 + y) % 5 == 0 else 0), lo=1)
    for y in range(5):
        for x in range(18):
            r = math.hypot((x - 8.5) / 5.6, (y - 3) / 2.5)
            if r < 1: p.put(x, y, WOOD[5] if r < .3 else WOOD[4] if int(r * 5) % 2 else WOOD[5])
    if season == "winter":
        for x in range(4, 14): p.put(x, 1 + (x % 4 == 0), g[4]); p.put(x, 2, g[3])
    p.outline(WOOD[0])
    for x, l in ((1, -1), (3, 1), (14, 2), (16, 1)): blade(p, x, 9, 3 + x % 3, l, g, .5)
    return p

def post(season, f):
    # the border: a banner on a long pole, and a guide post with an arrow and a lantern; it points to the right
    p = Pic(46, 50); base = 49
    for y in range(3, 50): p.put(9, y, WOOD[4]); p.put(10, y, WOOD[2])
    p.rect(8, 0, 4, 3, GOLD[3]); p.put(8, 0, GOLD[4]); p.put(11, 2, GOLD[1])
    for x in range(20):
        u = x / 19; wave = 1.7 * u * math.sin(f / 4 * 2 * math.pi - x * .55)
        top = 5 + wave; tall = 15 - (0 if x < 14 else (x - 13) * 1.2 if True else 0)
        for y in range(16):
            # a swallow's tail
            if x > 13 and abs(y - 7.5) < (x - 13) * .9: continue
            shade = .55 + .3 * math.cos(f / 4 * 2 * math.pi - x * .55) - .02 * y
            p.tone(11 + x, top + y, CLOTH, shade)
            if y in (1, 14): p.put(11 + x, top + y, GOLD[3 if shade > .5 else 2])
    crown = "#.#.#\n#####\n.###."
    for j, row in enumerate(crown.split("\n")):
        for i, ch in enumerate(row):
            if ch == "#": x = 4 + i; p.put(11 + x, 5 + 1.7 * (x / 19) * math.sin(f / 4 * 2 * math.pi - x * .55) + 6 + j, GOLD[3])
    # the guide post
    for y in range(24, 50): p.put(33, y, WOOD[4]); p.put(34, y, WOOD[3]); p.put(35, y, WOOD[2])
    for x in range(16):
        half = 3 if x < 12 else 15 - x
        for y in range(-half, half + 1): p.put(28 + x, 31 + y, WOOD[5 if y == -half else 2 if y == half else 4 if (x + y) % 6 else 3])
    for x in range(3, 11): p.put(28 + x, 31, WOOD[1])
    for d in (1, 2): p.put(28 + 11 - d, 31 - d, WOOD[1]); p.put(28 + 11 - d, 31 + d, WOOD[1])
    p.rect(26, 24, 9, 1, WOOD[3]); p.put(26, 25, IRON[1])
    p.outline(WOOD[0])
    # the lantern hangs from the arm
    p.rows(23, 26, ".iii.\niyyyi\niywyi\niyyyi\n.iii.", {"i": IRON[1], "y": hexc("#ffc14a"), "w": hexc("#fff6cf")})
    for x, l in ((5, -1), (7, 1), (12, 2), (31, -2), (37, 1), (38, 2)): blade(p, x, base, 4 + x % 3, l, GRASS[season], .5)
    return p

def shield(season):
    p = Pic(13, 15)
    for y in range(13):
        half = 5.5 if y < 6 else 5.5 * math.sqrt(max(0, 1 - ((y - 5.5) / 7.6) ** 2))
        for x in range(11):
            dx = x - 5
            if abs(dx) > half: continue
            rim = abs(dx) > half - 1.1 or y == 0
            p.put(1 + x, 1 + y, (GOLD[4 if dx < 0 else 2] if rim else CLOTH[3 if dx < 0 else 2]))
    for y in range(3, 11): p.put(6, y, GOLD[3])
    for x in range(3, 10): p.put(x, 5, GOLD[3])
    p.put(6, 5, GOLD[4]); p.outline(CLOTH[0], True)
    return p

def banner(season):
    # hung from the wall when the shield has found its man
    p = Pic(15, 27)
    p.rect(1, 1, 13, 2, WOOD[4]); p.rect(1, 2, 13, 1, WOOD[2])
    for y in range(20):
        for x in range(9):
            if y > 15 and abs(x - 4) < (y - 15) * 1.1: continue
            p.tone(3 + x, 3 + y, CLOTH, .62 - .07 * abs(x - 2.5) + .1 * math.sin(y * .7), dither=.3)
        if y < 17: p.put(3, 3 + y, GOLD[3]); p.put(11, 3 + y, GOLD[2])
    p.rows(5, 8, "#.#.#\n#####\n.###.\n..#..\n.###.\n..#..", {"#": GOLD[3]})
    p.outline(CLOTH[0], True)
    return p

def sword(season):
    # a new blade on the rack
    p = Pic(17, 27)
    for x in (2, 14):
        for y in range(9, 27): p.put(x, y, WOOD[4]); p.put(x + 1, y, WOOD[2])
    p.rect(1, 12, 15, 2, WOOD[3]); p.rect(1, 12, 15, 1, WOOD[5]); p.rect(1, 21, 15, 1, WOOD[4])
    p.outline(WOOD[0])
    for y in range(4, 21): p.put(7, y, IRON[4]); p.put(8, y, IRON[3]); p.put(9, y, IRON[2])
    p.put(8, 21, IRON[4]); p.put(8, 22, IRON[3])
    p.rect(5, 4, 7, 1, GOLD[3]); p.rect(5, 5, 7, 1, GOLD[2]); p.rect(8, 1, 1, 3, WOOD[4]); p.put(8, 0, GOLD[4])
    for y in range(6, 21):
        for x in (6, 10):
            if not (12 <= y <= 13): p.put(x, y, IRON[0])
    return p

def ring(season):
    p = Pic(9, 9)
    for y in range(9):
        for x in range(9):
            r = math.hypot(x - 4, y - 4)
            if r < 4.6: p.put(x, y, hexc("#24161c", 170) if r < 2.9 else GOLD[3 if x + y < 7 else 2 if x + y < 10 else 1] if r < 3.8 else hexc("#2a1512"))
    return p

def house(season):
    # the house for hire: half-timbered, a lit door, a sign with a coin over it
    p = Pic(70, 56); base = 55; g = GRASS[season]; wall = ramp("#4a3530 #7c5f4e #b08d6d #d8b98d #f1dcb0"); roof = g if season == "winter" else RED
    for x in range(9, 61):
        for y in range(26):
            p.tone(x, base - y, wall, .72 - .3 * (x - 9) / 52 - (.2 if y > 22 else 0) + (.06 if (x * 5 + y * 3) % 11 == 0 else 0), dither=.3)
    for y in range(5):   # stones at the foot
        for x in range(8, 62):
            edge = (x + (y // 3) * 4) % 8 == 0 or y == 2
            p.put(x, base - y, STONE[1 if edge else 4 if x < 30 else 3])
    beam = lambda x0, y0, x1, y1: [p.rect(round(x0 + (x1 - x0) * k / 40), round(y0 + (y1 - y0) * k / 40), 2, 2, WOOD[2 if k % 7 else 3]) for k in range(41)]
    for x in (9, 24, 43, 58): beam(x, 31, x, 49)
    beam(9, 30, 58, 30); beam(11, 48, 23, 33); beam(57, 48, 45, 33)
    for y in range(24):   # the roof
        half = 33 - y * .92
        for x in range(70):
            dx = x - 34.5
            if abs(dx) > half: continue
            tile = (y % 4 == 0) or ((x + (y // 4) * 3) % 6 == 0 and y % 4 != 3)
            p.tone(x, 30 - y, roof, (.62 - .34 * dx / 34) * (.62 if tile else 1), dither=.2)
    p.rect(50, 3, 6, 12, STONE[3]); p.rect(50, 3, 2, 12, STONE[4]); p.rect(49, 2, 8, 2, STONE[2])
    p.outline(WOOD[0])
    for x in range(11):   # the open door, warm inside
        for y in range(17):
            if y > 13 and abs(x - 5) > 16.5 - y + 1.5: continue
            p.put(29 + x, base - y, WOOD[1] if x in (0, 10) or y > 14 else hexc("#ffcf6a") if y < 12 and x < 8 else hexc("#d98a34"))
    for wx in (15, 49):
        p.rect(wx, 37, 7, 8, WOOD[1]); p.rect(wx + 1, 38, 5, 6, hexc("#ffc55c")); p.rect(wx + 3, 38, 1, 6, WOOD[1]); p.rect(wx + 1, 41, 5, 1, WOOD[1])
    p.rect(43, 33, 9, 1, IRON[1])
    p.rows(44, 34, "..o.o..\n.ddddd.\ndyyyyyd\ndywwyyd\ndyyyyyd\ndyyyyyd\n.ddddd.", {"o": IRON[2], "d": GOLD[1], "y": GOLD[3], "w": GOLD[4]})
    for x, l in ((3, -1), (5, 1), (8, 2), (60, 1), (63, -2), (66, 1)): blade(p, x, base, 4 + x % 4, l, g, .5)
    return p

HARE = ramp("#2c1d1c #5d4233 #8c6847 #b99266 #e6cfa4")
WHITEHARE = ramp("#3a4458 #7d8ca4 #b8c6d6 #e4edf4 #ffffff")
POSES = ("""
.........dd..
........dad..
........dbd..
...dddddabbd.
..dcbbbbbbkbd
.dbbbbbbbbbbd
wdbbaabbbbdd.
.dddaaddbad..
..daaad.dad..""", """
.............
..........dd.
.........dadd
...ddddddabbd
.ddcbbbbbbkbd
wdbbbbbbbbbd.
daabbbbbbad..
ddd.dddd.dad.
...........d.""", """
...........dd
.........ddad
..dddddddabbd
wdcbbbbbbbkbd
daabbbbbbbbd.
adddddddbbad.
d........ddad
............d
.............""", """
.............
.........dd..
...ddddddadd.
..dcbbbbbabbd
.dbbbbbbbbkbd
wdbbbbbbbbbd.
.daaabbbbadd.
..ddaadaad...
....ddadd....""", """
.............
.............
.............
...ddddd.....
..dcbbbbdddd.
.dbbbbbbbbkbd
wdbbbabbbabbd
.daaabbaadddd
..dddddddd...""")
def hare(season, f):
    p = Pic(14, 10); r = WHITEHARE if season == "winter" else HARE
    p.rows(0, 1, POSES[f], dict(d=r[0], a=r[1], b=r[2], c=r[3], w=r[4], k=hexc("#0c0810")))
    return p

def scaffold(season):
    # one bay of the builders' scaffold: two poles, a plank walk and a brace; bays stand side by side and on each other
    p = Pic(24, 24)
    for k in range(20): p.put(2 + k, 21 - k, WOOD[3]); p.put(3 + k, 21 - k, WOOD[1])
    for x in (0, 22): p.rect(x, 0, 1, 24, WOOD[5]); p.rect(x + 1, 0, 1, 24, WOOD[2])
    p.rect(0, 2, 24, 1, WOOD[5]); p.rect(0, 3, 24, 1, WOOD[4]); p.rect(0, 4, 24, 1, WOOD[1])
    for x in (6, 13, 19): p.put(x, 3, WOOD[2])
    for x in (0, 22): p.put(x, 6, GOLD[2]); p.put(x + 1, 6, GOLD[1]); p.put(x, 7, GOLD[1])
    return p

def smithy(season, f):
    # a stone hut with a tall chimney; the fire in the hearth breathes
    p = Pic(50, 42); base = 41; r = random.Random(5); roof = GRASS[season] if season == "winter" else ramp("#1d1f2b #343a49 #4a5164 #69738a #929db0")
    p.rect(33, 2, 8, 34, SOOT[3]); p.rect(33, 2, 3, 34, SOOT[4]); p.rect(39, 2, 2, 34, SOOT[2]); p.rect(32, 1, 10, 2, SOOT[2])
    for y in range(5, 34, 4): p.rect(33, y, 8, 1, SOOT[2])
    for x in range(5, 45):
        for y in range(21):
            course = y // 4; edge = (x + course * 5) % 10 == 0 or y % 4 == 3
            p.tone(x, base - y, SOOT, (.72 - .3 * (x - 5) / 40) * (.6 if edge else 1), dither=.3)
    for y in range(13):
        half = 24 - y * 1.25
        for x in range(50):
            dx = x - 24.5
            if abs(dx) > half: continue
            p.tone(x, 21 - y, roof, (.6 - .3 * dx / 24) * (.62 if y % 4 == 0 or (x + y // 4 * 3) % 6 == 0 else 1), dither=.2)
    p.outline(SOOT[0])
    # the open hearth
    for x in range(16):
        for y in range(15):
            if y > 11 and abs(x - 7.5) > 7.5 - (y - 11) * 1.4: continue
            p.put(17 + x, base - y, SOOT[0])
    hot = [hexc(c) for c in ("#5a1c14", "#b8401c", "#f08a2c", "#ffd45a", "#fff3b0")]
    for x in range(12):
        tall = 3 + 4 * math.sin(math.pi * (x + .5) / 12) + 1.6 * math.sin(x * 1.9 + f * 2.1)
        for y in range(int(tall)): p.put(19 + x, base - 2 - y, hot[max(1, min(4, 4 - int(y / max(1, tall) * 4)))])
        p.put(19 + x, base - 1, hot[0]); p.put(19 + x, base, SOOT[2])
    for x, l in ((2, -1), (4, 1), (46, 2), (48, -1)): blade(p, x, base, 4 + x % 3, l, GRASS[season], .5)
    return p

def alarm(season):
    # an amber sign over what is about to be lost
    p = Pic(13, 13)
    for y in range(11):
        half = y * .55 + .4
        for x in range(13):
            if abs(x - 6) <= half: p.put(x, 1 + y, GOLD[4 if y < 3 else 3 if x < 6 else 2])
    p.outline(hexc("#3a1512"), True)
    for y in (4, 5, 6, 7): p.put(6, y, hexc("#3a1512"))
    p.put(6, 9, hexc("#3a1512"))
    return p

def workshop(season):
    # where the engine is built: an open shed under thatch, a wheel and a ladder against it, a sign, a lantern
    p = Pic(58, 44); base = 43; g = GRASS[season]; r = random.Random(23)
    straw = g if season == "winter" else ramp("#3a2716 #6b4a22 #9c7430 #c9a046 #ecd07a")
    dark = ramp("#1a1118 #2c1b1f #43281f #5b3826")
    for x in range(8, 50):   # the back wall of boards, in shadow
        for y in range(21): p.tone(x, base - y, dark, .75 - .5 * (y / 21) - (.35 if x % 6 == 0 else 0), dither=.3)
    p.rect(14, 30, 28, 2, WOOD[3]); p.rect(14, 30, 28, 1, WOOD[4])   # the bench and what lies on it
    for x in (16, 38): p.rect(x, 32, 2, 11, WOOD[2])
    p.rect(20, 28, 7, 2, IRON[3]); p.rect(20, 28, 7, 1, IRON[4]); p.rect(31, 26, 2, 4, WOOD[4]); p.rect(29, 25, 6, 2, IRON[2])
    for x in (8, 28, 48):   # posts
        for y in range(22, 44): p.put(x, y, WOOD[4]); p.put(x + 1, y, WOOD[3]); p.put(x + 2, y, WOOD[2])
    for k in range(7): p.rect(11 + k, 28 - k, 2, 1, WOOD[3]); p.rect(46 - k, 28 - k, 2, 1, WOOD[2])
    for y in range(20):   # thatch, combed downward, ragged at the eaves
        half = 28 - y * 1.02
        for x in range(58):
            dx = x - 28.5
            if abs(dx) > half: continue
            v = .66 - .36 * dx / 29 - (.3 if y % 6 == 0 else 0) + (r.random() - .5) * .34
            p.tone(x, 22 - y, straw, v, dither=.2)
    for x in range(2, 56):
        for k in range(r.randint(0, 3)): p.put(x, 23 + k, straw[3 if x < 26 else 2])
    p.rect(20, 2, 18, 2, WOOD[4]); p.rect(20, 3, 18, 1, WOOD[2])
    p.outline(WOOD[0])
    for k in range(27):   # the ladder
        x = 50 - k * .28; p.put(x, base - k, WOOD[5]); p.put(x + 5, base - k, WOOD[3])
        if k % 4 == 2: p.rect(round(x) + 1, base - k, 4, 1, WOOD[4])
    for y in range(13):   # a spare wheel
        for x in range(13):
            d = math.hypot(x - 6, y - 6)
            if d < 6.6: p.put(1 + x, base - 12 + y, WOOD[0] if d > 5.7 else WOOD[4 if x + y < 11 else 3] if d > 4 else IRON[3] if d < 1.3 else WOOD[4] if abs(x - 6) < 1 or abs(y - 6) < 1 else WOOD[1])
    p.rect(24, 21, 13, 9, WOOD[0]); p.rect(25, 22, 11, 7, WOOD[5]); p.rect(25, 28, 11, 1, WOOD[3])   # the sign: an engine's arm
    for k in range(7): p.put(27 + k, 27 - k * .7, WOOD[1])
    p.rect(27, 27, 6, 1, WOOD[1]); p.put(34, 23, RED[3])
    p.rows(42, 24, ".iii.\niyyyi\niywyi\niyyyi\n.iii.", {"i": IRON[1], "y": hexc("#ffc14a"), "w": hexc("#fff6cf")})
    for x, l in ((1, -1), (3, 1), (55, 2), (57, -1)): blade(p, x, base, 4 + x % 3, l, g, .5)
    return p

def pikestall(season):
    # the stall of the pikemen: a counter with a striped awning, three pikes on the rack behind it, a red pennon
    p = Pic(32, 36); base = 35
    for x, top in ((7, 3), (14, 0), (21, 3)):
        for y in range(top + 6, 26): p.put(x, y, WOOD[4]); p.put(x + 1, y, WOOD[2])
        p.rows(x - 1, top, ".ww.\n.wi.\nwwii\nwwii\n.wi.\n.ii.", {"w": IRON[4], "i": IRON[2]})
    for x in range(8):
        for y in range(6):
            if y <= 5 - x * .6 and y >= x * .25: p.put(16 + x, 8 + y, RED[3 if y < 2 else 2])
    for x in (2, 28):
        for y in range(16, 36): p.put(x, y, WOOD[4]); p.put(x + 1, y, WOOD[2])
    for y in range(7):   # the awning
        for x in range(30 - (0 if y else 4)):
            at = 1 + x + (2 if not y else 0); stripe = (x // 5) % 2
            if y == 6 and x % 5 in (0, 4): continue
            p.put(at, 15 + y, (g4(season, y) if season == "winter" and y < 2 else (RED[4 if y < 2 else 3 if y < 5 else 2] if stripe else hexc("#f4e2bd") if y < 5 else hexc("#c9a982"))))
    p.rect(3, 26, 26, 10, WOOD[2])
    for x in range(3, 29, 5): p.rect(x, 28, 1, 8, WOOD[1])
    p.rect(2, 25, 28, 2, WOOD[5]); p.rect(2, 27, 28, 1, WOOD[1])
    for x in (8, 18): p.rect(x, 23, 5, 2, IRON[3]); p.put(x, 23, IRON[4]); p.put(x + 4, 24, IRON[2])
    p.outline(WOOD[0])
    return p
g4 = lambda season, y: GRASS[season][4 - y]

def firebarrel(season):
    # tarred staves, iron hoops, a painted flame and a stub of a fuse
    p = Pic(12, 14)
    for y in range(12):
        half = 4.2 + 1.2 * math.sin((y + .5) / 12 * math.pi)
        for x in range(12):
            dx = x - 5.5
            if abs(dx) > half: continue
            hoop = y in (2, 9)
            p.put(x, 2 + y, IRON[3 if dx < 0 else 2] if hoop else RED[4 if dx < -2.6 else 3 if dx < .6 else 2 if dx < 3.4 else 1])
    p.outline(RED[0], True)
    p.rows(4, 5, ".y..\n.yy.\nywy.\n.y..", {"y": GOLD[3], "w": GOLD[4]})
    p.put(6, 1, WOOD[4]); p.put(7, 0, hexc("#ffd45a"))
    return p

def splinters(season, kind):
    # what is left where a fence or an engine stood: broken stakes, boards, a chip or two
    p = Pic(26, 11); r = random.Random(61 + kind); base = 10
    for n in range(3):
        x = 3 + n * 8 + r.randint(-1, 1); tall = r.randint(3, 8)
        for y in range(tall):
            for w in range(3):
                if y > tall - 3 and (w + n) % 3 < y - tall + 3: continue
                p.put(x + w, base - y, WOOD[4 if w == 0 else 3 if w == 1 else 2])
    for n in range(4):
        x, w = r.randint(1, 17), r.randint(4, 8); y = base - r.randint(0, 2)
        for k in range(w): p.put(x + k, y - k * r.choice((0, .3)), WOOD[r.choice((3, 4, 5))]); p.put(x + k, y + 1, WOOD[1])
    p.outline(WOOD[0])
    return p

PIECES = [("workshop", workshop, 1), ("pikestall", pikestall, 1), ("firebarrel", firebarrel, 1), ("splinters", splinters, 3), ("mound", mound, 1), ("boulder", boulder, 1), ("stream", stream, FRAMES), ("tuft", tuft, 2), ("cross", cross, 1), ("stump", stump, 1), ("post", post, 4),
          ("shield", shield, 1), ("banner", banner, 1), ("sword", sword, 1), ("ring", ring, 1), ("house", house, 1), ("hare", hare, 5),
          ("scaffold", scaffold, 1), ("smithy", smithy, 3), ("alarm", alarm, 1)]
SEASONS = ("spring", "summer", "autumn", "winter")
if __name__ == "__main__":
    # shelves of a sheet 512 wide, the same for every season
    spots, x, y, tall = {}, 0, 0, 0
    order = sorted(PIECES, key=lambda q: -(q[1]("spring", 0) if q[2] > 1 else q[1]("spring")).h)
    for name, make, n in order:
        one = make("spring", 0) if n > 1 else make("spring")
        if x + (one.w + 2) * n > 512: x, y, tall = 0, y + tall + 2, 0
        spots[name] = (x, y, one.w, one.h, n); x += (one.w + 2) * n; tall = max(tall, one.h)
    row = y + tall + 2
    sheet = Image.new("RGBA", (512, row * 4))
    for s, season in enumerate(SEASONS):
        for name, make, n in PIECES:
            u, v, w, h, _ = spots[name]
            for f in range(n): sheet.paste((make(season, f) if n > 1 else make(season)).im, (u + f * (w + 2), v + s * row))
    sheet.save(OUT, optimize=True)
    lines = "\n".join("\t%s: [%d, %d, %d, %d, %d]," % ((name,) + spots[name]) for name, _, _ in PIECES)
    open(TS, "w", newline="\n", encoding="utf8").write("// Made by scripts/spots-art.py: where each piece lies on assets/camp/spots.png, in pixels. Frames stand side by side, two\n// pixels apart; each season is one row lower.\n"
        "export const SPOT_SHEET = [512, %d] as const, SPOT_ROW = %d;\n/** left, top, width, height, frames */\nexport const SPOTS = {\n%s\n} as const;\nexport type Spot = keyof typeof SPOTS;\n" % (row * 4, row, lines))
    print(sheet.size, spots)
