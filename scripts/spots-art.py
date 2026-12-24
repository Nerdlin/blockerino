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
def smithy(season, f):
    """the smith's stone forge: slate on oak, a brick chimney (mouth at SMOKE), the bellows, the anvil and a fire that breathes"""
    rnd = random.Random(5); p = Pic(66, 56); base = 55
    masonry(p, 9, 31, 53, 51, rnd, course=5, moss=GRASS[season] if season != "winter" else None)
    masonry(p, 7, 51, 55, 56, rnd, r=SLATE, course=5, light=.3)   # the plinth
    p.rect(7, 50, 48, 1, MASON[5]); p.rect(9, 50, 44, 1, MASON[4])
    for x in range(9, 53):   # the shadow of the eaves
        for y in range(34, 37):
            if p.on(x, y): p.put(x, y, mix(p.p[x, y], DARK, .5 - (y - 34) * .15))
    for x in (8, 50): beam(p, x, 31, x, 50, 4)
    beam(p, 8, 31, 53, 31, 3)
    for x0, x1 in ((12, 17), (49, 44)): beam(p, x0, 40 if x0 < 30 else 40, x1, 34, 2)
    chimney(p, 42, 3, 9, 27, rnd, season)
    roof = [(3, 31), (13, 13), (47, 13), (58, 31)]
    tiles(p, roof, rnd, r=SLATE, th=4, tw=6)
    chimney(p, 42, 3, 9, 14, rnd, season)
    for x in range(42, 51):   # the lead flashing and the shadow where the brick leaves the slates
        p.put(x, 17, SLATE[5 if x < 46 else 4]); p.put(x + 2, 18, SLATE[1]); p.put(x + 2, 19, SLATE[1])
    beam(p, 3, 30, 13, 13, 3); beam(p, 47, 13, 57, 30, 3)
    p.rect(12, 11, 30, 1, OAK[4]); p.rect(12, 12, 30, 2, OAK[2])
    for x in range(14, 42, 7): p.put(x, 11, OAK[5])
    p.rect(3, 31, 55, 1, OAK[4]); p.rect(4, 32, 53, 1, OAK[1])
    snowcap(p, season, 3, 58, 9, 31, deep=3)
    snowline(p, season, 4, 41, 30)

    # tools on the wall: tongs, a hammer, a horseshoe
    p.rect(14, 35, 16, 1, OAK[4]); p.rect(14, 36, 16, 1, OAK[1])
    for x, l in ((16, 7), (19, 6)): line(p, x, 37, x + (1 if x == 16 else -1), 37 + l, IRON[3]); p.put(x, 37, IRON[4])
    p.rect(23, 37, 1, 6, OAK[5]); p.rect(21, 37, 5, 2, IRON[2]); p.rect(21, 37, 5, 1, IRON[4])
    p.rows(27, 37, ".ii.\ni..i\ni..i\ni..i", {"i": IRON[3]})
    selout(p)

    # the hearth: an arch of voussoirs, and the fire in it
    ax, aw, spring = 33, 16, 42
    for x in range(-3, aw + 3):
        for y in range(34, 51):
            dx = x + .5 - aw / 2; inner = math.hypot(dx / (aw / 2), min(0, y + .5 - spring) / 6.2)
            outer = math.hypot(dx / (aw / 2 + 3), min(0, y + .5 - spring) / 9.2)
            if inner < 1: p.put(ax + x, y, DARK)
            elif outer < 1:
                stone = int((math.atan2(spring - y, dx) if y < spring else (0 if dx > 0 else 3.1)) * 4) if y < spring else y // 3
                v = 4 - 1.6 * (x + 3) / (aw + 6) + (stone % 2) * .8
                p.put(ax + x, y, MASON[1] if inner < 1.14 and y >= spring - 7 and (stone + y) % 5 == 0 else MASON[max(2, min(6, int(v + .5)))])
    p.put(ax + aw // 2, 33, MASON[6]); p.put(ax + aw // 2 - 1, 33, MASON[6])
    for x in range(aw):   # coals and tongues of flame
        u = (x + .5) / aw
        tall = 2 + 6.5 * math.sin(math.pi * u) + 2.2 * math.sin(x * 1.7 + f * 2.09) + 1.2 * math.sin(x * .7 - f * 2.09)
        for y in range(int(min(tall, 11))):
            t = y / max(1, tall); cy = 49 - y
            if p.p[ax + x, cy] == DARK: p.put(ax + x, cy, EMBER[5 if t < .2 and .3 < u < .7 else 4 if t < .4 else 3 if t < .65 else 2 if t < .85 else 1])
        p.put(ax + x, 50, EMBER[1 + (x * 5 + f) % 3]); p.put(ax + x, 49, EMBER[2 + (x * 3 + f * 2) % 3] if (x + f) % 2 else EMBER[1])
    for x in range(8, 58):   # its light on the stones round it
        for y in range(30, 56):
            d = math.hypot((x - 41) / 17, (y - 46) / 14)
            if d < 1 and p.on(x, y) and not (ax <= x < ax + aw and y > 35): p.put(x, y, mix(p.p[x, y], (255, 150, 60, 255), (1 - d) * (.3 + .06 * f)))
    for i in range(5):   # sparks
        t = (f / 3 + i * .37) % 1
        p.put(36 + (i * 5) % 11 + math.sin(t * 6 + i) * 2, 36 - t * 14, EMBER[5 if t < .3 else 4 if t < .6 else 3])

    # the bellows, pumping
    q = Pic(66, 56); squeeze = (0, 2, 3)[f]
    fill(q, [(21, 42 + squeeze), (31, 46), (31, 48), (21, 50)], ramp("#000000 #4a2618 #6e3a22")[2])
    for k in range(1, 4): line(q, 22, 42 + squeeze + k * (8 - squeeze) / 4, 30, 46 + k * .5, hexc("#3a1c14"))
    line(q, 19, 41 + squeeze, 31, 45, OAK[5], 2); line(q, 19, 50, 31, 48, OAK[3], 2); line(q, 17, 40 + squeeze, 20, 41 + squeeze, OAK[4], 2)
    q.rect(31, 46, 4, 2, IRON[3]); q.rect(31, 46, 4, 1, IRON[4])
    q.rect(24, 51, 3, 5, OAK[2]); q.rect(24, 51, 1, 5, OAK[4])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()

    wide = Pic(72, 56); wide.im.paste(p.im, (6, 0)); p = wide; p.p = p.im.load()
    q = Pic(72, 56)   # the anvil on its stump
    for x in range(8, 17):
        for y in range(48, 56):
            half = 4 + (y - 53) * .9 if y > 53 else 4
            if abs(x - 12) <= half: q.put(x, y, OAK[4 if x < 10 else 3 if x < 14 else 2] if x % 3 else OAK[2])
    q.rect(8, 47, 9, 1, OAK[5]); q.rect(10, 48, 5, 1, OAK[4])
    q.rows(3, 40, """
.....hhhhhhhhhhhhh
..hhhmmmmmmmmmmmmm
.smmmmmmmmmmmmmmmd
....sss.mmmmmmddd.
.........mmmmdd...
.........mmmmd....
.......hmmmmmmmd..
.......sddddddds..""", {"h": IRON[4], "m": IRON[2], "d": IRON[1], "s": IRON[1]})
    q.put(9, 40, hexc("#ffffff"))
    if f == 1: q.put(12, 39, EMBER[5]); q.put(14, 38, EMBER[4])
    q.rect(11, 39, 6, 1, EMBER[3 + f % 2]); q.put(17, 39, IRON[3])   # a bar still hot
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    q = Pic(72, 56); barrel(q, 61, 44, 9, 12)
    for i in range(2, 8): q.put(61 + i, 44, BROOK[3 if i != 3 + f else 4])
    line(q, 67, 44, 69, 37, OAK[4]); q.rect(68, 35, 3, 3, IRON[2])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    grass_feet(p, season, ((0, -1), (2, 1), (24, 1), (70, 2), (71, -1)), base)
    return p

def house(season):
    """the house for hire: half-timbered on a stone foot, a tiled roof, a lit door and the sign of the coin"""
    rnd = random.Random(31); p = Pic(70, 56); base = 55
    def plaster(x0, y0, x1, y1):
        for x in range(x0, x1):
            for y in range(y0, y1):
                p.tone(x, y, PLASTER, .9 - .34 * (x - x0) / (x1 - x0) - (.22 if y < y0 + 3 else 0) + (rnd.random() - .5) * .16, dither=.4)
    plaster(10, 27, 60, 49)
    masonry(p, 8, 48, 62, 56, rnd, course=4, moss=GRASS[season] if season != "winter" else None)
    p.rect(8, 47, 54, 1, MASON[5])
    for x in (10, 25, 42, 57): beam(p, x, 27, x, 46, 3)
    beam(p, 10, 27, 59, 27, 3); beam(p, 10, 45, 59, 45, 2); beam(p, 10, 36, 25, 36, 2); beam(p, 43, 36, 59, 36, 2)
    beam(p, 13, 45, 24, 38, 2); beam(p, 56, 45, 45, 38, 2)
    chimney(p, 49, 3, 7, 20, rnd, season)
    roof = [(2, 27), (16, 7), (54, 7), (68, 27)]
    tiles(p, roof, rnd, th=4, tw=5)
    chimney(p, 49, 3, 7, 9, rnd, season)
    p.rect(49, 12, 7, 1, SLATE[4]); p.rect(51, 13, 7, 2, TILE[0])
    beam(p, 2, 26, 16, 7, 3); beam(p, 54, 7, 67, 26, 3)
    p.rect(15, 5, 34, 1, TILE[5]); p.rect(15, 6, 34, 2, TILE[2])
    for x in range(18, 48, 4): p.put(x, 6, TILE[0]); p.put(x + 1, 5, TILE[4])
    p.rect(2, 27, 67, 1, OAK[4]); p.rect(3, 28, 65, 1, OAK[1])
    # a little dormer with a light in it
    fill(p, [(24, 20), (30, 12), (36, 20)], PLASTER[2])
    window(p, 28, 17, 4, 5)
    for k in range(8):
        p.rect(22 + k, 20 - k, 2, 2, OAK[4 if k % 3 else 3]); p.rect(36 - k, 20 - k, 2, 2, OAK[2])
    p.rect(29, 12, 2, 2, OAK[5]); p.rect(24, 24, 13, 1, TILE[0])
    snowcap(p, season, 2, 68, 2, 27, deep=3)
    snowline(p, season, 3, 68, 26)
    selout(p)
    # the door stands open, warm inside
    for x in range(12):
        for y in range(31, 56):
            d = math.hypot((x - 5.5) / 6, min(0, y - 37) / 6)
            if d >= 1.18: continue
            if d >= .92 or x in (0, 11): p.put(28 + x, y, OAK[5 if x < 6 else 2]); continue
            v = 1 - math.hypot((x - 3) / 10, (y - 43) / 14)
            p.put(28 + x, y, EMBER[5] if v > .82 else EMBER[4] if v > .55 else EMBER[3] if v > .3 else EMBER[2])
    for y in range(34, 54): p.put(36, y, OAK[3]); p.put(37, y, OAK[4]); p.put(38, y, OAK[2])
    p.put(36, 45, GOLD[3]); p.rect(26, 54, 16, 2, MASON[4]); p.rect(26, 54, 16, 1, MASON[5])
    window(p, 15, 33, 6, 7); window(p, 49, 33, 6, 7)
    for wx in (15, 49):   # a box of herbs under each
        p.rect(wx - 1, 43, 8, 2, OAK[3]); p.rect(wx - 1, 43, 8, 1, OAK[5])
        for i in range(8):
            if season != "winter": p.put(wx - 1 + i, 42 - (i * 3 % 2), GRASS[season][2 + i % 2]); 
            else: p.put(wx - 1 + i, 42, SNOW[3 if i < 5 else 2])
        if season in ("spring", "summer"): p.put(wx + 1, 41, hexc("#f6d0e0")); p.put(wx + 4, 41, hexc("#fff0b4"))
    # the sign with a coin on an iron arm
    p.rect(41, 29, 12, 1, IRON[2]); p.put(43, 30, IRON[3]); p.put(50, 30, IRON[3])
    for y in range(7):
        for x in range(9):
            r = math.hypot(x - 4, (y - 3) * 1.15)
            if r < 4.4: p.put(42 + x, 31 + y, GOLD[0] if r > 3.6 else GOLD[4] if x + y < 5 else GOLD[3] if x + y < 9 else GOLD[2])
    p.rect(46, 32, 1, 5, GOLD[1])
    barrel(p, 1, 45, 7, 11)
    grass_feet(p, season, ((0, -1), (8, 2), (61, 1), (64, -2), (68, 1)), base)
    return p

def workshop(season):
    """where the engine is built: an open shed under thatch, its bench and tools, a spare wheel, a ladder and the sign"""
    rnd = random.Random(23); p = Pic(58, 44); base = 43
    straw = GRASS[season] if False else ramp("#33211a #5a3c1f #876029 #b58a37 #d9b252 #f4d887")
    dark = ramp("#150e14 #221519 #332020 #46302a #5a3e30")
    for x in range(9, 49):   # the back wall of boards, in the shade of the roof
        for y in range(20, 42):
            board = (x - 9) // 5
            v = 3 - (y < 25) * 1.6 - (x - 9) / 40 + ((board * 7) % 3 - 1) * .5
            p.put(x, y, dark[0] if (x - 9) % 5 == 4 else dark[max(1, min(4, int(v + .5)))])
        if (x - 9) % 5 == 1: p.put(x, 27, IRON[2]); p.put(x, 36, IRON[2])
    # tools hung on it: a saw, a mallet, a coil of rope
    line(p, 14, 24, 22, 26, IRON[3], 2); line(p, 14, 24, 22, 26, IRON[4]); p.rect(22, 25, 3, 4, OAK[4])
    p.rect(27, 24, 5, 3, OAK[4]); p.rect(27, 24, 5, 1, OAK[5]); p.rect(29, 27, 1, 5, OAK[3])
    for y in range(8):
        for x in range(8):
            r = math.hypot(x - 3.5, y - 3.5)
            if 2 < r < 4: p.put(36 + x, 23 + y, hexc("#c3a368") if x + y < 7 else hexc("#86683c"))
    # the bench, an iron gear and a vice on it
    p.rect(13, 33, 31, 1, OAK[5]); p.rect(13, 34, 31, 2, OAK[3]); p.rect(13, 36, 31, 1, OAK[1])
    for x in (15, 40): p.rect(x, 36, 3, 7, OAK[2]); p.rect(x, 36, 1, 7, OAK[4])
    line(p, 17, 40, 40, 40, OAK[2], 2)
    for y in range(7):
        for x in range(7):
            r = math.hypot(x - 3, y - 3)
            if 1 <= r < 2.6 or (r < 3.6 and (x == 3 or y == 3 or abs(x - 3) == abs(y - 3))): p.put(19 + x, 26 + y, IRON[4 if x + y < 5 else 2])
    p.rect(32, 29, 6, 4, IRON[2]); p.rect(32, 29, 6, 1, IRON[4]); p.rect(33, 27, 1, 2, IRON[3]); p.rect(36, 27, 1, 2, IRON[3])
    masonry(p, 7, 41, 13, 44, rnd, course=3); masonry(p, 46, 41, 52, 44, rnd, course=3)
    for x in (8, 47): beam(p, x, 20, x, 41, 4)
    beam(p, 8, 20, 50, 20, 3)
    beam(p, 12, 27, 18, 22, 2); beam(p, 46, 27, 40, 22, 2)
    # thatch combed downward, laid in three courses, each casting its shade on the one below; ragged at the eaves
    ragged = {x: rnd.randint(0, 2) for x in range(58)}
    for x, y in poly([(1, 26), (15, 5), (43, 5), (57, 26)]):
        if y >= 24 + ragged[x]: continue
        course = (y - 5) % 7
        comb = (x * 5 + (x // 3) * 2 + (y - 5) // 7 * 3) % 7
        v = 3.9 - 2.4 * (x / 58) + (1 if course == 5 else 0) - (1.7 if course == 0 and y > 6 else 0) - (.6 if course == 6 else 0) + (-.8 if comb == 0 else .5 if comb == 3 else 0) + (rnd.random() - .5) * .7
        p.put(x, y, straw[max(0, min(5, int(v + .5)))])
    p.rect(17, 3, 24, 1, straw[5]); p.rect(16, 4, 26, 2, OAK[3])
    for x in range(19, 40, 5): p.rect(x, 3, 2, 4, OAK[4]); p.put(x + 1, 6, OAK[1])
    snowcap(p, season, 2, 56, 1, 24, deep=3)
    snowline(p, season, 8, 30, 18); snowline(p, season, 14, 28, 11, 8)
    selout(p)
    q = Pic(58, 44)   # the ladder
    for k in range(27):
        x = 51 - k * .3; q.put(x, base - k, OAK[5]); q.put(x + 1, base - k, OAK[3]); q.put(x + 5, base - k, OAK[4]); q.put(x + 6, base - k, OAK[2])
        if k % 5 == 2: q.rect(round(x) + 2, base - k, 3, 1, OAK[5])
    for y in range(15):   # a spare wheel, iron shod
        for x in range(15):
            d = math.hypot(x - 7, y - 7); a = math.atan2(y - 7, x - 7)
            if d >= 7.4: continue
            if d > 6.2: c = IRON[4 if x + y < 11 else 2 if x + y < 18 else 1]
            elif d > 4.4: c = OAK[5 if x + y < 10 else 4 if x + y < 17 else 3]
            elif d < 1.9: c = IRON[4] if x + y < 13 else IRON[2]
            elif abs(math.sin(a * 4)) < .36: c = OAK[4]
            else: continue
            q.put(1 + x, 29 + y, c)
    q.rect(24, 12, 11, 8, OAK[1]); q.rect(25, 13, 9, 6, OAK[5]); q.rect(25, 18, 9, 1, OAK[4])   # the sign: an engine's arm
    line(q, 26, 17, 31, 14, OAK[2]); q.rect(26, 17, 7, 1, OAK[1]); q.rect(31, 13, 2, 2, MASON[2]); q.put(27, 18, OAK[1]); q.put(31, 18, OAK[1])
    q.rect(44, 21, 1, 4, IRON[2])
    q.rows(42, 25, ".iii.\niyyyi\niywyi\niyyyi\n.iii.", {"i": IRON[1], "y": hexc("#ffc14a"), "w": hexc("#fff6cf")})
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    grass_feet(p, season, ((1, -1), (19, 1), (55, 2), (57, -1)), base)
    return p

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

def farmhouse(season, f):
    """the stone house of a farm that has grown: frame 0 by day, frame 1 with the windows warm; chimney mouth at SMOKE"""
    rnd = random.Random(41); p = Pic(56, 50); base = 49; night = f == 1
    masonry(p, 6, 27, 50, 46, rnd, moss=GRASS[season] if season != "winter" else None)
    masonry(p, 4, 45, 52, 50, rnd, r=SLATE, course=5, light=.3)
    p.rect(4, 45, 48, 1, MASON[5])
    for y in range(27, 45):   # dressed corner stones
        for x0 in (6, 46):
            w = 4 if (y // 4) % 2 else 3; x = x0 if x0 < 20 else 50 - w
            if y % 4 == 3: p.rect(x, y, w, 1, MASON[1])
            else: p.rect(x, y, w, 1, MASON[6 if y % 4 == 0 and x0 < 20 else 5 if x0 < 20 or y % 4 == 0 else 4])
    for x in range(6, 50):
        for y in range(28, 31): p.put(x, y, mix(p.p[x, y], DARK, .55 - (y - 28) * .17))
    chimney(p, 38, 3, 8, 16, rnd, season)
    tiles(p, [(1, 28), (12, 8), (44, 8), (55, 28)], rnd, th=4, tw=5)
    chimney(p, 38, 3, 8, 9, rnd, season)
    p.rect(38, 12, 8, 1, SLATE[4]); p.rect(40, 13, 8, 2, TILE[0])
    beam(p, 1, 27, 12, 8, 3); beam(p, 44, 8, 54, 27, 3)
    p.rect(11, 6, 27, 1, TILE[5]); p.rect(11, 7, 27, 2, TILE[2])
    for x in range(14, 36, 4): p.put(x, 7, TILE[0]); p.put(x + 1, 6, TILE[4])
    p.rect(1, 28, 55, 1, OAK[4]); p.rect(2, 29, 53, 1, OAK[1])
    snowcap(p, season, 1, 55, 2, 29, deep=3)
    snowline(p, season, 2, 55, 27)
    selout(p)
    # an arched door of planks, and two windows with shutters
    for x in range(10):
        for y in range(30, 49):
            d = math.hypot((x - 4.5) / 5, min(0, y - 36) / 5.6)
            if d >= 1.25: continue
            if d >= .92 or x in (0, 9): p.put(23 + x, y, MASON[6 if x < 5 else 4] if (y // 3 + x) % 4 else MASON[2])
            else: p.put(23 + x, y, OAK[1] if x % 3 == 0 else OAK[3 if x < 5 else 2])
    p.put(30, 41, GOLD[3]); p.rect(24, 36, 7, 1, IRON[1]); p.rect(24, 45, 7, 1, IRON[1])
    p.rect(21, 48, 14, 2, MASON[4]); p.rect(21, 48, 14, 1, MASON[5])
    for wx in (13, 38):
        window(p, wx, 34, 6, 6, lit=night)
        for x, tone in ((wx - 3, 4), (wx + 7, 3)):
            p.rect(x, 33, 2, 8, OAK[tone]); p.rect(x, 35, 2, 1, OAK[1]); p.rect(x, 38, 2, 1, OAK[1])
    window(p, 26, 18, 4, 4, lit=night)
    fill(p, [(23, 17), (28, 12), (33, 17)], OAK[3]); beam(p, 22, 17, 28, 12, 2); beam(p, 32, 17, 28, 12, 2)
    snowline(p, season, 24, 32, 12)
    if night:
        for wx in (13, 38):
            for x in range(wx - 2, wx + 8): 
                for y in (43, 44): p.put(x, y, mix(p.p[x, y], (255, 170, 80, 255), .34))
    # a bench, a milk churn
    p.rect(8, 45, 12, 1, OAK[5]); p.rect(8, 46, 12, 1, OAK[2]); p.rect(9, 47, 1, 3, OAK[2]); p.rect(18, 47, 1, 3, OAK[1])
    barrel(p, 46, 39, 8, 11)
    for i in range(2, 7): p.put(46 + i, 39, BROOK[3])
    grass_feet(p, season, ((0, -1), (2, 1), (36, 1), (54, 2), (55, -1)), base)
    return p

def loaf_on(p, x, y):
    crust = ramp("#4a2410 #8a4a1a #c0782c #e0a448 #f6d480")
    p.rows(x, y, ".23443.\n2344332\n1232221\n.11111.", {str(i): crust[i] for i in range(5)})
    p.put(x + 2, y + 1, crust[1]); p.put(x + 4, y + 1, crust[1])

def loaf(season):
    p = Pic(9, 6); loaf_on(p, 1, 1); selout(p)
    return p

def bakery(season, f):
    """the baker's oven house: a domed stone oven, a shelf for 0..3 loaves (the frame) in front; chimney mouth at SMOKE"""
    rnd = random.Random(52); p = Pic(50, 46); base = 45
    masonry(p, 5, 22, 45, 42, rnd, moss=None, light=.25)
    masonry(p, 3, 41, 47, 46, rnd, r=SLATE, course=5)
    p.rect(3, 41, 44, 1, MASON[5])
    for x in (5, 42): beam(p, x, 22, x, 41, 3)
    chimney(p, 33, 3, 8, 16, rnd, season)
    tiles(p, [(1, 24), (10, 9), (38, 9), (49, 24)], rnd, th=4, tw=5)
    chimney(p, 33, 3, 8, 9, rnd, season)
    p.rect(33, 12, 8, 1, SLATE[4]); p.rect(35, 13, 7, 2, TILE[0])
    beam(p, 1, 23, 10, 9, 3); beam(p, 38, 9, 48, 23, 3)
    p.rect(9, 7, 23, 1, TILE[5]); p.rect(9, 8, 23, 2, TILE[2])
    p.rect(1, 24, 49, 1, OAK[4]); p.rect(2, 25, 47, 1, OAK[1])
    for x in range(5, 45):
        for y in range(26, 29): p.put(x, y, mix(p.p[x, y], DARK, .55 - (y - 26) * .17))
    snowcap(p, season, 1, 49, 2, 25, deep=3)
    snowline(p, season, 2, 49, 23)
    selout(p)
    # the oven: a brick dome with the embers in its mouth
    for x in range(8, 25):
        for y in range(27, 41):
            d = math.hypot((x - 16) / 8.6, min(0, y - 35) / 8.4)
            if d < 1:
                brick = (y % 3 == 0) or (x + (y // 3) * 2) % 5 == 0
                v = 4.4 - 2.6 * (x - 8) / 17 - 1 * (d > .85)
                p.put(x, y, BRICK[1] if brick else BRICK[max(1, min(5, int(v + .5)))])
    for x in range(12, 21):
        for y in range(31, 40):
            d = math.hypot((x - 16) / 4.3, min(0, y - 35) / 4.4)
            if d < 1: p.put(x, y, DARK if y < 36 else EMBER[1 if abs(x - 16) > 3 else 2 if y < 37 else 4 if (x + y) % 3 else 5 if y < 39 else 3])
    for x in range(11, 22): p.put(x, 40, MASON[6 if x < 16 else 4])
    # the long peel the bread comes out on, a small window, a string of herbs
    line(p, 39, 27, 37, 40, OAK[4]); p.rect(38, 26, 4, 4, OAK[5]); p.rect(38, 29, 4, 1, OAK[2])
    window(p, 28, 29, 5, 5)
    p.rect(9, 26, 14, 1, OAK[2])
    for x in (11, 15, 20): p.rect(x, 27, 2, 3, GRASS["summer"][2]); p.put(x, 27, GRASS["summer"][3]); p.put(x + 1, 30, GRASS["summer"][1])
    # the shelf before the house, on two legs
    q = Pic(50, 46)
    for x in (24, 43): q.rect(x, 38, 2, 8, OAK[3]); q.rect(x, 38, 1, 8, OAK[4])
    q.rect(21, 37, 27, 2, OAK[4]); q.rect(21, 37, 27, 1, OAK[5]); q.rect(22, 39, 25, 1, OAK[2])
    line(q, 25, 45, 42, 40, OAK[2])
    for i in range(f): loaf_on(q, 23 + i * 8, 33)
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    q = Pic(50, 46); sack(q, 0, 36, 9, 10); selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    grass_feet(p, season, ((10, -1), (22, 1), (47, 2), (49, -1)), base)
    return p

def stable(season):
    """an open timber stall for one horse: a board roof on posts, a manger of hay, bales, a bucket and a saddle on the rail"""
    rnd = random.Random(63); p = Pic(58, 46); base = 45
    hay = ramp("#4a3010 #7a5418 #ac8026 #d6aa3c #f0d068")
    dark = ramp("#150e14 #221519 #332020 #46302a #5a3e30")
    for x in range(6, 52):   # the back wall
        for y in range(14, 45):
            board = (x - 6) // 6
            v = 3.1 - (y < 22) * 1.7 - (x - 6) / 46 * .9 + ((board * 5) % 3 - 1) * .5 + (.6 if (x - 6) % 6 == 0 else 0)
            p.put(x, y, dark[0] if (x - 6) % 6 == 5 else dark[max(1, min(4, int(v + .5)))])
    for y in range(20, 27):   # a small window on the sky
        for x in range(12, 19): p.put(x, y, hexc("#587a98") if x + y < 36 else hexc("#35506e"))
    p.rect(11, 19, 9, 1, OAK[2]); p.rect(11, 27, 9, 1, OAK[4]); p.rect(15, 20, 1, 7, OAK[1]); p.rect(11, 19, 1, 9, OAK[2]); p.rect(19, 19, 1, 9, OAK[2])
    for y in range(8):   # a horseshoe and a bridle on the wall
        for x in range(7):
            r = math.hypot(x - 3, y - 3)
            if 1.8 < r < 3.4 and not (y > 4 and abs(x - 3) < 2): p.put(28 + x, 20 + y, IRON[4 if x < 3 else 2])
    line(p, 39, 18, 39, 27, OAK[4]); line(p, 39, 27, 43, 30, OAK[4]); line(p, 43, 30, 45, 24, OAK[3]); line(p, 45, 24, 43, 18, OAK[3]); p.rect(40, 28, 2, 2, IRON[3])
    for x in range(6, 52):   # straw on the floor
        for y in range(42, 45):
            if rnd.random() < .35 + (y - 42) * .3: p.put(x, y, hay[rnd.randint(1, 3)])
    # the manger of hay, in the east of the stall
    for x in range(33, 49):
        top = 30 - int(3.6 * math.sin((x - 33) / 15 * math.pi)) - (x * 7) % 3
        for y in range(top, 35): p.put(x, y, hay[max(0, min(4, int(3.6 - (x - 33) / 9 + (y == top) - ((x * 3 + y * 5) % 7 == 0) * 2 - (y - top > 3))))])
    p.rect(32, 34, 18, 2, OAK[5]); p.rect(32, 36, 18, 5, OAK[3]); p.rect(32, 40, 18, 1, OAK[1])
    for x in range(34, 49, 4): p.rect(x, 36, 1, 4, OAK[1]); p.rect(x + 1, 36, 1, 4, OAK[4])
    for x in (34, 46): p.rect(x, 41, 2, 4, OAK[2])
    for x in (2, 52): beam(p, x, 12, x, 45, 4)
    beam(p, 2, 13, 55, 13, 3)
    beam(p, 6, 22, 14, 16, 2); beam(p, 51, 22, 43, 16, 2)
    roof = [(0, 14), (8, 2), (50, 2), (58, 14)]
    for x, y in poly(roof):   # boards laid down the slope
        board = (x + (58 - x) * 0) // 4
        v = 4 - 2 * x / 58 + ((board * 3) % 3 - 1) * .5 - (1.4 if x % 4 == 0 else 0) - (.9 if y in (7, 8) and x % 4 != 0 else 0) + (y == 9) * .8
        p.put(x, y, OAK[max(0, min(5, int(v + .5)))])
    p.rect(7, 1, 45, 1, OAK[5]); p.rect(8, 2, 43, 1, OAK[2])
    p.rect(0, 13, 58, 1, OAK[4]); p.rect(0, 14, 58, 1, OAK[1])
    snowcap(p, season, 0, 58, 0, 14, deep=3)
    snowline(p, season, 1, 57, 12)
    selout(p)
    q = Pic(58, 46)   # bales by the western post, and a bucket
    for bx, by, bw in ((5, 36, 14), (8, 27, 11)):
        for x in range(bw):
            for y in range(9):
                v = 3.4 - x / bw * 1.4 - y / 9 * .9 + (y == 0) - ((x * 5 + y * 3) % 7 == 0) * 1.2 + ((x * 3 + y * 7) % 11 == 0)
                if not ((x in (0, bw - 1)) and (y in (0, 8))): q.put(bx + x, by + y, hay[max(0, min(4, int(v + .5)))])
        for k in (3, bw - 4): q.rect(bx + k, by, 1, 9, hexc("#6a2a20"))
    q.rows(22, 37, ".hhhhhh.\nwwwwwwww\nkllllddk\nklllldk.\n.kllldk.\n.llllddk\n.kllddk.\n..kkkk..", {"h": IRON[3], "w": BROOK[5], "k": OAK[2], "l": OAK[4], "d": OAK[3]})
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    if season == "winter":
        for x in range(9, 18): p.put(x, 26, SNOW[3])
    grass_feet(p, season, ((0, -1), (20, 1), (50, 2), (57, -1)), base)
    return p

# ---------- the merchant ----------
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

def cart(season, f):
    """the merchant's two-wheeled cart, facing east, shafts out in front, laden with sacks; 4 frames roll the wheel"""
    p = Pic(48, 30)
    q = Pic(48, 30)   # the load
    sack(q, 4, 3, 11, 12); sack(q, 21, 4, 11, 11); sack(q, 13, 1, 11, 13)
    q.rect(5, 9, 1, 5, OAK[3])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    q = Pic(48, 30)   # the bed and the shafts
    q.rect(2, 13, 32, 7, OAK[3]); q.rect(2, 13, 32, 1, OAK[5]); q.rect(2, 16, 32, 1, OAK[1]); q.rect(2, 19, 32, 1, OAK[2])
    for x in (2, 12, 23, 32): q.rect(x, 11, 2, 9, OAK[4]); q.rect(x + 1, 11, 1, 9, OAK[2]); q.put(x, 14, IRON[3]); q.put(x, 18, IRON[3])
    line(q, 33, 18, 46, 16, OAK[4], 2); q.rect(46, 15, 2, 3, IRON[2])
    if season == "winter":
        for x in (2, 12, 23, 32): q.put(x, 10, SNOW[4]); q.put(x + 1, 10, SNOW[3])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    q = Pic(48, 30); cx, cy = 17, 21; turn = f * math.tau / 8 / 4
    for y in range(12, 30):
        for x in range(8, 27):
            dx, dy = x - cx, y - cy; r = math.hypot(dx, dy); a = math.atan2(dy, dx)
            if r >= 8.6: continue
            if r >= 7.4: q.put(x, y, IRON[3 if dx + dy < -3 else 2 if dx + dy < 5 else 1])
            elif r >= 5.6: q.put(x, y, OAK[5 if dx + dy < -3 else 4 if dx + dy < 4 else 3])
            elif r < 2.3: q.put(x, y, IRON[4 if dx + dy < 0 else 2])
            elif abs(math.sin((a - turn) * 4)) * r < 1.05: q.put(x, y, OAK[4])
    q.put(cx, cy, IRON[1])
    selout(q); p.im.alpha_composite(q.im); p.p = p.im.load()
    return p

def capsule(p, a, b, ra, rb, r, depth=0, soft=1.0):
    """a rounded limb from a to b, lit from the upper left; `depth` steps the whole of it darker (the far side)"""
    (ax, ay), (bx, by) = a, b
    for y in range(int(min(ay - ra, by - rb)) - 1, int(max(ay + ra, by + rb)) + 2):
        for x in range(int(min(ax - ra, bx - rb)) - 1, int(max(ax + ra, bx + rb)) + 2):
            px, py = x + .5, y + .5
            vx, vy = bx - ax, by - ay; l = vx * vx + vy * vy or 1
            t = max(0, min(1, ((px - ax) * vx + (py - ay) * vy) / l))
            rad = ra + (rb - ra) * t; dx, dy = px - ax - vx * t, py - ay - vy * t
            d = math.hypot(dx, dy)
            if d > rad: continue
            light = (-dx * .55 - dy * .83) / max(1, rad)
            v = (len(r) - 1) * .52 + light * (len(r) - 1) * .36 * soft - depth
            p.put(x, y, r[max(1, min(len(r) - 1, int(v + .5)))])

DONKEY = ramp("#1c1418 #3a2e30 #574744 #76645c #9a877a #c2b09e")
def donkey(season, f):
    """the merchant's donkey in harness, facing east: frame 0 stands, the eight walk (diagonal pairs, the near fore with the far hind)"""
    p = Pic(40, 32); base = 31; t = f / 8
    bob = (0, 0, -1, 0, 0, 0, -1, 0)[f]
    def leg(x, y, phase, depth):
        u = (t + phase) % 1
        if f == 0: sx, lift = 0, 0
        elif u < .62: sx, lift = 3.4 - u / .62 * 6.8, 0
        else:
            s = (u - .62) / .38; sx, lift = -3.4 + s * 6.8, math.sin(s * math.pi) * 3
        foot = (x + sx, base - 1.6 - lift)
        knee = (x + sx * .45 + (.8 if lift else 0), y + 4.6 - lift * .4)
        capsule(p, (x, y), knee, 2.1, 1.3, DONKEY, depth)
        capsule(p, knee, foot, 1.25, 1.05, DONKEY, depth)
        p.rect(int(foot[0] - 1), int(foot[1]), 3, 2, DONKEY[1]); p.put(int(foot[0] - 1), int(foot[1]), DONKEY[2])
    leg(12, 20 + bob, .5, 1.4); leg(26, 20 + bob, .0, 1.4)
    tail = 0 if f == 0 else math.sin(t * math.tau) * 1.2
    capsule(p, (9, 15 + bob), (6 - tail, 24 + bob), 1.1, .8, DONKEY, .6); capsule(p, (6 - tail, 24 + bob), (5.5 - tail, 27 + bob), 1.7, .8, DONKEY, 2)
    capsule(p, (13, 17.5 + bob), (25, 17 + bob), 5.4, 5.2, DONKEY)
    capsule(p, (15, 20.5 + bob), (23, 20.5 + bob), 2.8, 2.8, [DONKEY[0], DONKEY[3], DONKEY[4], DONKEY[5], DONKEY[5], hexc("#dccdbb")])
    nod = 0 if f == 0 else (0, 1, 1, 0, 0, 1, 1, 0)[f]
    hy = bob + nod
    capsule(p, (26, 15 + bob), (31, 9 + hy), 4, 2.8, DONKEY)
    for i in range(7): p.put(24 + i, int(12 + bob - i * .95), DONKEY[1]); p.put(24 + i, int(11 + bob - i * .95), DONKEY[2])
    capsule(p, (29.5, 7.5 + hy), (27, 1.8 + hy), 1.5, .8, DONKEY, 1.2)   # the ears
    capsule(p, (31.5, 8 + hy), (32.5, 1.5 + hy), 1.7, .8, DONKEY)
    p.put(32, 4 + hy, hexc("#c89084")); p.put(32, 5 + hy, hexc("#c89084")); p.put(32, 3 + hy, hexc("#c89084"))
    capsule(p, (31.5, 10 + hy), (35.5, 13.5 + hy), 3.1, 2.2, DONKEY)
    capsule(p, (35.2, 13.6 + hy), (36.6, 14.6 + hy), 2.2, 1.8, [DONKEY[0], DONKEY[3], DONKEY[4], DONKEY[5], DONKEY[5], hexc("#dccdbb")])
    p.put(37, 14 + hy, DONKEY[0]); p.put(33, 10 + hy, hexc("#0c080c")); p.put(33, 9 + hy, DONKEY[5])
    leg(15, 20 + bob, .0, 0); leg(28, 20 + bob, .5, 0)
    # the harness: a collar, a saddle pad and the girth
    for k in range(9): p.put(27 + k * .45, 12 + bob + k, RED[3]); p.put(28 + k * .45, 12 + bob + k, RED[1])
    p.rect(16, 12 + bob, 8, 3, RED[2]); p.rect(16, 12 + bob, 8, 1, RED[4]); p.rect(16, 14 + bob, 8, 1, GOLD[2])
    p.rect(19, 15 + bob, 2, 8, OAK[2]); p.rect(19, 15 + bob, 1, 8, OAK[4])
    line(p, 9, 18 + bob, 28, 19 + bob, OAK[2])
    line(p, 34, 9 + hy, 33, 13 + hy, OAK[4]); line(p, 33, 13 + hy, 36, 12 + hy, OAK[4])
    selout(p, .72)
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
          ("tradercamp", tradercamp, 3), ("cart", cart, 4), ("donkey", donkey, 8),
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
