"""The living forest of the Siege: every tree, bush, stone and reed is grown here by rules, one art pixel to one pixel of the
canvas (`CELL` of them to a cell of the world, as in siege-engine/grid.ts), for each of the four seasons.

Sizes and places are told in sixths of a cell; the brush turns them into pixels (`U` to a sixth). So on a finer grid a tree
keeps its size and its skeleton, and its bark, leaves and edges are drawn finer. Grain, needles and leaves are told in pixels.

    python scripts/forest-art.py            writes assets/camp/forest-<season>.png, forest-far-<season>.png and constants/ForestArt.ts
    python scripts/forest-art.py --sheet X  writes only a contact sheet to X

A tree is a skeleton of boughs first. In leaf, clumps of foliage grow on the ends of the boughs; in winter the same skeleton
stands bare with snow along it. So one tree keeps its shape all year round. Light falls from the upper left everywhere.
"""
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CELL = 8
U = CELL / 6


def pix(v):
    """So many sixths of a cell in whole pixels."""
    return int(math.floor(v * U + 0.5))

SEASONS = ("spring", "summer", "autumn", "winter")


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def ramp(*tones):
    return [rgb(t) for t in tones]


# ---------------------------------------------------------------------------------------------------- colours, dark to light
BARK = {
    "oak": ramp("2b1a1c", "47292a", "6b4032", "8d5a3a", "b07c4c"),
    "pine": ramp("331c1c", "5a2f28", "8a4a34", "b26a44", "d2905c"),
    "spruce": ramp("221a22", "3a2a2e", "54403c", "6f574a", "8d735c"),
    "birch": ramp("4b4a58", "85879a", "b9bcc6", "dcdedc", "f5f3e8"),
    "grey": ramp("2a2730", "46424c", "68636a", "8d8784", "b1a99c"),
    "maple": ramp("2c1f24", "49353a", "6a5250", "8a7164", "ab927c"),
}
MOSS = ramp("24391f", "3a5a28", "5c8034", "86a647", "b0c766")
SNOW = ramp("6f86ad", "9db4d2", "c6d6e8", "e6eef7", "ffffff")

# foliage: species -> season -> ramp; None is a bare crown
LEAF = {
    "oak": {
        "spring": ramp("1d3a2c", "2f5a33", "4f843b", "7fae49", "b4d468"),
        "summer": ramp("16302b", "24492f", "3c6c36", "60913f", "93b852"),
        "autumn": ramp("40201c", "6e3320", "a4522a", "cf7f37", "edb556"),
    },
    "oldoak": {  # colder and darker: the deep of the wood
        "spring": ramp("18332e", "284f36", "42733e", "689a4a", "98bf5e"),
        "summer": ramp("122a2b", "1d3f30", "325c37", "50803f", "7ba34e"),
        "autumn": ramp("3a1f1f", "5e2c22", "884428", "b06a33", "d49b4b"),
    },
    "maple": {
        "spring": ramp("26402a", "43652f", "6c9038", "9ebb4a", "d3dd74"),
        "summer": ramp("1b372c", "2f5531", "4d7a37", "759f43", "a9c55b"),
        "autumn": ramp("451a1e", "7e2723", "bb4229", "e27036", "f8ab58"),
    },
    "birch": {
        "spring": ramp("2b4a2e", "4a7436", "77a042", "a8c957", "dbea8a"),
        "summer": ramp("234230", "3a6436", "5e8b3f", "8bb04d", "bfd26c"),
        "autumn": ramp("5a3a1c", "8f6222", "c7942d", "ecc34a", "fbe58c"),
    },
    "willow": {
        "spring": ramp("23422d", "3d6533", "638f3d", "93b84d", "c6d874"),
        "summer": ramp("1a392f", "2c5735", "47793b", "6c9b46", "9dbd5e"),
        "autumn": ramp("4a351c", "786024", "a98c30", "d0b548", "ecd97a"),
    },
    "young": {
        "spring": ramp("2c4d2c", "4c7a34", "78a83f", "aad056", "e0ef8e"),
        "summer": ramp("20402d", "376334", "588d3c", "86b34b", "bcd569"),
        "autumn": ramp("532a1c", "8c4a22", "c5752c", "eaa742", "fbd878"),
    },
    "blossom": {
        "spring": ramp("5a3350", "94587a", "cf8ba6", "f3bfcb", "fff0ee"),
        "summer": ramp("20402d", "376334", "588d3c", "86b34b", "bcd569"),
        "autumn": ramp("4a1d22", "82302a", "b84f33", "dd8143", "f4b968"),
    },
    "spruce": {
        "spring": ramp("10262a", "1a3c35", "2b5a40", "44794b", "6d9c5b"),
        "summer": ramp("0e2228", "173632", "26503b", "3b6c45", "5f8d54"),
        "autumn": ramp("14252a", "203a33", "33533a", "506e42", "7a8c50"),
        "winter": ramp("10222c", "1b3639", "2b4e47", "426a59", "69907a"),
    },
    "bluespruce": {
        "spring": ramp("10253a", "1b3b4a", "2d5a60", "477b76", "72a08e"),
        "summer": ramp("0e2134", "183544", "285058", "3f6f6d", "659284"),
        "autumn": ramp("122434", "1f3843", "305253", "4a6e64", "738f7a"),
        "winter": ramp("112438", "1e3a4d", "315766", "4d7a86", "7ba3a8"),
    },
    "pine": {
        "spring": ramp("182c26", "28472f", "406838", "628b43", "92ae57"),
        "summer": ramp("152823", "233f2d", "395d35", "577d40", "839e52"),
        "autumn": ramp("1d2a22", "31432b", "4c6033", "6d7e3d", "98994e"),
        "winter": ramp("152930", "254240", "3b5f50", "5a8064", "86a37f"),
    },
}


def shifted(tones, r, g, b, light=1.0):
    """The same leaves a touch warmer, colder or darker."""
    return [tuple(int(max(0, min(255, c * k * light))) for c, k in zip(t, (r, g, b))) for t in tones]


for kin, of, mix in (("oak-olive", "oak", (1.1, 1.0, 0.82)), ("oldoak-dusk", "oldoak", (0.9, 0.95, 1.06)), ("maple-gold", "maple", (1.06, 1.04, 0.78)),
                     ("birch-pale", "birch", (0.96, 1.0, 1.1)), ("spruce-olive", "spruce", (1.22, 1.06, 0.84)), ("pine-cold", "pine", (0.88, 0.98, 1.12))):
    LEAF[kin] = {s: shifted(t, *mix) for s, t in LEAF[of].items()}
# two maples of one autumn: one red, one gold
LEAF["maple-gold"]["autumn"] = ramp("4a2a18", "8a4d1e", "c98127", "eeb23e", "fbdc7c")


# ---------------------------------------------------------------------------------------------------- the brush
class Canvas:
    """RGBA pixels with the foot of the plant on the last row. `w` and `h` in sixths of a cell; with `u` = 1 all is told in pixels."""

    def __init__(self, w, h, u=U):
        self.u, self.foot = u, h - 1
        self.w, self.h = int(math.floor(w * u + 0.5)), int(math.floor(h * u + 0.5))
        self.px = np.zeros((self.h, self.w, 4), np.uint8)

    def at(self, x, y):
        """A place in pixels, not rounded: the foot stays on the last row."""
        return x * self.u, self.h - 1 - (self.foot - y) * self.u

    def dot(self, x, y, c):
        x, y = self.at(x, y)
        self.put(int(round(x)), int(round(y)), c)

    def put(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[y, x] = (*c[:3], 255)

    def solid(self, x, y):
        return 0 <= x < self.w and 0 <= y < self.h and self.px[y, x, 3] > 0


def value_noise(rng, w, h, step):
    """Smooth noise 0..1 on a grid of `step` pixels."""
    gw, gh = int(w / step) + 3, int(h / step) + 3
    g = np.array([[rng.random() for _ in range(gw)] for _ in range(gh)])
    ys, xs = np.mgrid[0:h, 0:w] / step
    x0, y0 = xs.astype(int), ys.astype(int)
    fx, fy = xs - x0, ys - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    return (g[y0, x0] * (1 - fx) + g[y0, x0 + 1] * fx) * (1 - fy) + (g[y0 + 1, x0] * (1 - fx) + g[y0 + 1, x0 + 1] * fx) * fy


def limb(cv, points, w0, w1, bark, rng, shade=0, flare=0):
    """A bough: a line through `points` (y grows down), `w0` pixels wide at the start, round, lit from the left, with a bark grain."""
    points = [cv.at(*p) for p in points]
    w0, w1, flare = w0 * cv.u, w1 * cv.u, flare * cv.u
    path = []
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        n = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) * 1.6))
        path += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
    path.append(points[-1])
    steep = abs(points[-1][1] - points[0][1]) >= abs(points[-1][0] - points[0][0]) * 0.7
    grain = [rng.random() for _ in range(64)]
    for i, (x, y) in enumerate(path):
        t = i / max(1, len(path) - 1)
        w = w0 + (w1 - w0) * t
        if flare and t < 0.2:
            w += flare * (1 - t / 0.2) ** 2
        half = w / 2
        n = max(1, int(round(w)))
        for k in range(n):
            u = (k + 0.5) / n  # 0 lit side, 1 far side
            if steep:
                px, py = int(round(x - half + k)), int(round(y))
            else:
                px, py = int(round(x)), int(round(y - half + k))
            tone = 3.3 - 3.4 * u ** 1.1
            if n >= 4:  # furrows run along the bough
                g = grain[(k * 7 + int((x if not steep else y) / (6 + k % 3)) * 3) % 64]
                tone += -1.25 if g < 0.24 else 0.75 if g > 0.86 else 0
            tone = max(0, min(4, int(round(tone - shade))))
            cv.put(px, py, bark[tone])


def tufted(rng, w, h, cx, cy, rx, ry, rough=0.34):
    """A mask of a clump of leaves: an ellipse whose edge is broken into tufts of two or three pixels."""
    ys, xs = np.mgrid[0:h, 0:w]
    a = np.arctan2((ys - cy) / max(1, ry), (xs - cx) / max(1, rx))
    d = np.hypot((xs + 0.0 - cx) / rx, (ys + 0.0 - cy) / ry)
    lobes = max(7, int(rx * 0.9))
    ph = [rng.random() * 6.28 for _ in range(3)]
    edge = 1 + rough * 0.45 * np.sin(a * lobes + ph[0]) + rough * 0.3 * np.sin(a * lobes * 1.7 + ph[1]) + rough * 0.35 * np.sin(a * 3 + ph[2])
    n = value_noise(rng, w, h, 2.2)
    return d < edge - rough * 0.35 + (n - 0.5) * rough * 1.1, d


