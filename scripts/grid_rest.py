# The last things of the camp that were painted at a density of their own, brought to the grid of the Siege (640 x 360, eight
# pixels to a cell): a pixel of theirs is a pixel of the canvas. A sequel to scripts/grid_pass.py, by the same rule: no new
# colour, and never a cut through an outline or a thin line. Three ways, by how far a picture was off:
#   same    within eight in a hundred: not one pixel is touched, the thing is drawn at the size it has
#   seams   rows and columns are said twice, or left out, where the picture is flat
#   small   much too fine for its size: every pixel takes the colour that fills most of its patch
# Reads the pictures as they were from scripts/art/siege/before/ and writes them where the game takes them; what is told by name
# in constants/GridArt.ts goes through scripts/art/siege/grid. So run it before the other two:
#   python scripts/grid_rest.py && python scripts/grid_art.py && python scripts/crest-art.py
# With a folder everything is written there instead, to be looked at:   python scripts/grid_rest.py <folder>
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent))
from grid_pass import plan, grow

ROOT = Path(__file__).resolve().parent.parent
BEFORE, CAMP, GRID = ROOT / "scripts/art/siege/before", ROOT / "assets/camp", ROOT / "scripts/art/siege/grid"
LOOKS = ("classic", "ember", "jade", "bone", "royal", "crystal")
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else None
NAMED = ("prop-", "hearth-", "flame-", "stag", "dog")
report = {}


def load(name):
    a = np.array(Image.open(BEFORE / (name + ".png")).convert("RGBA"))
    a[a[..., 3] < 8] = 0
    return a

def halved(a):
    small = a[::2, ::2]
    assert np.array_equal(small.repeat(2, 0).repeat(2, 1), a), "no longer made of blocks of two"
    return small

