# The statues of the shrines on the grid of the canvas: python scripts/statue-art.py <folder with harvest.png, shield.png, charge.png> <out folder>
# The archer is the old one (scripts/art/siege/skyart.png, cell 0); the others were drawn after him in SpriteCook.
import os, sys
from PIL import Image
src, out = sys.argv[1:3]
TALL = 67
def fit(img):
    img = img.convert("RGBA"); img = img.crop(img.getchannel("A").point(lambda a: 255 if a > 127 else 0).getbbox())
    if img.height != TALL:
        w = round(img.width * TALL / img.height); small = Image.new("RGBA", (w, TALL)); px = img.load()
        for y in range(TALL):
            for x in range(w):
                box = [px[i, j] for j in range(int(y * img.height / TALL), max(int(y * img.height / TALL) + 1, int((y + 1) * img.height / TALL)))
                       for i in range(int(x * img.width / w), max(int(x * img.width / w) + 1, int((x + 1) * img.width / w)))]
                solid = [p for p in box if p[3] > 127]
                if len(solid) * 2 >= len(box):
                    # the one of them that is nearest to all the others: no colour is mixed
                    small.putpixel((x, y), min(solid, key=lambda p: sum(abs(p[k] - q[k]) for q in solid for k in range(3)))[:3] + (255,))
        img = small
    return img
os.makedirs(out, exist_ok=True)
fit(Image.open("scripts/art/siege/skyart.png").convert("RGBA").crop((11, 0, 50, 67))).save(f"{out}/statue-speed.png")
for name in ("harvest", "shield", "charge"): fit(Image.open(f"{src}/{name}.png")).save(f"{out}/statue-{name}.png")