def clump(cv, rng, cx, cy, rx, ry, tones, shade=0.0, holes=0.0, texture=1.0):
    """One cushion of foliage: bright on top, a dark belly, broken into little leaves."""
    cx, cy = cv.at(cx, cy)
    rx, ry = rx * cv.u, ry * cv.u
    x0, x1 = max(0, int(cx - rx * 1.5) - 2), min(cv.w, int(cx + rx * 1.5) + 3)
    y0, y1 = max(0, int(cy - ry * 1.5) - 2), min(cv.h, int(cy + ry * 1.5) + 3)
    if x1 - x0 < 2 or y1 - y0 < 2:
        return
    w, h = x1 - x0, y1 - y0
    mask, d = tufted(rng, w, h, cx - x0, cy - y0, rx, ry)
    ys, xs = np.mgrid[0:h, 0:w]
    nx, ny = (xs - (cx - x0)) / rx, (ys - (cy - y0)) / ry
    light = -0.42 * nx - 0.9 * ny
    fine = value_noise(rng, w, h, 1.35) - 0.5
    wide = value_noise(rng, w, h, 3.6 * U) - 0.5
    tone = 1.95 + light * 1.75 + (fine * 2.1 + wide * 1.5) * texture - shade - np.clip(d - 0.72, 0, 1) * 1.2 * (ny > 0.1)
    tone = np.clip(np.rint(tone), 0, 4).astype(int)
    gap = value_noise(rng, w, h, 2.4 * U) if holes else None
    for j, i in zip(*np.nonzero(mask)):
        if holes and gap[j, i] < holes:
            continue
        cv.put(x0 + i, y0 + j, tones[tone[j, i]])


def outline(cv, amount=0.52):
    """Sel-out: the edge pixels are a deeper shade of the colour they belong to, never black."""
    a = cv.px[:, :, 3] > 0
    p = np.pad(a, 1)
    inner = p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    edge = a & ~inner
    # the lit top edge keeps more of its light
    top = a & ~p[:-2, 1:-1] & (p[2:, 1:-1])
    for m, k in ((edge & ~top, amount), (edge & top, min(1, amount + 0.3))):
        c = cv.px[m][:, :3].astype(float)
        dark = c * k + np.array([10, 8, 20]) * (1 - k) * 0.55
        cv.px[m, :3] = np.clip(dark, 0, 255).astype(np.uint8)


def clean(cv, least=4):
    """No crumbs: groups of fewer than `least` pixels that touch nothing are dropped."""
    a = cv.px[:, :, 3] > 0
    seen = np.zeros_like(a)
    for y, x in zip(*np.nonzero(a)):
        if seen[y, x]:
            continue
        stack, group = [(y, x)], []
        seen[y, x] = True
        while stack:
            j, i = stack.pop()
            group.append((j, i))
            for dj in (-1, 0, 1):
                for di in (-1, 0, 1):
                    q, r = j + dj, i + di
                    if 0 <= q < cv.h and 0 <= r < cv.w and a[q, r] and not seen[q, r]:
                        seen[q, r] = True
                        stack.append((q, r))
        if len(group) < least:
            for j, i in group:
                cv.px[j, i] = 0


def snow(cv, rng, depth=2, share=0.85, below=None):
    """Snow lies on everything that has open sky over it, thicker on flat places."""
    a = cv.px[:, :, 3] > 0
    n = value_noise(rng, cv.w, cv.h, 4 * U)
    depth, below = pix(depth), None if below is None else cv.at(0, below)[1]
    for x in range(cv.w):
        y = 0
        while y < cv.h:
            if a[y, x] and (y == 0 or not a[y - 1, x]) and (below is None or y < below):
                # a steep side holds none
                run = sum(1 for k in (-2, -1, 1, 2) if 0 <= x + k < cv.w and a[max(0, y - 1):y + 2, x + k].any())
                if run >= 3 and n[y, x] < share:
                    deep = depth if run == 4 else 1
                    for k in range(deep):
                        if y + k < cv.h and a[y + k, x]:
                            cv.put(x, y + k, SNOW[4 if k == 0 else 3 if k == 1 else 2])
                    if y + deep < cv.h and a[y + deep, x] and rng.random() < 0.6:
                        cv.put(x, y + deep, SNOW[1])
                y += pix(4)
            y += 1


