"""creature_art.py: the donkey and the cart of the merchant, the boar, the dog, the swallows, and the things that were drawn denser or
coarser than the grid. Sources: scripts/art/siege/creatures (SpriteCook, 2026-12-29), a pixel to a pixel of the grid as they came: nothing
is ever resized here. The lighthouse, the gate and the berries are the pictures there were (coast.png, expedition.png), cut out as they are.
Only this is done to them: one short palette for all frames of a sheet, and wheels whose spokes turn inside a rim that was drawn.
Writes scripts/art/siege/grid and sheets.json; assets/camp and constants/GridArt.ts, those pictures only."""
import json, math, re
import numpy as np
from PIL import Image
ART, GRID, CAMP = "scripts/art/siege/", "scripts/art/siege/grid/", "assets/camp/"
load = lambda f: Image.open(ART + f).convert("RGBA")
LUM = np.array([.3, .59, .11])

def clean(cells, k):
    """one palette of `k` colours for all of them; no pixel moves"""
    A = [np.asarray(c).copy() for c in cells]; P = np.concatenate([a[a[..., 3] > 127][:, :3] for a in A]).astype(float)
    C = [P[(P @ LUM).argmin()]]
    for _ in range(k - 1): C.append(P[np.min([((P - c) ** 2).sum(1) for c in C], 0).argmax()])
    C = np.array(C)
    for _ in range(40):
        near = ((P[:, None] - C[None]) ** 2).sum(2).argmin(1); C = np.array([P[near == j].mean(0) if (near == j).any() else C[j] for j in range(k)])
    C = C.round()
    for a in A:
        on = a[..., 3] > 127; a[~on] = 0; a[on, 3] = 255
        a[on, :3] = C[((a[on][:, None, :3].astype(float) - C[None]) ** 2).sum(2).argmin(1)]
    return [Image.fromarray(a) for a in A]

def trimmed(cells):
    """the same box for all frames"""
    bb = [c.getbbox() for c in cells]; box = (min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb))
    return [c.crop(box) for c in cells]
def cells(name, across, down):
    im = load(f"creatures/{name}.png"); W, H = im.size
    return [im.crop((round(n % across * W / across), n // across * H // down, round(n % across * W / across) + W // across, (n // across + 1) * H // down)) for n in range(across * down)]

def turning(im, cx, cy, r, frames, behind):
    """`frames` pictures of a wheel of six spokes, a sixth of a turn in every four; `behind(y)` is what is seen between them"""
    a = np.asarray(im); cols = sorted({tuple(int(v) for v in q[:3]) for q in a[a[..., 3] > 0]}, key=lambda q: float(np.dot(q, LUM)))
    wood = lambda t: min((q for q in cols if q[0] > q[2] + 25), key=lambda q: abs(float(np.dot(q, LUM)) - t))
    dark, spoke, hub = cols[0], wood(100), wood(128); out = []
    for f in range(frames):
        b = a.copy()
        for y in range(cy - r, cy + r + 1):
            for x in range(cx - r, cx + r + 1):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 2: b[y, x] = behind(y, dark, wood(52))
        for s in range(3):
            t = math.radians(f * 15 + s * 60)
            for i in range(-r * 10, r * 10 + 1): b[round(cy + i / 10 * math.sin(t)), round(cx + i / 10 * math.cos(t))] = (*spoke, 255)
        for y, x in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): b[cy + y, cx + x] = (*(hub if y == x == 0 else dark), 255)
        out.append(Image.fromarray(b))
    return out

def dog():
    out = trimmed(clean(cells("dog", 4, 4), 7))
    # he barks standing: his paws do not leave the grass
    for n in range(8, 16):
        c = out[n]; low = c.height - c.getbbox()[3]; out[n] = Image.new("RGBA", c.size); out[n].paste(c, (0, low))
    return out
def cart():
    # the planks of the box behind the upper half of the wheel, its lower edge, and the air under it
    return turning(trimmed(clean([load("creatures/cart.png")], 11))[0], 11, 22, 5, 8, lambda y, dark, shade: (*shade, 255) if y < 21 else (*dark, 255) if y == 21 else (0, 0, 0, 0))
def props():
    sheet = load("creatures/props.png"); one = lambda box, k: trimmed(clean([trimmed([sheet.crop(box)])[0]], k))
    return {"prop-chest-shut": one((44, 0, 78, 36), 12), "prop-chest-open": one((80, 0, 128, 36), 13), "prop-anvil": one((0, 40, 32, 72), 9),
            "prop-bomb": turning(one((36, 36, 80, 72), 12)[0], 6, 25, 4, 4, lambda y, dark, shade: (*dark, 255)), "prop-stake": one((84, 36, 128, 72), 6)}

def main():
    s = trimmed(clean(cells("swallow", 3, 1), 4)); cut = lambda f, x, y, w, h: [load(f).crop((x, y, x + w, y + h))]
    made = {"donkey": trimmed(clean(cells("donkey", 4, 2), 12)), "cart": cart(), "dog": dog(), "prop-boar": trimmed(clean(cells("boar", 3, 2), 10)), "prop-swallow": [s[0], s[1], s[2], s[1]], **props(),
            "prop-beacon": cut("coast.png", 8, 47, 37, 81), "prop-gate": cut("coast.png", 49, 70, 53, 58), "prop-berries": cut("expedition.png", 60, 114, 32, 29)}
    sheets = json.loads(open(GRID + "sheets.json", encoding="utf8").read()); table = open("constants/GridArt.ts", encoding="utf8", newline="").read(); nl = "\r\n" if "\r\n" in table else "\n"
    for name, frames in made.items():
        w, h = frames[0].size; strip = Image.new("RGBA", (w * len(frames), h))
        for n, f in enumerate(frames): strip.paste(f, (n * w, 0))
        a = np.asarray(strip).copy(); a[..., 3] = np.where(a[..., 3] > 127, 255, 0); a[a[..., 3] == 0] = 0; strip = Image.fromarray(a)
        strip.save(GRID + name + ".png", optimize=True); strip.save(CAMP + "grid-" + name + ".png", optimize=True)
        sheets[name] = {"cell": [w, h], "frames": len(frames)}
        line = f'\t"{name}": {{ src: require("../assets/camp/grid-{name}.png"), w: {w}, h: {h}, frames: {len(frames)} }},'
        old = re.compile(r'\t"' + name + r'": \{[^\r\n]*')
        table = old.sub(lambda _: line, table) if old.search(table) else table.replace('\t"rune-crown"', line + nl + '\t"rune-crown"', 1)
        print(name, w, h, len(frames))
    with open(GRID + "sheets.json", "w", encoding="utf8", newline="\n") as f: f.write(json.dumps(sheets, indent=1))
    with open("constants/GridArt.ts", "w", encoding="utf8", newline="") as f: f.write(table)

if __name__ == "__main__": main()
