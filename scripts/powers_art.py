"""The effects of the mounts' powers: strips cut from the drawn sheet scripts/art/siege/mount-powers.png.

    python scripts/powers_art.py

Each picture is brought down to the pixels of the scene (six to a cell) and given a few frames of its own: flames lick
upwards, a light runs round the dome, the mist creeps. Writes assets/camp/power-<name>.png, the frames side by side.
"""
import math
from PIL import Image

SHEET = Image.open("scripts/art/siege/mount-powers.png").convert("RGBA")
# box on the sheet, scale, frames
PIECES = {"aegis": ((15, 98, 106, 169), .76, 6), "breath": ((117, 109, 245, 167), .62, 4), "blaze": ((252, 119, 358, 168), .56, 6), "gloom": ((368, 129, 465, 169), .62, 6)}


def small(box, k):
    art = SHEET.crop(box)
    a = art.getchannel("A").point(lambda v: 255 if v > 90 else 0)
    art.putalpha(a)
    w, h = round(art.width * k), round(art.height * k)
    out = Image.new("RGBA", (w, h))
    # the colour most of the covered pixels share: averaging would wash the hard edges out
    for y in range(h):
        for x in range(w):
            seen = {}
            for sy in range(int(y / k), max(int(y / k) + 1, math.ceil((y + 1) / k))):
                for sx in range(int(x / k), max(int(x / k) + 1, math.ceil((x + 1) / k))):
                    if sx < art.width and sy < art.height:
                        p = art.getpixel((sx, sy))
                        seen[p] = seen.get(p, 0) + 1
            solid = {p: n for p, n in seen.items() if p[3]}
            if sum(solid.values()) * 2 >= sum(seen.values()):
                out.putpixel((x, y), max(solid, key=lambda p: (solid[p], sum(p[:3]))))
    return out.crop((0, 0, w, out.getbbox()[3]))


def pose(name, art, n, frames):
    turn = 2 * math.pi * n / frames
    w, h = art.size
    out = Image.new("RGBA", (w + 6, h))
    for y in range(h):
        for x in range(w):
            p = art.getpixel((x, y))
            if not p[3]:
                continue
            up = (h - 1 - y) / h
            if name in ("blaze", "gloom"):
                # the higher the looser; the foot stays where it burns
                dx, dy = round(math.sin(y * .55 + x * .12 + turn) * 2.4 * up), 0
            elif name == "breath":
                dx, dy = 0, round(math.sin(x * .16 - turn) * 2.6 * x / w)
            else:
                dx = dy = 0
                at = math.atan2(h - y, x - w / 2)
                glow = max(0, math.cos(at * 1 - math.pi * n / (frames - 1))) ** 12
                p = tuple(round(c + (t - c) * glow * .75) for c, t in zip(p[:3], (255, 250, 214))) + (255,)
            if 0 <= y + dy < h:
                out.putpixel((x + 3 + dx, y + dy), p)
    return out


for name, (box, k, frames) in PIECES.items():
    art = small(box, k)
    strip = Image.new("RGBA", ((art.width + 6) * frames, art.height))
    for n in range(frames):
        strip.paste(pose(name, art, n, frames), (n * (art.width + 6), 0))
    strip.save(f"assets/camp/power-{name}.png", optimize=True)
    print(name, art.width + 6, art.height, frames)
