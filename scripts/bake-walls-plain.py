# Plain wall sections for levels 4..6 (scripts/art/siege/buildings/wall-4..6.png), 128 px wide: stone courses with merlons on top, torches and a banner,
# built from the stone of wall-3. No end towers: a wall of Kingdom Two Crowns is a run of low section, not a gatehouse. Levels 1..3 stay as drawn.
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
K = os.path.join(HERE, "art", "siege", "buildings")
base3 = Image.open(os.path.join(K, "wall-3.png")).convert("RGBA")
body = base3.crop((0, 14, 128, 56))  # stone courses, 128 x 42
W = 128

def stack(courses):
    img = Image.new("RGBA", (W, courses), (0, 0, 0, 0))
    y = courses
    while y > 0:
        h = min(14, y)
        img.alpha_composite(body.crop((0, 28 - (h - 14) if h < 14 else 14, W, 28 if h < 14 else 28)) if False else body.crop((0, 14, W, 14 + h)), (0, y - h))
        y -= h
    return img

def with_merlons(height, torches=False, banner=None, gold=False, light=False):
    stone = stack(height - 10)
    canvas = Image.new("RGBA", (W, height + (24 if banner else 0)), (0, 0, 0, 0))
    top = canvas.size[1] - stone.size[1]
    canvas.alpha_composite(stone, (0, top))
    d = ImageDraw.Draw(canvas)
    sample = stone.getpixel((40, 4))[:3]
    edge = tuple(int(v * 0.55) for v in sample)
    lit = tuple(min(255, int(v * 1.2)) for v in sample)
    for x in range(2, W - 8, 16):
        d.rectangle((x, top - 10, x + 9, top - 1), fill=sample + (255,), outline=edge + (255,))
        d.line((x + 1, top - 9, x + 8, top - 9), fill=lit + (255,))
    d.line((0, top - 1, W, top - 1), fill=edge + (255,))
    if gold:
        d.line((0, top + 1, W, top + 1), fill=(236, 196, 78, 255))
        d.line((0, top + 2, W, top + 2), fill=(170, 130, 40, 255))
    if torches:
        for x in (10, W - 12):
            d.rectangle((x, top - 24, x + 1, top - 10), fill=(96, 62, 36, 255))
            d.rectangle((x - 1, top - 30, x + 2, top - 25), fill=(255, 168, 46, 255))
            d.rectangle((x, top - 31, x + 1, top - 28), fill=(255, 226, 120, 255))
    if banner:
        px = 64
        d.rectangle((px, top - 34, px + 1, top - 10), fill=(96, 62, 36, 255))
        d.polygon([(px + 2, top - 34), (px + 16, top - 30), (px + 2, top - 24)], fill=banner)
    if light:
        pass
    return canvas

with_merlons(64).save(os.path.join(K, "wall-4.png"))
with_merlons(72, torches=True).save(os.path.join(K, "wall-5.png"))
with_merlons(76, torches=True, banner=(52, 92, 196, 255), gold=True).save(os.path.join(K, "wall-6.png"))
print([Image.open(os.path.join(K, f"wall-{i}.png")).size for i in (4, 5, 6)])
