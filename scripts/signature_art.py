# The own hand of the Siege: the altar of two idols, the cursed crypt and its nests, the healer's tent, the rune monolith, the runes on
# towers and walls, the colossus of the last island, and the pictures of the cards. Cut from the sheets that SpriteCook drew on the grid
# (640 x 360, a pixel to a pixel; the user approved them on 2026-12-27): nothing is scaled here, a picture is only cut out, set on its ground line and cleaned at the edge.
#   python scripts/signature_art.py [folder with the sheets] [folder to write to]     then python scripts/grid_art.py
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "scripts/art/siege/signature"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "scripts/art/siege/grid"
CARDS = OUT if len(sys.argv) > 2 else ROOT / "assets/camp"
sizes = {}

def crumbs(on, least):
    """pixels that hang together, fewer than `least` of them"""
    seen = ~on
    for y, x in zip(*np.nonzero(on)):
        if seen[y, x]: continue
        seen[y, x] = True; todo, piece = [(y, x)], []
        while todo:
            v, u = todo.pop(); piece.append((v, u))
            for j in range(max(0, v - 1), min(on.shape[0], v + 2)):
                for i in range(max(0, u - 1), min(on.shape[1], u + 2)):
                    if not seen[j, i]: seen[j, i] = True; todo.append((j, i))
        if len(piece) < least: yield tuple(np.array(k) for k in zip(*piece))
def sheet(name):
    p = np.array(Image.open(RAW / (name + ".png")).convert("RGBA"))
    p[..., 3] = np.where(p[..., 3] > 127, 255, 0); p[p[..., 3] == 0] = 0
    return p
def cell(p, col, row, w, h): return p[row * h:(row + 1) * h, col * w:(col + 1) * w].copy()
def box(p):
    ys, xs = np.nonzero(p[..., 3]); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
def cut(p): x0, y0, x1, y1 = box(p); return p[y0:y1, x0:x1].copy()
def seat(p, w, h, middle=None):
    """on a canvas of its own, its foot on the last row; `middle`: the column of `p` that comes to the middle of it"""
    x0, y0, x1, y1 = box(p); out = np.zeros((h, w, 4), p.dtype)
    dx = w // 2 - ((x0 + x1) // 2 if middle is None else middle)
    for y in range(y0, y1):
        for x in range(x0, x1):
            if p[y, x, 3] and 0 <= x + dx < w and 0 <= y + h - y1 < h: out[y + h - y1, x + dx] = p[y, x]
    return out
def save(name, frames):
    frames = frames if isinstance(frames, list) else [frames]
    assert len({f.shape for f in frames}) == 1, (name, [f.shape for f in frames])
    h, w = frames[0].shape[:2]
    Image.fromarray(np.concatenate(frames, 1)).save(OUT / (name + ".png"), optimize=True)
    sizes[name] = {"cell": [w, h], "frames": len(frames)}
def pair(name, *pics):
    """states of one thing on one canvas"""
    pics = [cut(p) for p in pics]; w, h = max(p.shape[1] for p in pics), max(p.shape[0] for p in pics)
    save(name, [seat(p, w + w % 2, h) for p in pics])
def lit(p):
    """where the violet light of the joints is"""
    r, g, b = (p[..., i].astype(int) for i in range(3))
    return (p[..., 3] > 0) & (b > g + 45) & (r > g + 30)
def burning(p):
    """the second half of the fight: the same light, orange"""
    q = p.copy(); m = lit(p); v = p[..., :3].max(-1).astype(float) / 255
    ramp = np.array([[92, 26, 14], [196, 62, 20], [255, 138, 42], [255, 228, 150]], float)
    t = np.clip((v - .35) / .65, 0, 1) * 3; i = np.minimum(t.astype(int), 2); f = (t - i)[..., None]
    q[m, :3] = (ramp[i] * (1 - f) + ramp[i + 1] * f)[m].astype(np.uint8)
    return q

