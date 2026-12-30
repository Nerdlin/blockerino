# Builds the camp's wall, tower, flag and fire sprites (assets/camp/<building>-<look>-<level>.png, levels 1..6) from the Kingdom art
# (scripts/art/siege/buildings/wall-N, tower-N, flag-N, fire-N; flag-1 is drawn by grid_rest.py now), recoloured for each look. Level 0 (the blueprint) is left as it was; the flame of the fire is its own animated sheet (CampFlames).
# Afterwards run ground-feet.py (every foot on the ground) and camp-start.py (level 0, the first two hearths).
import os
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "scripts", "art", "siege", "buildings")
OUT = os.path.join(ROOT, "assets", "camp")
# look -> (hue, saturation scale, value scale, grey tint saturation)
LOOKS = {"classic": None, "ember": (14, 1.15, 1.0, 0.30), "jade": (150, 1.0, 0.95, 0.26), "bone": (42, 0.2, 1.12, 0.0), "royal": (48, 1.25, 1.05, 0.34), "crystal": (190, 0.95, 1.12, 0.30)}
# building -> (canvas w, canvas h in px at the scene's 6 px cell, how the art sits)
SIZES = {"wall": (144, 120), "tower": (102, 144), "flag": (60, 114), "fire": (84, 108)}

def tint(img, hue, sat, val, grey):
    a = np.asarray(img.convert("RGBA")).astype(np.float32) / 255.0
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)
    v = mx
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    dark = v < 0.14
    colourful = s > 0.14
    ns = np.where(colourful, np.clip(s * sat, 0, 1), np.where(dark, s, np.clip(grey * (1 - np.abs(v - 0.55)), 0, 1) if grey > 0 else s * 0.3))
    nv = np.where(dark, v, np.clip(v * val, 0, 1))
    nh = np.full_like(v, hue)
    # keep some of the original spread of hue in the colourful pixels so wood and metal still read apart
    mxs = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / mxs) % 6, np.where(mx == g, (b - r) / mxs + 2, (r - g) / mxs + 4)) * 60.0
    nh = np.where(colourful, (hue + (h - 30) * 0.2) % 360, nh)
    c = nv * ns
    x = c * (1 - np.abs((nh / 60.0) % 2 - 1))
    m = nv - c
    z = np.zeros_like(c)
    k = (nh // 60).astype(int) % 6
    rr = np.choose(k, [c, x, z, z, x, c]); gg = np.choose(k, [x, c, c, x, z, z]); bb = np.choose(k, [z, z, x, c, c, x])
    out = np.stack([rr + m, gg + m, bb + m, al], axis=-1)
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")

def place(building, art):
    w, h = SIZES[building]
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    if building == "wall":
        # one continuous low wall, as in Kingdom Two Crowns: no row of towers
        canvas.alpha_composite(art, ((w - art.width) // 2, h - art.height))
    else:
        canvas.alpha_composite(art, ((w - art.width) // 2, h - art.height))
    return canvas

for building in SIZES:
    for level in range(1, 7):
        source = os.path.join(SRC, f"{building}-{level}.png")
        if not os.path.exists(source):
            continue
        base = Image.open(source).convert("RGBA")
        for look, params in LOOKS.items():
            if building == "tower" and look == "classic":
                continue  # drawn by bake-tower-classic.py
            art = base if params is None else tint(base, *params)
            place(building, art).save(os.path.join(OUT, f"{building}-{look}-{level}.png"))
print("done")