def cut(a, n): return [a[:, i * (a.shape[1] // n):(i + 1) * (a.shape[1] // n)] for i in range(n)]

def save(name, frames, way):
    h, w = frames[0].shape[:2]
    folder = OUT or (GRID if name.startswith(NAMED) else ROOT / "assets/images" if name.startswith("camp-") else CAMP)
    Image.fromarray(np.concatenate(frames, 1)).save(folder / (name + ".png"), optimize=True)
    report[name] = dict(w=w, h=h, frames=len(frames), way=way)


# ---------- rows and columns left out ----------
def spare(stack, less):
    """`stack` (n, h, w, 4): for each row the `w - less` columns that stay. The mirror of grid_pass.seams."""
    n, h, w, _ = stack.shape
    v = np.zeros((n, h, w + 2, 4), np.float32); v[:, :, 1:-1] = stack / 255; v[..., :3] *= v[..., 3:]
    step = np.sqrt(((v[:, :, 1:] - v[:, :, :-1]) ** 2).sum(-1))
    lum = v[..., :3] @ np.array([.3, .55, .15], np.float32)
    solid = v[:, :, 1:-1, 3] > .5
    ink = solid & (lum[:, :, 1:-1] < .16)
    rim = solid & ((v[:, :, :-2, 3] < .5) | (v[:, :, 2:, 3] < .5))
    glow = solid & (lum[:, :, 1:-1] > .6)
    # what is lost with a pixel that is like neither of its neighbours is a line
    alone = np.minimum(step[:, :, :-1], step[:, :, 1:])
    cost = (alone * 5 * (1 + 2.5 * rim + ink + 2 * glow) + .2 * (step[:, :, :-1] + step[:, :, 1:]) + .12 * rim).sum(0)
    jog = step.sum(0)[:, :w]
    out = np.ones((h, w), bool)
    for i in range(less):
        a, b = round(i * w / less), round((i + 1) * w / less); k = b - a
        total, back = cost[0, a:b].copy(), np.zeros((h, k), int)
        for y in range(1, h):
            run = np.concatenate([[0], np.cumsum((jog[y, a + 1:b] + jog[y - 1, a + 1:b]) * .7 + .05)])
            move = total[None, :] + np.abs(run[:, None] - run[None, :])
            back[y] = move.argmin(1); total = move.min(1) + cost[y, a:b]
        x = int(total.argmin())
        for y in range(h - 1, -1, -1):
            out[y, a + x] = False
            if y: x = back[y, x]
    return np.stack([np.flatnonzero(row) for row in out])

def fit(pictures, W, H):
    """for every pixel of the new picture where it comes from; one and the same for all that belong together"""
    stack = np.stack(pictures); n, h, w, _ = stack.shape
    if W >= w and H >= h: return plan(pictures, (W, H))
    cols = spare(stack, w - W)
    wide = np.stack([p[np.arange(h)[:, None], cols] for p in pictures])
    rows = spare(wide.transpose(0, 2, 1, 3), h - H).T
    return cols[rows, np.arange(W)[None, :]], rows


# ---------- small ----------
def small(frames, W, H, colours, dark=.7, bright=1.25):
    """the picture first in a few flat tones, then every pixel the tone that fills most of its patch: no blending, so nothing turns
    to mud. `dark` and `bright`: how much the darkest and the brightest tones count, for lines drown a figure and lights get lost"""
    strip = np.concatenate(frames, 1); on = strip[..., 3] > 127; flat = Image.fromarray(strip[on][:, :3][None])
    few = flat.quantize(colours, Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE)
    ramp = np.array(few.getpalette()[:colours * 3]).reshape(-1, 3); index = np.full(on.shape, -1); index[on] = np.array(few)[0]
    lum = ramp @ (.3, .55, .15); order = lum.argsort(); count = np.ones(len(ramp)); count[order[:2]] = dark; count[order[-2:]] = bright
    out = []
    for p in np.split(index, len(frames), 1):
        h, w = p.shape; q = np.zeros((H, W, 4), np.uint8)
        for y in range(H):
            y0, y1 = y * h / H, (y + 1) * h / H; ys = np.arange(int(y0), min(h, int(np.ceil(y1 - 1e-6))))
            wy = np.minimum(ys + 1, y1) - np.maximum(ys, y0)
            for x in range(W):
                x0, x1 = x * w / W, (x + 1) * w / W; xs = np.arange(int(x0), min(w, int(np.ceil(x1 - 1e-6))))
                wt = np.outer(wy, np.minimum(xs + 1, x1) - np.maximum(xs, x0)); patch = p[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
                if (wt * (patch >= 0)).sum() < .45 * wt.sum(): continue
                votes = np.bincount(patch[patch >= 0], wt[patch >= 0], len(ramp)) * count
                q[y, x] = (*ramp[votes.argmax()], 255)
        out.append(q)
    return out


def ring(p, like, W=42, H=54):
    """a ring of stones with its logs. Stone and wood are taken apart (the logs lie alike in every look, so `like`, the plain one,
    says where they are), each gets a short ramp of its own colours, and the shade of a patch picks the tone; then the dark line."""
    on = p[..., 3] > 127; r, g, b = (like[..., i].astype(int) for i in range(3)); full = np.nonzero(on)[0]
    wood = on & (like[..., 3] > 127) & (r - b > 34) & (r > 70)
    # stones at the foot can be warm as well: logs lie in the upper part only
    wood[full.min() + round((full.max() - full.min()) * .62):] = False
    # the embers of one look and the gold of another: strong colours that are not in the plain one
    rgb = p[..., :3].astype(int); gem = on & ~wood & (rgb.max(-1) - rgb.min(-1) > 95) & (rgb.max(-1) > 120)
    gem |= on & ~wood & (rgb[..., 1] - rgb[..., 0] > 16) & (rgb[..., 2] < rgb[..., 1] + 6)   # and the green of a third
    stone = on & ~wood & ~gem
    lum = p[..., :3] @ np.array([.3, .55, .15]); q = np.zeros((H, W, 4), np.uint8); what = np.zeros((H, W), int); tone = np.zeros((H, W)); h, w = on.shape
    for y in range(H):
        for x in range(W):
            box = np.s_[y * h // H:(y + 1) * h // H, x * w // W:(x + 1) * w // W]
            if on[box].mean() < .5: continue
            share = [stone[box].sum(), wood[box].sum() * 1.3, gem[box].sum() * 2.2]; k = int(np.argmax(share))
            what[y, x] = 1 + k; tone[y, x] = lum[box][(stone, wood, gem)[k][box]].mean()
    near = np.pad(what == 2, 1).astype(int); near = sum(np.roll(near, (dy, dx), (0, 1)) for dy in (-1, 0, 1) for dx in (-1, 0, 1))[1:-1, 1:-1]
    what[(what == 2) & (near < 4)] = 1   # a splinter on the rim is no log
    for kind, mask, n in ((1, stone, 6), (2, wood, 4), (3, gem, 4)):
        here = what == kind
        if not here.any() or not mask.any(): continue
        c = p[mask][:, :3][lum[mask].argsort()]; ramp = [np.median(k, 0) for k in np.array_split(c, n) if len(k)]; n = len(ramp)
        # by rank, so that every tone is used and the light side stays light
        rank = np.empty(here.sum()); rank[tone[here].argsort(kind="stable")] = np.arange(here.sum()) / here.sum()
        q[here] = np.array([(*ramp[int(v * n)], 255) for v in rank])
    air = np.pad(what > 0, 1); air = ~(air[:-2, 1:-1] & air[2:, 1:-1] & air[1:-1, :-2] & air[1:-1, 2:])
    low = np.zeros((H, W), bool); low[np.nonzero(what)[0].max()] = True
    for y, x in zip(*np.nonzero((what == 1) & air)):
        up = y == 0 or not what[y - 1, x]
        if not up or low[y, x]: q[y, x, :3] = (q[y, x, :3] * .5).astype(np.uint8)
    return q

# ---------- the things ----------
def main():
    if OUT: OUT.mkdir(parents=True, exist_ok=True)
    # the castle; the fourth is on the grid already
    for n, (W, H) in {1: (99, 75), 2: (141, 78), 3: (127, 101), 5: (142, 131), 6: (107, 168)}.items():
        a = load(f"keep-{n}"); save(f"keep-{n}", [grow(a, fit([a], W, H))], "seams")
    # houses of the village: the house, and the frames in which its fire or its cloth moves, along the same lines
    def house(name, size, moving=None, n=0):
        a = load(name); more = cut(load(moving), n) if moving else []
        if size is None: save(name, [a], "same"); [save(moving, more, "same")] if moving else None; return None
        where = fit([a, *more], *size); all = [grow(p, where) for p in (a, *more)]
        # where a row was left out under a wall it stands on the ground again
        for p in all:
            for x in range(p.shape[1]):
                low = p.shape[0] - 1
                while low >= 0 and not p[low, x, 3]: low -= 1
                if 7 <= low < p.shape[0] - 1 and p.shape[0] - low <= 8 and p[low - 7:low + 1, x, 3].all(): p[low + 1:, x] = p[low, x]
        save(name, all[:1], "seams")
        if moving: save(moving, all[1:], "seams")
        return where
    where = house("mill-1", (92, 70))
    # where the lit window of the first farm has gone to
    sx, sy = where; ys, xs = np.nonzero((sx >= 18) & (sx < 23) & (sy >= 33) & (sy < 40)); glow = load("mill-1-glow")
    x0, y0 = xs.min(), ys.min(); box = np.s_[y0:ys.max() + 1, x0:xs.max() + 1]
    save("mill-1-glow", [glow[np.clip(sy[box] - 33, 0, 6), np.clip(sx[box] - 18, 0, 4)]], "seams"); report["mill-1-glow"]["at"] = [int(x0), int(y0)]
    for name in ("mill-2", "mill-3"): house(name, None)
    house("forge-1", None, "forge-1-fire", 6)
    house("forge-2", (102, 92), "forge-2-fire", 6)
    house("forge-3", (101, 77), "forge-3-fire", 6)
    house("range-1", (95, 70))
    house("range-2", (103, 74), "range-2-cloth", 6)
    house("range-3", (103, 84), "range-3-cloth", 6)
    a = load("forge-lamp"); save("forge-lamp", [grow(a, plan([a], (7, 7)))], "seams")
    a = load("tent-main"); save("prop-tent", [grow(a, fit([a], 78, 52))], "seams")
    a = load("flag1"); save("prop-farm-flag", [grow(a, fit([a], 27, 54))], "seams")
    save("prop-target", small([load("target")], 28, 33, 8), "small")
    save("stag", cut(load("front-stag"), 8), "same")
    a = load("field"); save("field", [grow(a, fit([a], 152, 53))], "seams")
    a = load("dog"); save("dog", small([f[r * 84:(r + 1) * 84] for r in range(2) for f in cut(a, 8)], 20, 14, 7, 1.5), "small")
    # the hearths: the ring of stones and the fire over it
    for look in LOOKS:
        for n in range(1, 7):
            a = load(f"fire-{look}-{n}"); save(f"hearth-{look}-{n}", [ring(a, load(f"fire-classic-{n}"))], "small")
            save(f"flame-{look}-{n}", small(cut(load(f"flame-{look}-{n}"), 8), 42, 54, 6), "small")
    # the same flame on a wall and in the hand of the rider under the ground
    for name, W, H in (("torch", 22, 29), ("cave", 28, 36)): save("flame-" + name, small(cut(load("flame-classic-1"), 8), W, H, 6), "small")
    # what stands where nothing has been built yet
    for look in LOOKS:
        for id in ("wall", "tower", "fire", "flag"):
            a = halved(load(f"{id}-{look}-0")); h, w = a.shape[:2]
            save(f"{id}-{look}-0", [grow(a, plan([a], (int(w * 8 / 6 + .5), int(h * 8 / 6 + .5))))], "seams")
    # the cave
    for name, n in dict(incubator=11, core=4, curtain=4, dome=7, node=4, sea=6, ledge=1).items():
        for kind in ("", "-1", "-2") if name in ("incubator", "core", "curtain") else ("",):
            a = load(f"cave-{name}{kind}"); a = a if name == "incubator" and kind else halved(a)
            f = cut(a, n); h, w = f[0].shape[:2]; where = plan(f, (int(w * 8 / 6 + .5), int(h * 8 / 6 + .5)))
            save(f"cave-{name}{kind}", [grow(p, where) for p in f], "seams")
    for n in range(3):
        f = cut(halved(load(f"cave-stone-{n}")), 2)
        save(f"cave-stone-{n}", [grow(p, plan([p], (int(p.shape[1] * 8 / 6 + .5), int(p.shape[0] * 8 / 6 + .5)))) for p in f], "seams")
    narrow()
    if OUT: (OUT / "sizes.json").write_text(json.dumps(report, indent=1))
    else:
        told = json.loads((GRID / "sheets.json").read_text(encoding="utf8"))
        told.update({n: dict(cell=[r["w"], r["h"]], frames=r["frames"]) for n, r in report.items() if n.startswith(NAMED)})
        (GRID / "sheets.json").write_text(json.dumps(told, indent=1) + "\n", encoding="utf8", newline="\n")
    print(len(report), "pictures")


def tones(frames, n):
    """no more than `n` colours over all the frames"""
    strip = np.concatenate(frames, 1); on = strip[..., 3] > 0
    flat = Image.fromarray(strip[on][:, :3][None]).quantize(n, Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE).convert("RGB")
    strip[on, :3] = np.array(flat)[0]
    return np.split(strip, len(frames), 1)

# ---------- the old narrow view: oaks, dusk and the two grey tents, from SpriteCook (scripts/art/siege/narrow) ----------
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + .5) / 16

def narrow():
    art = ROOT / "scripts/art/siege/narrow"
    def take(name):
        a = np.array(Image.open(art / (name + ".png")).convert("RGBA")); a[..., 3] = np.where(a[..., 3] > 127, 255, 0); a[a[..., 3] == 0] = 0
        # down to the ground with it
        return np.roll(a, a.shape[0] - 1 - np.nonzero(a[..., 3])[0].max(), 0)
    for name, file in (("tree-a", "oak-1"), ("tree-b", "oak-2")): save(name, tones([take(file)], 32), "drawn")
    tent = tones([take("tent-2")], 18)[0]
    save("tent-left", [tent], "drawn"); save("tent-right", [grow(tent, fit([tent], 88, 48))], "drawn")
    back = load("tent-back"); save("tent-back", [grow(back, plan([back], (512, 40)))], "seams")
    # the dusk: the ground lies on row 192 and the water begins on row 216, as the scene has them
    dusk = tones([take("night-2")], 56)[0]; sky, bank, water = dusk[24:216], dusk[216:234], dusk[234:]
    bank = grow(bank, plan([bank], (512, 24))); water = np.concatenate([water, water[-2:]])
    save("camp-night", [np.concatenate([sky, bank, water])], "drawn")
    # and its clouds as a strip that goes round: the end is laid over the beginning and cut along the line where the two differ least
    H, W, X = 96, 424, 88; sky = dusk[24:24 + H]; strip = sky[:, :W].copy(); over = sky[:, W:W + X]
    odd = ((sky[:, :X, :3].astype(float) - over[..., :3]) ** 2).sum(-1) ** .5 + .01; total, back = odd[0].copy(), np.zeros((H, X), int)
    for y in range(1, H):
        near = np.stack([np.pad(total, 1, constant_values=1e9)[i:i + X] for i in range(3)]); back[y] = near.argmin(0) - 1; total = near.min(0) + odd[y]
    x = int(total.argmin())
    for y in range(H - 1, -1, -1): strip[y, :x] = over[y, :x]; x = min(X - 1, max(0, x + back[y, x]))
    # below it thins out in dots: no pixel is half there
    thin = np.clip((H - 1 - np.arange(H)) / 16, 0, 1)[:, None]; strip[np.tile(BAYER, (H // 4, W // 4)) >= thin] = 0
    save("camp-sky", [strip], "drawn")

if __name__ == "__main__": main()