# ---- the colossus: a canvas of 128 to every frame, its two feet at the same column ----
SIDE = 128
def frames(name, middles, wide=SIDE):
    p = sheet(name); out = []
    for i, m in enumerate(middles): out.append(seat(cell(p, i % 2, i // 2, SIDE, SIDE), wide, SIDE - 2, m))
    return out
def breathe(p, cutrow):
    q = p.copy(); q[1:cutrow + 1] = p[:cutrow]; q[0] = 0
    return q
# columns between the feet, read off the sheets
walk = frames("walk1", (60, 63, 60, 63)); hit = frames("hit1", (65, 63, 63, 64)); die = frames("die1", (66, 72, 72, 70), 148)
still = seat(cell(sheet("colossus2"), 0, 0, SIDE, SIDE), SIDE, SIDE - 2, 64)
stand = [still, still, breathe(still, 88), breathe(still, 88)]
for tail, turn in (("", lambda f: f), ("-hot", burning)):
    save("colossus-stand" + tail, [turn(f) for f in stand])
    save("colossus-walk" + tail, [turn(f) for f in walk])
    save("colossus-hit" + tail, [turn(f) for f in hit])
save("colossus-death", [burning(f) if i < 3 else f for i, f in enumerate(die)])

# ---- the places ----
a = sheet("altar3"); pair("altar", a[:128], a[128:])
c = sheet("crypt1"); pair("crypt", c[:128], c[128:])
m = sheet("mono2"); dark, full = cut(cell(m, 0, 0, 128, 128)), cut(cell(m, 1, 0, 128, 128))
def monolith(n):
    """`n` of its three signs are lit, from the lowest: above that row it is still the dark stone"""
    w, h = max(dark.shape[1], full.shape[1]), max(dark.shape[0], full.shape[0]); w += w % 2
    d, f = seat(dark, w, h), seat(full, w, h); row = [h, round(h * .635), round(h * .385), 0][n]
    out = d.copy(); out[row:] = f[row:]
    return out
save("monolith", [monolith(n) for n in range(4)])
t = sheet("tent2"); save("healer-tent", cut(t[:88]))
nests = cell(m, 1, 1, 128, 128); xs = nests[..., 3].any(0); cols, start = [], None
for x in range(129):
    on = x < 128 and xs[x]
    if on and start is None: start = x
    if not on and start is not None: cols.append((start, x)); start = None
cols = [c for c in cols if c[1] - c[0] > 12]; assert len(cols) == 3, cols
pair("nest", *[nests[:, l:r] for l, r in cols])

# ---- the runes ----
r = sheet("runes1"); KINDS = ("fire", "ice", "bolt", "gold")
save("rune-shard", [seat(cell(r, i, 0, 32, 32), 18, 24) for i in range(4)])
save("rune-stone", [seat(cell(t[88:120], i, 0, 32, 32), 20, 26) for i in range(4)])
save("rune-crown", [seat(cell(r, i, 2, 32, 32), 28, 20) for i in range(4)])
save("rune-foot", [seat(cell(r, i, 3, 32, 32), 28, 24) for i in range(4)])

# ---- the cards: twice as fine, they lie over the scene and not in it. A phone smooths a small picture that it enlarges, so every
# pixel is written as a square of four. The runes on them are the blocks of the board too (components/game/BlockGrid.tsx) ----
i = sheet("icons1"); names = ("flash", "thorns", "rhythm", "runes", "arrows", "walls", "volley", None, None, None, None, None, "dark", "light")
def card(name, p, k): Image.fromarray(p.repeat(k, 0).repeat(k, 1)).save(CARDS / f"card-{name}.png", optimize=True)
for n, name in enumerate(names):
    if name: card(name, cut(cell(i, n % 4, n // 4, 64, 64)), 4)
for n, name in enumerate(KINDS): card(name, cut(cell(r, n, 1, 32, 32)), 8)

# the bed of thorns at the foot of a wall
save("wall-thorns", cut(cell(sheet("thorns1"), 0, 0, 32, 32)))
# ---- the last sheets (the user approved them on 2026-12-27): the portal with tentacles at the pier, the place of a wall, the hut of a
# hermit, and the three guests of the camp ----
DOCK_UNDER = 5  # rows of the picture under the ground line: the slime runs over the edge of the bank
def docked(name, i):
    p = cell(sheet(name), i % 2, i // 2, SIDE, SIDE); foot = max(np.nonzero(p[..., 3].any(1))[0]); out = np.zeros((112, SIDE, 4), p.dtype)
    ys = np.arange(112) + foot + 1 - 112; ok = (ys >= 0) & (ys < SIDE); out[ok] = p[ys[ok]]
    return out
# at rest, breathing, the tentacle up, down on the ground; struck, torn, sinking, what is left (constants/Lash.ts, DOCK_FRAMES)
beast = [docked(name, i) for name in ("dock1", "dock2") for i in range(4)]
def swelling(p):
    """the same a breath later: the flesh a row higher, the whirl in its mouth turned half round and brighter"""
    r, g, b = (p[..., i].astype(int) for i in range(3)); on = (p[..., 3] > 0) & (r > 120) & (b > 90) & (g < r - 50)
    ys, xs = np.nonzero(on); mouth = (xs > 46) & (xs < 82) & (ys > 38) & (ys < 88); ys, xs = ys[mouth], xs[mouth]; q = p.copy()
    cy, cx = ys.min() + ys.max(), xs.min() + xs.max()
    for y, x in zip(ys, xs):
        c = p[cy - y, cx - x] if 0 <= cy - y < p.shape[0] and 0 <= cx - x < p.shape[1] and on[cy - y, cx - x] else p[y, x]
        q[y, x, :3] = np.minimum(255, c[:3] * 1.12 + 6)
    out = q.copy(); out[:84] = q[1:85]; out[84] = q[84]
    return out
def whipping(p, turn=52, at=(69, 44)):
    """the arm on its way down: that of the raised one turned about its shoulder"""
    out = p.copy(); arm = np.zeros_like(p); arm[:at[1] + 4, at[0]:] = p[:at[1] + 4, at[0]:]; out[:at[1] + 4, at[0] + 7:] = 0
    a = np.deg2rad(turn); h, w = p.shape[:2]
    for y in range(h):
        for x in range(at[0] - 4, w):
            dx, dy = x - at[0], y - at[1]; u, v = round(at[0] + dx * np.cos(a) + dy * np.sin(a)), round(at[1] - dx * np.sin(a) + dy * np.cos(a))
            if 0 <= u < w and 0 <= v < h and arm[v, u, 3]: out[y, x] = arm[v, u]
    return out
def sweep(p, turn):
    """Anchor the root to the outer lip. Let the tip trail the shoulder."""
    out = p.copy()
    out[:55, 79:] = 0
    out[:34, 70:] = 0
    for y in range(0, 108):
        for x in range(77, 128):
            dx, dy = x - 79, y - 45
            dy -= min(1, max(0, dx / 30)) * max(0, (turn - 86) * .55)
            radius = (dx*dx + dy*dy)**.5
            a = np.deg2rad(turn * min(1, radius / 12) ** (0.66 if turn == 132 else 1) * (1 - .22 * min(1, radius / 46)))
            stretch = 1 + .52 * max(0, (turn - 65) / 75)
            u = round(79 + dx*1.05*np.cos(a) + dy*np.sin(a)/stretch)
            v = round(45 - dx*1.05*np.sin(a) + dy*np.cos(a)/stretch)
            if (79 if v >= 34 else 70) <= u < 128 and 0 <= v < 52 and p[v, u, 3]: out[y, x] = p[v, u]
    if turn == 132:
        out[98:, 95:112] = 0
        for pixels in crumbs(out[..., 3] > 0, 6): out[pixels] = 0
        # Round the inner elbow using the immediate contour on either side.
        mask = out[..., 3].copy()
        for y in range(35, 76):
            for x in range(78, 105):
                count = np.count_nonzero(mask[y-1:y+2, x-1:x+2])
                if count <= 2: out[y, x] = 0
                elif not mask[y, x] and count >= 6:
                    out[y, x] = next(out[v, u] for v, u in ((y-1,x),(y,x-1),(y,x+1),(y+1,x)) if mask[v, u])
    return out
save("dock", beast + [swelling(beast[0]), swelling(beast[1]), whipping(beast[2])] + [sweep(beast[2], a) for a in (22, 48, 78, 105, 132)])
def rooted():
    """dark arms of it over the planks of the pier, and a few that hang down along the piles"""
    out = np.zeros((19, 122, 4), beast[0].dtype)
    def lay(p, x, y):
        for j in range(p.shape[0]):
            for i in range(p.shape[1]):
                if p[j, i, 3] and 0 <= y + j < 19 and 0 <= x + i < 122: out[y + j, x + i] = p[j, i]
    lies = cut(beast[3][99:109, 80:127]); tail = cut(beast[0][66:93, 78:106])
    for x, y, flip, row in ((8, -6, 0, tail), (34, -10, 1, tail), (72, -8, 0, tail), (97, -13, 1, tail)): lay(row[:, ::-1] if flip else row, x, y)
    out[:4] = 0
    lay(lies[:, ::-1], 0, 0); lay(lies, 74, 0); lay(lies[:, ::-1], 36, 1)
    out[..., :3] = (out[..., :3] * .62).astype(out.dtype)
    return out
save("dock-roots", rooted())

def grounded(p, keep):
    """the strip of earth under a thing: it thins out to both sides in small uneven steps instead of being cut off like a board.
    `keep`: rows of it that are left in the middle"""
    q = cut(p); h, w = q.shape[:2]; wide = (q[..., 3] > 0).sum(1)
    top = min(y for y in range(h) if wide[y] >= w - 2)  # the first row of the strip
    rng = np.random.default_rng(7); rag = np.repeat(rng.integers(0, 2, w), 1)
    for x in range(w):  # a crumb of its first row that hangs beside the thing
        if not q[max(0, top - 3), x, 3]: q[max(0, top - 2):top, x] = 0
    for x in range(w):
        edge = min(x, w - 1 - x)
        high = round(min(1, edge / (w * .2)) ** .7 * keep) - (rag[x] if edge < w * .2 else 0)
        # the crust sinks towards the ends; what is over the strip is the thing itself
        gone = max(0, min(keep, keep - high))
        for y in range(top, h):
            row = y - top
            if row >= keep or row < gone: q[y, x] = 0
    return cut(q)
s = sheet("site1")
def knoll(p, wide=62, high=13):
    """the place of a wall: a low rounded knoll of the same dug earth, no stakes, soft at both ends and with a little grass in it"""
    q = grounded(p, 9); body = q[16:36]; at = (q.shape[1] - wide) // 2; rng = np.random.default_rng(11)
    out = np.zeros((high + 2, wide, 4), q.dtype); lump = np.convolve(rng.random(wide + 8), np.ones(9) / 9, "valid")
    for x in range(wide):
        u = abs(x - (wide - 1) / 2) / (wide / 2); up = int(round((1 - u ** 2) ** 1.25 * high * (.78 + .44 * lump[x]))); up = min(high, up)
        for y in range(up):
            c = body[min(len(body) - 1, y + 1 + (x // 7) % 2), at + x]
            if not c[3]: c = body[8, at + x]
            out[high + 2 - up + y, x] = c
        if up > 2 and x % 5 < 3: out[high + 2 - up, x, :3] = np.minimum(255, out[high + 2 - up, x, :3].astype(int) + 14)
    return cut(out)
pair("site", *[knoll(cell(s, i, 0, SIDE, SIDE)) for i in (0, 1)])
def shut(p):
    """nobody is at home: no light in the window"""
    q = p.copy(); r, g, b = (q[..., i].astype(int) for i in range(3)); h, w = q.shape[:2]
    m = (q[..., 3] > 0) & (r > 150) & (r > b + 80); m[:h // 2 + 12] = False; m[:, :w * 2 // 3] = False
    for y, x in zip(*np.nonzero(m)): q[y, x, :3] = (44, 52, 66) if (r[y, x] + g[y, x]) > 330 else (30, 32, 44)
    return q
hut = [grounded(cell(s, i, 1, SIDE, SIDE), 3) for i in (0, 1)]; pair("hut", *hut, *map(shut, hut))
# what stands under the lean-to beside the hut and tells the trade of its hermit; the ballista is the one of the towers (spots.png)
q = sheet("sheds1")
def shed(i): return cut(cell(q, i % 2, i // 2, 64, 64))
bow = np.array(Image.open(ROOT / "assets/camp/spots.png").convert("RGBA"))[290 + 221:290 + 253, 131:171]
empty = shed(3); h, w = empty.shape[:2]; under = np.zeros_like(empty); under[h - 32:h, 4:44] = bow; under[:, w - 1:] = 0
m = empty[..., 3] > 0; under[m] = empty[m]
pair("shed", under, *(shed(i) for i in range(3)))
g = sheet("guests1")
for n, who in enumerate(("trader", "scout", "minstrel")):
    a, b, c, act = (cell(g, i, n, 32, 32) for i in range(4))
    save("guest-" + who + "-walk", [a, b, a, c])
    nod = act.copy(); nod[1:20] = act[:19]; nod[0] = 0
    save("guest-" + who, [act, act, nod, nod])
for k, v in sizes.items(): print(k, v)
if len(sys.argv) < 3:
    told = OUT / "sheets.json"; every = json.loads(told.read_text(encoding="utf8")); every.update(sizes); told.write_text(json.dumps(every, indent=1), encoding="utf8")
