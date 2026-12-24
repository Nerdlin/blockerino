# Places and signs of the Siege, drawn from scratch: the mound a wall is raised on, the boulder under a tower, the spring by
# which a farm is built, the tall grass the hares live in, the mark on a tree, its stump, the post at the border, the shield,
# the banner and the sword, the house for hire, the hare. One pixel of art is one pixel of the scene (a sixth of a cell).
# The sheet has a row for each season: only the grass and the snow on things differ.   python scripts/spots-art.py
import math, random
from PIL import Image
from rider_sheets import shrink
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

# ---------- tools for the finer pieces ----------
# The houses are drawn like the castle: many tones, stones and tiles one by one, lit from the upper left, outlined in a
# darker tone of whatever they border (sel-out), and in winter snow lies on whatever faces the sky.
MASON = ramp("#1a1822 #31353c #4a5252 #656f66 #858d7c #abb09a #cfd0b4")
SLATE = ramp("#16141f #272838 #3a3f52 #525a6e #6f7a8c #97a2ae")
TILE = ramp("#220e1a #421a2a #642736 #86383c #a9513f #cc7656")
BRICK = ramp("#2a1216 #50202a #743032 #984636 #bb6644 #d88c5c")
OAK = ramp("#190d12 #2f1c1b #4a2e22 #6b4429 #8f6035 #bb8a50")
PLASTER = ramp("#4a352f #79604c #a88a66 #cdb084 #e8d2a2 #f6e8c2")
SNOW = ramp("#56678a #8fa6c4 #c2d4e8 #e6f0fa #ffffff")
EMBER = ramp("#3a1210 #7a2014 #c04a1c #f08a2c #ffc84a #fff3b0")
DARK = hexc("#140c14")

def mix(a, b, t): return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3)) + (a[3],)

def selout(p, k=.66):
    """an outline round the shape, each pixel a dark tone of the pixel it borders"""
    src = p.im.copy().load()
    for y in range(p.h):
        for x in range(p.w):
            if src[x, y][3]: continue
            for dx, dy in ((0, -1), (-1, 0), (1, 0), (0, 1)):
                if dy == -1 and y == p.h - 1: continue
                a, b = x + dx, y + dy
                if 0 <= a < p.w and 0 <= b < p.h and src[a, b][3] > 200:
                    p.p[x, y] = mix(src[a, b], (16, 9, 22, 255), k); break

def poly(pts):
    """the pixels whose middle lies inside the polygon"""
    ys = [q[1] for q in pts]
    for y in range(int(min(ys)), int(math.ceil(max(ys)))):
        cy = y + .5; cuts = []
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            if (ay <= cy < by) or (by <= cy < ay): cuts.append(ax + (bx - ax) * (cy - ay) / (by - ay))
        cuts.sort()
        for a, b in zip(cuts[::2], cuts[1::2]):
            for x in range(int(math.floor(a + .5)), int(math.floor(b + .5))): yield x, y

def fill(p, pts, c):
    for x, y in poly(pts): p.put(x, y, c)

def line(p, x0, y0, x1, y1, c, w=1):
    n = int(max(abs(x1 - x0), abs(y1 - y0))) or 1
    for k in range(n + 1):
        x, y = x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n
        for i in range(w):
            for j in range(w): p.put(round(x) + i, round(y) + j, c)

def beam(p, x0, y0, x1, y1, w=3, r=OAK):
    """a squared timber: lit along its upper left, shaded along the other side, with a little grain"""
    n = int(max(abs(x1 - x0), abs(y1 - y0))) or 1
    upright = abs(y1 - y0) >= abs(x1 - x0)
    for k in range(n + 1):
        x, y = round(x0 + (x1 - x0) * k / n), round(y0 + (y1 - y0) * k / n)
        for i in range(w):
            tone = r[4] if i == 0 else r[2] if i == w - 1 else r[3]
            if (k * 7 + i * 3) % 13 == 0: tone = r[2]
            p.put(x + (i if upright else 0), y + (0 if upright else i), tone)

def masonry(p, x0, y0, x1, y1, rnd, r=MASON, course=5, moss=None, light=.2):
    """coursed stone from row y0 to y1: every block its own tone, a lit top edge, dark joints"""
    row = 0
    y = y1 - course
    while y + course > y0:
        x = x0 - (row % 2) * 4 - rnd.randint(0, 2)
        while x < x1:
            w = rnd.randint(6, 10)
            base = 3.3 + rnd.choice((-.7, 0, 0, .6)) - (x - x0) / max(1, x1 - x0) * 2 * light * 3 + light * 3
            for j in range(course):
                for i in range(w):
                    a, b = x + i, y + j
                    if not (x0 <= a < x1 and y0 <= b < y1): continue
                    if i == w - 1 or j == course - 1: p.put(a, b, r[1]); continue
                    v = base + (.9 if j == 0 else 0) + (.4 if i == 0 else 0) - (.6 if i == w - 2 or j == course - 2 else 0)
                    if rnd.random() < .09: v -= .8
                    p.put(a, b, r[max(1, min(len(r) - 1, int(v + .5)))])
                    if moss and b > y1 - 9 and rnd.random() < .1 + .25 * (b - (y1 - 9)) / 9: p.put(a, b, moss[1 if rnd.random() < .5 else 2])
            x += w
        y -= course; row += 1

