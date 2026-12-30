"""Everything the hero rides and wears, brought to the grid of the scene: a pixel of the picture is a pixel of the canvas.

    python scripts/rider_grid.py               from scripts/art/siege/riders/*.png into assets/camp/people-hero_*.png

The sources are the painted sheets (rider_sheets.py, mounts_sheets.py, mount_pop.py, bake-hero-legends.py), twelve and more of
their pixels to a cell. All the layers of a rider are cut by one and the same lattice, so that they still meet: the mount, the
cape, the head, the clothes and the weapon. A target pixel takes the main colour of what it covers, never a mean of two.
A step of the walk lifts him by a part of a pixel of the grid, and that would make every edge tremble: the lift is taken out
of a frame first, and put back in whole pixels. Below the hip the legs give, and the hooves stay on the last row.
Writes the sizes into constants/CampPeople.ts as well.
"""
import re
import shutil
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

from mounts_sheets import BASE, BOB, MOUNTS, RUN_BOB, heights

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "scripts/art/siege/riders", ROOT / "assets/camp"
CELL, TALL = 8, 31 / 6                                  # pixels to a cell (siege-engine/grid.ts); a rider is so many cells tall
# rows of a rider in his source, hoof to crown: that many are TALL cells
ROWS = {"legend_silver": 66, "legend_void": 67, "legend_": 73, "": 62}
LIFT, RUN_LIFT = (0, -1, -1, 0, 0, -1, -1, 0), (-1, -3, -2, -1, 0)      # BOB and RUN_BOB in pixels of the grid
LIGHT = np.array([.3, .59, .11])


def ratio(name):
    """Source pixels to one of the grid."""
    name = name.replace("graze_legend", "legend")
    return next(rows for key, rows in ROWS.items() if name.startswith(key)) / TALL / CELL


def main_colour(c, w):
    """Of the two colours a patch falls into, the one that covers more of it; a bright thin thing wins a near tie."""
    if len(c) == 1:
        return c[0]
    light = c @ LIGHT
    k = np.array([c[light.argmin()], c[light.argmax()]])
    for _ in range(4):
        g = ((c - k[0]) ** 2).sum(1) > ((c - k[1]) ** 2).sum(1)
        for q in (0, 1):
            m = g == q
            if m.any():
                k[q] = (c[m] * w[m, None]).sum(0) / w[m].sum()
    return k[1] if w[g].sum() / w.sum() > .46 else k[0]


def reduce(a, ys, xs, least=.45):
    """`ys`, `xs`: the edges of the rows and columns of the target, in source pixels."""
    out = np.zeros((len(ys) - 1, len(xs) - 1, 4), np.uint8)
    H, W = a.shape[:2]
    for j, (y0, y1) in enumerate(zip(ys, ys[1:])):
        v = np.arange(max(0, int(np.floor(y0))), min(H, int(np.ceil(y1 - 1e-6))))
        if not len(v) or not a[v, :, 3].any():
            continue
        wy = np.minimum(v + 1, y1) - np.maximum(v, y0)
        for i, (x0, x1) in enumerate(zip(xs, xs[1:])):
            u = np.arange(max(0, int(np.floor(x0))), min(W, int(np.ceil(x1 - 1e-6))))
            if not len(u):
                continue
            c = a[np.ix_(v, u)].reshape(-1, 4).astype(float)
            on = c[:, 3] > 110
            w = np.outer(wy, np.minimum(u + 1, x1) - np.maximum(u, x0)).ravel()
            if w[on].sum() < least * (y1 - y0) * (x1 - x0):
                continue
            out[j, i] = (*main_colour(c[on][:, :3], w[on]), 255)
    return out


def crumbs(a):
    """A pixel or two that hang by themselves, off everything else, are dropped."""
    on = a[:, :, 3] > 0
    p = np.pad(on, 3)
    for y, x in zip(*np.nonzero(on)):
        near = p[y:y + 7, x:x + 7]
        if near.sum() <= 2:
            a[y, x] = 0
    return a


def rise(first, now):
    """How far the rider of a legend has gone up or down since the first frame of his walk: his head is laid over itself."""
    top = np.nonzero(first[:, 24:52, 3].any(1))[0].min()
    face = first[top:top + 17]
    cols = np.nonzero(face[..., 3].any(0))[0]
    left, right = max(24, cols.min()), min(52, cols.max() + 1)
    head = face[:, left:right].astype(int)
    on = head[..., 3] > 0

    def cost(at):
        dy, dx = at
        y, x = top + dy, left + dx
        if y < 0 or x < 0 or x + right - left > now.shape[1]:
            return 1e9
        b = now[y:y + 17, x:x + right - left].astype(int)
        return (np.abs(head - b).sum(-1) * (on | (b[..., 3] > 0))).mean() + abs(dy) * .5 + abs(dx) * .5
    return min(((dy, dx) for dy in range(-9, 10) for dx in range(-5, 6)), key=cost)[0]


