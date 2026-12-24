"""Stones and foam for the west end of the island: assets/camp/shore-rocks.png, six pixels to a world cell."""
import random
from PIL import Image

W, H = 72, 24
WATER = 22  # the row of the picture that lies on the waterline
random.seed(7)
art = Image.new("RGBA", (W, H))
px = art.load()

def stone(cx, rx, ry, sink=1):
	cy = WATER - ry + sink
	for y in range(max(0, cy - ry), min(H, cy + ry + 1)):
		for x in range(max(0, cx - rx), min(W, cx + rx + 1)):
			dx, dy = (x - cx) / (rx + .3), (y - cy) / (ry + .3)
			if dx * dx + dy * dy + random.random() * .18 > 1:
				continue
			light = -dx * .6 - dy
			tone = (138, 146, 160) if light > .55 else (101, 107, 124) if light > -.1 else (70, 73, 90)
			px[x, y] = tone + (255,)

# under the slope and a few out in the shallows, the biggest at the water's edge
for spec in [(8, 3, 2), (19, 5, 3), (27, 3, 2), (36, 5, 3), (45, 3, 2), (56, 4, 2), (65, 2, 1)]:
	stone(*spec)
# broken foam round their feet
for x in range(1, W - 3):
	if random.random() < .42:
		for k in range(random.randint(1, 3)):
			px[x + k, WATER - (random.random() < .2)] = (214, 238, 250, 235)
art.save("assets/camp/shore-rocks.png")
