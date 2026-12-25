"""Makes the crocodile and the bone horse stand out in the grass and before the houses: a lighter hide, a dark edge.

    python scripts/mount_pop.py      (always from the pictures of commit 2623edd, so it may be run again)
"""
import colorsys, io, subprocess
from PIL import Image

def was(path):
    return Image.open(io.BytesIO(subprocess.run(["git", "show", "2623edd:" + path], capture_output=True, check=True).stdout)).convert("RGBA")

def hide(name, r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if name == "crocodile":
        # olive becomes a cool jade; what was light turns into the pale plates of the back and the belly
        if l > .40: h, l, s = .17, min(.84, l * 1.55), .42
        else: h, l, s = .39, min(.56, .02 + l * 1.62), min(.44, s * .95 + .05)
    else:
        l = min(.97, l * 1.10 + .02) if l > .34 else l * .62
    return tuple(round(v * 255) for v in colorsys.hls_to_rgb(h, l, s))

EDGE = {"crocodile": (8, 30, 34, 255), "bone": (20, 14, 26, 255)}
def pop(name, path):
    im = was(path); src = im.load(); out = im.copy(); px = out.load()
    cell = im.height
    on = lambda x, y, c: c * cell <= x < (c + 1) * cell and 0 <= y < im.height and src[x, y][3] > 90
    for y in range(im.height):
        for x in range(im.width):
            c = x // cell
            if on(x, y, c): px[x, y] = (*hide(name, *src[x, y][:3]), src[x, y][3])
            elif any(on(x + i, y + j, c) for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): px[x, y] = EDGE[name]
    out.save(path, optimize=True)

for name, kinds in (("crocodile", ("mount_crocodile", "mount_crocodile_run", "graze_crocodile")), ("bone", ("mount_bone", "mount_bone_run", "graze_bone"))):
    for kind in kinds:
        try: pop(name, f"assets/camp/people-hero_{kind}.png")
        except subprocess.CalledProcessError: print("no", kind)
