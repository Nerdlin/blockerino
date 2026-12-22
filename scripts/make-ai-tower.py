"""Fits the AI-made watchtower (assets/source/tower-ai.png, transparent) to the scene: one sprite per look and level, scaled so the lookout floor
lands on the archers' perch row (constants/CampLife.towerPerchRow), made chunky and tinted for the dark and frost looks.
Run after scripts/bake-camp-sprites.py's node counterpart: it rewrites the tower entries of constants/CampSprites.ts."""
import re
from PIL import Image, ImageEnhance
import numpy as np

PERCH = {1: 13, 2: 12, 3: 12, 4: 11, 5: 11, 6: 10}
FLOOR_FRACTION = 0.43  # the lookout floor, from the top of the cropped sprite
CENTER_X = 48.0
src = Image.open("assets/source/tower-ai.png").convert("RGBA")
src = src.crop(src.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox())
aspect = src.width / src.height

def tint(im, style):
    if style == "classic":
        return im
    r, g, b, a = im.split()
    rgb = Image.merge("RGB", (r, g, b))
    if style == "dark":
        rgb = ImageEnhance.Brightness(rgb).enhance(0.6)
        arr = np.asarray(rgb).astype(float); arr[..., 0] *= 0.85; arr[..., 2] = np.minimum(255, arr[..., 2] * 1.35 + 14)
        rgb = Image.fromarray(arr.astype("uint8"))
    else:
        arr = np.asarray(rgb).astype(float); lum = arr.mean(axis=2, keepdims=True)
        arr = np.minimum(255, lum * np.array([0.78, 1.0, 1.3]) + 30)
        rgb = Image.fromarray(arr.astype("uint8"))
    return Image.merge("RGBA", (*rgb.split(), a))

sprites = open("constants/CampSprites.ts", encoding="utf-8").read()
for style in ("classic", "dark", "frost"):
    for level, perch in PERCH.items():
        h_cells = min(24.0, (24 - perch) / (1 - FLOOR_FRACTION))
        w_cells = h_cells * aspect
        H, W = round(h_cells * 6), round(w_cells * 6)
        im = tint(src, style).resize((W, H), Image.LANCZOS)
        im = im.resize((max(1, W // 2), max(1, H // 2)), Image.BOX).resize((W, H), Image.NEAREST)
        im.save(f"assets/camp/tower-{style}-{level}.png", optimize=True)
        x, y = round(CENTER_X - w_cells / 2, 2), round(24 - h_cells, 2)
        sprites = re.sub(rf'("tower-{style}-{level}": \{{ src: require\("[^"]+"\), )x: [^,]+, y: [^,]+, w: [^,]+, h: [^ ]+ \}}', rf"\g<1>x: {x}, y: {y}, w: {round(w_cells, 2)}, h: {round(h_cells, 2)} }}", sprites)
open("constants/CampSprites.ts", "w", encoding="utf-8").write(sprites)
