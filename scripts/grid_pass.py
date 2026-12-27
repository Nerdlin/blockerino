# The small props that were painted at six pixels to a cell, brought to the eight of the grid (one pixel of art to one pixel of
# the canvas, siege-engine/grid.ts). Stretched by the renderer 6 -> 8 they get every third row and column doubled wherever it
# happens to fall: a 1px line turns out one pixel wide here and two there. Here the doubled pixel is chosen: in every three
# pixels one row and one column are said twice where the picture is flat, never across an outline, a highlight or a thin line.
# No pixel is lost and no new colour is made. The frames and seasons of one thing share the choice, so nothing shivers.
#
# Reads only scripts/art/siege/six/ and writes the pictures of the camp and constants/SpotArt.ts. Run it AFTER the scripts that
# paint those originals (spots-art.py, hut-art.py, cliff-art.py, camp-start.py, siege-campaign-art.py), and run crest-art.py
# after it (the cloth on spots.png moves with it):   python scripts/grid_pass.py && python scripts/crest-art.py
import json
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SIX = ROOT / "scripts/art/siege/six"
CAMP = ROOT / "assets/camp"
UP = lambda n: int(n * 8 / 6 + .5)
SEASON_ROW = 249  # of the six-pixel sheet of spots


def load(name):
    a = np.array(Image.open(SIX / name).convert("RGBA"))
    a[a[..., 3] == 0] = 0
    return a


# ---------- where a pixel may be said twice ----------
def seams(stack, wide):
    """`stack`: (n, h, w, 4) pictures that change together. For each row, the source column of each of `wide` target columns."""
    n, h, w, _ = stack.shape
    add = wide - w
    v = np.zeros((n, h, w + 2, 4), np.float32)
    v[:, :, 1:-1] = stack / 255
    v[..., :3] *= v[..., 3:]
    step = np.sqrt(((v[:, :, 1:] - v[:, :, :-1]) ** 2).sum(-1))  # (n, h, w + 1): between column x - 1 and x
    lum = v[..., :3] @ np.array([.3, .55, .15], np.float32)
    ink = (v[..., 3] > .5) & (lum < .22)
    edge = (v[:, :, :-2, 3] < .5) | (v[:, :, 2:, 3] < .5)
    # alone in its row: to double it makes a line or a spark twice as thick
    alone = np.minimum(step[:, :, :-1], step[:, :, 1:])
    weight = 1 + 2 * ink[:, :, 1:-1] + 1.5 * (edge & (v[:, :, 1:-1, 3] > .5))
    cost = (alone * weight * 4 + .15 * (step[:, :, :-1] + step[:, :, 1:])).sum(0)
    jog = (step.sum(0))[:, :w]  # (h, w): an upright edge left of column x
    picks = []
    for i in range(add):
        a, b = round(i * w / add), round((i + 1) * w / add)
        k = b - a
        total, back = cost[0, a:b].copy(), np.zeros((h, k), int)
        for y in range(1, h):
            # to move the doubled pixel across an upright edge puts a step into it
            run = np.concatenate([[0], np.cumsum((jog[y, a + 1:b] + jog[y - 1, a + 1:b]) * .5 + .03)])
            move = total[None, :] + np.abs(run[:, None] - run[None, :])
            back[y] = move.argmin(1)
            total = move.min(1) + cost[y, a:b]
        path = np.zeros(h, int)
        path[-1] = total.argmin()
        for y in range(h - 1, 0, -1): path[y - 1] = back[y, path[y]]
        picks.append(path + a)
    cols = np.array([sorted(list(range(w)) + [p[y] for p in picks]) for y in range(h)])
    return cols


def plan(pictures, size=None, cols=None):
    """For every pixel of the grid picture the source pixel it repeats: (sx, sy), each (H, W)."""
    stack = np.stack(pictures)
    n, h, w, _ = stack.shape
    W, H = size or (UP(w), UP(h))
    if cols is None: cols = seams(stack, W)
    wide = np.stack([p[np.arange(h)[:, None], cols] for p in pictures])
    rows = seams(wide.transpose(0, 2, 1, 3), H).T  # (H, W): source row for each column
    return cols[rows, np.arange(W)[None, :]], rows


def grow(picture, where):
    return picture[where[1], where[0]]