# ---------------------------------------------------------------------------------------------------- the trees
class Tree:
    """A skeleton: boughs (points, width at the start, at the end) and the places where foliage grows (x, y, rx, ry, shade)."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.boughs, self.leaves = [], []


def curve(rng, x, y, angle, length, bend, steps=6):
    pts = [(x, y)]
    for i in range(steps):
        angle += bend / steps + (rng.random() - 0.5) * 0.16
        x += math.cos(angle) * length / steps
        y += math.sin(angle) * length / steps
        pts.append((x, y))
    return pts, angle


def branch(t, rng, x, y, angle, length, width, depth, spread=0.62, droop=0.0, size=1.0):
    """Forks like a real bough: two or three thinner ones at its end, some on its way."""
    pts, end = curve(rng, x, y, angle, length, (rng.random() - 0.5) * 0.7 + droop)
    t.boughs.append((pts, width, max(1, width * 0.62), depth))
    x1, y1 = pts[-1]
    if depth == 0 or length < 5:
        t.leaves.append((x1, y1, 8.5 * size * (0.85 + rng.random() * 0.4), 6.2 * size * (0.85 + rng.random() * 0.35)))
        return
    n = 3 if rng.random() < 0.4 else 2
    for k in range(n):
        a = end + spread * ((k / (n - 1)) * 2 - 1) * (0.7 + rng.random() * 0.6)
        branch(t, rng, x1, y1, a, length * (0.6 + rng.random() * 0.22), max(1, width * 0.62), depth - 1, spread, droop, size)


def trunk_line(rng, x, foot, top, lean=0.0, wobble=2.0):
    n = 6
    return [(x + lean * (i / n) ** 1.4 + (0 if i in (0,) else (rng.random() - 0.5) * wobble), foot + (top - foot) * i / n) for i in range(n + 1)]


def roots(cv, rng, x, foot, w, bark, count=3):
    for k in range(count):
        side = -1 if k % 2 == 0 else 1
        reach = w * (0.42 + rng.random() * 0.4) + 2
        limb(cv, [(x + side * w * 0.22, foot - 4), (x + side * reach * 0.7, foot - 1.4), (x + side * reach, foot)], 3, 1, bark, rng, shade=0.4 if side > 0 else 0)


def broadleaf(seed, w, h, trunk, species, bark, width=9, depth=2, crown=1.0, boughs=5, lean=0, low=0.46, spread=0.62, fill=5, squash=1.0, twin=False, moss=False, knots=1):
    """Oak, maple and their kin. `trunk` is the height of the bare stem, `low` where on it the first boughs leave."""

    def draw(season):
        rng = random.Random(seed)
        t = Tree(w, h)
        foot, x = h - 1, w / 2 - lean * 0.5
        cv = Canvas(w, h)
        stems = [(x, lean)] if not twin else [(x - width * 0.3, -w * 0.13), (x + width * 0.34, w * 0.12)]
        for si, (sx, sl) in enumerate(stems):
            top = foot - trunk * (1 if not si else 0.9)
            line = trunk_line(rng, sx, foot, top, sl)
            t.boughs.append((line, width * (0.72 if twin else 1), width * 0.5, 9))
            n = boughs if not twin else max(3, boughs - 1)
            for k in range(n):
                f = low + (1 - low) * (k + 0.5) / n
                at = line[min(len(line) - 1, int(round(f * (len(line) - 1))))]
                side = -1 if (k + si) % 2 else 1
                a = -math.pi / 2 + side * (1.28 - 0.62 * f) * (0.8 + rng.random() * 0.35)
                branch(t, rng, at[0], at[1], a, (w * 0.25) * (1.12 - 0.42 * f) * (0.8 + rng.random() * 0.4), max(2, width * 0.42), depth - 1, spread, 0, crown)
            branch(t, rng, line[-1][0], line[-1][1], -math.pi / 2 + sl * 0.008, w * 0.2, max(2, width * 0.5), depth, spread, 0, crown)
        paint_tree(cv, t, rng, season, species, bark, foot, x, width, fill, squash, moss, knots, twin)
        return cv

    return draw


def paint_tree(cv, t, rng, season, species, bark, foot, x, width, fill, squash, moss, knots, twin=False):
    tones = LEAF[species].get(season)
    shift_y = 0
    leaves = [(lx, ly + shift_y, rx, ry * squash) for lx, ly, rx, ry in t.leaves]
    if tones:
        # the crown behind the boughs: dark, wide, holds everything together
        mx = sum(l[0] for l in leaves) / len(leaves)
        my = sum(l[1] for l in leaves) / len(leaves)
        for lx, ly, rx, ry in leaves:
            clump(cv, rng, lx + (mx - lx) * 0.22, ly + (my - ly) * 0.16 + ry * 0.35, rx * 1.05, ry * 1.05, tones, shade=2.6, texture=0.45)
    for pts, w0, w1, depth in sorted(t.boughs, key=lambda b: b[3]):
        trunk = depth == 9
        limb(cv, pts, w0, w1, bark, rng, flare=width * 0.62 if trunk else 0, shade=0 if trunk else 0.35)
    if not tones:
        # twigs: the lace of a winter crown
        for lx, ly, rx, ry in leaves:
            for k in range(5):
                a = -math.pi / 2 + (k - 2) * 0.52 + (rng.random() - 0.5) * 0.5
                pts, end = curve(rng, lx, ly, a, rx * (0.9 + rng.random() * 0.6), (rng.random() - 0.5) * 0.8, 4)
                limb(cv, pts, 1, 1, bark, rng, shade=0.9)
                if rng.random() < 0.7:
                    more, _ = curve(rng, *pts[2], a + (0.7 if k % 2 else -0.7), rx * 0.5, 0, 3)
                    limb(cv, more, 1, 1, bark, rng, shade=0.6)
    roots(cv, rng, x, foot, width * (1.3 if twin else 1), bark, 4)
    trunk_marks(cv, rng, x, foot, width, bark, knots, moss, season)
    if tones:
        # cushions in the light, from the back of the crown to the front: the lower ones hang over the boughs
        thin = {"autumn": 0.16}.get(season, 0.0)
        order = sorted(leaves, key=lambda l: l[1] + rng.random() * 6)
        for i, (lx, ly, rx, ry) in enumerate(order):
            clump(cv, rng, lx, ly, rx, ry, tones, shade=0.45 * (1 - (i / len(order))) , holes=thin)
        for _ in range(fill):
            lx, ly, rx, ry = rng.choice(order)
            clump(cv, rng, lx + (rng.random() - 0.5) * rx * 1.6, ly + (rng.random() - 0.3) * ry * 1.6, rx * 0.62, ry * 0.62, tones, holes=thin)
    clean(cv, 5)
    outline(cv)
    if season == "winter":
        snow(cv, rng, 2)
    if season == "autumn" and tones:
        litter(cv, rng, x, foot, tones)


def trunk_marks(cv, rng, x, foot, width, bark, knots, moss, season):
    for _ in range(knots):
        if width < 6:
            break
        ky = foot - 14 - rng.random() * 18
        kx, ky = (int(v) for v in cv.at(x + (rng.random() - 0.5) * width * 0.35, ky))
        if cv.solid(kx, ky):
            # a hollow, lit on its lower lip, under a brow of bark
            for row, line in enumerate((".333.", "30002", "20001", "30012", ".112.")):
                for col, tone in enumerate(line):
                    if tone != "." and cv.solid(kx + col - 1, ky + row - 1):
                        cv.put(kx + col - 1, ky + row - 1, bark[int(tone)])
    if moss and season != "winter":
        n = value_noise(rng, cv.w, cv.h, 3.2 * U)
        for y in range(cv.h - pix(26), cv.h):
            for i in range(int((x - width) * U), int((x + width) * U)):
                if cv.solid(i, y) and i < (x + width * 0.1) * U and n[y, i] > 0.52 + (cv.h - 1 - y) / U * 0.009:
                    cv.put(i, y, MOSS[2 if n[y, i] > 0.72 else 1])


def litter(cv, rng, x, foot, tones):
    for _ in range(16):
        lx = int(x * U + rng.gauss(0, cv.w * 0.2))
        if not cv.solid(lx, cv.h - 1):
            cv.put(lx, cv.h - 1, tones[rng.choice((2, 3, 3, 4))])


def spruce(seed, w, h, species="spruce", tiers=8, bare=0.13, ragged=1.0, lean=0, thin=0.0, width=5):
    """A fir: drooping boughs in tiers, every one uneven, a spike on top."""

    def draw(season):
        rng = random.Random(seed)
        cv = Canvas(w, h)
        foot, x = h - 1, w / 2 - lean * 0.5
        tones, bark = LEAF[species][season], BARK["spruce"]
        limb(cv, trunk_line(rng, x, foot, 6, lean, 1.0), width, 1, bark, rng, flare=width * 0.8)
        roots(cv, rng, x, foot, width, bark, 3)
        top, low = 2, h * (1 - bare)
        bands = []
        for i in range(tiers):
            f = i / (tiers - 1)
            y = top + (low - top) * (f ** 0.92)
            half = (w * 0.47) * (0.13 + 0.87 * f ** 0.86) * (0.84 + rng.random() * 0.3)
            bands.append((y, half, f))
        # from the ground up, so each tier hangs over the one below
        for i in range(tiers - 1, -1, -1):
            y, half, f = bands[i]
            above = bands[i - 1][0] if i else top - 3
            cx = x + lean * ((foot - y) / foot) ** 1.4
            rise = (y - above) * 1.55 + 3
            for side in (-1, 1):
                reach = half * (0.86 + rng.random() * 0.28)
                if thin and rng.random() < thin:
                    reach *= 0.55
                teeth = rng.random() * 9
                for step in range(int(reach * U) + 1):
                    k = step / U
                    u = k / max(1, reach)
                    # the bough hangs down and its tip turns up a little
                    drop = (u ** 1.25) * (3.0 + 4.5 * f) * ragged - max(0, u - 0.8) * 8 * ragged
                    under = 2.4 + 1.8 * math.sin((k + teeth) * 1.35) + 1.4 * math.sin((k + teeth) * 0.62)
                    y0 = y - rise * (1 - u) ** 1.25 + drop * 0.55
                    y1 = y + drop + under * (1 - u * 0.55) * (0.5 + 0.7 * f)
                    (px, y0), (_, y1), (_, yb) = cv.at(cx + side * k, y0), cv.at(0, y1), cv.at(0, y)
                    px = int(round(px))
                    span = max(1.0, y1 - y0)
                    for py in range(int(round(y0)), int(round(y1)) + 1):
                        v = (py - y0) / span
                        # needles run outwards and down along the bough
                        streak = math.sin((step * 1.0 - (py - yb) * 0.9 + teeth * 3) * 1.55) + 0.6 * math.sin((step * 0.55 + py * 0.9 + teeth) * 1.9)
                        tone = 2.55 - v * 2.3 + (0.55 if side < 0 else -0.55) + 0.62 * streak - 0.7 * (1 - u) * (v > 0.55)
                        cv.put(px, py, tones[max(0, min(4, int(round(tone))))])
        clean(cv, 4)
        outline(cv, 0.5)
        if season == "winter":
            tier_snow(cv, rng, bands, x, lean, foot)
        return cv

    return draw


def tier_snow(cv, rng, bands, x, lean, foot):
    """Each tier of a fir carries its own drift of snow, ragged below."""
    snow(cv, rng, 2, 0.95)
    for y, half, f in bands[1:]:
        cx = x + lean * ((foot - y) / foot) ** 1.4
        for side in (-1, 1):
            start, length = half * (0.2 + rng.random() * 0.25), half * (0.3 + rng.random() * 0.4)
            for k in range(int(length * U)):
                out = start + k / U
                u = out / max(1, half)
                px, py = (int(round(v)) for v in cv.at(cx + side * out, y - 3 * (1 - u) + u ** 1.25 * (3 + 4.5 * f) - 3))
                for d in range(3 if rng.random() < 0.7 else 4):
                    if cv.solid(px, py + d):
                        cv.put(px, py + d, SNOW[4 if d == 0 and side < 0 else 3 if d < 2 else 2 if d < 3 else 1])


def scots(seed, w, h, trunk=0.62, lean=0, width=7, clouds=8, bark="pine", species="pine"):
    """An old pine: a tall bare reddish stem, crooked boughs, flat clouds of needles at the top."""

    def draw(season):
        rng = random.Random(seed)
        cv = Canvas(w, h)
        foot, x = h - 1, w / 2 - lean * 0.5
        line = trunk_line(rng, x, foot, h * 0.16, lean, 4.5)
        tones = LEAF[species][season]
        tufts = []
        for i in range(clouds):
            f = trunk + (1 - trunk) * (i + 0.4) / clouds
            at = line[min(6, int(round(f * 6)))]
            ay = foot + (h * 0.16 - foot) * f
            side = -1 if i % 2 else 1
            reach = w * (0.38 - 0.24 * (f - trunk) / (1 - trunk)) * (0.7 + rng.random() * 0.5)
            end = (at[0] + side * reach, ay - 3 - rng.random() * 7)
            tufts.append((at, ay, end, reach))
        for at, ay, end, reach in tufts:
            clump(cv, rng, end[0] * 0.8 + at[0] * 0.2, end[1] + 3, reach * 0.62 + 5, 5.4, tones, shade=2.3, texture=0.5)
        limb(cv, line, width, 2.4, BARK[bark], rng, flare=width * 0.6)
        # old stubs where boughs have fallen
        for _ in range(3):
            f = 0.22 + rng.random() * 0.36
            at = line[int(round(f * 6))]
            side = rng.choice((-1, 1))
            limb(cv, [(at[0], foot - f * h * 0.84), (at[0] + side * (width * 0.5 + 4), foot - f * h * 0.84 - 2)], 2, 1, BARK["spruce"], rng)
        for at, ay, end, reach in tufts:
            limb(cv, [(at[0], ay), ((at[0] + end[0]) / 2, ay - 1), end], 3, 1, BARK[bark], rng, shade=0.6)
        roots(cv, rng, x, foot, width, BARK[bark], 4)
        for at, ay, end, reach in sorted(tufts, key=lambda q: q[2][1]):
            clump(cv, rng, end[0] * 0.86 + at[0] * 0.14, end[1] - 1, reach * 0.5 + 5.5, 4.8, tones, texture=1.25)
            clump(cv, rng, end[0] * 0.55 + at[0] * 0.45, end[1] - 3.4, reach * 0.34 + 4, 4.0, tones, texture=1.25)
        crown = line[-1]
        for dx, dy, r in ((-6, 2, 9), (6, 1, 9), (0, -3, 9.5)):
            clump(cv, rng, crown[0] + dx, crown[1] + dy, r, 5.2, tones, texture=1.25)
        clean(cv, 5)
        outline(cv)
        if season == "winter":
            snow(cv, rng, 2, 0.9)
        return cv

    return draw


def birch(seed, w, h, stems=1, lean=0, width=5, species="birch"):
    """White bark with black strokes, a light crown whose twigs hang."""

    def draw(season):
        rng = random.Random(seed)
        cv = Canvas(w, h)
        foot, bark = h - 1, BARK["birch"]
        tones = LEAF[species].get(season)
        dark = BARK["grey"]
        lines, sprays = [], []
        for s in range(stems):
            off = 0 if stems == 1 else (-width * 0.7 if s == 0 else width * 0.8)
            sl = lean if stems == 1 else (-w * 0.12 if s == 0 else w * 0.1)
            line = trunk_line(rng, w / 2 - lean * 0.5 + off, foot, h * (0.09 + 0.1 * s), sl, 2.0)
            lines.append(line)
            for i in range(9):
                f = 0.36 + 0.62 * i / 8
                at = line[min(6, int(round(f * 6)))]
                ay = foot + (line[-1][1] - foot) * f
                side = -1 if i % 2 else 1
                reach = w * (0.33 - 0.22 * (f - 0.36) / 0.64) * (0.75 + rng.random() * 0.45)
                sprays.append((at[0], ay, at[0] + side * reach, ay - reach * 0.55, reach))
        if tones:
            for ax, ay, ex, ey, reach in sprays:
                clump(cv, rng, ex * 0.75 + ax * 0.25, ey + 5, reach * 0.42 + 4, 6.4, tones, shade=2.2, texture=0.5)
        for line in lines:
            limb(cv, line, width, 1.6, bark, rng, flare=2)
            for _ in range(int(h * 0.36)):
                f = rng.random() ** 1.2
                at = line[min(6, int(round(f * 6)))]
                half = width * (1 - f * 0.6) / 2
                start, by = (int(round(v)) for v in cv.at(at[0] - half + rng.random() * width * 0.5, foot - f * (foot - line[-1][1])))
                for k in range(rng.choice((1, 2, 3, 4))):
                    if cv.solid(start + k, by) and tuple(cv.px[by, start + k][:3]) in bark:
                        cv.put(start + k, by, dark[1 if k else 0])
        for ax, ay, ex, ey, reach in sprays:
            limb(cv, [(ax, ay), ((ax + ex) / 2, (ay + ey) / 2 - 1), (ex, ey)], 2, 1, dark, rng, shade=-0.2)
            if not tones:
                for k in range(4):
                    hx = ax + (ex - ax) * (0.45 + 0.18 * k)
                    hy = ay + (ey - ay) * (0.45 + 0.18 * k)
                    pts, _ = curve(rng, hx, hy, math.pi / 2 - (0.9 if ex > ax else -0.9) + (rng.random() - 0.5) * 0.4, 6 + rng.random() * 6, 0.9 if ex > ax else -0.9, 4)
                    limb(cv, pts, 1, 1, dark, rng, shade=0.6)
        roots(cv, rng, w / 2 - lean * 0.5, foot, width * stems, bark, 2)
        if tones:
            for ax, ay, ex, ey, reach in sorted(sprays, key=lambda q: q[3]):
                clump(cv, rng, ex * 0.8 + ax * 0.2, ey + 1, reach * 0.4 + 4, 5.4, tones, texture=1.35, holes=0.2 if season == "autumn" else 0.12)
                # hanging strands
                for k in range(3):
                    sx, sy = (int(v) for v in cv.at(ex + (rng.random() - 0.5) * reach * 0.8, ey + 4))
                    for d in range(4 + int(rng.random() * 9)):
                        if rng.random() < 0.85:
                            cv.put(sx + (d // 5) * (1 if ex > ax else -1), sy + d, tones[rng.choice((1, 2, 3))])
        clean(cv, 4)
        outline(cv, 0.6)
        if season == "winter":
            snow(cv, rng, 1, 0.75, below=h * 0.75)
        if season == "autumn" and tones:
            litter(cv, rng, w / 2, foot, tones)
        return cv

    return draw


def willow(seed, w, h):
    """Long curtains of leaves almost to the ground."""

    def draw(season):
        rng = random.Random(seed)
        cv = Canvas(w, h)
        foot, x, bark = h - 1, w / 2, BARK["maple"]
        tones = LEAF["willow"].get(season)
        line = trunk_line(rng, x, foot, h * 0.34, -5, 3)
        heads = []
        for k in range(9):
            u = (k - 4) / 4
            heads.append((x - 4 + u * w * 0.36, h * (0.16 + 0.17 * u * u) + rng.random() * 4))
        if tones:
            for hx, hy in heads:
                clump(cv, rng, hx, hy + 8, w * 0.13, 11, tones, shade=2.4, texture=0.4)
        limb(cv, line, 9, 5, bark, rng, flare=6)
        for hx, hy in heads:
            limb(cv, [line[-1], ((line[-1][0] + hx) / 2, hy + 2), (hx, hy + 1)], 3, 1, bark, rng, shade=0.5)
        roots(cv, rng, x, foot, 9, bark, 4)
        strands = []
        for i in range(int(cv.w * 0.92)):
            u = (i / (cv.w * 0.92)) * 2 - 1
            sx = x - 4 + u * w * 0.44
            top = h * (0.13 + 0.2 * u * u) + rng.random() * 5
            end = h * (0.6 + 0.24 * rng.random()) - (1 - abs(u)) * h * 0.1 * rng.random()
            strands.append((sx, top, end, rng.random()))
        rng.shuffle(strands)
        for sx, top, end, luck in strands:
            if not tones and luck < 0.35:
                continue
            drift = (sx - x) * 0.05
            first, last = int(cv.at(0, top)[1]), int(cv.at(0, end)[1])
            for y in range(first, last):
                f = (y - first) / max(1, last - first)
                px = int(round((sx + drift * f * 3 + math.sin(y / U * 0.16 + luck * 9) * 0.7) * U))
                if tones:
                    tone = 3.5 - f * 2.0 - (0.8 if luck > 0.6 else 0) - 0.5 * (sx - x) / w * 2 + (rng.random() - 0.5) * 1.3
                    cv.put(px, y, tones[max(0, min(4, int(round(tone))))])
                    if luck > 0.72 and y % 3 == 0:
                        cv.put(px + 1, y, tones[max(0, min(4, int(round(tone - 1))))])
                elif rng.random() < 0.93:
                    cv.put(px, y, bark[1 if luck > 0.6 else 2])
        if tones:
            for hx, hy in heads:
                clump(cv, rng, hx, hy + 1, w * 0.12, 5, tones, texture=1.1)
        clean(cv, 5)
        outline(cv, 0.6)
        if season == "winter":
            snow(cv, rng, 2, 0.9, below=h * 0.5)
        return cv

    return draw


def snag(seed, w, h, lean=0, width=10):
    """A dead giant: a broken top, bare arms, moss and shelves of fungus."""

    def draw(season):
        rng = random.Random(seed)
        cv = Canvas(w, h)
        foot, x, bark = h - 1, w / 2 - lean * 0.5, BARK["grey"]
        top = h * 0.12
        line = trunk_line(rng, x, foot, top, lean, 3.2)
        for k, (f, side, reach, up) in enumerate(((0.42, 1, 0.34, 0.5), (0.55, -1, 0.42, 0.75), (0.7, 1, 0.3, 1.0), (0.82, -1, 0.24, 1.1))):
            at = line[int(round(f * 6))]
            ay = foot + (top - foot) * f
            pts, a = curve(rng, at[0], ay, -math.pi / 2 + side * (1.2 - up * 0.25), w * reach, -side * 0.5, 5)
            limb(cv, pts, width * 0.36, 1.4, bark, rng, shade=0.4)
            for j in (2, 3, 4):
                more, _ = curve(rng, *pts[j], a + side * (0.8 if j % 2 else -0.8), w * 0.12, side * 0.4, 3)
                limb(cv, more, 1.6, 1, bark, rng, shade=0.5)
        limb(cv, line, width, width * 0.62, bark, rng, flare=width * 0.7)
        # the break: long splinters
        tx, ty = line[-1]
        tx, ty = cv.at(tx - width * 0.3, ty)
        for k in range(int(width * 0.7 * U)):
            for d in range(int(rng.random() * 9 * U)):
                cv.put(int(tx + k), int(ty - d), bark[3 if k < 4 else 1])
        # the hollow
        hx, hy = (int(v) for v in cv.at(x + lean * 0.12, foot - h * 0.3))
        for dy in range(-8, 9):
            for dx in range(-4, 5):
                if (dx / 3.5) ** 2 + (dy / 8) ** 2 < 1:
                    cv.put(hx + dx, hy + dy, rgb("140f16") if dx > -2 else bark[1 if dx > -3 else 3])
        roots(cv, rng, x, foot, width * 1.15, bark, 4)
        n = value_noise(rng, cv.w, cv.h, 3.4 * U)
        if season != "winter":
            for y in range(int(cv.h * 0.3), cv.h):
                for i in range(cv.w):
                    if cv.solid(i, y) and n[y, i] > 0.6 - 0.16 * (y / cv.h) and (not cv.solid(i, y - 1) or n[y, i] > 0.72):
                        cv.put(i, y, MOSS[3 if not cv.solid(i, y - 1) else 2 if n[y, i] > 0.8 else 1])
            for f, side in ((0.2, 1), (0.27, 1), (0.36, -1)):
                fx, fy = (int(v) for v in cv.at(x + lean * f + side * width * 0.5, foot - h * f))
                for d in range(7):
                    if d < 5:
                        cv.put(fx + side * d - side, fy - 1, rgb("efc07c"))
                    cv.put(fx + side * d - side, fy, rgb("d9a45c"))
                    if d < 5:
                        cv.put(fx + side * d - side, fy + 1, rgb("9a5f38"))
        clean(cv, 4)
        outline(cv)
        if season == "winter":
            snow(cv, rng, 2)
        return cv

    return draw


# ---------------------------------------------------------------------------------------------------- the undergrowth
BUSH = {
    "box": {"spring": LEAF["maple"]["spring"], "summer": LEAF["oak"]["summer"], "autumn": LEAF["oldoak"]["autumn"]},
    "berry": {"spring": LEAF["young"]["spring"], "summer": LEAF["maple"]["summer"], "autumn": LEAF["maple"]["autumn"]},
    "juniper": {s: LEAF["bluespruce"][s] for s in SEASONS},
}


def bush(seed, w, h, kind, clumps=6, berries=None):
    def draw(season):
        rng = random.Random(seed)
        cv = Canvas(w, h)
        foot = h - 1
        tones = BUSH[kind].get(season)
        bark = BARK["maple"]
        spots = []
        for i in range(clumps):
            u = (i + 0.5) / clumps * 2 - 1
            r = w * 0.2 * (0.8 + rng.random() * 0.5)
            spots.append((w / 2 + u * w * 0.33, foot - h * (0.62 - 0.36 * u * u) * (0.72 + rng.random() * 0.4), r, r * 0.78))
        if tones:
            for sx, sy, rx, ry in spots:
                clump(cv, rng, sx, (sy + foot) / 2 + 1, rx * 1.1, (foot - sy) / 2 + 1, tones, shade=2.1, texture=0.6)
        for sx, sy, rx, ry in spots:
            limb(cv, [(w / 2 + (sx - w / 2) * 0.35, foot), ((sx + w / 2) / 2, (sy + foot) / 2), (sx, sy)], 1.6, 1, bark, rng, shade=0.4)
            if not tones:
                for k in range(4):
                    pts, _ = curve(rng, sx, sy + 2, -math.pi / 2 + (k - 1.5) * 0.6, 5 + rng.random() * 3, 0.3, 3)
                    limb(cv, pts, 1, 1, bark, rng, shade=0.4)
        if tones:
            for sx, sy, rx, ry in sorted(spots, key=lambda s: s[1]):
                clump(cv, rng, sx, sy, rx, ry, tones, texture=1.2)
        clean(cv, 3)
        outline(cv, 0.58)
        # nothing hangs below the ground line
        dots = (berries or {}).get(season)
        if dots:
            for _ in range(int(w * 0.5)):
                bx, by = int(rng.random() * cv.w), int(rng.random() * cv.h * 0.8)
                if all(cv.solid(bx + i, by + j) for i in range(2) for j in range(3)):
                    cv.put(bx, by, rgb(dots[0]))
                    cv.put(bx + 1, by, rgb(dots[0]))
                    cv.put(bx, by + 1, rgb(dots[0]))
                    cv.put(bx + 1, by + 1, rgb(dots[-1]))
        if season == "winter":
            snow(cv, rng, 2, 0.95)
        return cv

    return draw


def fern(seed, wide, high):
    greens = {"spring": ramp("1f4a2b", "3b7434", "66a043", "9cc957"), "summer": ramp("1b3f2a", "31633233"[:6], "548a3d", "84b14c"), "autumn": ramp("4a2f1c", "7c4e22", "b07a30", "d8a94a"), "winter": ramp("4a3b34", "6e5a48", "8f7a60", "b7a384")}

    def draw(season):
        rng = random.Random(seed)
        w, h = pix(wide), pix(high)
        cv = Canvas(w, h, 1)
        foot, tones = h - 1, greens[season]
        for i in range(7):
            u = (i - 3) / 3
            a = -math.pi / 2 + u * 1.05
            pts, _ = curve(rng, w / 2 + u * 1.5, foot, a, h * (1.12 - 0.22 * abs(u)) * (0.8 + rng.random() * 0.25), u * 1.35, 12)
            for k, (px, py) in enumerate(pts):
                cv.put(int(round(px)), int(round(py)), tones[1])
                leaf = max(1, int(round((1 - abs(k - 4) / 10.5) * 4.2)))
                for d in range(1, leaf + 1):
                    lit = 3 if u <= 0 else 2
                    cv.put(int(round(px - d * 0.7)), int(round(py + d * 0.55 - 0.4)), tones[lit if d == 1 else 2 if u <= 0 else 1])
                    cv.put(int(round(px + d * 0.7)), int(round(py + d * 0.55 - 0.4)), tones[2 if d == 1 else 1])
        clean(cv, 3)
        if season == "winter":
            snow(cv, rng, 1, 0.8)
        return cv

    return draw


BLADES = {"spring": ramp("28502f", "3f7639", "68a044", "a0c95a", "d2e489"), "summer": ramp("26492d", "3f6b35", "658f3e", "96ad49", "c9c566"),
          "autumn": ramp("4a3420", "745026", "a37a33", "ca9f46", "ead083"), "winter": ramp("6c6a70", "938c84", "b5aa96", "d3c9b2", "eeeae0")}


def tallgrass(seed, wide, high, heads=False, flowers=None):
    def draw(season):
        rng = random.Random(seed)
        w, h = pix(wide), pix(high)
        cv = Canvas(w, h, 1)
        foot, tones = h - 1, BLADES[season]
        blades = sorted(({"x": w * (0.18 + 0.64 * rng.random()), "h": h * (0.45 + 0.52 * rng.random()), "lean": (rng.random() - 0.5) * w * 0.5, "tone": rng.randrange(3)} for _ in range(int(w * 0.95))), key=lambda b: b["tone"])
        for b in blades:
            for y in range(int(b["h"])):
                up = y / b["h"]
                cv.put(int(round(b["x"] + b["lean"] * up ** 1.8)), foot - y, tones[min(4, b["tone"] + (1 if up > 0.55 else 0))])
            if heads and b["tone"] == 2 and season != "spring":
                hx, hy = b["x"] + b["lean"], foot - int(b["h"])
                for d in range(5):
                    cv.put(int(round(hx + b["lean"] * 0.03 * d)) + d % 2, hy - d + 1, tones[4 if d % 2 else 3])
                    cv.put(int(round(hx + b["lean"] * 0.03 * d)), hy - d + 1, tones[3])
        bloom = (flowers or {}).get(season)
        if bloom:
            count = max(3, wide // 4)
            for k in range(count):
                fx = int(w * (0.14 + 0.72 * (k + rng.random() * 0.6) / count))
                fy = int(foot - h * (0.45 + 0.42 * rng.random()))
                for y in range(fy, foot):
                    if not cv.solid(fx, y):
                        cv.put(fx, y, tones[1])
                petal, heart = rgb(bloom[k % (len(bloom) - 1)]), rgb(bloom[-1])
                for dx, dy in ((-1, 0), (2, 0), (0, -1), (1, -1), (-1, 1), (2, 1), (0, 2), (1, 2)) if k % 2 else ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    cv.put(fx + dx, fy + dy, petal)
                for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)) if k % 2 else ((0, 0),):
                    cv.put(fx + dx, fy + dy, heart)
        if season == "winter":
            for x in range(w):
                for y in range(h):
                    if cv.solid(x, y) and not cv.solid(x, y - 1) and rng.random() < 0.6:
                        cv.put(x, y, SNOW[3])
        return cv

    return draw


STONE = ramp("2b2f3b", "454b57", "666d74", "8c9290", "b6b8ac")


def boulder(seed, wide, high, stones=((0.5, 1.0, 1.0),), moss=0.5):
    def draw(season):
        rng = random.Random(seed)
        w, h = pix(wide), pix(high)
        cv = Canvas(w, h, 1)
        foot = h - 1
        for cx, sw, sh in stones:
            rx, ry, mx = w * 0.46 * sw, (h - 1) * sh, w * cx
            facet = value_noise(rng, w, h, 4.5 * U)
            ph = rng.random() * 6
            for y in range(h):
                for x in range(w):
                    nx, ny = (x - mx) / rx, (foot + 0.5 - y) / ry
                    if ny < 0:
                        continue
                    a = math.atan2(ny, nx)
                    edge = 1 + 0.07 * math.sin(a * 5 + ph) + 0.05 * math.sin(a * 9 + ph * 2)
                    d = (abs(nx) ** 2.5 + abs(ny) ** 2.2)
                    if d > edge:
                        continue
                    light = -nx * 0.95 + ny * 1.15
                    tone = 0.75 + light * 1.7 + (facet[y, x] - 0.5) * 2.0
                    cv.put(x, y, STONE[max(0, min(4, int(round(tone))))])
            # a crack
            cx0, cy0 = mx + rx * 0.15, foot - ry * 0.8
            for k in range(int(ry * 0.6)):
                px, py = int(cx0 + math.sin(k * 0.7 + ph) * 1.7 + k * 0.3), int(cy0 + k)
                if cv.solid(px, py):
                    cv.put(px, py, STONE[0])
        outline(cv, 0.5)
        n = value_noise(rng, w, h, 3 * U)
        if season != "winter" and moss:
            for x in range(w):
                for y in range(h):
                    if cv.solid(x, y):
                        depth = 0
                        while cv.solid(x, y - depth - 1):
                            depth += 1
                        if depth < (1 + n[y, x] * 6 * moss) * U and n[y, x] > 0.62 - moss * 0.5:
                            cv.put(x, y, MOSS[4 if depth == 0 and n[y, x] > 0.6 else 3 if depth < 1 else 2 if depth < 3 else 1])
        if season == "winter":
            snow(cv, rng, 3, 1.0)
        return cv

    return draw


def log(seed, wide, high, birchen=False):
    def draw(season):
        rng = random.Random(seed)
        w, h = pix(wide), pix(high)
        cv = Canvas(w, h, 1)
        foot, bark = h - 1, BARK["birch"] if birchen else BARK["oak"]
        r = pix(high - 5 if high > 10 else high - 2)
        top = foot - r
        grain = [rng.random() for _ in range(200)]
        for x in range(4, w - 4):
            sag = int(round(math.sin(x / w * 3.14) * 1.3))
            for y in range(top, foot + 1):
                v = (y - top) / max(1, r)
                tone = 3.6 - v * 3.7 + (-1 if grain[(y * 13 + x // 7) % 200] < 0.22 else 0.5 if grain[(y * 7 + x // 5) % 200] > 0.86 else 0)
                cv.put(x, y - sag + 1, bark[max(0, min(4, int(round(tone))))])
        # the sawn or broken end, with its rings
        for y in range(top, foot + 1):
            for x in range(0, 9):
                nx, ny = (x - 4) / 4.0, (y - (top + foot) / 2) / (r / 2 + 0.6)
                d = math.hypot(nx, ny)
                if d <= 1.05:
                    cv.put(x, y, rgb("6e4a34") if d > 0.8 else rgb("d8ab74") if int(d * 6) % 2 == 0 else rgb("b5844f"))
        # a stub of a bough
        bx = int(w * 0.62)
        limb(cv, [(bx, top + 2), (bx + 4, top - 4)], 4, 3, bark, rng)
        clean(cv, 3)
        outline(cv, 0.55)
        n = value_noise(rng, w, h, 3.4 * U)
        if season != "winter":
            for x in range(7, w):
                for y in range(h):
                    if cv.solid(x, y) and n[y, x] > 0.5 and (not cv.solid(x, y - 1) or (not cv.solid(x, y - 2) and n[y, x] > 0.62)):
                        cv.put(x, y, MOSS[3 if not cv.solid(x, y - 1) else 2])
        else:
            snow(cv, rng, 2, 1.0)
        return cv

    return draw


def stump(seed, wide, high):
    def draw(season):
        rng = random.Random(seed)
        w, h = pix(wide), pix(high)
        cv = Canvas(w, h, 1)
        foot, bark, x = h - 1, BARK["oak"], w / 2
        half = w * 0.27
        for y in range(4, h):
            v = (y - 4) / (h - 5)
            side = half + max(0, v - 0.55) ** 1.6 * w * 0.5
            for px in range(int(x - side), int(x + side) + 1):
                u = (px - x + side) / (2 * side)
                tone = 3.2 - 3.0 * u + (-1 if (px * 7 + y // 4) % 5 == 0 else 0)
                cv.put(px, y, bark[max(0, min(4, int(round(tone))))])
        for y in range(1, 9):
            for px in range(int(x - half) - 1, int(x + half) + 2):
                d = math.hypot((px - x) / (half + 0.6), (y - 4) / 3.3)
                if d <= 1:
                    cv.put(px, y, rgb("7a5236") if d > 0.82 else rgb("e0b880") if int(d * 7) % 2 == 0 else rgb("bd8d58"))
        # a splinter at the back
        for k in range(4):
            for d in range((1, 3, 2, 1)[k]):
                cv.put(int(x + half - k), 2 - d, bark[2 if d else 3])
        clean(cv, 3)
        outline(cv, 0.55)
        if season == "winter":
            snow(cv, rng, 2, 1.0)
        else:
            n = value_noise(rng, w, h, 3 * U)
            for y in range(7, h):
                for px in range(w):
                    if cv.solid(px, y) and n[y, px] > 0.62 and px < x + 1:
                        cv.put(px, y, MOSS[2 if n[y, px] > 0.75 else 1])
            if season != "spring":
                for mx, my in ((int(x + half + 2), foot), (int(x + half + 7), foot)):
                    mushroom(cv, mx, my, 6 if mx % 2 else 4)
        return cv

    return draw


def mushroom(cv, x, foot, tall, cap="c8452f", light="ee7a4f"):
    for y in range(tall - 2):
        cv.put(x, foot - y, rgb("efe2c6"))
        cv.put(x + 1, foot - y, rgb("c3ab8c"))
    deep = tuple(int(c * 0.72) for c in rgb(cap))
    tones = {"l": rgb(light), "c": rgb(cap), "d": deep, "w": rgb("fff4e2")}
    for row, line in enumerate((".llc..", "lwccwd", "cccccd") if tall > 5 else (".lc..", "lcwcd")):
        for dx, tone in enumerate(line):
            if tone != ".":
                cv.put(x - 2 + dx + (tall <= 5), foot - tall + 1 + row, tones[tone])


def mushrooms(seed, wide, high, cap, light):
    def draw(season):
        rng = random.Random(seed)
        w, h = pix(wide), pix(high)
        cv = Canvas(w, h, 1)
        if season == "winter":  # only a little mound of snow is left of them
            for x in range(2, w - 2):
                cv.put(x, h - 1, SNOW[3])
                if 4 < x < w - 5:
                    cv.put(x, h - 2, SNOW[4 if x < w - 9 else 3])
                if 8 < x < w - 11:
                    cv.put(x, h - 3, SNOW[4])
            return cv
        for i, tall in enumerate((7, 9, 5, 8)):
            x = 3 + i * 6 + rng.randrange(2)
            if x < w - 3 and tall < h:
                mushroom(cv, x, h - 1, tall, cap, light)
        outline(cv, 0.72)
        return cv

    return draw


def reeds(seed, wide, high, cattails=True):
    def draw(season):
        rng = random.Random(seed)
        w, h = pix(wide), pix(high)
        cv = Canvas(w, h, 1)
        foot, tones = h - 1, BLADES[season]
        for i in range(int(w * 0.75)):
            x, tall = w * (0.12 + 0.76 * rng.random()), h * (0.42 + 0.5 * rng.random())
            lean, tone = (rng.random() - 0.5) * 7 * U, rng.randrange(3)
            for y in range(int(tall)):
                up = y / tall
                cv.put(int(round(x + lean * up ** 2)), foot - y, tones[min(4, tone + (1 if up > 0.6 else 0))])
        if cattails:
            count = max(2, wide // 6)
            for i in range(count):
                x, tall = int(w * (0.2 + 0.62 * (i + rng.random() * 0.5) / count)), int(h * (0.72 + 0.26 * rng.random()))
                for y in range(tall):
                    cv.put(x, foot - y, tones[2])
                for d in range(3, 9):
                    cv.put(x, foot - tall + d, rgb("8a5434" if d == 4 else "6b3d28"))
                    cv.put(x + 1, foot - tall + d, rgb("47261f"))
                if season == "winter":
                    cv.put(x, foot - tall + 2, SNOW[4])
                    cv.put(x + 1, foot - tall + 2, SNOW[3])
        return cv

    return draw


# ---------------------------------------------------------------------------------------------------- overhead, underfoot, far away
def canopy(seed, wide, high, conifer=False, closed=0):
    """Boughs that hang into the picture from above: the roof of the deep wood. Dark, for they are between us and the light."""

    def draw(season):
        rng = random.Random(seed)
        w, h, base, cut = pix(wide), pix(high), pix(closed), pix(8)
        cv = Canvas(w, h + cut, 1)  # the top rows are cut off, so no edge is drawn along the top of the picture
        needles = conifer or season == "winter"
        tones = shifted(LEAF["spruce" if needles else "oldoak" if seed % 2 else "oak"][season], 0.86, 0.88, 0.94)
        bark = shifted(BARK["spruce"], 0.85, 0.85, 0.9)
        p0, p1 = rng.random() * 6.28, rng.random() * 6.28
        # the hem: deep lobes and gaps; both ends are thin, the neighbours overlap there
        # `closed` rows are nothing but leaves: such a piece is the far row, its top is never open
        hem = lambda x: base + (h - base) * (0.42 + 0.24 * math.sin(x / U * 0.062 + p0) + 0.15 * math.sin(x / U * 0.151 + p1)) * min(1, 1.5 * math.sin(math.pi * min(1, max(0, (x + 2) / (w + 4)))))
        if needles:
            for k in range(11):
                x0 = w * (k + rng.random() * 0.9) / 11
                side = -1 if k % 2 else 1
                reach, drop = (20 + rng.random() * 20) * U, max(6 * U, (hem(x0) - base) * (0.55 + rng.random() * 0.4))
                light = 0.5 * (k % 3)
                for i in range(int(reach)):
                    u = i / reach
                    # the bough goes out, sags and lifts its tip; twigs hang from it like a fringe
                    px, py = x0 + side * i, base * 0.8 + 2 + drop * (1.25 * u - 0.45 * u ** 3)
                    long = U * (2 + 11 * math.sin(math.pi * min(1, u * 0.85 + 0.12))) * (0.45 + 0.55 * abs(math.sin(i * 0.9 + k * 2)))
                    for d in range(-4, int(long)):
                        streak = math.sin((i * 1.1 - d * 1.0 + k) * 1.5)
                        tone = 2.4 - light - d / max(1, long) * 1.9 + 0.7 * streak
                        cv.put(int(round(px + side * d * 0.12)), int(round(py + d)), tones[max(0, min(4, int(round(tone))))])
            for x in range(w):
                for y in range(int(base + 4 + (hem(x) - base) * 0.3 + 3 * math.sin(x * 0.8))):
                    if not cv.solid(x, y):
                        cv.put(x, y, tones[1 if math.sin(x * 0.7 + math.sin(y * 0.5) * 2 + y) > 0.55 else 0])
        else:
            for y in range(0, base, pix(8)):
                for x in range(-5, w + 5, pix(8)):
                    clump(cv, rng, x + y % pix(16) / 2, y, 9 * U, 7 * U, tones, shade=1.5, texture=0.9)
            for x in range(-5, w + 5, pix(7)):
                clump(cv, rng, x, base * 0.66 + hem(x) * 0.34, 10 * U, max(4 * U, hem(x) * 0.6), tones, shade=2.0, texture=0.6)
            for k in range(3):
                x0 = w * (k + 0.2 + rng.random() * 0.6) / 3
                side = rng.choice((-1, 1))
                limb(cv, [(x0, -2), (x0 + side * 12, hem(x0) * 0.5), (x0 + side * 32, hem(x0 + side * 32) * 0.7)], 4, 1, bark, rng, shade=0.4)
            spots = [(x + rng.random() * 8, base * 0.6 + (hem(x) - base * 0.6) * (0.25 + 0.6 * rng.random())) for x in range(-3, w + 3, pix(5))]
            for x, y in sorted(spots, key=lambda q: q[1]):
                clump(cv, rng, x, y, (7 + rng.random() * 3) * U, (5 + rng.random() * 1.5) * U, tones, shade=0.75, texture=1.2)
            for k in range(5):  # ivy
                x, y = rng.random() * w, 0
                long = hem(x) + (4 + rng.random() * 11) * U
                while y < long:
                    cv.put(int(x), y, tones[1])
                    if y % 3 == 0:
                        cv.put(int(x) + rng.choice((-1, 1)), y, tones[rng.choice((2, 3))])
                    x += rng.choice((0, 0, 0, -1, 1))
                    y += 1
        if base:
            # the closed row ends in leaves, not in a straight cut: a deeper piece shows its side next to a higher one
            for x in range(w):
                d = min(x, w - 1 - x)
                if d >= pix(24):
                    continue
                low = cut + h * (0.06 + 0.94 * (d / pix(24)) ** 1.15) + (5 * math.sin(d / U * 0.8 + p0) + 3 * math.sin(d * 1.9 + p1) + rng.random() * 5) * U
                cv.px[max(cut, int(low)):, x] = 0
        clean(cv, 5)
        outline(cv, 0.62)
        if season == "winter":
            for x in range(w):
                for y in range(cut + 1, cv.h):
                    if cv.solid(x, y) and cv.solid(x - 1, y) and tuple(cv.px[y, x][:3]) in tones[3:] and rng.random() < 0.7:
                        cv.put(x, y, SNOW[2 if y % 2 else 3])
        cv.px = cv.px[cut:]
        cv.h = h
        return cv

    return draw


SOIL = {"spring": ramp("231c26", "3c2a2a", "5a3d2e", "775238", "94704a"), "summer": ramp("241b24", "422b28", "63402c", "835734", "a47a4a"),
        "autumn": ramp("241a22", "43292a", "633c2b", "865434", "a8764a"), "winter": ramp("23222e", "393440", "524a50", "6e6463", "8d8580")}
TURF = {"spring": ramp("23422d", "3a6a35", "5e9440", "8fbd4e", "c4df76"), "summer": ramp("223c2b", "365f33", "57833a", "86a546", "b9bf5e"),
        "autumn": ramp("3a2c22", "5e4526", "87672d", "b08d3c", "d6b659"), "winter": ramp("5b7196", "8ea6c8", "c0d2e6", "e4edf6", "ffffff")}


def loam(season, w=171 * CELL, h=pix(21)):
    """The bank in section: ragged turf, roots, layers of earth, stones and moss. It joins up with itself at both ends. In pixels."""
    rng = random.Random(77)
    cv = Canvas(w, h, 1)
    lip = pix(5)
    wave = [(rng.randrange(3, 40), rng.random() * 6.28, rng.random()) for _ in range(9)]
    soft = lambda x, k: sum(a * math.sin(x / w * 6.283 * n + p * (k + 1)) for n, p, a in wave[k * 3:k * 3 + 3]) / 1.8
    fine = value_noise(rng, w, h, 1.7)
    soil, turf = SOIL[season], TURF[season]
    for x in range(w):
        lift = 1 if soft(x, 0) > 0.35 else 0
        for y in range(lip + 1 - lift, h):
            v = (y - lip) / (h - lip - 1)
            band = math.sin((y + soft(x, 1) * 3.2) * 1.2 + math.sin(x * 0.04) * 0.6)
            tone = 3.0 - v * 3.0 + band * 0.55 + (fine[y, x] - 0.5) * 2.2 + soft(x, 2) * 0.5
            if fine[y, (x // 4 * 4) % w] > 0.8:
                tone += 0.9
            cv.put(x, y, soil[max(0, min(4, int(round(tone))))])
        for y in range(h - 2, h):
            cv.put(x, y, soil[0])
    # stones in the earth, in families, not in rows
    x = 8
    while x < w - 27:
        for _ in range(rng.choice((1, 1, 2, 3))):
            rx, ry = tuple(r * U for r in rng.choice(((3, 2), (4, 2.5), (5, 3), (7, 4), (2, 1.5)))), 0
            cx, cy = x + rng.random() * 21, 12 + rng.random() * 9
            for yy in range(int(cy - rx[1]) - 1, int(cy + rx[1]) + 2):
                for xx in range(int(cx - rx[0]) - 1, int(cx + rx[0]) + 2):
                    nx, ny = (xx - cx) / rx[0], (yy - cy) / rx[1]
                    if nx * nx + ny * ny <= 1 and lip + 1 < yy < h - 1:
                        t = 2.1 - nx * 0.9 - ny * 1.5
                        cv.put(xx % w, yy, STONE[max(0, min(4, int(round(t))))])
                    elif nx * nx + ny * ny <= 1.4 and ny > 0 and lip + 1 < yy < h - 1:
                        cv.put(xx % w, yy, soil[0])
        x += pix(14 + rng.random() ** 1.5 * 70)
    # roots
    x = 13
    while x < w - 16:
        for _ in range(rng.choice((1, 2, 3))):
            px, py = x + rng.random() * 13, float(lip)
            a = math.pi / 2 + (rng.random() - 0.5) * 1.2
            for k in range(7 + int(rng.random() * 12)):
                cv.put(int(px) % w, int(py), BARK["oak"][3 if k < 5 else 2])
                if k < 4:
                    cv.put((int(px) + 1) % w, int(py), BARK["oak"][1])
                a += (rng.random() - 0.5) * 0.9
                px += math.cos(a)
                py += max(0.25, math.sin(a))
        x += pix(22 + rng.random() * 74)
    # moss runs down the bank
    if season != "winter":
        x = 0
        while x < w:
            long = pix(8 + rng.random() * 22)
            for i in range(long):
                deep = int((1 - abs(i / long * 2 - 1)) * (2 + rng.random() * 6) * U)
                for d in range(deep):
                    cv.put((x + i) % w, lip + d, MOSS[3 if d == 0 else 2 if d < 4 else 1])
            x += long + pix(24 + rng.random() * 90)
    # turf: a bright lip, a dark underside, blades that stand up and hang down
    for x in range(w):
        # as high as the picture allows: the ground line lies on the third row of sixths
        up = 2 + (1 if fine[1, x] > 0.5 else 0) + (1 if fine[3, x] > 0.72 else 0)
        down = lip + int((1.5 + 1.5 * soft(x, 0) + (2 if fine[5, x] > 0.74 else 0)) * U)
        for y in range(4 - up, min(h - 3, down)):
            tone = 3.4 - (y - 1) * 0.62 / U + (fine[y, x] - 0.5) * 2.4
            cv.put(x, max(0, y), turf[max(0, min(4, int(round(tone))))])
        cv.put(x, min(h - 3, down), shifted(soil, 0.75, 0.75, 0.8)[0])
    if season == "winter":  # icicles
        for x in range(0, w, 6):
            if fine[7, x] > 0.62:
                long = 3 + int(fine[9, x] * 6)
                for d in range(long):
                    cv.put(x, 9 + d, SNOW[3 if d < 3 else 2])
                    if d < long // 2:
                        cv.put(x + 1, 9 + d, SNOW[1])
    return cv.px


def far(season, w=171 * CELL, row=pix(128)):
    """Two rows of distance: a solid, uneven wall of the wood, and in front of it groves with trunks between which it is seen."""
    rng = random.Random(500)
    out = np.zeros((row * 2, w, 4), np.uint8)

    def stamp(layer, art, x, foot):
        h, tw, _ = art.shape
        for j in range(max(0, h - foot), h):
            y = foot - h + j
            if y >= row:
                break
            line = art[j]
            for i in np.nonzero(line[:, 3])[0]:
                layer[y, (x + i) % w] = line[i]

    small = [spruce(601, 24, 58, "spruce", 6, 0.08, 0.8, width=3), spruce(602, 20, 66, "bluespruce", 7, 0.08, 0.8, width=3), spruce(603, 30, 52, "spruce-olive", 5, 0.08, width=3),
             broadleaf(604, 46, 54, 26, "oak", BARK["oak"], 5, 1, 0.82, 4, low=0.4, knots=0), broadleaf(605, 40, 60, 32, "oldoak", BARK["oak"], 5, 1, 0.8, 4, low=0.4, knots=0),
             broadleaf(606, 32, 62, 38, "maple", BARK["maple"], 4, 1, 0.72, 6, low=0.4, knots=0), birch(607, 28, 60, 1, 2, 3), scots(608, 40, 64, 0.5, 4, 4, 6)]
    tall = [spruce(611, 34, 112, "spruce", 9, 0.16, width=4), spruce(612, 40, 96, "bluespruce", 7, 0.14, width=4), spruce(613, 30, 88, "spruce-olive", 8, 0.14, thin=0.2, width=3),
            broadleaf(614, 66, 92, 56, "oldoak", BARK["oak"], 7, 1, 1.0, 5, low=0.6, knots=0), broadleaf(615, 58, 104, 66, "oak-olive", BARK["maple"], 6, 1, 0.94, 5, low=0.62, knots=0),
            broadleaf(616, 40, 106, 70, "maple", BARK["maple"], 5, 1, 0.86, 8, low=0.45, knots=0), birch(617, 40, 100, 1, -4, 4), scots(618, 54, 114, 0.62, 8, 5, 7), scots(619, 48, 98, 0.6, -6, 5, 6), snag(620, 40, 74, 5, 6)]
    small, tall = [f(season).px for f in small], [f(season).px for f in tall]
    pick = {"last": []}

    def one_of(arts):
        while True:
            k = rng.randrange(len(arts))
            if k not in pick["last"]:
                pick["last"] = (pick["last"] + [k])[-3:]
                return arts[k] if rng.random() < 0.5 else arts[k][:, ::-1]

    def tinted(layer, colour, amount):
        a = layer[:, :, 3] > 0
        layer[a, :3] = (layer[a, :3] * (1 - amount) + np.array(colour) * amount).astype(np.uint8)

    swell = [rng.random() * 6.28 for _ in range(4)]
    hill = lambda x: 0.5 + 0.28 * math.sin(x / w * 6.283 * 3 + swell[0]) + 0.16 * math.sin(x / w * 6.283 * 7 + swell[1]) + 0.1 * math.sin(x / w * 6.283 * 13 + swell[2])
    far_tint = {"spring": (70, 98, 98), "summer": (56, 84, 90), "autumn": (104, 84, 78), "winter": (118, 138, 164)}[season]
    # the wall: three ranks, each lower and darker than the one behind
    for rank, (rise, tint, step) in enumerate(((44 * U, 0.62, 9 * U), (24 * U, 0.5, 10 * U), (6 * U, 0.4, 11 * U))):
        layer = np.zeros((row, w, 4), np.uint8)
        x = 0
        while x < w:
            stamp(layer, one_of(small), x - pix(14), row - int(rise * (0.35 + 0.9 * hill(x + rank * pix(90)))))
            x += int(step * (0.6 + rng.random() * 0.9))
        for i in range(w):  # nothing is seen under the crowns
            col = np.nonzero(layer[:, i, 3])[0]
            if len(col):
                layer[col[0] + pix(22):, i] = (*[int(c * 0.62) for c in far_tint], 255)
        tinted(layer, far_tint, tint)
        a = layer[:, :, 3] > 0
        out[:row][a] = layer[a]
    # the groves
    near_tint = {"spring": (40, 64, 58), "summer": (32, 54, 52), "autumn": (66, 50, 46), "winter": (72, 88, 116)}[season]
    layer = np.zeros((row, w, 4), np.uint8)
    x = 0
    while x < w - pix(24):
        for _ in range(rng.choice((2, 3, 3, 4, 5))):
            stamp(layer, one_of(tall), x - pix(20), row - pix(4) - pix(rng.randrange(5)))
            x += pix(9 + rng.randrange(12))
        x += pix(16 + rng.randrange(40))
    under = [bush(631, 40, 22, "box", 7), bush(632, 30, 17, "juniper", 5), bush(633, 34, 19, "berry", 6)]
    under = [f(season).px for f in under]
    x = 0
    while x < w:
        art = rng.choice(under)
        stamp(layer, art if rng.random() < 0.5 else art[:, ::-1], x, row - pix(2) - pix(rng.randrange(4)))
        x += pix(12 + rng.randrange(26))
    low = row - pix(7)
    layer[low:, :] = np.where(layer[low:, :, 3:] > 0, layer[low:, :], np.array([*[int(c * 0.8) for c in near_tint], 255], np.uint8))
    tinted(layer, near_tint, 0.42)
    out[row:] = layer
    return Image.fromarray(out)


# ---------------------------------------------------------------------------------------------------- the list
FLOWERS_A = {"spring": ("f4f1ff", "e8b7d8", "f8d25a"), "summer": ("6f8ff0", "8f6fe0", "f6e06a"), "autumn": ("c98be0", "a86bcf", "f3d16b")}
FLOWERS_B = {"spring": ("ffd95a", "ffb83c", "e07a2c"), "summer": ("e8503f", "f27a52", "3a2030"), "autumn": ("e9a03c", "d9702f", "7a3a20")}
BERRIES = {"summer": ("d8343f", "8e1f35"), "autumn": ("7a3fa0", "4a2470"), "winter": ("d8343f", "8e1f35")}
BLOOM = {"spring": ("fff3f6", "f0b6cc")}

# name -> (kind, width, height, painter), sixths of a cell. Trees come first; `deep` ones belong to the heart of the wood.
PLANTS = [
    # tall slim fir / the same, thinner and crooked
    ("fir-tall", "tree", 48, 128, spruce(11, 48, 128, "spruce", 10, 0.12)),
    ("fir-lean", "tree", 50, 112, spruce(29, 50, 112, "bluespruce", 8, 0.15, 1.15, lean=9, thin=0.3)),
    ("fir-broad", "tree", 66, 104, spruce(43, 66, 104, "spruce", 7, 0.1, 1.35)),
    # old pines
    ("pine-old", "tree", 82, 122, scots(5, 82, 122, 0.5, 8, 8, 8)),
    ("pine-high", "tree", 60, 132, scots(17, 60, 132, 0.62, -7, 6, 7)),
    # oaks: gnarled, broad, and one of the deep wood
    ("oak-gnarled", "tree", 104, 104, broadleaf(3, 104, 104, 42, "oak", BARK["oak"], 14, 2, 1.12, 5, lean=-7, low=0.5, moss=True, knots=2)),
    ("oak-broad", "tree", 96, 112, broadleaf(21, 96, 112, 54, "oldoak", BARK["oak"], 12, 2, 1.12, 5, low=0.55, moss=True)),
    # tall narrow maple
    ("maple", "tree", 58, 124, broadleaf(8, 58, 124, 78, "maple", BARK["maple"], 7, 1, 1.12, 9, low=0.42, spread=0.5, fill=6)),
    ("maple-slim", "tree", 48, 108, broadleaf(37, 48, 108, 70, "maple", BARK["maple"], 6, 1, 0.98, 8, low=0.4, lean=5, spread=0.5)),
    ("birch", "tree", 52, 120, birch(4, 52, 120, 1, 4, 5)),
    ("birch-twin", "tree", 66, 112, birch(14, 66, 112, 2, 0, 5)),
    # two stems grown together / a leaning one
    ("twin", "tree", 92, 116, broadleaf(12, 92, 116, 62, "oldoak", BARK["maple"], 13, 1, 1.18, 5, low=0.6, twin=True, moss=True)),
    ("leaning", "tree", 96, 96, broadleaf(26, 96, 96, 56, "oak", BARK["oak"], 9, 1, 1.12, 5, lean=30, low=0.62)),
    ("snag", "tree", 64, 98, snag(6, 64, 98, 6, 11)),
    ("willow", "tree", 84, 92, willow(9, 84, 92)),
    ("blossom", "tree", 62, 72, broadleaf(31, 62, 72, 30, "blossom", BARK["maple"], 6, 1, 0.98, 4, low=0.55)),
    # kin: another seed, another height, another tint, so that even one kind never looks stamped
    ("fir-tall-b", "tree", 44, 116, spruce(111, 44, 116, "spruce-olive", 9, 0.16, 1.2, lean=-3, thin=0.18)),
    ("fir-broad-b", "tree", 60, 92, spruce(143, 60, 92, "bluespruce", 7, 0.12, 1.1, thin=0.12)),
    ("pine-old-b", "tree", 74, 110, scots(105, 74, 110, 0.46, -10, 7, 7, species="pine-cold")),
    ("oak-gnarled-b", "tree", 98, 96, broadleaf(103, 98, 96, 38, "oak-olive", BARK["oak"], 12, 2, 1.1, 5, lean=9, low=0.5, moss=True, knots=1)),
    ("oak-broad-b", "tree", 88, 120, broadleaf(121, 88, 120, 62, "oldoak-dusk", BARK["maple"], 11, 2, 1.1, 5, low=0.55)),
    ("maple-b", "tree", 54, 114, broadleaf(108, 54, 114, 72, "maple-gold", BARK["maple"], 6, 1, 1.08, 9, low=0.45, lean=-4, spread=0.55, fill=6)),
    ("birch-b", "tree", 48, 108, birch(104, 48, 108, 1, -6, 4, "birch-pale")),
    ("snag-b", "tree", 56, 78, snag(106, 56, 78, -9, 9)),
    # the young
    ("sapling-fir", "young", 26, 44, spruce(51, 26, 44, "spruce", 5, 0.12, 0.7, width=3)),
    ("sapling-oak", "young", 34, 50, broadleaf(52, 34, 50, 28, "young", BARK["maple"], 3, 1, 0.6, 4, low=0.5, knots=0)),
    ("sapling-birch", "young", 28, 58, birch(53, 28, 58, 1, 3, 3)),
    # the undergrowth
    ("bush-box", "bush", 34, 20, bush(61, 34, 20, "box", 6)),
    ("bush-berry", "bush", 28, 18, bush(62, 28, 18, "berry", 5, BERRIES)),
    ("bush-bloom", "bush", 26, 16, bush(63, 26, 16, "box", 5, BLOOM)),
    ("juniper", "bush", 24, 24, bush(64, 24, 24, "juniper", 5)),
    ("fern", "bush", 26, 14, fern(71, 26, 14)),
    ("fern-small", "bush", 18, 10, fern(72, 18, 10)),
    ("grass-tall", "bush", 22, 16, tallgrass(73, 22, 16, True)),
    ("grass-low", "bush", 18, 10, tallgrass(74, 18, 10)),
    ("flowers-blue", "bush", 22, 12, tallgrass(75, 22, 12, False, FLOWERS_A)),
    ("flowers-red", "bush", 20, 11, tallgrass(76, 20, 11, False, FLOWERS_B)),
    ("boulder", "stone", 26, 15, boulder(81, 26, 15, ((0.42, 0.86, 1.0), (0.8, 0.42, 0.5)), 0.75)),
    ("boulder-tall", "stone", 20, 19, boulder(82, 20, 19, ((0.5, 1, 1.0),), 0.6)),
    ("stones", "stone", 22, 8, boulder(83, 22, 8, ((0.24, 0.46, 0.8), (0.66, 0.66, 1.0)), 0.4)),
    ("log", "stone", 42, 13, log(84, 42, 13)),
    ("log-birch", "stone", 32, 11, log(85, 32, 11, True)),
    ("stump", "stone", 22, 13, stump(86, 22, 13)),
    ("mushrooms", "stone", 19, 9, mushrooms(87, 19, 9, "c8452f", "ee7a4f")),
    ("mushrooms-pale", "stone", 17, 8, mushrooms(88, 17, 8, "b98a52", "e3bd83")),
    ("reeds", "reed", 22, 17, reeds(91, 22, 17)),
    ("sedge", "reed", 18, 11, reeds(92, 18, 11, False)),
    # the roof of the deep wood
    ("canopy-1", "canopy", 104, 58, canopy(201, 104, 58)),
    ("canopy-2", "canopy", 104, 50, canopy(202, 104, 50, True)),
    ("canopy-3", "canopy", 104, 62, canopy(203, 104, 62)),
    ("canopy-4", "canopy", 104, 46, canopy(204, 104, 46, True)),
    ("canopy-far-1", "canopy", 104, 76, canopy(211, 104, 76, False, 30)),
    ("canopy-far-2", "canopy", 104, 70, canopy(212, 104, 70, True, 28)),
    ("canopy-far-3", "canopy", 104, 82, canopy(213, 104, 82, False, 32)),
    ("canopy-far-4", "canopy", 104, 72, canopy(214, 104, 72, True, 28)),
]
SHEET_W = 1366


def layout():
    """Shelves: tall things first, one empty pixel round each."""
    rects, x, y, shelf = {}, 1, 1, 0
    for name, _, w, h, _ in sorted(PLANTS, key=lambda p: -p[3]):
        w, h = pix(w), pix(h)
        if x + w + 1 > SHEET_W:
            x, y, shelf = 1, y + shelf + 2, 0
        rects[name] = (x, y, w, h)
        x += w + 2
        shelf = max(shelf, h)
    return rects, y + shelf + 1


def atlas(season, rects, height):
    sheet = np.zeros((height, SHEET_W, 4), np.uint8)
    for name, _, w, h, draw in PLANTS:
        x, y, w, h = rects[name]
        sheet[y:y + h, x:x + w] = draw(season).px
    return Image.fromarray(sheet)


def write(image, path):
    """At most 255 colours and one transparent: a third of the size, and no difference to be seen."""
    px = np.array(image)
    clear = px[:, :, 3] == 0
    few = Image.fromarray(px[:, :, :3]).quantize(255, Image.Quantize.MEDIANCUT, kmeans=3, dither=Image.Dither.NONE)
    index = np.array(few)
    index[clear] = 255
    out = Image.fromarray(index, "P")
    out.putpalette((few.getpalette() + [0] * 768)[:765] + [0, 0, 0])
    out.save(path, optimize=True, transparency=255)
    return path.stat().st_size


def main():
    rects, height = layout()
    if "--sheet" in sys.argv:
        out = Path(sys.argv[sys.argv.index("--sheet") + 1])
        whole = Image.new("RGBA", (1368, (height + 342 + 40) * 4), (122, 140, 156, 255))
        for i, s in enumerate(SEASONS):
            top = i * (height + 382)
            whole.alpha_composite(atlas(s, rects, height), (0, top))
            whole.alpha_composite(far(s), (0, top + height))
            whole.alpha_composite(Image.fromarray(loam(s)), (0, top + height + 346))
        whole.convert("RGB").save(out)
        return
    camp = ROOT / "assets" / "camp"
    size = 0
    for s in SEASONS:
        size += write(atlas(s, rects, height), camp / f"forest-{s}.png")
        size += write(far(s), camp / f"forest-far-{s}.png")
        size += write(Image.fromarray(loam(s)), camp / f"loam-{s}.png")
    kinds = {k: [n for n, kind, *_ in PLANTS if kind == k] for k in ("tree", "young", "bush", "stone", "reed", "canopy")}
    lines = ["// Made by scripts/forest-art.py: do not edit by hand.", "",
             "/** Where each plant stands in the sheet of its season: x, y, width, height. One pixel is one pixel of the canvas, PLANT_CELL to a cell. */",
             f"export const PLANT_CELL = {CELL};",
             f"export const FOREST_SHEET = [{SHEET_W}, {height}] as const;", "export const PLANTS = {"]
    lines += [f'\t"{n}": [{", ".join(map(str, rects[n]))}],' for n, *_ in PLANTS]
    lines += ["} as const;", "export type Plant = keyof typeof PLANTS;"]
    lines += [f'export const {k.upper()}S = [{", ".join(chr(34) + n + chr(34) for n in names)}] as const satisfies readonly Plant[];' for k, names in kinds.items()]
    (ROOT / "constants" / "ForestArt.ts").write_text("\n".join(lines) + "\n", encoding="utf8", newline="\n")
    print("bytes", size, "sheet", SHEET_W, height)


if __name__ == "__main__":
    main()