def tiles(p, pts, rnd, r=TILE, th=4, tw=5, left=None, right=None):
    """a roof seen from the side: rows of rounded tiles, each row shading the one below it"""
    cells = list(poly(pts))
    if not cells: return
    xs = [c[0] for c in cells]; ys = [c[1] for c in cells]
    lo, hi, top = min(xs), max(xs), min(ys)
    tone = {}
    for x, y in cells:
        row, j = divmod(y - top, th)
        col, i = divmod(x + (row % 2) * (tw // 2) + 64, tw)
        jit = tone.setdefault((row, col), rnd.choice((-.55, 0, 0, 0, .55)))
        v = 3.5 - 1.6 * (x - lo) / max(1, hi - lo) + jit
        if j == 0: v -= 1.4
        elif j == th - 1: v += .5 if 0 < i < tw - 1 else -1.2
        if i == 0 and j: v -= 1
        if i == 1 and j == 1: v += .7
        p.put(x, y, r[max(0, min(len(r) - 1, int(v + .5)))])

def snowcap(p, season, x0, x1, y0, y1, deep=3, seed=3):
    """snow on the first painted row of every column between x0 and x1 (searched from y0 down to y1)"""
    if season != "winter": return
    rnd = random.Random(seed)
    for x in range(x0, x1):
        for y in range(y0, y1):
            if p.on(x, y):
                d = deep + (1 if math.sin(x * .7 + seed) > .3 else 0) - (rnd.random() < .2)
                for k in range(d): p.put(x, y - 1 + k, SNOW[4 if k == 0 else 3 if k < d - 1 else 2])
                p.put(x, y - 1 + d, SNOW[1])
                break

def snowline(p, season, x0, x1, y, seed=5):
    """a thin drift along a ledge"""
    if season != "winter": return
    rnd = random.Random(seed)
    for x in range(x0, x1):
        p.put(x, y, SNOW[4 if x < (x0 + x1) // 2 else 3])
        if rnd.random() < .45: p.put(x, y - 1, SNOW[3])
        if rnd.random() < .2: p.put(x, y + 1, SNOW[1])

def chimney(p, x, y, w, h, rnd, season):
    """brick, with a stone collar; its mouth is at (x + w / 2, y)"""
    for j in range(2, h):
        for i in range(w):
            row = j // 3; joint = j % 3 == 2 or (i + row * 3) % 5 == 4
            v = 3.6 - 2 * i / w + (0 if joint else rnd.choice((-.5, 0, .5)))
            p.put(x + i, y + j, BRICK[1] if joint else BRICK[max(1, min(5, int(v + .5)))])
    for i in range(-1, w + 1):
        p.put(x + i, y, MASON[5 if i < w // 2 else 4]); p.put(x + i, y + 1, MASON[3 if i < w // 2 else 2])
    for i in range(1, w - 1): p.put(x + i, y, DARK)
    if season == "winter":
        for i in (-1, 0, w - 1, w): p.put(x + i, y - 1, SNOW[3])

def window(p, x, y, w, h, lit=True, frame=OAK):
    """a leaded window in a timber frame, its sill under it; unlit, it mirrors the sky"""
    p.rect(x - 1, y - 1, w + 2, h + 2, frame[1])
    for j in range(h):
        for i in range(w):
            if lit:
                d = math.hypot((i - w / 2 + .5) / w, (j - h * .65) / h)
                p.put(x + i, y + j, EMBER[5] if d < .22 else EMBER[4] if d < .5 else EMBER[3])
            else:
                p.put(x + i, y + j, hexc("#6d93ad") if i + j < w - 1 else hexc("#385670") if i + j < w + 2 else hexc("#22344c"))
    p.rect(x + w // 2, y, 1, h, frame[1]); p.rect(x, y + h // 2, w, 1, frame[1])
    p.rect(x - 2, y + h + 1, w + 4, 1, frame[5]); p.rect(x - 2, y + h + 2, w + 4, 1, frame[2])

def grass_feet(p, season, spots, base):
    for x, lean in spots: blade(p, x, base, 3 + (x * 7) % 3, lean, GRASS[season], .5)

def barrel(p, x, y, w=9, h=11):
    for j in range(h):
        half = w / 2 - .9 + math.sin((j + .5) / h * math.pi)
        for i in range(w + 1):
            dx = i - w / 2 + .5
            if abs(dx) > half: continue
            v = 3.6 - 2.2 * (dx / half + .6)
            c = OAK[max(1, min(5, int(v + 1.5)))] if (i % 3) else OAK[2]
            if j in (1, h - 3): c = IRON[3 if dx < 0 else 1]
            p.put(x + i, y + j, c)
    for i in range(1, w - 1): p.put(x + i, y, OAK[5 if i < w // 2 else 4])

def sack(p, x, y, w=10, h=9):
    """a tied sack of grain; (x, y) is its upper left corner"""
    cloth = ramp("#3a2718 #654628 #8f6a3c #b48f55 #d4b678")
    for j in range(2, h):
        u = (j - 2) / (h - 3)
        half = w / 2 * (.62 + .38 * math.sin(min(1, u * 1.15) * math.pi * .62))
        for i in range(w):
            dx = i - w / 2 + .5
            if abs(dx) > half: continue
            v = 2.8 - dx / w * 3.6 + (.6 if j < 4 else 0) - (.9 if j == h - 1 else 0)
            p.put(x + i, y + j, cloth[max(0, min(4, int(v + .5)))])
    for i in range(-2, 2): p.put(x + w // 2 + i, y + 1, cloth[1]); p.put(x + w // 2 + i, y, cloth[3 if i < 0 else 2])
    p.put(x + w // 2 - 3, y, cloth[3])

def crate(p, x, y, w=11, h=10):
    for j in range(h):
        for i in range(w):
            edge = i in (0, 1, w - 2, w - 1) or j in (0, 1, h - 2, h - 1)
            c = OAK[4 if j < 2 or i < 2 else 3] if edge else OAK[2 if j % 3 == 0 else 3]
            p.put(x + i, y + j, c)
    for k in range(2, min(w, h) - 2):
        p.put(x + k * (w - 1) // (h - 1), y + h - 1 - k, OAK[4])
    p.rect(x, y, w, 1, OAK[5])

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

# ---------- the buildings ----------
def pikestall(season):
    """the pikemen's stall: a counter with a striped awning, three pikes behind it, a red pennon and a round shield"""
    rnd = random.Random(8); p = Pic(32, 36); base = 35
    for x, top in ((7, 3), (14, 0), (23, 3)):
        for y in range(top + 6, 26): p.put(x, y, OAK[5]); p.put(x + 1, y, OAK[3])
        p.rows(x - 1, top, ".w..\n.wi.\nwwii\nwwid\n.wi.\n.id.\n.rr.", {"w": IRON[4], "i": IRON[3], "d": IRON[2], "r": RED[2]})
    for x in range(9):
        for y in range(7):
            if y <= 6 - x * .6 and y >= x * .28: p.put(16 + x, 7 + y + (x % 4 == 2), RED[4 if y < 1 else 3 if y < 3 else 2])
    for x in (2, 27): beam(p, x, 16, x, 35, 3)
    # the shade under the awning, and the counter
    for x in range(5, 27):
        for y in range(20, 26): 
            if not p.on(x, y): p.put(x, y, mix(OAK[1], DARK, max(0, (23 - y) * .25)))
    for y in range(7):   # the awning: cloth that sags between its ribs, scalloped below
        for x in range(32):
            if y == 0 and not 3 <= x < 29: continue
            if y == 1 and not 1 <= x < 31: continue
            seg = x % 6
            if y == 6 and seg in (0, 1, 5): continue
            red = (x // 6) % 2
            cloth = [RED[4], RED[3], RED[2], RED[1]] if red else [hexc("#fff3d6"), hexc("#f0dbb0"), hexc("#d3b586"), hexc("#a98a66")]
            k = 0 if y < 2 else 1 if y < 4 else 2
            if seg == 0: k += 1
            if seg == 2 and y < 4: k -= 1
            p.put(x, 14 + y, cloth[max(0, min(3, k))])
    p.rect(3, 13, 26, 1, OAK[4])
    p.rect(3, 27, 27, 9, OAK[2])
    for x in range(4, 29, 6):
        p.rect(x, 28, 5, 8, OAK[3]); p.rect(x, 28, 1, 8, OAK[4]); p.rect(x + 4, 28, 1, 8, OAK[2])
        p.put(x + 2, 29, IRON[3]); p.put(x + 2, 34, IRON[2])
    p.rect(2, 25, 29, 1, OAK[5]); p.rect(2, 26, 29, 1, OAK[4]); p.rect(3, 27, 27, 1, OAK[1])
    for x in (7, 17):   # helmets on the counter
        p.rows(x, 21, ".hhh.\nhmmmd\nhmmmd\nddddd", {"h": IRON[4], "m": IRON[3], "d": IRON[1]})
    snowcap(p, season, 0, 32, 11, 16, deep=2)
    selout(p)
    for y in range(9):   # a round shield leaning on the counter
        for x in range(9):
            r = math.hypot(x - 4, y - 4)
            if r < 4.5: p.put(19 + x, 27 + y, IRON[1] if r > 3.6 else GOLD[4] if r < 1.2 else CLOTH[3 if x + y < 7 else 2 if x + y < 11 else 1])
    return p

# ---------- the spring ----------
BROOK = ramp("#152a3c #213f55 #2e5672 #467a8e #6c9ea8 #a9c9c8 #e2efec")
def stream(season, f):
    """a brook out of the cut bank: from under a flat stone at the grass (row 12) down to the river (row 30); all beneath"""
    rnd = random.Random(3); g = GRASS[season]; p = Pic(34, 32); frozen = season == "winter"
    def half(y): return 3.4 + 1.9 * (max(0, y - 14) / 16) ** 1.6 + .5 * math.sin(y * .9)
    def mid(y): return 17 + .9 * math.sin(y * .42)
    # the cut: wet earth about the water, fading into the bank
    for y in range(12, 31):
        for x in range(34):
            d = abs(x + .5 - mid(y)) - half(y)
            if 0 <= d < 5: p.put(x, y, (30, 18, 18, int(235 - d * 42) if d > 1 else 255))
    # wet stones set flush into the earth on both sides
    for cx, cy, rx, ry in ((10.5, 17, 3.2, 2.2), (9.5, 23, 2.6, 2), (10, 28.5, 3.4, 2.4), (23.5, 15.5, 2.8, 2), (24.5, 21, 3.2, 2.4), (24, 27.5, 2.8, 2.2), (6.5, 26, 1.8, 1.4), (27, 29, 2.2, 1.6)):
        for y in range(12, 31):
            for x in range(34):
                dx, dy = (x + .5 - cx) / rx, (y + .5 - cy) / ry
                if dx * dx + dy * dy < 1:
                    v = 2.4 - 1.7 * dy - 1.2 * dx
                    p.put(x, y, SLATE[max(1, min(4, int(v + .5)))])
                    if dy < -.35 and dx < .2: p.put(x, y, SLATE[5] if (x + y) % 3 == 0 else SLATE[4])
                    if dy > .25 and (x * 3 + y) % 5 == 0: p.put(x, y, g[1] if not frozen else SNOW[1])
    # the water itself: long threads that slide down, each column at its own offset
    for y in range(14, 31):
        for x in range(34):
            u = (x + .5 - mid(y)) / half(y)
            if abs(u) >= 1: continue
            run = (y - f * 2 + (x * 5) % 12) % 12
            v = 2.6 - 1.0 * u - (.9 if abs(u) > .72 else 0) + (1.2 if run < 2 and abs(u) < .75 else 0) - (.7 if 5 <= run < 8 else 0)
            if y < 17: v -= (17 - y) * .5   # in the shadow under the lip
            p.put(x, y, BROOK[max(0, min(6, int(v + .5)))])
    # a ledge half way, where it breaks white
    for x in range(34):
        if abs(x + .5 - mid(22)) < half(22):
            if (x + f) % 3: p.put(x, 22, BROOK[5 + ((x + f * 2) % 4 == 0)])
            if (x * 2 + f) % 5 == 0: p.put(x, 23, BROOK[5])
            p.put(x, 21, BROOK[4 if x < 17 else 3])
    # the lip: a flat stone under the turf, the water welling out from under it
    for x in range(9, 26):
        top = 12 + (x in (9, 25)) + (x in (10, 24) and 0)
        for y in range(top, 15):
            p.put(x, y, SLATE[5 if y == top and x < 19 else 4 if y == top else 3 if x < 17 else 2])
    p.rect(12, 14, 11, 1, SLATE[1])
    for x in range(14, 22):
        if (x + f // 2) % 3: p.put(x, 15, BROOK[5])
    # grass hangs over the edge of the cut: it grows downward, nothing stands above the bank
    if not frozen:
        for x, n, l in ((8, 6, 0), (9, 4, 1), (11, 3, 0), (25, 5, 0), (26, 7, -1), (23, 3, 0), (7, 3, 0), (28, 3, 1)):
            for k in range(n): p.put(x + (l if k > n // 2 else 0), 12 + k, g[min(4, 3 - k * 3 // n + 1)] if k else g[3])
        for x in range(6, 31):
            if (x * 7) % 5 and not 12 <= x <= 21: p.put(x, 12, g[3 if x < 17 else 2])
    else:
        for x in range(6, 30): p.put(x, 12, SNOW[4 if x < 17 else 3]); p.put(x, 13, SNOW[2] if (x * 5) % 3 else SNOW[3])
        for x, n in ((12, 5), (15, 7), (17, 4), (20, 8), (22, 5)):
            for k in range(n): p.put(x, 15 + k, SNOW[4 if k < n // 2 else 2]); 
            if n > 5: p.put(x + 1, 15, SNOW[3]); p.put(x + 1, 16, SNOW[2])
    # foam where it meets the river, and rings going out on the water
    for i in range(12):
        x = mid(29) - 6 + (i * 5 + f) % 13; rise = (f + i * 5) % 6
        p.put(x, 29 - (rise == 0 and i % 2), BROOK[6 if (i + f) % 3 else 5])
    for x in range(34):
        d = abs(x + .5 - 17)
        for k in range(2):
            r = 6 + ((f + k * 3) % 6) * 1.8
            if r - 1.5 <= d < r: p.put(x, 30 + k, BROOK[5 if r < 11 else 4])
        if d < 7 and (x + f * 2) % 4 < 2: p.put(x, 30, BROOK[6 if (x + f) % 3 else 4])
    return p

# ---------- the farm ----------
def waterwheel(season, f):
    """the mill wheel of a farm, standing at the brook: eight paddles, a frame turns it an eighth of the way to the next"""
    p = Pic(36, 36); cx, cy = 17.5, 18; winter = season == "winter"
    q = Pic(36, 36)   # the frame it hangs in, behind the wheel
    beam(q, 5, 35, 16, 16, 3); beam(q, 29, 35, 19, 16, 3)
    q.rect(3, 33, 8, 3, MASON[3]); q.rect(3, 33, 8, 1, MASON[5]); q.rect(25, 33, 8, 3, MASON[2]); q.rect(25, 33, 8, 1, MASON[4])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    q = Pic(36, 36); turn = f / FRAMES * math.tau / 8
    for y in range(36):
        for x in range(36):
            dx, dy = x + .5 - cx - .5, y + .5 - cy
            r = math.hypot(dx, dy); a = math.atan2(dy, dx)
            lit = -(dx + dy) / max(1, r)   # toward the upper left
            if 10.5 <= r < 14: q.put(x, y, OAK[max(1, min(5, int(2.9 + 1.5 * lit + (r > 12.8) * .8 - (r < 11.5) * .9)))])
            elif r < 10.5:
                spoke = abs(math.sin((a - turn) * 4)) * r
                if spoke < 1.5: q.put(x, y, OAK[4 if lit > 0 else 3])
                elif 4.6 <= r < 6: q.put(x, y, OAK[3 if lit > 0 else 2])
    for k in range(8):   # the paddles: little buckets standing out of the rim
        a = turn + k * math.tau / 8 + math.tau / 16
        ux, uy = math.cos(a), math.sin(a)
        for t in range(13, 18):
            for s in (-1.5, -.5, .5, 1.5):
                q.put(math.floor(18 + ux * t - uy * s), math.floor(cy + uy * t + ux * s), OAK[5 if s < 0 and -(ux + uy) > -.4 else 4 if s < 0 else 2])
    for y in range(36):
        for x in range(36):
            r = math.hypot(x - 17.5, y - 17.5)
            if r < 3.2: q.put(x, y, OAK[5] if x + y < 33 else OAK[4] if r < 2.4 else OAK[2])
    q.rect(17, 17, 2, 2, IRON[2]); q.put(17, 17, IRON[4])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    if winter:
        for x in range(4, 32):
            for y in range(0, 14):
                if p.on(x, y): p.put(x, y, SNOW[4]); p.put(x, y + 1, SNOW[2]); break
        for x, n in ((7, 3), (12, 2), (25, 4), (29, 2)):
            for k in range(n): p.put(x, 25 + k, SNOW[4 - k // 2])
    else:
        # water shed from the rising paddles, and the splash where the low ones come down
        for i in range(7):
            t = (f / FRAMES + i / 7) % 1
            p.put(2 + i % 3 + int(t * 2), 17 + int(t * 15), BROOK[6 if i % 2 else 5])
            p.put(31 + i % 2, 20 + int(((t + .5) % 1) * 12), BROOK[5])
        for i in range(12):
            x = 7 + (i * 7 + f * 3) % 22
            p.put(x, 35 - (i + f) % 3 // 2, BROOK[6 if (i + f) % 3 else 5]); p.put(x + 1, 35, BROOK[4])
    return p

# ---------- the houses ----------
# Painted by SpriteCook (scripts/art/siege/houses.png) and brought to the size of the scene. What moves is changed here: the
# fire of the smith, the windows of the farm, the loaves on the baker's shelf; and in winter the snow.
HOUSES = Image.open("scripts/art/siege/houses.png").convert("RGBA")
def painted(box, k, season, eaves, roof, sheds=(), change=None):
    """a house of the sheet at `k` of its size; `roof`: how many rows from the top may bear snow, `eaves`: (x0, x1, y) of drifts"""
    art = HOUSES.crop(box)
    if change: change(art)
    im = shrink(art, k); im = im.crop(im.getbbox())
    p = Pic(im.width + 2, im.height + 1); p.im.paste(im, (1, 1)); p.p = p.im.load()
    # a lone bright pixel on the edge is what the shrinking left of a highlight
    src = p.im.copy().load(); lum = lambda c: c[0] + c[1] + c[2]
    for y in range(p.h):
        for x in range(p.w):
            if not src[x, y][3]: continue
            near = [src[a, b] for a, b in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)) if 0 <= a < p.w and 0 <= b < p.h and src[a, b][3]]
            if near and len(near) < 4 and lum(src[x, y]) > 90 + max(map(lum, near)) * .7 + 40: p.p[x, y] = min(near, key=lum)
    if season == "winter":
        snowcap(p, season, 0, p.w, 0, roof, deep=4)
        rnd = random.Random(roof)
        for x0, x1, y in eaves:
            snowline(p, season, x0, x1, y)
        for _ in range(p.w // 3):   # patches the wind has left on the slope
            x, y, w = rnd.randrange(4, p.w - 8), rnd.randrange(4, max(5, roof - 2)), rnd.randrange(3, 7)
            if all(p.on(x + i, y) and p.on(x + i, y - 3) for i in range(w)):
                for i in range(w): p.put(x + i, y, SNOW[3 if i < w - 1 else 2])
    return p

def glow(p, box, f):
    """the fire in a mouth of brick breathes: its bright pixels move from frame to frame"""
    x0, y0, x1, y1 = box; src = p.im.copy().load()
    hot = lambda c: c[3] and c[0] > 170 and c[0] > c[2] + 70
    for x in range(x0, x1):
        for y in range(y0, y1):
            if not hot(src[x, y]): continue
            up = src[x, min(y1 - 1, y + (1 if (x + f) % 3 == 0 else 0))]
            p.p[x, y] = mix(up if hot(up) else src[x, y], EMBER[(5, 3, 4)[(x + y + f) % 3]], (.0, .22, .34)[(f + x) % 3])

def smithy(season, f):
    """the smith's open forge; three frames of its fire"""
    p = painted((13, 124, 116, 203), .70, season, ((26, 72, 28),), 30)
    glow(p, (24, 34, 38, 48), f); grass_feet(p, season, ((0, -1), (2, 1), (72, 1)), p.h - 1)
    return p

def house(season):
    """the house for hire: half-timbered, two storeys, lit"""
    p = painted((270, 114, 371, 201), .70, season, ((20, 70, 22),), 24)
    grass_feet(p, season, ((3, -1), (5, 1), (66, 1), (68, -1)), p.h - 1)
    return p

def workshop(season):
    """the open shed the catapult is built in"""
    p = painted((135, 137, 247, 205), .60, season, ((3, 65, 14),), 15)
    grass_feet(p, season, ((1, -1), (66, 1)), p.h - 1)
    return p

def farmhouse(season, f):
    """the stone house of a farm that has grown: frame 0 by day, frame 1 with the windows warm"""
    def dark(art):
        q = art.load()
        for x in range(38, 98):
            for y in range(38, 60):
                r, g, b, a = q[x, y]
                if a and r > 150 and g > 90 and b < 140 and r > b + 60: q[x, y] = mix(hexc("#3f5670"), hexc("#8fa9bd"), (r + g - 240) / 270)
    p = painted((268, 24, 372, 94), .62, season, ((20, 63, 19),), 20, change=None if f else dark)
    grass_feet(p, season, ((1, -1), (3, 1), (63, 1)), p.h - 1)
    return p

def loaf_on(p, x, y):
    crust = ramp("#4a2410 #8a4a1a #c0782c #e0a448 #f6d480")
    p.rows(x, y, ".23443.\n2344332\n1232221\n.11111.", {str(i): crust[i] for i in range(5)})
    p.put(x + 2, y + 1, crust[1]); p.put(x + 4, y + 1, crust[1])

def loaf(season):
    p = Pic(9, 6); loaf_on(p, 1, 1); selout(p)
    return p

def bakery(season, f):
    """the baker's house: the oven, and shelves for 0..3 loaves (the frame)"""
    def bare(art):   # the painted loaves are taken off, the real ones are laid on below
        q = art.load()
        for x in range(58, 84):
            for y0, y1 in ((38, 44), (48, 52)):
                for y in range(y0, y1): q[x, y] = mix(q[56, 36 + y % 3], DARK, .25 if y0 < 40 else .4)
    p = painted((145, 27, 239, 94), .64, season, ((18, 60, 19),), 20, change=bare)
    for x, y in ((39, 25), (46, 25), (42, 31))[:f]: loaf_on(p, x, y)
    grass_feet(p, season, ((1, -1), (3, 1), (58, 1)), p.h - 1)
    return p

def stable(season):
    """the stable, with two horses looking out of their stalls"""
    p = painted((12, 35, 119, 95), .68, season, ((3, 70, 15),), 16)
    grass_feet(p, season, ((2, -1), (71, 1)), p.h - 1)
    return p

def tradercamp(season, f):
    """the merchant's camp in the wood: a striped awning on two poles, crates and sacks under it and a small fire (3 frames)"""
    rnd = random.Random(71); p = Pic(64, 40); base = 39
    for x, top in ((3, 8), (39, 4)):
        beam(p, x, top, x, base, 2)
    line(p, 3, 9, 0, 36, hexc("#8a7450")); line(p, 40, 5, 47, 30, hexc("#8a7450")); p.rect(0, 36, 1, 4, OAK[2]); p.rect(47, 30, 1, 3, OAK[2])
    # the cloth, sagging from the taller pole to the lower
    gold = [hexc("#fff0c8"), hexc("#e8cc90"), hexc("#bd9a66"), hexc("#8c6c48")]
    teal = [hexc("#5fb0a0"), hexc("#3a857c"), hexc("#275e5e"), hexc("#193e46")]
    for x in range(1, 45):
        u = (x - 1) / 43
        top = 9 - 6 * u + 3.2 * math.sin(u * math.pi); deep = 7 + 2 * math.sin(u * math.pi)
        stripe = teal if ((x - 1) // 6) % 2 else gold
        for k in range(int(deep) + (2 if (x - 1) % 6 in (2, 3) else 1 if (x - 1) % 6 in (1, 4) else 0)):
            t = k / deep
            tone = 0 if t < .25 else 1 if t < .65 else 2
            if (x - 1) % 6 == 0: tone += 1
            if t > 1: tone = 2
            p.put(x, int(top + k), stripe[min(3, tone)])
    snowcap(p, season, 1, 45, 0, 16, deep=3)
    selout(p)
    q = Pic(64, 40)
    crate(q, 6, 29, 12, 11); crate(q, 8, 20, 9, 9); sack(q, 18, 29, 11, 11); sack(q, 26, 31, 10, 9)
    # a rolled rug and a lantern on the pole
    for x in range(27, 39):
        for y in range(26, 31):
            q.put(x, y, RED[3 if y < 28 else 2] if (x // 3) % 2 else GOLD[3 if y < 28 else 2])
    q.rect(27, 26, 2, 5, RED[1]); q.rect(29, 31, 2, 9, OAK[2]); q.rect(36, 31, 2, 9, OAK[2]); q.rect(28, 31, 11, 2, OAK[4])
    q.rows(41, 14, "..i..\n.iii.\niyyyi\niywyi\niyyyi\n.iii.", {"i": IRON[1], "y": hexc("#ffc14a"), "w": hexc("#fff6cf")})
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    q = Pic(64, 40)   # the fire in its ring of stones
    for x in range(51, 61):
        tall = 3 + 6 * max(0, 1 - abs(x - 55.5) / 5) + 2 * math.sin(x * 1.9 + f * 2.09)
        for y in range(int(tall)):
            t = y / max(1, tall)
            q.put(x, 36 - y, EMBER[5 if t < .25 and 53 < x < 58 else 4 if t < .45 else 3 if t < .7 else 2])
    q.put(54 + f, 25 - f, EMBER[4]); q.put(57 - f, 23 + f, EMBER[3])
    line(q, 50, 38, 61, 35, OAK[2], 2); line(q, 50, 35, 61, 38, OAK[3], 2)
    for x, y, w in ((48, 37, 4), (52, 38, 4), (56, 38, 4), (60, 37, 4)):
        q.rect(x, y, w, 2, MASON[3]); q.rect(x, y, w - 1, 1, MASON[5])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    grass_feet(p, season, ((2, -1), (44, 1), (46, -1), (63, 1)), base)
    return p

# ---------- small things ----------
def fish(season, f):
    """a fish on the line, flapping: head to the east"""
    p = Pic(13, 9); bend = (-1, 1)[f]
    for x in range(3, 11):
        half = 2.6 * math.sin((x - 2) / 9.4 * math.pi) ** .7; cy = 4 + (bend * .5 if x < 6 else 0)
        for y in range(9):
            if abs(y - cy) <= half: p.put(x, y, IRON[4] if y > cy + .6 else IRON[3] if y > cy - 1 else hexc("#3f6a78"))
    for k, h in ((2, 1), (1, 2), (0, 2)):
        for y in range(-h, h + 1): p.put(k + 0, 4 + bend + y * 1, hexc("#c4643c") if abs(y) == h else hexc("#e08a48"))
    p.put(9, 3, hexc("#ffffff")); p.put(10, 3, hexc("#100c14")); p.put(6, 4 + 2, hexc("#c4643c")); p.put(7, 2, hexc("#24424e"))
    selout(p)
    return p

def spearline(season, f):
    """a fishing line from the point of a spear (the top left pixel) down to a float that bobs"""
    p = Pic(9, 28); dip = f
    for y in range(0, 23 + dip):
        t = y / 23; p.put(1 + round(3.4 * t * t + .5 * math.sin(t * 3.14)), y, hexc("#e9e2cc", 210))
    x, y = 4, 22 + dip
    p.rect(x - 1, y, 3, 2, RED[3]); p.put(x - 1, y, RED[4]); p.rect(x - 1, y + 2, 3, 1, hexc("#f4ecd4")); p.put(x, y - 1, OAK[4])
    for k in range(-3 - dip, 4 + dip):
        if abs(k) > 1: p.put(x + k, 26, BROOK[6 if abs(k) < 3 else 5])
    return p

def spearbreak(season, f):
    """the two halves of a broken spear: frame 0 the point, frame 1 the butt"""
    p = Pic(18, 7)
    for x in range(2, 13):
        y = 3
        p.put(x, y, OAK[5]); p.put(x, y + 1, OAK[2])
    if f == 0:
        p.rows(10, 1, "..ww...\n.wwwii.\nwwwwiii\n.iiiid.\n..dd...", {"w": IRON[5 - 1], "i": IRON[3], "d": IRON[2]}); p.rect(9, 3, 2, 2, RED[2])
        for x, y in ((2, 2), (3, 4), (1, 4), (4, 3)): p.put(x, y, OAK[4])
        p.put(2, 3, (0, 0, 0, 0))
    else:
        p.rect(2, 3, 2, 2, IRON[2]); p.put(2, 3, IRON[4])
        for x, y in ((13, 3), (14, 2), (13, 4), (15, 3), (14, 5)): p.put(x, y, OAK[4] if y < 4 else OAK[2])
    selout(p)
    return p

def rock(season, f):
    """a thrown stone, tumbling"""
    p = Pic(10, 10); pts = [(2, 3), (5, 1), (8, 3), (8, 6), (6, 8), (3, 8), (1, 6)]
    if f: pts = [(y, 10 - x) for x, y in pts]
    for x, y in poly(pts):
        v = 3.4 - (x - 4) * .42 - (y - 4) * .55
        p.put(x, y, MASON[max(1, min(6, int(v + .5)))])
    p.put(5, 4 + f, MASON[1]); p.put(6, 5 + f, MASON[1])
    selout(p, .6)
    return p

BELL = ramp("#2c0c12 #561520 #86222a #b83a32 #e06a46 #ffb48a")
def redbell(season, f):
    """the ship's red bell on a carved post under a little roof: swung left, at rest, swung right"""
    p = Pic(26, 40); base = 39; swing = f - 1; rnd = random.Random(9)
    masonry(p, 2, 36, 12, 40, rnd, course=4)
    beam(p, 5, 8, 5, 36, 4)
    for y in (13, 18, 30):   # the carving
        p.rect(5, y, 4, 1, OAK[1]); p.put(6, y + 2, GOLD[2]); p.put(7, y + 2, GOLD[1])
    p.put(6, 25, OAK[1]); p.put(7, 24, OAK[5]); p.put(5, 24, OAK[5]); p.put(6, 23, OAK[1])
    beam(p, 8, 11, 22, 11, 3)
    beam(p, 9, 19, 15, 13, 2)
    tiles(p, [(0, 11), (8, 2), (18, 2), (26, 11)], rnd, th=3, tw=4)
    p.rect(8, 1, 10, 1, TILE[5]); p.put(12, 0, GOLD[4]); p.put(13, 0, GOLD[2])
    p.rect(0, 11, 26, 1, OAK[2])
    snowcap(p, season, 0, 26, 0, 12, deep=2)
    selout(p)
    q = Pic(26, 40); cx = 18
    for y in range(12):
        half = (1.6, 2.8, 3.4, 3.8, 3.9, 4, 4.2, 4.5, 5, 5.8, 6.4, 6.4)[y]
        ox = swing * (y + 3) * .28
        for x in range(26):
            dx = x + .5 - cx - ox
            if abs(dx) > half: continue
            v = 3 - 2.3 * dx / half + (.8 if -half * .6 < dx < -half * .25 else 0)
            if y == 11: v -= 1.4
            if y == 9: v += .8
            q.put(x, 17 + y, BELL[max(0, min(5, int(v + .5)))])
    q.rect(cx - 1 + swing, 14, 3, 3, IRON[3]); q.put(cx - 1 + swing, 14, IRON[4])
    tongue = round(swing * 5.5)
    q.rect(cx - 1 + tongue, 29, 2, 2, IRON[2]); q.put(cx - 1 + tongue, 29, IRON[4])
    line(q, cx + tongue, 31, cx + round(tongue * .5), 34, hexc("#c3a368"))
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    grass_feet(p, season, ((0, -1), (13, 1), (15, -1)), base)
    return p

# the planks of the jetty (assets/camp/jetty.png) and the raw new ones of the repair
JETTY = ramp("#2d1c24 #523034 #6f4434 #8e5c3a #a8714a #c28a5a")
NEWWOOD = ramp("#4a2a20 #8a5c34 #b8864a #d8ac66 #ecca88 #fbe4ac")
def pier_piece(season, mended):
    p = Pic(62, 30); rnd = random.Random(12); deck = 9
    def plank(x, w, r, y=deck, tilt=0):
        for i in range(w):
            yy = y + round(tilt * i / max(1, w - 1))
            p.put(x + i, yy, r[5]); 
            for k in range(1, 4): p.put(x + i, yy + k, r[3 if (i * 5 + k * 3) % 11 else 4])
            p.put(x + i, yy + 4, r[1]); p.put(x + i, yy + 5, r[1])
            if i == w - 1:
                for k in range(6): p.put(x + i, yy + k, r[0])
        if w > 4: p.put(x + 2, y + 2, GOLD[3])
    # posts first: two sound, one snapped under the gap, one broken stump leaning
    def post(x, top, bottom=30):
        for y in range(top, bottom): p.put(x, y, JETTY[4]); p.put(x + 1, y, JETTY[3]); p.put(x + 2, y, JETTY[2]); p.put(x + 3, y, JETTY[1])
        for y in (bottom - 5, bottom - 4): p.rect(x, y, 4, 1, hexc("#2f3a3a"))
    post(2, deck + 6); post(50, deck + 6)
    line(p, 6, deck + 6, 17, 28, JETTY[2], 2); line(p, 50, deck + 6, 40, 26, JETTY[2], 2)
    post(18, deck + 6 if mended else 20)
    if not mended:
        for x, h in ((18, 3), (19, 1), (20, 4), (21, 2)): p.rect(x, 20 - h, 1, h, JETTY[4 if x < 20 else 2])
    post(34, deck + 6 if mended else 23)
    if not mended:
        p.put(34, 21, JETTY[4]); p.put(34, 22, JETTY[4]); p.put(36, 22, JETTY[2])
    for x, w in ((0, 8), (8, 8)): plank(x, w, JETTY)
    for x, w in ((46, 8), (54, 8)): plank(x, w, JETTY)
    if mended:
        plank(16, 7, NEWWOOD); plank(23, 7, NEWWOOD)
        plank(30, 6, NEWWOOD, deck - 2, 4)   # one plank still being laid
        q = Pic(62, 30)
        for k in range(3): q.rect(1 + k, deck - 2 - k * 2, 13, 2, NEWWOOD[3 + k % 2]); q.rect(1 + k, deck - 1 - k * 2, 13, 1, NEWWOOD[1])
        line(q, 53, deck - 1, 58, deck - 5, OAK[4]); q.rect(56, deck - 7, 4, 3, IRON[2]); q.rect(56, deck - 7, 4, 1, IRON[4])
        selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    else:
        # the broken ends, and a plank hanging by a nail
        for x, y, n in ((16, 0, 3), (16, 2, 1), (16, 3, 4), (16, 5, 2)): p.rect(x, deck + y, n, 1, JETTY[4 if y < 2 else 2])
        for x, y, n in ((43, 1, 3), (45, 2, 1), (42, 3, 4), (44, 4, 2)): p.rect(x, deck + y, 46 - x, 1, JETTY[4 if y < 2 else 2])
        for i in range(12):
            x, y = 45 - i, deck + 3 + i * .75
            for k, t in ((0, 4), (1, 3), (2, 3), (3, 1)): p.put(x, y + k, JETTY[t])
    # the snapped mooring post on the deck
    if mended: post(46, 2, deck)
    else:
        for y in range(4, deck): p.put(46, y, JETTY[4]); p.put(47, y, JETTY[3]); p.put(48, y, JETTY[2]); p.put(49, y, JETTY[1])
        for x, h in ((46, 1), (47, 3), (49, 2)): p.rect(x, 4 - h, 1, h, JETTY[5 if x == 46 else 3])
    p.rect(46, 2 if mended else 4, 4, 1, JETTY[5])
    snowline(p, season, 1, 15, deck - (7 if mended else 0)); snowline(p, season, 47, 61, deck - 1 if not mended else deck)
    selout(p, .55)
    return p
def brokenpier(season): return pier_piece(season, False)
def pierwork(season): return pier_piece(season, True)

def statue_mask():
    """the forest statue (scripts/art/siege/skyart.png, cell 0) at the size CampExpedition draws it: 8.6 cells high"""
    im = Image.open("scripts/art/siege/skyart.png").convert("RGBA").crop((11, 0, 50, 67))
    return im.resize((30, 52), Image.NEAREST).load()

def runes(season, f):
    """marks that wake on the forest statue, blue and gold by turns, on stone that stays stone; lay it over the statue"""
    p = Pic(30, 52); stone = statue_mask()
    marks = (("#.#\n.#.\n.#.", 9, 8), ("##.\n.#.\n.##", 12, 19), ("#..#\n.##.\n.#..", 3, 17), (".#.\n###\n.#.", 16, 17), ("#.\n##\n#.", 10, 28),
             (".#.\n#.#\n.#.", 9, 33), ("##\n.#\n##", 13, 38), ("#.#\n###\n..#", 5, 42), ("###\n.#.\n#.#", 11, 45), ("#\n#\n#", 17, 44))
    for n, (mark, x, y) in enumerate(marks):
        level = .5 + .5 * math.sin((f / 4 - n * .13) * math.tau)
        gold = n % 3 == 1
        core = hexc("#ffe07a" if gold else "#8fdcff", int(150 + 105 * level)); halo = hexc("#ff9d2e" if gold else "#2f7dff", int(50 + 110 * level))
        cells = [(x + i, y + j) for j, row in enumerate(mark.split("\n")) for i, ch in enumerate(row) if ch == "#"]
        for cx, cy in cells:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                a, b = cx + dx, cy + dy
                if (a, b) not in cells and 0 <= a < 30 and 0 <= b < 52 and stone[a, b][3] > 128 and p.p[a, b][3] < halo[3]: p.put(a, b, halo)
        for cx, cy in cells:
            if stone[cx, cy][3] > 128: p.put(cx, cy, core)
    # motes rising along it
    for i in range(5):
        t = (f / 4 + i * .23) % 1
        p.put((4, 20, 8, 24, 15)[i], 44 - i * 6 - int(t * 7), hexc("#ffffff", int(230 * (1 - t))))
    return p

def ballista(season, f):
    """the great crossbow on its swivel for the tower top, shooting east: loaded, loosed, being wound"""
    p = Pic(46, 28)
    q = Pic(46, 28)   # the swivel and its foot
    beam(q, 13, 27, 19, 17, 3); beam(q, 29, 27, 23, 17, 3); beam(q, 20, 17, 20, 27, 4)
    q.rect(11, 26, 23, 2, OAK[2]); q.rect(11, 26, 23, 1, OAK[4])
    q.rect(18, 15, 8, 3, IRON[2]); q.rect(18, 15, 8, 1, IRON[4])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    tip = (33, 28, 30)[f]   # the arms spring forward when loosed
    nut = (12, tip, 21)[f]
    q = Pic(46, 28)   # the far limb of the bow, behind the stock
    pts = [(37, 11), (36, 6), (tip + (1 if f == 1 else 0), 2)]
    for (ax, ay), (bx, by) in zip(pts, pts[1:]): line(q, ax, ay, bx, by, OAK[2], 2)
    line(q, tip, 2, nut, 10, hexc("#a8987a"))
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    q = Pic(46, 28)   # the stock
    q.rect(5, 11, 36, 4, OAK[3]); q.rect(5, 11, 36, 1, OAK[5]); q.rect(5, 14, 36, 1, OAK[1])
    q.rect(5, 15, 10, 1, OAK[2])
    for x in (10, 25, 36): q.rect(x, 11, 2, 4, IRON[2]); q.put(x, 11, IRON[4])
    q.rect(39, 10, 3, 6, IRON[2]); q.rect(39, 10, 3, 1, IRON[4])
    if f != 1:   # the bolt in its groove
        x0 = nut
        q.rect(x0, 9, 42 - x0, 2, OAK[4]); q.rect(x0, 9, 42 - x0, 1, OAK[5])
        q.rows(41, 7, "i...\nii..\nwiii\nii..\ni...", {"i": IRON[2], "w": IRON[4]})
        q.rect(x0, 8, 4, 1, RED[3]); q.rect(x0, 11, 4, 1, RED[2])
    q.rect(nut - 1, 9, 2, 3, IRON[1])
    # the windlass at the butt, its handle turned while winding
    for y in range(9):
        for x in range(9):
            r = math.hypot(x - 4, y - 4)
            if r < 4.4: q.put(2 + x, 10 + y, IRON[3 if x + y < 8 else 2] if r > 2.9 else OAK[4] if r > 1.2 else IRON[4])
    hx, hy = ((0, -5), (4, -3), (-4, -3))[f]
    line(q, 6, 14, 6 + hx, 14 + hy, IRON[3]); q.rect(5 + hx, 13 + hy, 3, 2, OAK[5])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    q = Pic(46, 28)   # the near limb
    pts = [(37, 14), (36, 20), (tip + (1 if f == 1 else 0), 24)]
    for (ax, ay), (bx, by) in zip(pts, pts[1:]): line(q, ax, ay, bx, by, OAK[4], 2)
    q.rect(int(pts[-1][0]), 23, 2, 3, IRON[3])
    line(q, tip, 24, nut, 13, hexc("#d8caa8"))
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    if season == "winter":
        for x in range(8, 39, 1):
            if (x * 5) % 7 < 4: p.put(x, 11, SNOW[4 if x < 24 else 3])
    return p

def bolt(season):
    """the ballista's bolt in flight, pointing east"""
    p = Pic(16, 7)
    p.rect(2, 3, 10, 1, OAK[5]); p.rect(2, 4, 10, 1, OAK[2])
    p.rows(11, 1, "i...\niwi.\nwwwi\niii.\nd...", {"w": IRON[4], "i": IRON[3], "d": IRON[2]})
    for x in range(4): p.put(1 + x, 2 - (x < 2), RED[3]); p.put(1 + x, 5 + (x < 2), RED[2])
    selout(p)
    return p

def mouse(season, f):
    """a mouse, east: two steps"""
    p = Pic(11, 7); fur = ramp("#2a2026 #5a4c4c #857470 #b4a29a")
    for x in range(2, 8):
        for y in range(1, 5):
            if ((x - 4.6) / 3.2) ** 2 + ((y - 3.4) / 2.2) ** 2 <= 1: p.put(x, y, fur[3 if y < 3 and x < 6 else 2])
    p.rect(7, 3, 2, 2, fur[2]); p.put(9, 4, hexc("#d8988e")); p.put(7, 1, fur[2]); p.put(7, 2, hexc("#d8988e")); p.put(8, 3, hexc("#0c080c"))
    for x, y in (((2, 4), (1, 3), (1, 2)) if f else ((2, 4), (1, 4), (0, 3))): p.put(x, y, hexc("#b87c74"))
    for x in ((3, 7) if f else (4, 6)): p.put(x, 5, fur[1])
    selout(p)
    return p

def zzz(season, f):
    """sleep, drifting up: three tiny Zs that take turns"""
    p = Pic(14, 15)
    def z(x, y, n, a):
        c = hexc("#eef4ff", a)
        p.rect(x, y, n, 1, c); p.rect(x, y + n - 1, n, 1, c)
        for k in range(1, n - 1): p.put(x + n - 1 - k, y + k, c)
    for i in range(3):
        u = (i + f / 3) / 3   # 0 at the sleeper's head, 1 where it fades out
        z(1 + round(u * 8), 10 - round(u * 10), 3 + int(u * 3), int(255 - 130 * u * u))
    selout(p, .7)
    return p

def barkmark(season, f):
    """the dog gives the alarm: an exclamation between arcs of sound"""
    p = Pic(21, 14)
    p.rect(9, 2, 3, 6, GOLD[3]); p.rect(9, 2, 1, 6, GOLD[4]); p.rect(10, 8, 1, 1, GOLD[2]); p.rect(9, 10, 3, 2, GOLD[3]); p.put(9, 10, GOLD[4])
    for side in (-1, 1):
        for n, (r, a) in enumerate(((5.5, 255), (8.5, 210))):
            if n > f: continue
            for k in range(-3, 4):
                t = k / 3 * .7
                p.put(round(10 + side * r * math.cos(t)), round(6 + (r * .9) * math.sin(t)), hexc("#ffe9a8", a))
    selout(p, .75)
    return p

def torch(season, f):
    """a hand torch: a wrapped stick and its flame, four frames"""
    p = Pic(7, 14)
    p.rect(3, 8, 1, 6, OAK[4]); p.rect(4, 8, 1, 6, OAK[2]); p.rect(2, 7, 4, 2, IRON[2]); p.rect(2, 7, 2, 1, IRON[4])
    selout(p)
    flame = ("""
..1....
..2....
.123...
.2332..
12443..
.2452..
..33...""", """
.......
...1...
..21...
.1332..
.23441.
.2453..
..32...""", """
.1.....
...2...
..231..
.2342..
.34531.
12553..
..33...""", """
....1..
..1....
..32...
..2421.
.2443..
.2552..
..33...""")[f]
    p.rows(0, 0, flame, {str(i): EMBER[i] for i in range(1, 6)})
    return p

HORN = ramp("#1e1418 #3c2c2e #5e4a44 #86705e #ae987a #d8c4a0")
BRONZE = ramp("#3a1c08 #8a4a10 #cc7c18 #f4ac2c #ffe27c")
def warhorn(season, f):
    """the horn behind the gate, on a short oak post: frame 0 hangs still, frame 1 is lifted and blown (the bell to the east)"""
    p = Pic(18, 26); base = 25; rnd = random.Random(14)
    beam(p, 4, 6, 4, 23, 3)
    beam(p, 1, 5, 12, 5, 2)
    line(p, 6, 11, 9, 7, OAK[2])   # the brace under the crossbar
    p.rect(3, 3, 5, 2, OAK[4]); p.rect(3, 3, 5, 1, OAK[5])
    masonry(p, 1, 22, 10, 26, rnd, course=4)
    snowline(p, season, 1, 13, 4)
    selout(p)
    q = Pic(18, 26)
    # the horn: a tapering curve from the mouthpiece in the west to the wide bell in the east
    a, b, c = ((2.5, 11.5), (5, 21), (15, 14.5)) if f == 0 else ((1.5, 13), (8, 17), (15, 8))
    pts = []
    for k in range(41):
        t = k / 40
        pts.append(((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1], .65 + 2.5 * t ** 1.5, t))
    for y in range(26):
        for x in range(18):
            best = None
            for cx, cy, r, t in pts:
                d = math.hypot(x + .5 - cx, y + .5 - cy)
                if d <= r and (best is None or d / r < best[0]): best = (d / r, cx, cy, r, t)
            if not best: continue
            _, cx, cy, r, t = best
            light = (-(x + .5 - cx) * .5 - (y + .5 - cy) * .86) / max(1, r)
            band = .12 < t < .2 or .5 < t < .59 or t > .9
            tones = BRONZE if band else HORN
            q.put(x, y, tones[max(1, min(len(tones) - 1, int((2.6 if band else 3) + light * 2.4 + .5)))])
    ex, ey = c[0], c[1]
    for dy in (-1, 0, 1): q.put(ex + (0 if f == 0 else -(dy < 0)), ey + dy, BRONZE[0])   # the dark of the bell
    q.put(a[0] - 1, a[1] - (f == 0), BRONZE[3])
    selout(q)
    # the cord it hangs by
    cord = hexc("#c3a368")
    if f == 0:
        line(p, 9, 7, 5, 14, cord); line(p, 10, 7, 12, 15, cord)
    else:
        line(p, 9, 7, 6, 13, cord); line(p, 10, 7, 11, 11, cord)
    p.im.alpha_composite(q.im); p.p = p.im.load()
    if f == 1:   # the call going out
        for x, y in ((17, 4), (17, 7), (16, 2), (17, 11)): p.put(x, y, hexc("#fff0c0", 220))
    grass_feet(p, season, ((0, -1), (10, 1), (12, -1)), base)
    return p

# ---------- the sheet ----------
PIECES = [("workshop", workshop, 1), ("pikestall", pikestall, 1), ("firebarrel", firebarrel, 1), ("splinters", splinters, 3), ("mound", mound, 1), ("boulder", boulder, 1), ("stream", stream, FRAMES), ("tuft", tuft, 2), ("cross", cross, 1), ("stump", stump, 1), ("post", post, 4),
          ("shield", shield, 1), ("banner", banner, 1), ("sword", sword, 1), ("ring", ring, 1), ("house", house, 1), ("hare", hare, 5),
          ("scaffold", scaffold, 1), ("smithy", smithy, 3), ("alarm", alarm, 1),
          ("waterwheel", waterwheel, FRAMES), ("farmhouse", farmhouse, 2), ("bakery", bakery, 4), ("loaf", loaf, 1), ("stable", stable, 1),
          ("tradercamp", tradercamp, 3),
          ("fish", fish, 2), ("spearline", spearline, 2), ("spearbreak", spearbreak, 2), ("rock", rock, 2), ("redbell", redbell, 3),
          ("brokenpier", brokenpier, 1), ("pierwork", pierwork, 1), ("runes", runes, 4), ("ballista", ballista, 3), ("bolt", bolt, 1),
          ("mouse", mouse, 2), ("zzz", zzz, 3), ("barkmark", barkmark, 2), ("torch", torch, 4), ("warhorn", warhorn, 2)]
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
