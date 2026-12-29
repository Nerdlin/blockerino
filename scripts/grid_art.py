# The art drawn one to one: a pixel of a sheet in scripts/art/siege/grid is a pixel of the grid of the Siege, `CELL` of them to a
# cell, and the last row is the ground. This takes every sheet that is there into the shipped pictures and tells the code their
# sizes (constants/GridArt.ts); a sheet that has not been drawn yet is passed over, and the scene keeps the picture it has.
#   python scripts/grid_art.py            then python scripts/crest-art.py, for the arms on the banners
# grid/sheets.json says how large every sheet is: {"name": {"cell": [w, h], "frames": n}}. One that is another size is refused.
# Safe to run again: it only reads the folder and writes its own pictures.
import json, math, re, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
GRID, CAMP = ROOT / "scripts/art/siege/grid", ROOT / "assets/camp"
LOOKS = ("classic", "ember", "jade", "bone", "royal", "crystal")
# the one density there is, that of the renderer
CELL = int(re.search(r"\bCELL\b[^=\n]*= (\d+)", (ROOT / "siege-engine/grid.ts").read_text(encoding="utf8"))[1])
SHEETS = json.loads((GRID / "sheets.json").read_text(encoding="utf8"))
done = {}  # name -> (file, w, h, frames)

def there(name): return (GRID / (name + ".png")).exists()
def cut(name, n=None):
    """the frames of a sheet; hard edges only: a pixel is there or it is not"""
    p = np.array(Image.open(GRID / (name + ".png")).convert("RGBA")); told = SHEETS.get(name)
    if not told: raise SystemExit(f"{name}.png is not in sheets.json: nobody has said how large it should be")
    (w, h), frames = told["cell"], told["frames"]
    if p.shape[:2] != (h, w * frames): raise SystemExit(f"{name}.png is {p.shape[1]}x{p.shape[0]}, and sheets.json says {frames} of {w}x{h}")
    if n and n != frames: raise SystemExit(f"{name}: {frames} frames, and the scene plays {n}")
    p[:, :, 3] = np.where(p[:, :, 3] > 127, 255, 0); p[p[:, :, 3] == 0] = 0
    return [p[:, i * w:(i + 1) * w] for i in range(frames)]
def load(name): return cut(name, 1)[0]
def save(name, frames, file=None):
    """frames of one size, side by side"""
    if not isinstance(frames, list): frames = [frames]
    if len({f.shape for f in frames}) != 1: raise SystemExit(f"{name}: frames of different sizes {[f.shape for f in frames]}")
    h, w = frames[0].shape[:2]
    Image.fromarray(np.concatenate(frames, 1)).save(CAMP / ((file or name) + ".png"), optimize=True)
    done[name] = (file or name, w, h, len(frames))
lum = lambda p: p[..., 0] * .3 + p[..., 1] * .55 + p[..., 2] * .15

# ---- the stalls: two tools on the rack, one, none -------------------------------------------------------------------------------
# where the first and the second hang: left, right, top, bottom as shares of the picture
TOOLS = {"bow": ((.285, .44, .37, .91), (.49, .64, .37, .92)), "hammer": ((.225, .405, .43, .79), (.42, .60, .43, .79)), "shield": ((.165, .49, .48, .81), (.49, .77, .48, .81))}
BARE = (.18, .27)  # the columns of the scythes' stall where nothing stands before the boards of the rack
def stalls():
    for tool in ("bow", "hammer", "scythe", "shield"):
        name = "stall-" + tool
        if not there(name): continue
        full = load(name); h, w = full.shape[:2]
        if tool not in TOOLS or not there("stall-scythe"): save(name, full); continue
        clean = load("stall-scythe")
        if clean.shape != full.shape: raise SystemExit("the stalls are one drawing with other goods: they have to be of one size")
        bare = list(range(round(BARE[0] * w), round(BARE[1] * w))); bare += bare[-2:0:-1]
        # the first board, by its own pixels
        boards = [y for y in range(round(.5 * h), round(.77 * h)) if clean[y, bare[0], 3]]; board = boards[0]
        air = clean.copy(); air[[y for y in range(h) if y not in boards]] = 0
        frames, now, pegs = [full], full.copy(), []
        for l, r, t, b in TOOLS[tool]:
            for x in range(round(l * w), round(r * w)):
                # at the post the stall of the scythes has its own pixels to give
                now[round(t * h):round(b * h), x] = clean[round(t * h):round(b * h), x] if x >= .72 * w else air[round(t * h):round(b * h), bare[x % len(bare)]]
            pegs.append((l + r) / 2)
            f = now.copy(); y = board
            for at in pegs:  # the peg it hung on: a knob of lighter wood and its shadow
                x = round(at * f.shape[1]); f[y, x] = (172, 118, 70, 255); f[y + 1, x] = (112, 70, 44, 255)
            frames.append(f)
        save(name, frames)
        if tool == "shield": scythes(clean, frames[-1])

