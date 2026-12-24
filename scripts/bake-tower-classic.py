# The plain watchtower (assets/camp/tower-classic-1..6.png), drawn here in the stone of the keep: a round shaft lit from the upper left,
# coursed blocks with chips and moss, a parapet on corbels, warm windows; torches on the two outer merlons from level 4 (the middle is
# the archer's), a string course and a banner higher up. Canvas 102 x 144 and the heights per level are what SceneScale.ts measures.
# Run: python scripts/bake-tower-classic.py [preview.png]
import os, random, sys
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
W, H, CX = 102, 144, 50
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
STONE = [rgb(h) for h in ("14161c", "262c30", "3b4245", "545e5b", "6f7a6f", "8c9786", "a9b29c")]
MOSS = [rgb(h) for h in ("2c4426", "46682a", "6a8a34")]
WOOD = [rgb(h) for h in ("241418", "4a2c28", "6e4634", "8d5f3c")]
ROSE = [rgb(h) for h in ("391426", "6a2438", "8d3c46")]
GLOW = [rgb(h) for h in ("9a4a14", "e8922a", "ffc44a", "ffe884")]
GOLD = rgb("e3b341")
# how tall the stonework is, to the top of the merlons
TALL = {1: 72, 2: 88, 3: 100, 4: 112, 5: 112, 6: 112}

def light(x, half):
	"""The tone of a round wall at x: brightest a little left of the middle, falling away to both sides."""
	u = (x - CX) / half
	for edge, tone in ((-0.82, 3), (-0.55, 4), (-0.05, 5), (0.32, 4), (0.62, 3), (0.84, 2)):
		if u < edge:
			return tone
	return 1

def masonry(im, x0, x1, y0, y1, rnd, half=None, bow=0, course=6, shade=0):
	"""Blocks in courses; `bow` bends the joints down at the sides, which is what makes the shaft read as round."""
	half = half or (x1 - x0) / 2
	px = im.load()
	def sag(x):
		return round(bow * ((x - CX) / half) ** 2)
	for x in range(x0, x1 + 1):
		for y in range(y0, y1 + 1):
			px[x, y] = STONE[max(1, light(x, half) - shade)]
	row = 0
	for top in range(y0 - course, y1 + course, course):
		row += 1
		# joints crowd together towards the edges, as they do round a drum
		joints = [CX + round(half * u) for u in ((-0.92, -0.68, -0.34, 0.04, 0.42, 0.74, 0.94) if row % 2 else (-0.82, -0.52, -0.15, 0.23, 0.59, 0.86))]
		for x in range(x0, x1 + 1):
			y = top + sag(x)
			t = max(1, light(x, half) - shade)
			if y0 <= y <= y1:
				px[x, y] = STONE[max(0, t - 2)]
			if y0 <= y + 1 <= y1 and t >= 3 and x not in joints:
				px[x, y + 1] = STONE[min(6, t + 1)]
		for x in joints:
			if x0 < x < x1:
				for y in range(top + sag(x) + 1, top + sag(x) + course):
					if y0 <= y <= y1:
						px[x, y] = STONE[max(0, light(x, half) - shade - 2)]
		# a block here and there is darker, or has lost a corner
		for a, b in zip(joints, joints[1:]):
			r = rnd.random()
			if r < 0.16:
				for x in range(max(x0, a + 1), min(x1, b - 1) + 1):
					for y in range(top + sag(x) + 2, top + sag(x) + course):
						if y0 <= y <= y1:
							px[x, y] = STONE[max(1, light(x, half) - shade - 1)]
			elif r < 0.26:
				x, y = max(x0, min(x1 - 1, a + 1)), top + sag(a) + 1
				if y0 <= y < y1:
					px[x, y] = px[x + 1, y] = px[x, y + 1] = STONE[1]

def moss(im, x, y, w, rnd, hang=4):
	px = im.load()
	for i in range(w):
		u = x + i
		if not (0 <= u < W):
			continue
		for n in range(rnd.randrange(1, hang)):
			if 0 <= y + n < H and px[u, y + n][3]:
				px[u, y + n] = MOSS[2 if n == 0 and rnd.random() < 0.6 else 1 if n < 2 else 0]

