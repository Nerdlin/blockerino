# The purse of the Siege, drawn from scratch: a round leather pouch tied with a cord, its mouth open around the coins.
# Layers, back to front: purse-shadow, purse-back-0..2 (the far rim and the dusk inside), the coins and the gems
# (components/SiegePurse.tsx lays them out), purse-front-0..2 (slack, half full, full). The leather is worn thin: through the
# belly the money inside is seen, only its edge, its folds and the glint on its shoulder are solid. Everything is saved four times larger, so that a phone that
# smooths pictures still shows square pixels.   python scripts/purse-art.py
import math
from PIL import Image, ImageFilter
W, H, K = 40, 46, 4
OUT = "assets/camp/"
hexc = lambda h, a=255: (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), a)
# deep to light: the outline is the darkest leather, never black
LEATHER = [hexc(c) for c in ("#2a1420", "#43202a", "#5f2f2e", "#7d4231", "#9c5836", "#bb7440", "#d79753", "#efbf7a")]
CORD = [hexc(c) for c in ("#3a1d2c", "#8a5a2b", "#d9a648", "#fbe08a")]
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

def tone(ramp, v, x, y, lo=1):
    # a hint of dither between two tones only close to the border between them
    p = lo + max(0, min(1, v)) * (len(ramp) - 1 - lo)
    i = int(p); f = p - i
    if f > .5 + (BAYER[y % 4][x % 4] - 7.5) / 32: i += 1
    return ramp[min(len(ramp) - 1, i)]