def scythes(full, bare):
    """the rack of the scythes with two, one and none: the bare rack of the shields under its own cloth, and the first scythe by its own pixels"""
    empty = bare.copy(); empty[:18] = full[:18]
    # the right post stands before the rack: it is the same in every stall, but for a crumb the shields leave on it
    empty[24:31, 41:46] = bare[31:38, 41:46]
    one = empty.copy(); held = cut_tool(full, "scythe"); one[held[..., 3] > 0] = held[held[..., 3] > 0]
    save("stall-scythe", [full, one, empty])

def crumbs(on, least=8):
    """pixels that hang together, fewer than `least` of them: each as a mask"""
    seen = ~on
    for y, x in zip(*np.nonzero(on)):
        if seen[y, x]: continue
        seen[y, x] = True
        todo, piece = [(y, x)], []
        while todo:
            v, u = todo.pop(); piece.append((v, u))
            for j in range(max(0, v - 1), min(on.shape[0], v + 2)):
                for i in range(max(0, u - 1), min(on.shape[1], u + 2)):
                    if not seen[j, i]: seen[j, i] = True; todo.append((j, i))
        if len(piece) < least:
            ys, xs = zip(*piece); yield np.array(ys), np.array(xs)

def rect(l, t, r, b): return lambda y, x: l <= x <= r and t <= y <= b
snath = lambda y, x: 27 <= y <= 52 and abs(x - (17 + (y - 27) * .28)) <= 1.2
TOOL_AT = {"bow": [rect(17, 22, 18, 25), rect(17, 26, 17, 46), rect(17, 44, 19, 47), lambda y, x: 23 <= y <= 47 and 19 <= x <= 23 and abs(y - 35) <= 13 - (x - 19) * 1.0],
           "hammer": [rect(24, 26, 32, 29), rect(27, 30, 29, 41)], "scythe": [rect(13, 20, 33, 26), snath, rect(20, 36, 24, 38)]}
def cut_tool(p, tool):
    """the first tool of a stall, where it hangs, by its own pixels"""
    h, w = p.shape[:2]
    if (w, h) != (56, 54): raise SystemExit(f"stall-{tool} is not 56x54 any more: tell TOOL_AT where its first tool hangs")
    q = p.copy()
    for y in range(h):
        for x in range(w):
            if not any(part(y, x) for part in TOOL_AT[tool]): q[y, x] = 0
    # a crumb of the stall caught by a box is no part of the tool
    for bit in crumbs(q[..., 3] > 0): q[bit] = 0
    return q

def dropped():
    """the tools by themselves, cut out of the stalls by their own pixels: upright as they hung, and as they lie on the road"""
    for tool in TOOL_AT:
        if not there("stall-" + tool): continue
        q = cut_tool(load("stall-" + tool), tool)
        ys, xs = np.nonzero(q[..., 3]); q = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        side = max(q.shape[:2]); frames = []
        for f in (q, np.rot90(q, -1)):
            cell = np.zeros((side, side, 4), q.dtype); at = (side - f.shape[1]) // 2; cell[side - f.shape[0]:, at:at + f.shape[1]] = f; frames.append(cell)
        save("drop-" + tool, frames)