class Sheet:
    """A picture being laid out, remembering for each of its pixels which pixel of the original it came from."""
    def __init__(s, w, h):
        s.px = np.zeros((h, w, 4), np.uint8)
        s.src = np.full((h, w, 2), -1, np.int32)

    def put(s, x, y, original, left, top, where):
        sx, sy = where
        H, W = sx.shape
        s.px[y:y + H, x:x + W] = original[top + sy, left + sx]
        s.src[y:y + H, x:x + W] = np.stack([left + sx, top + sy], -1)

    def lift(s, spots):
        """The pixels of the new sheet that repeat one of these pixels of the original."""
        spots = set(spots)
        if not spots: return set()
        xs, ys = [q[0] for q in spots], [q[1] for q in spots]
        near = (s.src[..., 0] >= min(xs)) & (s.src[..., 0] <= max(xs)) & (s.src[..., 1] >= min(ys)) & (s.src[..., 1] <= max(ys))
        return {(int(x), int(y)) for y, x in zip(*np.nonzero(near)) if (int(s.src[y, x, 0]), int(s.src[y, x, 1])) in spots}

    def save(s, path):
        Image.fromarray(s.px).save(path, optimize=True)


# ---------- the sheet of spots ----------
@lru_cache(None)
def spots():
    """The new sheet and the table of constants/SpotArt.ts: pieces of eight pixels lie on houses.png and keep their places."""
    old, table = load("spots.png"), json.loads((SIX / "spots.json").read_text())
    six = {name: t for name, t in table.items() if t[5] == 6}
    size = {name: (UP(t[2]), UP(t[3])) for name, t in six.items()}
    place, x, y, tall = {}, 0, 0, 0
    for name in sorted(six, key=lambda q: -size[q][1]):
        (w, h), frames = size[name], six[name][4]
        if x + (w + 2) * frames > 512: x, y, tall = 0, y + tall + 2, 0
        place[name] = (x, y)
        x += (w + 2) * frames
        tall = max(tall, h)
    row = y + tall + 2
    sheet = Sheet(512, row * 4)
    for name, (left, top, w, h, frames, _) in six.items():
        cells = [(left + f * (w + 2), top + s * SEASON_ROW) for s in range(4) for f in range(frames)]
        where = plan([old[b:b + h, a:a + w] for a, b in cells], size[name])
        for i, (a, b) in enumerate(cells):
            s, f = divmod(i, frames)
            sheet.put(place[name][0] + f * (size[name][0] + 2), place[name][1] + s * row, old, a, b, where)
    new = {name: (place[name] + size[name] + (t[4], 8) if name in six else tuple(t)) for name, t in table.items()}
    return sheet, new, row, [name for name in table if name not in six]


def write_spots():
    sheet, table, row, houses = spots()
    sheet.save(CAMP / "spots.png")
    fine = json.loads((SIX / "spots.json").read_text())
    house_row = int(Image.open(CAMP / "houses.png").height / 4)
    lines = "\n".join("\t%s: [%s]," % (name, ", ".join(map(str, t))) for name, t in table.items())
    (ROOT / "constants/SpotArt.ts").write_text(
        "// Made by scripts/grid_pass.py (from what scripts/spots-art.py paints): where each piece lies on its sheet, in pixels. Frames\n"
        "// stand side by side, two pixels apart; each season is one row lower. All of it is eight pixels to a cell.\n"
        "export const SPOT_SHEET = [512, %d] as const, SPOT_ROW = %d;\nexport const HOUSE_SHEET = [512, %d] as const, HOUSE_ROW = %d;\n"
        "/** left, top, width, height, frames, pixels to a cell */\nexport const SPOTS = {\n%s\n} as const;\nexport type Spot = keyof typeof SPOTS;\n"
        "/** what lies on assets/camp/houses.png; the rest is on assets/camp/spots.png */\n"
        "export const ON_HOUSES: readonly Spot[] = [%s];\n"
        % (row * 4, row, house_row * 4, house_row, lines, ", ".join('"%s"' % n for n in houses)), encoding="utf8", newline="\n")
    print("spots", sheet.px.shape[1], sheet.px.shape[0], "row", row)


# ---------- the rest ----------
def write_huts():
    """Eight huts a season: the seasons and the lit windows of one hermit's house are one picture."""
    old = load("huts.png")
    w, h, W, H = 90, 56, UP(90), UP(56)
    sheet = Sheet(8 * (W + 2), 4 * (H + 2))
    for who in range(4):
        cells = [(who * 2 + lit, s) for s in range(4) for lit in range(2)]
        where = plan([old[s * (h + 2):s * (h + 2) + h, c * (w + 2):c * (w + 2) + w] for c, s in cells], (W, H))
        for c, s in cells: sheet.put(c * (W + 2), s * (H + 2), old, c * (w + 2), s * (h + 2), where)
    sheet.save(CAMP / "huts.png")
    print("huts", W, H, sheet.px.shape[1], sheet.px.shape[0])


