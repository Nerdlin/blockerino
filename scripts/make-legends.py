"""Legends from the fire knight (assets/source/hero-fire-ride-raw.png, made with SpriteCook): the flames, the cape and the glow change hue,
the steel armour stays. Writes assets/source/hero-<name>-ride-raw.png, a row of 8 frames of 92 x 92."""
import colorsys
from PIL import Image

SRC = "assets/source/hero-fire-ride-raw.png"
# name: (hue shift in degrees, saturation factor, value factor, only the vivid pixels)
LEGENDS = {
    "frost": (165, 0.95, 1.05),
    "toxic": (90, 1.0, 1.0),
    "void": (250, 0.95, 1.0),
    "sun": (26, 0.8, 1.2),
    "silver": (180, 0.22, 1.08),
}

src = Image.open(SRC).convert("RGBA")
for name, (dh, ks, kv) in LEGENDS.items():
    out = src.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if s < 0.3 or v < 0.2:  # the steel armour and the dark horse stay as they are
                continue
            h = (h + dh / 360) % 1
            s = min(1, s * ks)
            v = min(1, v * kv)
            r2, g2, b2 = colorsys.hsv_to_rgb(h, s, v)
            px[x, y] = (round(r2 * 255), round(g2 * 255), round(b2 * 255), a)
    out.save(f"assets/source/hero-{name}-ride-raw.png")
    print(name)
