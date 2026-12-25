"""The catapult with an arm that swings, cut from the drawn one (scripts/art/siege/siege-companions.png).

    python scripts/catapult_art.py

Writes assets/camp/catapult.png, seven frames side by side: loaded, empty, and the arm on its way up.
"""
import math
from PIL import Image, ImageDraw

art = Image.open("scripts/art/siege/siege-companions.png").convert("RGBA").crop((0, 0, 128, 69))
src = art.load()
A, B, AXLE = (18, 41), (125, 3), (72, 25)
LONG = math.hypot(B[0] - A[0], B[1] - A[1])
UX, UY = (B[0] - A[0]) / LONG, (B[1] - A[1]) / LONG
SHORTER = (34, -12)                       # the short end is brought nearer to the axle, or it would dig into the ground
W, UP, H = 136, 36, 105
ANGLES = (38, 38, 24, 4, -20, -44, -62)

arm, frame = Image.new("RGBA", (128, 69)), art.copy()
a, f = arm.load(), frame.load()
for y in range(69):
    for x in range(128):
        if not src[x, y][3]:
            continue
        off = (x - A[0]) * UY - (y - A[1]) * UX
        along = (x - A[0]) * UX + (y - A[1]) * UY
        if -2 <= along <= LONG + 3 and abs(off) <= (6.2 if along < 14 or along > LONG - 12 else 4.6):
            if not 65 <= x <= 75:
                f[x, y] = (0, 0, 0, 0)
            if along < 14:
                if 0 <= y + SHORTER[1]:
                    a[x + SHORTER[0], y + SHORTER[1]] = src[x, y]
            elif along > 47 and not (65 <= x <= 71 and abs(off) > 3.4):
                a[x, y] = src[x, y]
        elif x > 86 and 8 < y < 41 and off < -3:
            f[x, y] = (0, 0, 0, 0)          # the rope that held it
# the far post had the arm in front of it
for y in range(20, 40):
    for x in range(46, 55):
        if not f[x, y][3]:
            f[x, y] = src[x, 16 + y % 4] if src[x, 16 + y % 4][3] else (74, 42, 40, 255)
for x, y in [(x, y) for y in range(69) for x in range(128)]:
    if f[x, y][3] and y < 45 and sum(1 for i in (-1, 0, 1) for j in (-1, 0, 1) if 0 <= x + i < 128 and 0 <= y + j < 69 and f[x + i, y + j][3]) < 4:
        f[x, y] = (0, 0, 0, 0)

strip = Image.new("RGBA", (W * len(ANGLES), H))
for n, angle in enumerate(ANGLES):
    big = Image.new("RGBA", (300, 300))
    big.paste(arm, (150 - AXLE[0], 150 - AXLE[1]))
    if n == 0:
        # the stone lies in the cup at the long end
        d, (x, y) = ImageDraw.Draw(big), (150 - AXLE[0] + 116, 150 - AXLE[1] - 5)
        d.ellipse((x - 6, y - 5, x + 5, y + 6), fill=(38, 34, 46, 255))
        d.ellipse((x - 5, y - 4, x + 4, y + 5), fill=(112, 108, 124, 255))
        d.ellipse((x - 4, y - 3, x + 1, y + 1), fill=(164, 160, 172, 255))
    big = big.rotate(-angle, Image.NEAREST, center=(150, 150))
    cell = Image.new("RGBA", (W, H))
    cell.alpha_composite(big.crop((150 - AXLE[0], 150 - AXLE[1] - UP, 150 - AXLE[0] + W, 150 - AXLE[1] - UP + H)))
    cell.alpha_composite(frame, (0, UP))
    strip.paste(cell, (n * W, 0))
strip.save("assets/camp/catapult.png", optimize=True)