# ---- the banner of the camp ----------------------------------------------------------------------------------------------------
# cloth and pole of the bought looks, dark to light, as they have always been told apart
CLOTH = {"ember": "2A1018 51161D 651A21 702125 81292B 99452F", "jade": "22352D 34493F 3E5C4E 4B6E5A 527660 6A8C78", "bone": "1C2B3C 304D6E 3A5A7B 456484 55779A 7389A4",
         "royal": "2E222F 49384E 5C3E5C 644866 75567A 906F94", "crystal": "304050 4F6876 5E818C 6E949A 7B9CA3 9CC0C6"}
POLE = {"ember": "1C1117 3A1A16 552326 7A3A24 A75F41", "jade": "272425 3D463E 666856 959A82 C0C1A4", "bone": "323436 4F4F54 6F6760 A1907C CBC6B4", "royal": "2E222F 5A4030 8A6A40 A68863 E1C98D", "crystal": "304050 5F7078 738B95 AFBFC4 E3E9E9"}
# what a bought one shows until the player has arms of their own: a charge of crest-art.py in the colour of its fittings
EMBLEM = {"ember": ("sun", "D79A5A"), "jade": ("leaf", "C0C1A4"), "bone": ("wolf", "CBC6B4"), "royal": ("crown", "E1C98D"), "crystal": ("moon", "E3E9E9")}
rgb = lambda s: [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in s.split()]
def is_cloth(p):
    """the blue of the drawing, in one piece: not the cold light on an iron ring or on the end of the bar"""
    r, g, b = (p[..., i].astype(int) for i in range(3))
    blue = (p[..., 3] > 0) & (b > r + 10) & (b > r * 1.22) & (b >= g); left, best = set(zip(*(v.tolist() for v in np.where(blue)))), set()
    while left:
        stack = [left.pop()]; piece = set(stack)
        while stack:
            y, x = stack.pop()
            for q in ((y + j, x + i) for j in (-1, 0, 1) for i in (-1, 0, 1)):
                if q in left: left.discard(q); piece.add(q); stack.append(q)
        if len(piece) > len(best): best = piece
    out = np.zeros(blue.shape, bool); out[tuple(np.array(sorted(best)).T)] = True
    return out & (out.sum(0) > CELL // 2)[None]
def ramped(p, mask, ramp):
    out, l = p.copy(), lum(p.astype(float))
    lo, hi = np.percentile(l[mask], 2), np.percentile(l[mask], 98)
    t = np.clip((l - lo) / max(1, hi - lo), 0, 1) * (len(ramp) - 1)
    for y, x in zip(*np.where(mask)): out[y, x, :3] = ramp[int(round(t[y, x]))]
    return out
WAVES, SINK = 6, max(1, CELL // 6)  # frames, and how far a column goes down at most
def sunk(x, f):
    """how far column `x` of the cloth is down in frame `f`: a wave two cells long goes along it"""
    return round((1 - math.cos(2 * math.pi * (x / (2 * CELL) - f / WAVES))) / 2 * SINK)
def ripples(p, cloth, lee=.88):
    """the wind goes along the cloth: its columns sink by whole pixels, one after another; under the bar it never moves"""
    ys, xs = np.where(cloth); x0, top, frames = xs.min(), ys.min() + CELL * 2 // 3, []
    for f in range(WAVES):
        q = p.copy()
        for x in range(x0, xs.max() + 1):
            down = sunk(x - x0, f)
            for y in range(p.shape[0] - 1, top + down - 1, -1) if down else ():
                if cloth[y - down, x]: q[y, x] = p[y - down, x]
            if sunk(x + 1 - x0, f) < down:  # its lee
                for y in range(top + 1, p.shape[0]):
                    if (cloth[y, x] or cloth[y - down, x]) and q[y, x, 3]: q[y, x, :3] = (q[y, x, :3] * lee).astype(np.uint8)
        frames.append(q)
    return frames
def banner(look, level):
    """the plain cloth of a level in a look, no emblem on it; and which of its pixels are cloth"""
    p = lowered(load(f"banner-{level}"), level); cloth = is_cloth(p)
    if look != "classic":
        p = ramped(ramped(p, cloth, rgb(CLOTH[look])), (p[..., 3] > 0) & ~cloth, rgb(POLE[look]))
    return p, cloth
def field(cloth):
    """the box of the whole cloth"""
    ys, xs = np.where(cloth); return int(xs.min()), int(ys.min()), int(xs.max() + 1), int(ys.max() + 1)
def body(cloth):
    """the rows between the loops it hangs on and the cut of its hem, where the sign lies: those down the middle that are cloth from side to side"""
    x0, y0, x1, y1 = field(cloth); mid = (x0 + x1) // 2
    runs = []
    for y in range(y0, y1):
        if not cloth[y, mid - 1:mid + 1].any(): continue
        if runs and y - runs[-1][1] <= 3: runs[-1][1] = y  # a deep fold is darker than cloth is told by
        else: runs.append([y, y])
    top, end = max(runs, key=lambda r: r[1] - r[0])
    return top, min(end + 1, y1 - CELL // 2)
# the tower beside it: no banner stands higher than the tower of its level
_forts = (ROOT / "constants/BuildingArt.ts").read_text(encoding="utf8")
TOWER = [int(n) / int(re.search(r"FORT_CELL = (\d+)", _forts)[1]) * CELL for n in re.search(r"TOWER_ROWS = \[([^\]]*)\]", _forts)[1].split(",")]
def lowered(p, level):
    """rows out of the bare pole under the cloth, and when there is no more of it to spare, out of the plain cloth over the hem"""
    over = p.shape[0] - math.floor(TOWER[level])
    if over <= 0: return p
    cloth = is_cloth(p); _, _, _, end = field(cloth); wide = (p[..., 3] > 0).sum(1)
    pole = [y for y in range(end + 1, p.shape[0]) if wide[y] <= np.median(wide[end + 1:end + 8]) + 1]  # not the stone it is set in
    pole = pole[1:-3]; take = min(over, max(0, len(pole) - CELL // 2)); out = [pole[round((i + .5) * len(pole) / take - .5)] for i in range(take)]
    if over > take:
        top, low = body(cloth); mid = (top + low) // 2 + CELL; out += list(range(mid, mid + over - take))
    return np.delete(p, sorted(set(out)), 0)
PENNANT = 1  # the level whose cloth is a rag on a stick: it takes the colours and no sign
def banners():
    marks = {}
    exec((ROOT / "scripts/crest-art.py").read_text(encoding="utf8").split("SMALL = {")[0].split("NAMES = ")[1].split("\n", 1)[1], {}, marks)
    for level in range(1, 7):
        if not there(f"banner-{level}"): continue
        for look in LOOKS:
            p, cloth = banner(look, level)
            if look in EMBLEM and level != PENNANT:
                name, colour = EMBLEM[look]; x0, _, x1, _ = field(cloth); top, end = body(cloth)
                rows = marks["BIG"][name].strip().split("\n") if x1 - x0 >= 21 and end - top >= 18 else marks["MID"][name].split("/"); n = len(rows)
                cx, cy = (x0 + x1 - n) // 2, (top + end - n) // 2
                tone = np.median(lum(p[cloth].astype(float)))
                for y, row in enumerate(rows):
                    for x, c in enumerate(row):
                        if c == "#" and cloth[cy + y, cx + x]:
                            k = .5 + .5 * lum(p[cy + y, cx + x].astype(float)) / tone
                            p[cy + y, cx + x, :3] = [min(255, int(v * k)) for v in rgb(colour)[0]]
            save(f"flag-{look}-{level}", ripples(p, cloth))

# ---- the engine ----------------------------------------------------------------------------------------------------------------
cup = None
def catapult():
    """loaded, empty, and five of the arm on its way up; where the cup is at the end of the swing is read off the last"""
    global cup
    if not there("catapult"): return
    f = cut("catapult", 7)
    foot = max(np.where(p[..., 3].any(1))[0].max() for p in f) + 1; f = [p[:foot] for p in f]  # its wheels stand on the last row
    save("catapult", f)
    risen = (f[6][..., 3] > 0) & (f[1][..., 3] == 0); ys, xs = np.where(risen)
    top = ys < ys.min() + CELL * 3 // 4
    cup = (round(float(xs[top].mean() + .5) / CELL, 2), round((f[6].shape[0] - float(ys[top].mean())) / CELL, 2), round(float(np.where(f[1][..., 3].any(0))[0].max() + 1) / CELL, 2))

# ---- everything that is taken as it is -----------------------------------------------------------------------------------------
# name -> frames. The size is that of the drawing; what the scene expects of it is told in the report of the sheet.
AS_IS = {"donkey": 8, "cart": 8, "dog": 16, "stag": 8}
PROPS = {"swallow": 4, "boar": 6, "bomb": 4}  # those with more than one frame
def hearths():
    """the ring of stones and the fire over it, of every look and level, on one canvas; and the flames of the torches"""
    for look in LOOKS:
        for n in range(1, 7):
            save(f"hearth-{look}-{n}", load(f"hearth-{look}-{n}")); save(f"flame-{look}-{n}", cut(f"flame-{look}-{n}", 8), f"grid-flame-{look}-{n}")
    for name in ("torch", "cave"): save("flame-" + name, cut("flame-" + name, 8), "grid-flame-" + name)
def plain():
    for name, n in AS_IS.items():
        # the shipped name has a prefix of its own: the pictures drawn before stay until every use of them is gone
        if there(name): save(name, cut(name, n), "grid-" + name)
    for file in sorted(GRID.glob("prop-*.png")):
        name = file.stem; save(name, cut(name, PROPS.get(name[5:], 1)), "grid-" + name)

# what scripts/signature_art.py has cut: the places and the runes of the Siege's own, and the Colossus
OWN = ("colossus-", "altar", "crypt", "nest", "monolith", "healer-tent", "rune-", "wall-thorns", "dock", "site", "hut", "shed", "guest-")
def own():
    for name, told in SHEETS.items():
        if name.startswith(OWN) and there(name): save(name, cut(name), "own-" + name)

# ---- the ship: the hull with her bare mast, the sail falling open, the foam she throws up -----------------------------------------
# ship-hull, ship-sail-roll (the canvas rolled up under the yard) and ship-sail-map (the whole sail: red 255 a light stripe, 128 a dark
# one, green the fold's light, 200 the plain cloth) are drawn on one canvas, so that the layers meet without being told where.
lanterns = []
DARK_STRIPE, LIGHT_STRIPE = (150, 40, 44), (222, 206, 170)   # the colours she has before anyone's arms are on her
ROLL_AT = 38          # the row of the roll as it hangs on the yard
FALLING = (52, 68)    # how far down the cloth is in the two pictures of its fall

def sail_frames():
    """The pictures of the sail: furled, two of the fall, whole, and four of the wind in it. With each, which stripe every pixel of
    cloth is (red 1 dark, 2 light), for scripts/crest-art.py to dye."""
    roll, told = load("ship-sail-roll"), load("ship-sail-map")
    side = np.where(told[..., 3] > 0, np.where(told[..., 0] > 191, 2, 1), 0)
    whole = np.zeros_like(told)
    for n, colour in ((1, DARK_STRIPE), (2, LIGHT_STRIPE)):
        m = side == n; whole[m, :3] = np.clip(np.array(colour) * (told[m, 1:2] / 200), 0, 255).astype(np.uint8); whole[m, 3] = 255
    def marked(s):
        q = np.zeros_like(told); q[..., 0] = s; q[..., 3] = np.where(s > 0, 255, 0); return q
    def falling(to):
        """the cloth down to `to`, and what is still rolled up along its foot"""
        sail, s = whole.copy(), side.copy(); sail[to + 1:] = 0; s[to + 1:] = 0
        low = np.roll(roll, to - ROLL_AT, 0); m = low[..., 3] > 0; sail[m] = low[m]; s[m] = 0
        return sail, marked(s)
    frames = [(roll, marked(side * 0))] + [falling(to) for to in FALLING] + [(whole, marked(side))]
    sails, marks = [f for f, _ in frames], [m for _, m in frames]
    return sails + swell(sails[-1]), marks + swell(marks[-1])

def swell(sail):
    """the wind in the whole sail: its rows go to and fro by a pixel, more at the foot than at the yard"""
    on = np.nonzero(sail[..., 3].any(1))[0]; top, long = on.min(), on.max() - on.min() + 1; out = []
    for f in range(4):
        q = np.zeros_like(sail)
        for y in on: q[y] = np.roll(sail[y], round(1.1 * min(1, (y - top) / long * 1.8) * math.sin(f / 4 * math.tau - (y - top) / long * 5)), 0)
        out.append(q)
    return out

# white water, a pixel a sign: the crests that slide along her side, and what stands up under her bow
# They lie flat: a round one would close to a ring with its own reflection.
CRESTS = ["######....", "....#####."], ["...######", "####....."], ["#####"], [".....######", "######....."]
BOW = ["....#.....", "..###..#..", ".#####.##.", "##########"], ["...##.....", ".####.#...", ".########.", "##########"], ["..#....#..", ".###..##..", "#######.#.", "##########"]
def foam(hull, frames=8, every=32):
    """in a full turn a crest goes as far as to the next one: they slide by for as long as she sails; along the hull where it meets the water"""
    WHITE, PALE = (232, 240, 244, 255), (168, 186, 200, 255); h, out = 9, []
    w = hull.shape[1]; foot = np.nonzero(hull[..., 3].any(1))[0].max() + 1
    at = np.nonzero(hull[foot - 7, :, 3])[0]; bow, stern = int(at.min()), int(at.max())
    for f in range(frames):
        q = np.zeros((h, w, 4), np.uint8)
        def lay(rows, x, y):
            for j, line in enumerate(rows):
                for i, c in enumerate(line):
                    if c == "#" and 0 <= x + i < w and y + j < h: q[y + j, x + i] = WHITE if j < len(rows) - 1 else PALE
        for n in range(-1, w // every + 1):
            x = n * every + f * every // frames
            for shape, dx, dy in ((0, 0, 1), (2, 14, 5), (1, 22, 3)):
                if bow + 4 < x + dx < stern - 8: lay(CRESTS[shape], x + dx, dy)
        lay(BOW[(0, 1, 2, 1)[f // 2 % 4]], bow - 6, 0); lay(CRESTS[2], bow - 10 if f % 4 < 2 else bow - 9, 5); lay(CRESTS[3], stern - 4, 2 + f // 2 % 2)
        out.append(q)
    return out

# Whoever is aboard stands inside her: the side that is turned to us, with both railings, is a picture of its own and goes over him
# (ship-side); her mast, her tower and the inner face of the far side stay behind him (ship-hull).
INNER = [(44, 28, 28), (92, 58, 40), (70, 43, 34), (58, 35, 31)]   # line, rail and two planks of the far side, in the shade

def sheer(hull):
    """the upper edge of the near side in every column, railings, mast and tower left out"""
    top = {}
    for x in range(27, 176):
        y = 112
        while hull[y - 1, x, 3]: y -= 1
        top[x] = y
    clear = [x for x in top if not (35 <= x <= 58 and top[x] < 85) and not 94 < x < 101 and not (137 < x < 175 and (x < 142 or top[x] < 84))]
    return {x: round(float(np.interp(x, clear, [top[c] for c in clear]))) for x in top}

def parted(hull):
    """the ship in two: what is behind the crew and what is before it"""
    h, w = hull.shape[:2]; ys, xs = np.mgrid[0:h, 0:w]; edge = sheer(hull); line = np.full(w, h)
    for x, y in edge.items(): line[x] = y
    near = ys >= line[xs]
    near |= (xs < 27) & (ys >= 72)                                   # the stem with its lantern
    near |= (xs >= 35) & (xs <= 59) & (ys >= 79)                      # the railing of the bow
    near |= (xs >= 138) & (xs <= 156) & (ys >= 82) & ~((xs >= 149) & (xs <= 151) & (ys < 83))   # and that of the stern
    near |= (xs >= 174) & (ys >= 84)                                  # the sternpost and the rudder
    side, back = hull.copy(), hull.copy(); side[~near] = 0; back[near] = 0
    # a few pixels were missing in the plank at the step of the stern
    for x in range(136, 142):
        for y in range(line[x], 100):
            if not side[y, x, 3]: side[y, x] = (*INNER[1], 255)
    # the far side: its rail stands a little higher, and its planks are in the shade
    for x in range(30, 173):
        rise = round(5 * min(1, (x - 28) / 12, (174 - x) / 12))
        for n, y in enumerate(range(line[x] - rise, line[x] + 1)):
            if n < rise + 1 and not back[y, x, 3]: back[y, x] = (*INNER[min(n, 2) if n < 3 else 2 + (n & 1)], 255)
    return back, side

def ship():
    hull = load("ship-hull"); back, side = parted(hull)
    lanterns.extend(SHEETS["ship-hull"].get("lanterns", []))
    save("ship-hull", back); save("ship-side", side); save("ship-sail", sail_frames()[0]); save("ship-foam", foam(hull))

def table():
    lines = ["// Made by scripts/grid_art.py from scripts/art/siege/grid: pictures drawn one to one, a pixel of theirs is a pixel of the grid.",
             'import type { ImageSourcePropType } from "react-native";', 'import { CELL } from "@/siege-engine/grid";', "",
             "export type GridPicture = { src: ImageSourcePropType; /** one frame, pixels */ w: number; h: number; frames: number };",
             "export const GRID: Readonly<Record<string, GridPicture | undefined>> = {"]
    for name, (file, w, h, n) in sorted(done.items()):
        lines.append(f'\t"{name}": {{ src: require("../assets/camp/{file}.png"), w: {w}, h: {h}, frames: {n} }},')
    lines += ["};", "/** pixels of the grid to a cell: the one density of the renderer */", "export const GRID_CELL = CELL;",
             "/** The engine: the cup at the top of its swing, from its left edge and over the ground, and how wide it is; cells. */",
             "export const ENGINE_ART: { x: number; up: number; wide: number } | undefined = " + (f"{{ x: {cup[0]}, up: {cup[1]}, wide: {cup[2]} }}" if cup else "undefined") + ";",
             "/** The lanterns of the ship: across her hull and down, pixels. */",
             "export const SHIP_LANTERNS: readonly (readonly [number, number])[] = " + json.dumps(lanterns) + ";",
             "/** The height of the banner of each level that has been drawn, rows. */",
              "export const BANNER_ROWS: Readonly<Record<number, number | undefined>> = { " + ", ".join(f"{n}: {done[f'flag-classic-{n}'][2]}" for n in range(1, 7) if f"flag-classic-{n}" in done) + " };"]
    (ROOT / "constants/GridArt.ts").write_text("\n".join(lines) + "\n", encoding="utf8", newline="\n")

if __name__ == "__main__":
    stalls(); dropped(); banners(); catapult(); hearths(); plain(); own(); ship(); table()
    print(len(done), "pictures:", ", ".join(f"{n} {w}x{h}x{k}" for n, (_, w, h, k) in sorted(done.items())))