def frames_of(name):
    im = np.asarray(Image.open(SRC / f"{name}.png").convert("RGBA"))
    size = im.shape[0]
    return [im[:, k * size:(k + 1) * size] for k in range(im.shape[1] // size)]


def edges(name, size):
    """The lattice: the last row ends with the ground, the middle column with the middle of the frame."""
    r = ratio(name)
    n = int(np.ceil(size / r))
    n += n % 2
    return r, n, size / 2 + (np.arange(n + 1) - n / 2) * r, size + (np.arange(n + 1) - n) * r


def settle(frame, ys, r, lift, up, hip):
    """The edges of the rows for a frame lifted by `lift` source pixels that has to stand lifted by `up` of the grid."""
    n, at = len(ys) - 1, np.arange(len(ys), dtype=float)
    body = ys[0] + (at - up) * r + lift
    knee = int(round((hip - ys[0]) / r)) + up
    # a hoof that stands a hair over the last row of the source stands on the last row here
    low = int(np.nonzero(frame[:, :, 3].any(1))[0].max()) + 1
    sole = low if frame.shape[0] - low <= 2 else frame.shape[0]
    legs = body[knee] + (at - knee) / (n - knee) * (sole - body[knee])
    return np.where(at <= knee, body, legs)


def sheet(name):
    cells = frames_of(name)
    size = cells[0].shape[0]
    if name == "mount_griffin_flap":
        # the walking frame lies at 12, 20 in it: the same lattice goes on around that one (FLAP_AT in camp/rider.tsx)
        r, n, xs, ys = edges(name, 80)
        left, top = int(12 // r), int(20 // r)
        xs, ys = (np.arange(e[0] + d - k * r, size + r, r) for e, d, k in ((xs, 12, left), (ys, 20, top)))
        side = n + top
        return [crumbs(reduce(a, ys[:side + 1], np.append(xs, xs[-1] + r * np.arange(1, 9))[:side + 1])) for a in cells]
    r, n, xs, ys = edges(name, size)
    run = name.endswith("_run")
    if "legend_" in name:
        first = frames_of(re.sub(r"^graze_|_(run|idle)$", "", name))[0]
        lifts = [rise(first, a) for a in cells]
        ups, hip = [round(v / r) for v in lifts], 56
    elif name.startswith("graze_"):
        lifts = ups = [0] * len(cells)
        hip = 60
    else:
        lifts, ups = (RUN_BOB, RUN_LIFT) if run else (BOB, LIFT)
        back = BASE - heights().get(name.removeprefix("mount_").removesuffix("_run"), 0)
        hip = back + round((BASE - back) * .55)
    out = []
    for a, lift, up in zip(cells, lifts, ups):
        if name.startswith(("cape_", "body_", "outfit_", "weapon_")):
            # what lies under the clothes reaches a little farther, so that nothing opens between the two
            out.append(reduce(a, ys - up * r + lift, xs, .34 if name.startswith(("cape_", "weapon_", "outfit_")) else .4))
        else:
            out.append(crumbs(reduce(a, settle(a, ys, r, lift, up, hip), xs, .3 if name.startswith("legend_sun") else .45)))
    return out


LEGS = {"": 8, "_run": 5}
SLOTS = ("cape", "body", "outfit", "weapon")
GAP = 6                 # pixels: a greater hole is one that was painted, between legs or under a tail


def drop(mount):
    """How far a rider sits lower than on the chestnut: in source pixels, and in those of the grid (MOUNT_BACK in constants/CampHero.ts)."""
    source = heights()["chestnut"] - heights()[mount]
    return source, int(source / ratio("mount_" + mount) + .5)


def lowered(a, d):
    out = np.zeros_like(a)
    out[d:] = a[:len(a) - d]
    return out


def close(made):
    """Two layers may each cover less than half of a pixel that both of them together fill, and then the sky shows through a rider. Every
    mount is tried on with everything that is worn; in a hole of up to GAP pixels such a pixel is given to the lowest layer that already
    touches it on two sides."""
    r, n, xs, ys = edges("mount_chestnut", 80)
    near = ((-1, 0), (1, 0), (0, -1), (0, 1))
    worn = {slot: sorted({p.stem.removesuffix("_run") for p in SRC.glob(slot + "_*.png")}) for slot in SLOTS}
    # every cape with every outfit, and the heads and the weapons in turn
    suits = [(cape, worn["body"][(i + j) % len(worn["body"])], outfit, worn["weapon"][(i * turn + j + turn) % len(worn["weapon"])]) for turn in (1, 2, 4) for i, cape in enumerate(worn["cape"]) for j, outfit in enumerate(worn["outfit"])]
    source = {name: [f[:, :, 3] > 110 for f in frames_of(name)] for name in made if name.startswith(tuple(s + "_" for s in ("mount", *SLOTS))) and "flap" not in name}
    given = 0
    for mount in MOUNTS:
        low, down = drop(mount)
        for run, count in LEGS.items():
            for suit in suits:
                names = ["mount_" + mount + run, *(s + run for s in suit)]
                for k in range(count):
                    shifts = [0] + [down] * 4
                    for _ in range(3):
                        layers = [lowered(made[name][k], d) if d else made[name][k] for name, d in zip(names, shifts)]
                        on = np.any([a[:, :, 3] > 0 for a in layers], 0)
                        holes, _ = ndimage.label(ndimage.binary_fill_holes(on) & ~on)
                        small = (holes > 0) & (np.bincount(holes.ravel())[holes] <= GAP)
                        spots = [(y, x) for y, x in zip(*np.nonzero(small)) if y < n - 1]
                        if not spots:
                            break
                        whole = np.any([source[names[0]][k]] + [lowered(source[name][k], low) for name in names[1:]], 0)
                        changed = False
                        for y, x in spots:
                            v0, u0 = max(0, int(ys[y])), max(0, int(xs[x]))
                            if whole[v0:int(np.ceil(ys[y + 1])) + 1, u0:int(np.ceil(xs[x + 1])) + 1].mean() < .5:
                                continue        # there the sky is seen in the painting too
                            touch = [[(y + dy, x + dx) for dy, dx in near if a[y + dy, x + dx, 3]] for a in layers]
                            best = next((i for i, t in enumerate(touch) if len(t) >= 2), max(range(5), key=lambda i: len(touch[i])))
                            if not touch[best]:
                                continue        # the middle of a hole: its rim is filled first
                            tone = min((layers[best][q] for q in touch[best]), key=lambda c: c[:3] @ LIGHT)
                            made[names[best]][k][y - shifts[best], x] = tone
                            changed, given = True, given + 1
                        if not changed:
                            break
    print("closed", given)


def ppc_of(name):
    """Native pixels per cell: 12 for custom layers/mounts, 13 for silver/void legends, 14 for the other four legends."""
    bare = name.removeprefix("graze_")
    if bare.startswith(("legend_silver", "legend_void")):
        return 13
    if bare.startswith("legend_"):
        return 14
    return 12


def registered(name, source=None):
    """Keep the native painted pixels. Move the torso as a unit, taking up
    the difference in the legs, with the contact row fixed at the bottom."""
    idle = name.endswith("_idle")
    if source is None:
        cells = frames_of(name.removesuffix("_idle"))
    else:
        cells = np.split(np.asarray(source), source.width // source.height, axis=1)
    if idle:
        cells = [cells[0]] * 8
        offsets = (0, 0, -1, -1, -2, -1, -1, 0)
    elif name == "graze_legend_frost":
        # The graze source has the whole rider four rows lower.
        offsets = (-4,) * 8
    elif name == "legend_toxic_run":
        # The original tenth pose repeats the first. Split the steep landing
        # instead and keep the crest clear of the upper edge at the apex.
        cells = cells[:6] + [cells[6]] + cells[6:9]
        offsets = (0, 0, 0, 0, 1, 1, -1, 0, 0, 0)
    else:
        # A gallop has one suspension per stride. The original two identical
        # walk bobs fought the paired legs, especially on the stag.
        offsets = (0, 1, 2, 1, 0, -1, -1, -1, 0, 0)
    result = []
    for a, dy in zip(cells, offsets):
        size = a.shape[0]
        rows = np.arange(size)
        knee = 54 if size == 76 else 60
        weight = np.clip((size - 1 - rows) / (size - 1 - knee), 0, 1)
        source = rows - np.rint(weight * dy).astype(int)
        frame = a[np.clip(source, 0, size - 1)]
        frame[source < 0] = 0
        result.append(frame)
    return Image.fromarray(np.concatenate(result, axis=1))


def main():
    names = sorted(p.stem for p in SRC.glob("*.png"))
    # the walks and the gallops of these are made by scripts/legend_gaits.py
    drawn = {f"legend_{item}{gait}" for item in ("fire", "frost", "sun", "void", "toxic") for gait in ("", "_run")}
    names = [name for name in names if name not in drawn]
    legends = ["legend_" + item for item in ("fire", "frost", "sun", "void", "toxic")]
    adjusted = {"graze_legend_frost"}
    for item in legends:
        names.append(item + "_idle")
        adjusted.add(item + "_idle")
    table = ROOT / "constants/CampPeople.ts"
    text = table.read_bytes().decode("utf8")
    for name in names:
        src = SRC / f"{name}.png"
        target = OUT / f"people-hero_{name}.png"
        if name in adjusted:
            registered(name).save(target)
        else:
            shutil.copyfile(src, target)
        with Image.open(target) as im:
            side = im.height
            count = im.width // side
        text = re.sub(
            rf"(\thero_{name}: .*?)frames: \d+, w: \d+, h: \d+, ppc: \d+",
            rf"\g<1>frames: {count}, w: {side}, h: {side}, ppc: {ppc_of(name)}",
            text,
        )
    table.write_bytes(text.replace("../assets/kingdom/monarch-run.png", "../assets/camp/people-hero_legend_silver_run.png").encode("utf8"))


if __name__ == "__main__":
    main()
