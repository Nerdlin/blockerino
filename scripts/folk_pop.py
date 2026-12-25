"""Makes the folk and the squads readable at the size they are drawn in the Siege (a man is some 18 pixels high there):
clothes get lighter and clearer, legs stay darker than the coat, and the outline goes on being dark.
Always starts from the sheets as SpriteCook gave them (commit 2623edd), so it can be run again and again."""
import colorsys, io, subprocess
import numpy as np
from PIL import Image

BASE = "2623edd"
ROLES = ("poor", "villager", "farmer", "builder", "archer")
LOOKS = ("classic", "forest", "ember", "frost", "royal", "bone")
SQUAD = ("squad-archer", "squad-archer-idle", "squad-archer-attack")
# what the brown leather of a role turns into: hue, saturation and lightness gain
LEATHER = {"poor": (.1, .3, 1.05), "builder": (.055, .95, 1.2), "archer": (.23, .7, 1.12), "squad": (.60, .45, 1.3)}


def original(path):
    return Image.open(io.BytesIO(subprocess.run(["git", "show", f"{BASE}:{path}"], capture_output=True, check=True).stdout)).convert("RGBA")


def pop(img, role, green=True):
    a = np.asarray(img).astype(float) / 255
    rgb, alpha = a[..., :3], a[..., 3]
    top, low = rgb.max(-1), rgb.min(-1)
    light = top
    chroma = top - low
    hue = np.asarray(img.convert("RGB").convert("HSV")).astype(float)[..., 0] / 255
    out = rgb.copy()
    brown = (hue > .0) & (hue < .13) & (chroma > .06) & (light < .62)
    if role in LEATHER:
        h, s, v = LEATHER[role] if green else (.09, .8, 1.3)
        tint = np.array(colorsys.hsv_to_rgb(h, min(1, .55 * s), 1))
        out = np.where((brown & (light > .16))[..., None], light[..., None] * v * tint / tint.max(), out)
    # everything that is not the outline is lifted, the deep lines are kept
    lift = np.clip((light - .13) / .2, 0, 1)[..., None]
    grey = out.mean(-1, keepdims=True)
    lively = np.clip(grey + (out - grey) * 1.25, 0, 1)
    out = out * (1 - lift) + np.clip(lively * 1.28 + .03, 0, .97) * lift
    res = np.dstack([out, alpha])
    return Image.fromarray((res.clip(0, 1) * 255).round().astype("uint8"), "RGBA")


if __name__ == "__main__":
    for look in (*LOOKS, "rest"):
        for role in ROLES:
            path = f"assets/camp/folk/{look}-{role}.png"
            pop(original(path), role, role != "archer" or look in ("classic", "forest", "rest")).save(path, optimize=True)
    for name in SQUAD:
        path = f"assets/camp/{name}.png"
        pop(original(path), "squad").save(path, optimize=True)
    # the four hermits stand against the same fence; the keeper of the gems, right of them, is light enough
    path = "scripts/art/siege/keepers.png"
    sheet = original(path)
    sheet.paste(pop(sheet.crop((0, 0, 296, sheet.height)), "hermit"), (0, 0))
    sheet.save(path, optimize=True)
    # the fence is what they stand against: it steps back
    a = np.asarray(original("assets/camp/fence.png")).astype(float)
    grey = a[..., :3].mean(-1, keepdims=True)
    a[..., :3] = (grey + (a[..., :3] - grey) * .72) * .74
    Image.fromarray(a.round().astype("uint8"), "RGBA").save("assets/camp/fence.png", optimize=True)
