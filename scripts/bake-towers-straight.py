# Straight watchtowers for levels 1..6 (scripts/art/siege/buildings/tower-1..6.png) from one straight SpriteCook tower (tower-base.png, 64x112);
# the ride of the old kingdom shows the first three (assets/kingdom/tower1..3.png):
# the lower levels are the same tower cut shorter, the higher ones get torches, a banner and a gold course. Flat bottoms, so the tower stands on the ground.
import os
from PIL import Image, ImageDraw
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
K = os.path.join(ROOT, "scripts", "art", "siege", "buildings")
base = Image.open(os.path.join(K, "tower-base.png")).convert("RGBA")
W, H = base.size
def cut(h):
    # keep the crown and the foot, drop courses from the middle
    drop = H - h
    top = base.crop((0, 0, W, 40)); foot = base.crop((0, 40 + drop, W, H))
    out = Image.new("RGBA", (W, h), (0, 0, 0, 0)); out.alpha_composite(top, (0, 0)); out.alpha_composite(foot, (0, 40)); return out
def dress(img, torches=False, banner=None, gold=False):
    pad = 24 if (torches or banner) else 0
    c = Image.new("RGBA", (W, img.height + pad), (0, 0, 0, 0)); c.alpha_composite(img, (0, pad)); d = ImageDraw.Draw(c)
    if gold: d.line((2, pad + 44, W - 3, pad + 44), fill=(236, 196, 78, 255)); d.line((2, pad + 45, W - 3, pad + 45), fill=(170, 130, 40, 255))
    if torches:
        for x in (6, W - 8):
            d.rectangle((x, pad - 12, x + 1, pad + 2), fill=(96, 62, 36, 255)); d.rectangle((x - 1, pad - 18, x + 2, pad - 13), fill=(255, 168, 46, 255)); d.rectangle((x, pad - 19, x + 1, pad - 16), fill=(255, 226, 120, 255))
    if banner:
        px = W // 2
        d.rectangle((px, 0, px + 1, pad + 2), fill=(96, 62, 36, 255)); d.polygon([(px + 2, 1), (px + 16, 5), (px + 2, 11)], fill=banner)
    return c
levels = [cut(72), cut(88), cut(100), dress(cut(112)), dress(base, torches=True), dress(base, torches=True, banner=(52, 92, 196, 255), gold=True)]
levels[3] = dress(base, torches=True)
levels[4] = dress(base, torches=True, gold=True)
for i, im in enumerate(levels, 1):
    im.save(os.path.join(K, f"tower-{i}.png"))
    if i < 4: im.save(os.path.join(ROOT, "assets", "kingdom", f"tower{i}.png"))
print([im.size for im in levels])
