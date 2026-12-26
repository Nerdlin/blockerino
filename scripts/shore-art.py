"""Stones and foam for the west end of the island: assets/camp/shore-rocks.png, `CELL` pixels to a world cell as in siege-engine/grid.ts."""
import random
from PIL import Image

CELL = 8
W, H = 12 * CELL, 4 * CELL
WATER = 29  # the row of the picture that lies on the waterline
random.seed(7)
art = Image.new("RGBA", (W, H))
px = art.load()
TONES = [(70, 73, 90), (101, 107, 124), (138, 146, 160), (172, 180, 190)]

def stone(cx, rx, ry, sink=1):
	cy = WATER - ry + sink
	for y in range(max(0, int(cy - ry)), min(H, int(cy + ry) + 1)):
		for x in range(max(0, int(cx - rx)), min(W, int(cx + rx) + 1)):
			dx, dy = (x - cx) / (rx + .3), (y - cy) / (ry + .3)
			if dx * dx + dy * dy + random.random() * .12 > 1:
				continue
			# facets: the light comes from the upper left
			light = -dx * .6 - dy
			px[x, y] = TONES[3 if light > .95 else 2 if light > .5 else 1 if light > -.15 else 0] + (255,)

# under the slope and a few out in the shallows, the biggest at the water's edge
for spec in [(11, 4, 3), (25, 7, 4), (36, 4, 2.6), (48, 7, 4), (60, 4, 2.6), (75, 5.4, 3), (87, 3, 1.6)]:
	stone(*spec)
# broken foam round their feet
for x in range(1, W - 4):
	if random.random() < .36:
		for k in range(random.randint(1, 4)):
			px[x + k, WATER - (random.random() < .2)] = (214, 238, 250, 235)
art.save("assets/camp/shore-rocks.png", optimize=True)
