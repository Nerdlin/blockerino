# The cobbled bank of the camp (assets/camp/bank.png): a grass lip over rows of brown stones, as the ground of Kingdom Two Crowns is,
# 128 px wide (it tiles), 18 px (3 scene cells) tall. Drawn in the camp's own palette.
import os, random
from PIL import Image

W, H = 128, 18
rnd = random.Random(7)
img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
px = img.load()
GRASS = [(54, 76, 44), (70, 96, 52), (88, 112, 60)]
STONE = [(96, 70, 52), (110, 80, 58), (124, 92, 66), (84, 60, 46)]
JOINT = (52, 36, 28)
for x in range(W):
    for y in range(2):
        px[x, y] = GRASS[rnd.randrange(3)] if (x + y + rnd.randrange(3)) % 4 else GRASS[0]
# rows of stones, each row offset from the one above
y = 2
row = 0
while y < H:
    h = rnd.choice([5, 6]) if y + 6 <= H else H - y
    x = -rnd.randrange(8) if row % 2 == 0 else -rnd.randrange(8) - 6
    while x < W + 8:
        w = rnd.choice([10, 12, 14, 16])
        base = STONE[rnd.randrange(len(STONE))]
        for xx in range(max(0, x), min(W, x + w)):
            for yy in range(y, min(H, y + h)):
                edge = xx == x or yy == y + h - 1
                shade = 18 if yy == y else 0
                c = JOINT if edge else tuple(min(255, v + shade + rnd.randrange(-6, 7)) for v in base)
                px[xx, yy] = c + (255,)
        x += w
    y += h
    row += 1
# the seam: the left and right edges match, so the tile repeats
for yy in range(H):
    px[W - 1, yy] = px[0, yy]
img.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "camp", "bank.png"))
print("bank", img.size)