def write_cliff():
    """The wall, what goes under it and the portal in its opening are one rock: they are grown along the same lines."""
    rock, sealed, foot, portal = (load(f"cliff{e}.png") for e in ("", "-sealed", "-foot", "-portal"))
    W, H, FOOT = UP(560), UP(256), UP(20)
    where = plan([rock, sealed], (W, H))
    for name, art in (("cliff", rock), ("cliff-sealed", sealed)):
        Image.fromarray(grow(art, where)).save(CAMP / f"{name}.png", optimize=True)
    under = plan([foot], (W, FOOT), cols=np.tile(where[0][-1], (20, 1)))
    Image.fromarray(grow(foot, under)).save(CAMP / "cliff-foot.png", optimize=True)
    gx, gy, gw, gh, frames = 22, 191, 33, 65, 8
    sx, sy = where
    inside = (sx >= gx) & (sx < gx + gw) & (sy >= gy) & (sy < gy + gh)
    ys, xs = np.nonzero(inside)
    x0, y0, bw, bh = xs.min(), ys.min(), xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
    strip = np.zeros((bh, bw * frames, 4), np.uint8)
    for f in range(frames):
        lx = np.clip(sx[y0:y0 + bh, x0:x0 + bw] - gx, 0, gw - 1)
        ly = np.clip(sy[y0:y0 + bh, x0:x0 + bw] - gy, 0, gh - 1)
        strip[:, f * bw:(f + 1) * bw] = np.where(inside[y0:y0 + bh, x0:x0 + bw][..., None], portal[ly, f * gw + lx], 0)
    Image.fromarray(strip).save(CAMP / "cliff-portal.png", optimize=True)
    mouth = int(np.nonzero(sx[-1] == 38)[0][0])
    print("cliff", W, H, "foot", FOOT, "mouth", mouth, "glow", x0, y0, bw, bh)


def halved(name):
    """The campaign and the first camp are saved twice as large as they are painted."""
    a = load(name)
    small = a[::2, ::2]
    assert np.array_equal(small.repeat(2, 0).repeat(2, 1), a), name + " is no longer made of blocks of two"
    return small


@lru_cache(None)
def campaign(name):
    w, h, groups = {"ship": (150, 90, [range(5)]), "bell": (26, 46, [range(5)]), "mine": (84, 64, [range(3), range(3, 6)])}[name]
    old = halved(f"campaign-{name}.png")
    W, H = UP(w), UP(h)
    sheet = Sheet(W * (old.shape[1] // w), H)
    for group in groups:
        where = plan([old[:, f * w:(f + 1) * w] for f in group], (W, H))
        for f in group: sheet.put(f * W, 0, old, f * w, 0, where)
    return sheet


def whole(original, path):
    a = load(original)
    if original == "camp-start.png": a = halved(original)
    where = plan([a])
    Image.fromarray(grow(a, where)).save(ROOT / path, optimize=True)
    print(path, where[0].shape[1], where[0].shape[0])


def write_grip():
    """The hand on the torch in the cave was painted finer than the grid (twelve to a cell): set by hand, pixel by pixel."""
    old = load("torch-grip.png")
    tones = {".": (0, 0, 0, 0)}
    order = sorted({tuple(int(v) for v in p) for p in old.reshape(-1, 4) if p[3]}, key=lambda p: p[0] * .3 + p[1] * .55 + p[2] * .15)
    for i, tone in enumerate(order): tones[str(i)] = tone
    rows = GRIP.split()
    assert len(rows) == 10 and all(len(r) == 6 for r in rows)
    Image.fromarray(np.array([[tones[c] for c in r] for r in rows], np.uint8)).save(CAMP / "torch-grip.png", optimize=True)


GRIP = """
.0000.
045540
014410
.0520.
.0350.
.0350.
.0440.
.0330.
.0110.
..00..
"""


def main():
    write_spots()
    write_huts()
    write_cliff()
    for name in ("ship", "bell", "mine"):
        campaign(name).save(CAMP / f"campaign-{name}.png")
    whole("camp-start.png", "assets/camp/camp-start.png")
    whole("scaffold.png", "assets/kingdom/scaffold.png")
    write_grip()


if __name__ == "__main__":
    main()