def outline(im, color):
    src = im.copy(); px = src.load(); out = im.load()
    for y in range(H):
        for x in range(W):
            if px[x, y][3]: continue
            if any(0 <= x + dx < W and 0 <= y + dy < H and px[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[x, y] = color

def save(im, name): im.resize((im.width * K, im.height * K), 0).save(OUT + name + ".png", optimize=True)

CX = 19.5
RIM = 14          # row of the mouth's near lip in the middle
NECK = 20         # row of the cord
def lip(x, rx):   # the near lip hangs lower in the middle, with soft scallops
    u = (x - CX) / rx
    return RIM + 2.2 * math.sqrt(max(0, 1 - u * u)) - 1.6 + .8 * math.cos(u * 11)

SHAPE = ((11.6, 32.6), (13.4, 32), (15.2, 31.4))   # half the width of the belly and the row where it is widest
def belly(y, fill):
    rx, cy = SHAPE[fill]
    if y < cy: return 6.6 + (rx - 6.6) * math.sin(min(1, (y - NECK) / (cy - NECK)) * math.pi / 2) ** .85
    return rx * math.sqrt(max(0, 1 - ((y - cy) / (43.6 - cy)) ** 2.3))

def back(fill, rx=12.2):
    im = Image.new("RGBA", (W, H)); p = im.load()
    # the far wall of the belly, dark and seen through, warmer toward the bottom where the gold shines on it
    for y in range(NECK, H):
        if y > 44: continue
        for x in range(W):
            half = belly(y, fill)
            if abs(x - CX) > half: continue
            k = (y - NECK) / 24
            c = hexc("#2a1218" if k < .35 else "#3a1a1c" if k < .7 else "#4a2420")
            p[x, y] = c[:3] + (205,)
    for y in range(H):
        for x in range(W):
            u = (x - CX) / rx
            if abs(u) >= 1: continue
            top = RIM - 1.5 - 3.6 * math.sqrt(1 - u * u) + .7 * math.cos(u * 9 + 1)
            if top <= y < RIM + 3:
                d = y - top
                if d < 1.2: p[x, y] = LEATHER[6 if u < .1 else 5]
                elif d < 2.3: p[x, y] = LEATHER[4 if u < .2 else 3]
                else: p[x, y] = hexc("#1c0d18")
    return im

def front(fill):
    im = Image.new("RGBA", (W, H)); p = im.load()
    rx = (11.6, 13.4, 15.2)[fill]; cy = (32.6, 32, 31.4)[fill]; ry = 45 - 1.4 - cy
    mouth = 12.2
    for y in range(H):
        for x in range(W):
            dx = x - CX
            # the ruffle above the cord: it narrows from the lip to the neck, with folds running into the knot
            if y < NECK:
                t = max(0, min(1, (y - RIM) / (NECK - RIM)))
                half = mouth * (1 - t) ** .8 * .98 + 6.6 * (1 - (1 - t) ** .8)
                if abs(dx) > half or y < lip(x, mouth): continue
                u = dx / half
                fold = math.cos(u * 10.5)
                v = .5 + .24 * fold - .34 * u - .2 * t
                if y < lip(x, mouth) + 1: v = .92 - .3 * max(0, u)
                p[x, y] = tone(LEATHER, v, x, y)
                continue
            # the belly: a soft drop, heavier below
            top = NECK
            k = (y - top) / (44.4 - top)
            if k > 1: continue
            if y < cy: half = 6.6 + (rx - 6.6) * math.sin(min(1, (y - top) / (cy - top)) * math.pi / 2) ** .85
            else: half = rx * math.sqrt(max(0, 1 - ((y - cy) / ry) ** 2.3))
            if abs(dx) > half: continue
            u = dx / max(1, half)
            nz = math.sqrt(max(0, 1 - u * u * .92))
            ny = (y - cy + 2) / (ry + 4)
            v = .1 + .78 * nz * (1 - .55 * max(0, ny)) - .34 * u - .2 * max(0, ny)
            # folds gathered by the cord fade out down the belly
            g = max(0, 1 - (y - NECK) / 8)
            v += .22 * g * math.cos(u * 10.5) - .1 * g
            # the light the ground throws back along the lower right edge
            if u > .55 and ny > .1 and abs(dx) > half - 2: v += .16
            c = tone(LEATHER, v, x, y)
            # thin in the middle, solid toward the edge, the cord and the bottom
            rim = half - abs(dx)
            solid = rim < 2.2 or y < NECK + 3 or y > 42.6
            if not solid:
                fold = g > .25 and math.cos(u * 10.5) > .55
                a = 150 if rim < 3.4 or fold else 96 if (x + y) % 2 or rim < 5 else 72
                c = c[:3] + (a,)
            p[x, y] = c
    # one broad glint on the shoulder of the belly
    for x, y, c in ((-7, -3, 7), (-6, -4, 7), (-5, -4, 6), (-8, -2, 6), (-8, -1, 6), (-7, -2, 7)):
        q = (int(CX + x * rx / 14), int(cy + y));  p[q] = LEATHER[c]
    outline(im, LEATHER[0])
    # the cord goes round the neck twice, is tied in front and hangs down with two beads
    for x in range(int(CX - 7), int(CX + 8)):
        if not p[x, NECK][3]: continue
        u = (x - CX) / 7
        p[x, NECK - 1] = CORD[3 if -.6 < u < -.1 else 2 if u < .5 else 1]
        p[x, NECK] = CORD[1 if (x % 3) else 0]
        p[x, NECK + 1] = CORD[2 if u < .3 else 1]
        p[x, NECK + 2] = LEATHER[1] if (x % 2) else p[x, NECK + 2]
    kx = 22
    for x, y, c in ((0, -2, 2), (1, -2, 3), (2, -2, 2), (0, -1, 3), (1, -1, 2), (2, -1, 1), (0, 0, 2), (1, 0, 2), (2, 0, 1), (0, 1, 1), (1, 1, 1), (2, 1, 0),
                    (0, 2, 2), (-1, 3, 2), (-1, 4, 1), (-2, 5, 2), (-2, 6, 1), (3, 2, 2), (3, 3, 2), (4, 4, 1), (4, 5, 2)):
        p[kx + x, NECK + y] = CORD[c]
    for bx, by in ((kx - 3, NECK + 7), (kx + 4, NECK + 6)):
        for x, y, c in ((0, 0, 3), (1, 0, 2), (0, 1, 2), (1, 1, 1)): p[bx + x, by + y] = CORD[c]
        for x, y in ((0, 2), (1, 2), (2, 0), (2, 1)): p[bx + x, by + y] = LEATHER[1]
    return im

def coin():
    # four turns of one coin, 11 px with its outline: face, three quarters, edge, three quarters
    G = [hexc(c) for c in ("#5a2a12", "#b8691a", "#e79a24", "#ffc938", "#ffe680", "#fffbe0")]
    strip = Image.new("RGBA", (44, 11)); p = strip.load()
    for f, sq in enumerate((1, .7, .2, .7)):
        for y in range(11):
            for x in range(11):
                dx, dy = (x - 5) / sq, y - 5
                r = math.hypot(dx, dy)
                # the outline keeps one coin apart from the next in the heap
                if math.hypot(max(0, abs(x - 5) - (1 if sq < 1 else 0)) / sq, dy) > 5.3: continue
                if r > 4.45: p[f * 11 + x, y] = G[0]; continue
                light = -(dx * sq + dy) / 5
                if r > 3.4 or sq < .5: c = 1 if light < -.5 else 2 if light < .05 else 3 if light < .5 else 4
                elif r > 2.5: c = 3 if light < 0 else 2
                else: c = 3 if light < .25 else 4
                p[f * 11 + x, y] = G[c]
        if sq == 1:
            # a small crown struck in the middle, and the glint
            for x, y, c in ((3, 4, 2), (5, 4, 2), (7, 4, 2), (3, 5, 2), (4, 5, 2), (5, 5, 2), (6, 5, 2), (7, 5, 2), (3, 6, 1), (4, 6, 1), (5, 6, 1), (6, 6, 1), (7, 6, 1),
                            (3, 2, 5), (4, 2, 5), (2, 3, 5), (2, 4, 4)): p[x, y] = G[c]
        elif sq > .5:
            for y in (3, 4): p[f * 11 + 4, y] = G[5]
        else: p[f * 11 + 5, 3] = G[5]
    return strip

def small():
    # the coin inside, 7 px with its outline, four turns
    G = [hexc(c) for c in ("#5a2a12", "#c9771c", "#f0a526", "#ffcf45", "#fff0a0")]
    face = ["..000..", ".04330.", "0433320", "0333210", "0332210", ".02210.", "..000.."]
    lean = [".000...", ".0430..", "04320..", "03320..", "03210..", ".0210..", ".000..."]
    edge = ["..00...", ".0430..", ".0320..", ".0320..", ".0320..", ".0210..", "..00..."]
    strip = Image.new("RGBA", (28, 7)); p = strip.load()
    for f, rows in enumerate((face, lean, edge, lean)):
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c != ".": p[f * 7 + x, y] = G[int(c)]
    return strip

def big():
    # the coin that lies on the road, 9 px with its outline, four turns
    G = [hexc(c) for c in ("#5a2a12", "#c9771c", "#f0a526", "#ffcf45", "#fff0a0")]
    face = ["...000...", ".0043300.", ".0433220.", "043133220", "033133210", "033133210", ".0322210.", ".0021100.", "...000..."]
    lean = ["...000...", "..04330..", ".0432320.", ".0331320.", ".0331320.", ".0331210.", ".0332210.", "..02110..", "...000..."]
    edge = ["....0....", "...040...", "..04320..", "..03320..", "..03320..", "..03320..", "..03210..", "...010...", "....0...."]
    strip = Image.new("RGBA", (36, 9)); p = strip.load()
    for f, rows in enumerate((face, lean, edge, lean)):
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c != ".": p[f * 9 + x, y] = G[int(c)]
    return strip

def gem():
    # a cut stone, 7x6, in the two colours of the island's gems
    rows = [".00000.", "0342110", "0432110", ".03210.", "..020..", "...0..."]
    ramps = (("#10303f", "#1f7f9c", "#3fc3d8", "#8ff0f2", "#ffffff"), ("#2b1440", "#6a35a0", "#a05bdc", "#d9a2ff", "#ffffff"))
    strip = Image.new("RGBA", (14, 6)); p = strip.load()
    for f, ramp in enumerate(ramps):
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c != ".": p[f * 7 + x, y] = hexc(ramp[int(c)])
    return strip

def shadow():
    im = Image.new("RGBA", (W * K, H * K)); s = Image.new("L", (W * K, H * K)); p = s.load()
    for y in range(H * K):
        for x in range(W * K):
            u, v = (x / K - CX - .6) / 15.4, (y / K - 30.5) / 11.6
            if u * u + v * v < 1: p[x, y] = 150
    s = s.filter(ImageFilter.GaussianBlur(7))
    im.putalpha(s); im.paste((12, 7, 20), (0, 0, W * K, H * K)); im.putalpha(s)
    return im

for n in range(3): save(back(n), "purse-back-%d" % n); save(front(n), "purse-front-%d" % n)
save(small(), "purse-small"); save(gem(), "purse-gem"); big().save(OUT + "coin-big.png", optimize=True)
save(coin(), "purse-coin")
shadow().save(OUT + "purse-shadow.png", optimize=True)