def window(d, im, x, y, w, h):
	"""An arched window with a stone frame, lit from inside."""
	d.ellipse([x - 2, y - 2, x + w + 1, y + w + 1], fill=STONE[1])
	d.rectangle([x - 2, y + w // 2, x + w + 1, y + h + 1], fill=STONE[1])
	d.ellipse([x - 1, y - 1, x + w, y + w], fill=GLOW[0])
	d.rectangle([x - 1, y + w // 2, x + w, y + h], fill=GLOW[0])
	d.ellipse([x, y, x + w - 1, y + w - 1], fill=GLOW[2])
	d.rectangle([x, y + w // 2, x + w - 1, y + h - 1], fill=GLOW[2])
	d.rectangle([x + 1, y + 2, x + 1, y + h - 2], fill=GLOW[3])
	d.line([x + w // 2, y + 1, x + w // 2, y + h - 1], fill=WOOD[1])
	d.line([x, y + h // 2, x + w - 1, y + h // 2], fill=WOOD[1])
	d.line([x - 2, y + h + 1, x + w + 1, y + h + 1], fill=STONE[5])
	d.line([x - 1, y + h + 2, x + w + 1, y + h + 2], fill=STONE[1])

def door(d, y1):
	x0, x1 = CX - 8, CX + 8
	d.ellipse([x0 - 3, y1 - 25, x1 + 3, y1 - 6], fill=STONE[4])
	d.rectangle([x0 - 3, y1 - 16, x1 + 3, y1], fill=STONE[4])
	for a, b in ((x0 - 3, y1 - 8), (x0 - 2, y1 - 17), (x0 + 3, y1 - 23), (CX, y1 - 25)):  # the joints of the arch
		d.line([a, b, a + 3, b + (1 if a < CX else 3)], fill=STONE[1])
	for a, b in ((x1 + 3, y1 - 8), (x1 + 2, y1 - 17), (x1 - 3, y1 - 23)):
		d.line([a, b, a - 3, b + 1], fill=STONE[1])
	d.ellipse([x0, y1 - 22, x1, y1 - 7], fill=WOOD[0])
	d.rectangle([x0, y1 - 14, x1, y1], fill=WOOD[0])
	d.ellipse([x0 + 1, y1 - 21, x1 - 1, y1 - 7], fill=WOOD[1])
	d.rectangle([x0 + 1, y1 - 14, x1 - 1, y1], fill=WOOD[1])
	for x in range(x0 + 3, x1 - 1, 4):
		d.line([x, y1 - 18, x, y1], fill=WOOD[0])
		d.line([x - 1, y1 - 17, x - 1, y1], fill=WOOD[2])
	for y in (y1 - 14, y1 - 5):
		d.line([x0 + 1, y, x1 - 1, y], fill=STONE[1])
		d.line([x0 + 1, y + 1, x0 + 5, y + 1], fill=STONE[3])
	d.rectangle([CX + 3, y1 - 9, CX + 4, y1 - 8], fill=GOLD)

def outline(im):
	a = im.load()
	add = [(x, y) for y in range(H) for x in range(W) if not a[x, y][3] and any(0 <= u < W and 0 <= v < H and a[u, v][3] for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))]
	for x, y in add:
		a[x, y] = STONE[0]

def torch(d, x, top, tall):
	"""An iron basket on a short post with a flame that fits it; `top` is the merlon it stands on."""
	d.rectangle([x, top - 8, x + 1, top - 1], fill=WOOD[1])
	d.line([x, top - 8, x, top - 1], fill=WOOD[2])
	d.line([x - 2, top - 10, x + 3, top - 10], fill=STONE[0])
	d.line([x - 1, top - 9, x + 2, top - 9], fill=STONE[2])
	tip = top - tall
	d.polygon([(x - 2, top - 11), (x + 3, top - 11), (x + 3, top - 14), (x + 1, tip), (x + 1, top - 15), (x - 1, top - 17), (x - 2, top - 13)], fill=GLOW[1])
	d.polygon([(x - 1, top - 11), (x + 2, top - 11), (x + 1, top - 16), (x, top - 14)], fill=GLOW[2])
	d.rectangle([x, top - 12, x + 1, top - 11], fill=GLOW[3])

def tower(level):
	rnd = random.Random(7)  # one tower that grows: the same stones at every level
	im = Image.new("RGBA", (W, H))
	d = ImageDraw.Draw(im)
	ground = H - 1
	top = H - TALL[level] + 1
	deck = top + 8  # the parapet wall begins under the merlons
	corbel = deck + 13
	foot = ground - 11
	# the shaft, then the wider foot with its sloped course
	masonry(im, 23, 77, corbel, foot, rnd, half=28, bow=3)
	masonry(im, 20, 80, foot + 1, ground - 1, rnd, half=31, bow=2, course=5)
	for x in range(20, 81):
		im.putpixel((x, foot + 1), STONE[min(6, light(x, 31) + 1)])
		im.putpixel((x, foot), STONE[max(1, light(x, 31) - 1)])
	for x in (20, 21, 79, 80):
		im.putpixel((x, foot), (0, 0, 0, 0))
	# shadow cast by the lookout on the shaft
	for x in range(23, 78):
		for y in range(corbel, corbel + 9):
			t = light(x, 28) - (3 if y < corbel + 4 else 2 if y < corbel + 6 else 1)
			if y < corbel + 6 or (x + y) % 2:
				im.putpixel((x, y), STONE[max(0, t)])
	# corbels carrying the parapet
	for i, x in enumerate(range(21, 78, 8)):
		t = light(x + 2, 31)
		d.rectangle([x, deck + 8, x + 4, deck + 12], fill=STONE[max(1, t - 1)])
		d.rectangle([x + 1, deck + 13, x + 3, deck + 15], fill=STONE[max(1, t - 2)])
		d.line([x, deck + 8, x, deck + 12], fill=STONE[min(6, t)])
	masonry(im, 20, 80, deck, deck + 8, rnd, half=32, course=5)
	# merlons, with the gaps between them
	for x in (20, 33, 46, 58, 71):
		masonry(im, x, x + 9, top + 1, deck, rnd, half=32, course=5)
		for u in range(x, x + 10):
			t = light(u, 32)
			im.putpixel((u, top), STONE[min(6, t + 1)])
			im.putpixel((u, top + 1), STONE[min(6, t)])
	for x in range(20, 81):
		im.putpixel((x, deck), STONE[min(6, light(x, 32) + 1)])
		im.putpixel((x, deck + 8), STONE[max(0, light(x, 32) - 2)])
	door(d, ground - 1)
	# windows: more of them the taller it grows
	if level >= 4:
		window(d, im, 46, corbel + 13, 8, 13)
		window(d, im, 33, corbel + 37, 6, 9)
	elif level >= 2:
		window(d, im, 46, corbel + (9 if level == 2 else 13), 8, 12 if level == 3 else 10)
	else:
		for x in (34, 63):
			d.rectangle([x, corbel + 7, x + 2, corbel + 14], fill=STONE[0])
			d.line([x - 1, corbel + 15, x + 3, corbel + 15], fill=STONE[5])
	if level >= 5:  # a stone string course that follows the drum
		y = corbel + 31
		for x in range(21, 80):
			s = round(3 * ((x - CX) / 29) ** 2)
			t = light(x, 29)
			for n, tone in enumerate((min(6, t + 1), t, max(1, t - 1), max(0, t - 3), max(0, t - 3))):
				if n < 4 or (x % 2):
					im.putpixel((x, y + s + n), STONE[tone])
	if level == 6:  # the lord's cloth hangs beside the window, under the lookout
		x, y = 62, corbel + 3
		d.line([x - 2, y, x + 11, y], fill=WOOD[2])
		d.polygon([(x, y + 1), (x + 9, y + 1), (x + 9, y + 24), (x + 5, y + 20), (x, y + 24)], fill=ROSE[1])
		d.line([x + 1, y + 1, x + 1, y + 21], fill=ROSE[2])
		d.line([x + 8, y + 1, x + 8, y + 22], fill=ROSE[0])
		d.polygon([(x + 2, y + 8), (x + 3, y + 10), (x + 4, y + 6), (x + 5, y + 10), (x + 7, y + 8), (x + 6, y + 13), (x + 3, y + 13)], fill=GOLD)
	moss(im, 20, ground - 7, 13, rnd, 7)
	moss(im, 66, ground - 5, 11, rnd, 5)
	moss(im, 23, ground - 24, 5, rnd, 4)
	moss(im, 62, ground - 12, 7, rnd, 3)
	moss(im, 24, corbel + 15, 6, rnd, 6)
	moss(im, 20, deck + 8, 8, rnd, 4)
	moss(im, 73, deck + 9, 5, rnd, 3)
	for x, y in ((25, H - 2), (26, H - 2), (38, H - 2), (68, H - 2), (69, H - 2), (77, H - 2)):
		im.putpixel((x, y), MOSS[2])
	if level >= 4:
		for x in (22, 77):
			torch(d, x, top + 1, 25 if level == 6 else 20)
	outline(im)
	return im

if __name__ == "__main__":
	made = [tower(level) for level in range(1, 7)]
	for level, im in enumerate(made, 1):
		im.save(os.path.join(ROOT, "assets", "camp", f"tower-classic-{level}.png"))
		print(level, im.getbbox())
	if len(sys.argv) > 1:
		out = Image.new("RGBA", (W * 6, H), (90, 110, 100, 255))
		for i, im in enumerate(made):
			out.alpha_composite(im, (i * W, 0))
		out.resize((out.width * 3, out.height * 3), 0).save(sys.argv[1])
