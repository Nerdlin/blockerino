"""Everything drawn for the cave under the eastern portal: assets/camp/cave-*.png.

Own pixels only. Each picture is made on the grid the renderer draws (six pixels to a world cell) and saved twice as
large, twelve to a cell like the neighbours. Outlines are dark violet, never black. Run again to rebuild:
  python scripts/cave-art.py
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "camp")

LINE = (20, 9, 34)
BODY = [(19, 10, 32), (30, 16, 49), (46, 26, 70), (72, 40, 98), (118, 68, 142), (170, 112, 178)]
PINK = [(92, 14, 70), (148, 22, 100), (208, 36, 128), (248, 74, 164), (255, 148, 206), (255, 226, 242)]
ROCK = [(15, 11, 26), (25, 19, 40), (37, 29, 56), (52, 41, 74), (71, 58, 96), (96, 80, 120)]
EYE = (255, 214, 236)


def blank(w, h):
	return Image.new("RGBA", (w, h))


def save(art, name):
	art.resize((art.width * 2, art.height * 2), Image.NEAREST).save(os.path.join(ROOT, name + ".png"))


def strip(frames):
	out = blank(sum(f.width for f in frames), frames[0].height)
	x = 0
	for f in frames:
		out.paste(f, (x, 0))
		x += f.width
	return out


def solid(art):
	return np.array(art)[..., 3] > 0


def outline(art, colour=LINE):
	"""A one pixel line round the shape, inside its own box."""
	m = solid(art)
	grown = m.copy()
	grown[1:] |= m[:-1]
	grown[:-1] |= m[1:]
	grown[:, 1:] |= m[:, :-1]
	grown[:, :-1] |= m[:, 1:]
	px = np.array(art)
	px[grown & ~m] = colour + (255,)
	return Image.fromarray(px)


def rim(art, colour, dx=0, dy=1, chance=1.0, seed=1):
	"""Light on the edge that faces (-dx, -dy): top edges by default."""
	m = solid(art)
	other = np.zeros_like(m)
	h, w = m.shape
	other[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
	edge = m & ~other
	if chance < 1:
		edge &= np.random.RandomState(seed).rand(h, w) < chance
	px = np.array(art)
	px[edge] = colour + (255,)
	return Image.fromarray(px)


def speckle(art, colour, share, seed, only=None):
	"""Grain: little two pixel flecks on the shape, or on one of its tones."""
	px = np.array(art)
	m = px[..., 3] == 255
	if only is not None:
		m &= np.all(px[..., :3] == only, axis=-1)
	rnd = np.random.RandomState(seed).rand(*m.shape) < share / 2
	rnd[:, 1:] |= rnd[:, :-1]
	px[m & rnd] = colour + (255,)
	return Image.fromarray(px)


def limb(d, points, widths, fill):
	"""A tapering bent limb: knobs at the joints, straight between them."""
	for (x0, y0), (x1, y1), w0, w1 in zip(points, points[1:], widths, widths[1:]):
		n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
		for i in range(n + 1):
			t = i / n
			x, y, r = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, (w0 + (w1 - w0) * t) / 2
			d.ellipse([round(x - r), round(y - r), round(x + r), round(y + r)], fill=fill)


# ---------------------------------------------------------------- the back of the hall

def column(d, rnd, x, w, top, base, tones):
	face, lit, shade, cap, joint = tones
	a, b = max(2, w // 4), max(2, w // 3)
	tilt = rnd.choice([-3, -2, 2, 3])
	d.polygon([(x, top + max(0, tilt)), (x + w, top + max(0, -tilt)), (x + w, base), (x, base)], fill=face)
	d.rectangle([x, top + max(0, tilt) + 1, x + a - 1, base], fill=lit)
	d.rectangle([x + w - b + 1, top + max(0, -tilt) + 1, x + w, base], fill=shade)
	# the broken top, a slanted facet that catches what light there is
	d.polygon([(x, top + max(0, tilt)), (x + w, top + max(0, -tilt)), (x + w - b, top + max(0, -tilt) + 4), (x + a, top + max(0, tilt) + 3)], fill=cap)
	y = top + rnd.randint(9, 26)
	while y < base - 4:
		d.line([(x, y), (x + a, y + 1), (x + w - b, y + 1), (x + w, y)], fill=joint)
		if rnd.random() < 0.4:
			d.line([(x + a, y + 2), (x + w - b, y + 2)], fill=cap)
		y += rnd.randint(14, 34)
	d.line([(x, top + max(0, tilt)), (x, base)], fill=joint)


def far_plate():
	W, H = 640, 200
	rnd = random.Random(11)
	art = blank(W, H)
	d = ImageDraw.Draw(art)
	faint = [(24, 17, 40), (31, 23, 50), (18, 13, 32), (38, 29, 60), (13, 9, 24)]
	near = [(34, 25, 55), (46, 34, 70), (25, 18, 42), (58, 44, 86), (16, 11, 29)]
	# a low unbroken row of far stubs, then groups that stand proud of it
	x = -4
	while x < W:
		w = rnd.randint(7, 11)
		column(d, rnd, x, w, H - rnd.randint(22, 52), H, faint)
		x += w + 1
	for centre, tall, spread in [(56, 150, 40), (186, 96, 30), (300, 184, 46), (438, 118, 36), (552, 166, 42)]:
		x = centre - spread
		while x < centre + spread:
			w = rnd.randint(8, 13)
			k = 1 - abs(x + w / 2 - centre) / (spread * 1.25)
			top = H - int(tall * (0.35 + 0.65 * k) * rnd.uniform(0.82, 1.08))
			for wrap in (-W, 0, W):
				column(d, random.Random(int(x) * 7 + centre), int(x) + wrap, w, max(2, top), H, near if k > 0.25 else faint)
			x += w + rnd.choice([1, 1, 2])
	art = speckle(art, (42, 31, 64), 0.035, 3)
	art = speckle(art, (17, 12, 30), 0.05, 4)
	save(art, "cave-back-far")


def node(d, rnd, x, y, r):
	"""A small violet flower that glows in the wall."""
	d.ellipse([x - r - 2, y - r - 2, x + r + 2, y + r + 2], fill=(38, 17, 62, 255))
	for i in range(5):
		a = i * 1.2566 + rnd.random() * 0.5
		cx, cy = x + math.cos(a) * r, y + math.sin(a) * r
		d.rectangle([int(cx) - 1, int(cy) - 1, int(cx), int(cy)], fill=(118, 52, 178, 255))
		d.point([(int(cx), int(cy) - 1)], fill=(176, 100, 234, 255))
	d.rectangle([x - 1, y - 1, x, y], fill=(206, 146, 250, 255))


def mid_plate():
	"""Rock that grows out of the floor and hangs from the vault, eaten into honeycomb in patches."""
	W, H = 720, 200
	rnd = random.Random(23)
	art = blank(W, H)
	nodes = []
	# outline of each mass as (x, y) corners, and where its honeycomb is: (x, y, rows)
	masses = [
		([(0, 200), (10, 168), (30, 160), (38, 118), (24, 96), (40, 74), (78, 68), (104, 86), (112, 112), (90, 132), (96, 160), (130, 172), (150, 200)], [(68, 98, 4), (64, 170, 2)]),
		([(186, 0), (306, 0), (296, 24), (280, 36), (284, 64), (262, 82), (240, 74), (232, 48), (210, 36), (206, 14)], [(256, 44, 3)]),
		([(330, 200), (346, 176), (372, 170), (368, 140), (386, 112), (420, 104), (444, 116), (452, 142), (438, 160), (470, 166), (494, 188), (504, 200)], [(412, 138, 4), (462, 186, 2)]),
		([(548, 0), (640, 0), (634, 30), (610, 44), (616, 92), (600, 104), (586, 90), (590, 50), (562, 34)], [(604, 22, 2)]),
		([(590, 200), (612, 174), (640, 166), (650, 132), (674, 122), (700, 138), (694, 168), (720, 184), (736, 200)], [(672, 152, 3)]),
	]
	ys, xs = np.mgrid[0:H, 0:W]
	for n, (corners, combs) in enumerate(masses):
		# ragged: every edge broken into short crooked pieces
		pts = []
		for (x0, y0), (x1, y1) in zip(corners, corners[1:] + corners[:1]):
			steps = max(1, int(math.hypot(x1 - x0, y1 - y0) / 9))
			for i in range(steps):
				j = 0 if i == 0 else 4
				pts.append((x0 + (x1 - x0) * i / steps + rnd.randint(-j, j), y0 + (y1 - y0) * i / steps + rnd.randint(-j, j)))
		for wrap in (-W, 0, W):
			layer = blank(W, H)
			d = ImageDraw.Draw(layer)
			d.polygon([(x + wrap, y) for x, y in pts], fill=(29, 20, 43, 255))
			if not solid(layer).any():
				continue
			px = np.array(layer)
			# streaks running down the stone, darker towards its foot
			streak = hsh((xs - wrap) // 3 + n * 7, (ys + (xs - wrap) // 3 * 5) // 17)
			m = px[..., 3] > 0
			px[m & (streak < 0.2)] = (23, 16, 35, 255)
			px[m & (streak > 0.86)] = (36, 25, 52, 255)
			layer = Image.fromarray(px)
			d = ImageDraw.Draw(layer)
			for k, (hx, hy, rows) in enumerate(combs):
				cells = random.Random(n * 10 + k)
				for row in range(rows):
					for col in range(rows + 1):
						if cells.random() < 0.18:
							continue
						x = hx + wrap + (col - rows / 2) * 11 + (row % 2) * 5.5 + cells.randint(-1, 1)
						y = hy + (row - rows / 2) * 10 + cells.randint(-1, 1)
						r = cells.choice([3, 4, 4, 5])
						d.ellipse([x - r, y - r, x + r, y + r], fill=(47, 33, 67, 255))
						d.ellipse([x - r, y - r - 1, x + r, y + r - 2], fill=(20, 13, 31, 255))
						d.ellipse([x - r + 2, y - r + 1, x + r - 1, y + r - 3], fill=(10, 6, 18, 255))
						# a flower in two or three of the holes of a patch
						if wrap == 0 and (row * 3 + col + n) % 6 == 2:
							nodes.append((x, y - 1, 4 if (row + col) % 3 == 0 else 3))
			layer = rim(layer, (56, 40, 79), chance=0.85, seed=n)
			layer = rim(layer, (44, 30, 63), dx=1, dy=0, chance=0.7, seed=n + 9)
			art.alpha_composite(outline(layer, (10, 6, 19)))
	d = ImageDraw.Draw(art)
	for x, y, r in nodes:
		node(d, rnd, int(x) % W, int(y), r)
	save(art, "cave-back-mid")


def near_plate():
	"""Low broken column stumps along the back of the ledge."""
	W, H = 512, 64
	rnd = random.Random(31)
	art = blank(W, H)
	d = ImageDraw.Draw(art)
	tones = [(19, 13, 33), (30, 21, 48), (13, 9, 24), (45, 31, 66), (9, 6, 18)]
	for start, count, tall in [(14, 5, 40), (96, 3, 24), (170, 6, 56), (268, 2, 18), (322, 4, 34), (420, 7, 48)]:
		x = start
		for i in range(count):
			w = rnd.randint(7, 12)
			top = H - int(tall * rnd.uniform(0.4, 1.0))
			column(d, rnd, x, w, top, H, tones)
			x += w + 1
		# fallen pieces at the foot
		for _ in range(count):
			bx, bw, bh = start + rnd.randint(-10, count * 11), rnd.randint(4, 12), rnd.randint(3, 7)
			d.polygon([(bx, H), (bx + 2, H - bh), (bx + bw - 2, H - bh + 1), (bx + bw, H)], fill=tones[1])
			d.line([(bx + 2, H - bh), (bx + bw - 2, H - bh + 1)], fill=tones[3])
	art = outline(art, (8, 5, 16))
	save(art, "cave-back-near")


def ledge():
	"""The ledge they walk on: rows 0..11 stand above the ground line, the rest hang down to the water."""
	W, H, G = 384, 28, 12
	rnd = random.Random(41)
	art = blank(W, H)
	d = ImageDraw.Draw(art)
	# the shadow under the lip, then the stones of the lip
	d.rectangle([0, G, W, G + 12], fill=(12, 7, 22, 255))
	x = 0
	while x < W:
		w = rnd.randint(8, 17)
		h = rnd.randint(5, 9)
		d.polygon([(x, G), (x + w, G), (x + w - 1, G + h - 2), (x + w - 3, G + h), (x + 2, G + h), (x, G + h - 3)], fill=ROCK[2] + (255,))
		d.line([(x + 1, G), (x + w - 1, G)], fill=(126, 70, 122, 255))
		d.line([(x + 1, G + 1), (x + w - 2, G + 1)], fill=ROCK[4] + (255,))
		d.line([(x + w - 1, G + 1), (x + w - 1, G + h - 2)], fill=ROCK[0] + (255,))
		d.line([(x + 2, G + h), (x + w - 3, G + h)], fill=ROCK[0] + (255,))
		if rnd.random() < 0.5:
			cx = x + rnd.randint(3, max(3, w - 3))
			d.line([(cx, G + 2), (cx + rnd.choice([-1, 1]), G + h - 2)], fill=ROCK[1] + (255,))
		x += w + rnd.choice([0, 1])
	# roots and feelers that arch out of the face and dip into the water
	for cx, span, sag in [(30, 22, 9), (88, 14, 7), (146, 30, 10), (214, 18, 8), (262, 12, 6), (322, 28, 10), (366, 12, 7)]:
		pts = [(cx - span / 2 + span * i / 8, G + 7 + sag * math.sin(math.pi * i / 8)) for i in range(9)]
		limb(d, pts, [4.5 - 2 * abs(i - 2) / 6 for i in range(9)], BODY[1] + (255,))
		for x0, y0 in pts[1:-1:2]:
			d.point([(int(x0), int(y0) - 2)], fill=BODY[4] + (255,))
			d.point([(int(x0), int(y0))], fill=PINK[2] + (255,))
	# pink growths along the edge
	x = 6
	while x < W - 6:
		if rnd.random() < 0.72:
			for _ in range(rnd.randint(2, 5)):
				bx = x + rnd.randint(-4, 4)
				h = rnd.randint(2, 8)
				lean = rnd.randint(-2, 2)
				d.line([(bx, G), (bx + lean, G - h)], fill=PINK[rnd.choice([0, 1, 1])] + (255,))
				d.point([(bx + lean, G - h - 1)], fill=PINK[rnd.choice([2, 3, 3, 4])] + (255,))
			d.line([(x - 3, G - 1), (x + 3, G - 1)], fill=PINK[0] + (255,))
		x += rnd.randint(11, 27)
	save(art, "cave-ledge")


def bezier(a, b, c, d, n=12):
	out = []
	for i in range(n + 1):
		t = i / n
		u = 1 - t
		out.append(tuple(u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k] for k in (0, 1)))
	return out


# ---------------------------------------------------------------- the incubator

IW, IH = 128, 104


def incubator(bob=0, spread=0.0, drop=0.0, husk=False):
	"""Eight legs arching over a hanging core. `spread` opens the claws, `drop` 0..1 slumps it to the floor."""
	art = blank(IW, IH)
	cx, floor = 64, IH - 2
	alive = not husk and drop < 0.3
	body_y = 34 + bob + int(drop * 52) - int(spread * 3)

	def leg(side, hip, knee, foot, width, tone, barb):
		"""A thick thigh up to a high knee, then a long shin that bows out and hooks in to the floor."""
		layer = blank(IW, IH)
		d = ImageDraw.Draw(layer)
		kx = cx + side * (knee[0] + drop * 9)
		ky = min(floor - 5, body_y + knee[1] + drop * (floor - 6 - body_y - knee[1]))
		sx, sy = cx + side * hip[0], body_y + hip[1]
		fx = cx + side * (foot + drop * 7)
		belly = (sx + (kx - sx) * 0.55, (sy + ky) / 2 - 5 * (1 - drop))
		limb(d, [(sx, sy), belly, (kx, ky)], [width, width * 1.15, width * 0.8], tone + (255,))
		bow = 1 - drop * 0.8
		shin = bezier((kx, ky), (kx + side * 13 * bow, ky + (floor - ky) * 0.28), (fx + side * 9 * bow, ky + (floor - ky) * 0.74), (fx - side * 2, floor - 1))
		limb(d, shin, [width * 0.78 - (width * 0.78 - 1.2) * (i / 12) ** 1.4 for i in range(13)], tone + (255,))
		d.ellipse([kx - width * 0.55, ky - width * 0.55, kx + width * 0.55, ky + width * 0.55], fill=tone + (255,))
		if barb:
			d.polygon([(kx - 2, ky - 2), (kx + side * 6, ky - 9 * (1 - drop)), (kx + side * 3, ky + 1)], fill=tone + (255,))
			mx, my = shin[5]
			d.polygon([(mx, my - 3), (mx + side * 6, my - 1), (mx, my + 2)], fill=tone + (255,))
		return layer

	def put(layer, light, top, side=0):
		if side and not husk and drop < 0.5:
			layer = rim(layer, (132, 30, 112), dx=side, dy=0)
		layer = rim(layer, light)
		layer = rim(layer, top, dy=2, chance=0.35, seed=int(light[0]))
		art.alpha_composite(outline(layer))

	# the four legs behind, then the body, then the four in front
	for side in (-1, 1):
		put(leg(side, (12, 0), (26, -28), 20, 5, BODY[0], False), BODY[2], BODY[1], side)
		put(leg(side, (18, 4), (46, -20), 43, 6, BODY[0], True), BODY[2], BODY[1], side)

	squash = 1 - 0.55 * drop
	layer = blank(IW, IH)
	d = ImageDraw.Draw(layer)

	def dome(w, top, bottom, colour):
		d.pieslice([cx - w, body_y - int(top * squash), cx + w, body_y + int(top * squash)], 180, 360, fill=colour)
		d.ellipse([cx - w, body_y - int(bottom * squash), cx + w, body_y + int(bottom * squash)], fill=colour)

	# the cap: ribbed, wide, with horns at its brow
	dome(27, 27, 9, BODY[1] + (255,))
	for i, x in enumerate((-21, -11, 0, 11, 21)):
		h = int((13, 18, 24, 18, 13)[i] * squash)
		d.polygon([(cx + x - 4, body_y - h + 7), (cx + x + (x // 7), body_y - h - int(7 * squash)), (cx + x + 4, body_y - h + 7)], fill=BODY[1] + (255,))
	for x in (-18, -9, 9, 18):
		d.arc([cx + x - 9, body_y - int(24 * squash), cx + x + 9, body_y + int(14 * squash)], 190 if x < 0 else 290, 250 if x < 0 else 350, fill=BODY[3] + (255,))
	d.arc([cx - 26, body_y - int(12 * squash), cx + 26, body_y + int(12 * squash)], 20, 160, fill=BODY[0] + (255,), width=2)
	layer = speckle(layer, BODY[2], 0.09, 8)
	layer = speckle(layer, BODY[0], 0.10, 9)
	put(layer, BODY[4], BODY[3])

	# the hollow the core hangs in
	layer = blank(IW, IH)
	d = ImageDraw.Draw(layer)
	sag = int(30 * squash)
	d.ellipse([cx - 16, body_y + 2, cx + 16, body_y + sag + 4], fill=(16, 8, 28, 255))
	put(layer, BODY[2], BODY[1])
	# the claws round it: they stand apart when it is giving birth
	for side in (-1, 1):
		for inner, length in ((0, 1.0), (1, 0.72)):
			layer = blank(IW, IH)
			d = ImageDraw.Draw(layer)
			out = spread * (10 - inner * 4) + drop * 7
			root = (cx + side * (21 - inner * 8), body_y + 3)
			mid = (cx + side * (22 - inner * 8 + out), body_y + sag * 0.62 * length - spread * 3)
			tip = (cx + side * (8 - inner * 3 + out * 1.7), body_y + sag * length + 6 - spread * 8)
			limb(d, [root, mid, tip], [8 - inner * 2, 6 - inner, 1.2], BODY[2 - inner] + (255,))
			put(layer, BODY[4 - inner], BODY[3], side)

	for side in (-1, 1):
		put(leg(side, (19, -4), (37, -30), 33, 7, BODY[2], True), BODY[4], BODY[3], side)
		put(leg(side, (23, 6), (52, -6), 55, 7, BODY[2], False), BODY[4], BODY[3], side)

	d = ImageDraw.Draw(art)
	ey = body_y - int(7 * squash)
	for x, y in ((-10, 0), (0, -5), (10, 0), (-5, -12), (5, -12)):
		if alive:
			d.rectangle([cx + x - 1, ey + y - 1, cx + x + 1, ey + y + 1], fill=BODY[0] + (255,))
			d.rectangle([cx + x, ey + y, cx + x, ey + y], fill=EYE + (255,))
			d.point([(cx + x - 1, ey + y)], fill=PINK[3] + (255,))
		elif not husk:
			d.point([(cx + x, ey + y)], fill=BODY[0] + (255,))
	return art


def husk():
	"""What lies there afterwards: flat, dark, cracked, without a glow."""
	art = blank(IW, IH)
	rnd = random.Random(5)
	floor = IH - 2
	dull = [(14, 9, 24), (26, 18, 40), (38, 27, 56), (54, 40, 74)]

	def put(layer):
		art.alpha_composite(outline(rim(layer, dull[3], chance=0.85, seed=3), (10, 6, 19)))

	for side in (-1, 1):
		for reach, rise in ((60, 6), (44, 20), (30, 3)):
			layer = blank(IW, IH)
			d = ImageDraw.Draw(layer)
			pts = [(64 + side * 14, floor - 14), (64 + side * (reach * 0.62), floor - 8 - rise), (64 + side * reach, floor - 2), (64 + side * (reach + 3), floor - 1)]
			limb(d, pts, [7, 5, 3, 1.5], dull[1] + (255,))
			put(layer)
	layer = blank(IW, IH)
	d = ImageDraw.Draw(layer)
	d.polygon([(30, floor), (34, floor - 9), (44, floor - 13), (50, floor - 21), (58, floor - 16), (66, floor - 24), (74, floor - 15), (86, floor - 17), (94, floor - 8), (100, floor)], fill=dull[2] + (255,))
	d.polygon([(46, floor), (52, floor - 9), (64, floor - 12), (80, floor - 8), (86, floor)], fill=dull[1] + (255,))
	layer = speckle(layer, dull[1], 0.14, 12)
	d = ImageDraw.Draw(layer)
	for x in (44, 58, 72, 84):
		y = floor - 15
		for _ in range(4):
			nx, ny = x + rnd.randint(-4, 4), y + rnd.randint(2, 5)
			d.line([(x, y), (nx, ny)], fill=dull[0] + (255,))
			x, y = nx, ny
	put(layer)
	return art


def incubators():
	idle = [incubator(bob=b) for b in (0, 1, 2, 1)]
	opening = [incubator(bob=0, spread=s) for s in (0.5, 1.0)]
	breaking = [incubator(spread=1 - k, drop=k) for k in (0.14, 0.34, 0.62, 0.9)]
	save(strip(idle + opening + breaking + [husk()]), "cave-incubator")


def orb(size, rx, ry, pulse, seed, veins=7, deep=False):
	"""A wet glowing sac: dark at the rim, white-hot a little up and to the left of the middle."""
	w, h = size
	rnd = random.Random(seed)
	cx, cy = (w - 1) / 2, (h - 1) / 2
	grow = (0.92, 0.97, 1.0, 0.97)[pulse]
	ys, xs = np.mgrid[0:h, 0:w]
	d = np.sqrt(((xs - cx) / (rx * grow)) ** 2 + ((ys - cy) / (ry * grow)) ** 2)
	hot = np.sqrt(((xs - cx + rx * 0.2) / (rx * grow)) ** 2 + ((ys - cy + ry * 0.22) / (ry * grow)) ** 2)
	hot = hot + (1, 0.3, -0.5, 0.3)[pulse] * 0.06
	px = np.zeros((h, w, 4), np.uint8)
	tone = np.full((h, w), 1)
	tone[d < 0.86] = 2
	tone[hot < 0.62] = 3
	tone[hot < 0.36] = 4
	tone[hot < 0.14] = 5
	for i, c in enumerate(PINK):
		# a deep one is a shade heavier all through: it is large and would glare otherwise
		px[(tone == i) & (d < 1)] = PINK[max(0, i - 1) if deep else i] + (255,)
	art = Image.fromarray(px)
	draw = ImageDraw.Draw(art)
	for i in range(veins):
		a = i / veins * math.tau + rnd.random()
		x, y = cx + math.cos(a) * rx * 0.95 * grow, cy + math.sin(a) * ry * 0.95 * grow
		mx, my = cx + math.cos(a + 0.35) * rx * 0.6, cy + math.sin(a + 0.35) * ry * 0.6
		draw.line([(x, y), (mx, my), (cx + math.cos(a) * rx * 0.3, cy + math.sin(a) * ry * 0.3)], fill=PINK[1] + (255,))
	return outline(art, PINK[0])


def cores():
	save(strip([orb((30, 30), 12, 13, p, 3) for p in range(4)]), "cave-core")


def curtain():
	"""The light that pours from an open core down to the floor."""
	W, H = 40, 56
	bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16
	frames = []
	for f in range(4):
		rnd = np.random.RandomState(17)
		ys, xs = np.mgrid[0:H, 0:W]
		half = 8 + 11 * (ys / H)
		k = 1 - np.abs(xs - W / 2 + 0.5) / half
		streak = rnd.rand(W)[xs] * 0.5 + 0.5 * (((ys - f * 7 + rnd.rand(W)[xs] * 56) % 28) / 28)
		v = np.clip(k * 1.3, 0, 1) * streak * (1 - 0.35 * ys / H)
		level = np.floor(v * 3 + bayer[ys % 4, xs % 4])
		px = np.zeros((H, W, 4), np.uint8)
		px[level >= 1] = PINK[2] + (70,)
		px[level >= 2] = PINK[3] + (130,)
		px[level >= 3] = PINK[4] + (190,)
		px[k <= 0] = 0
		frames.append(Image.fromarray(px))
	save(strip(frames), "cave-curtain")


# ---------------------------------------------------------------- the Overmind

DW, DH = 180, 74


def claw(art, side, x, height, lean, width, tone, light):
	"""A curved plate like a claw, rising from the floor and hooking in over the dome."""
	layer = blank(DW, DH)
	d = ImageDraw.Draw(layer)
	cx = DW / 2
	base = (cx + side * x, DH - 2)
	mid = (cx + side * (x + 7), DH - 2 - height * 0.62)
	top = (cx + side * (x - 2), DH - 2 - height)
	tip = (cx + side * (x - lean), DH - 2 - height + 7)
	limb(d, [base, mid, top, tip], [width, width * 0.72, width * 0.45, 1], tone + (255,))
	layer = rim(layer, light)
	layer = rim(layer, light, dx=-side, dy=0, chance=0.6, seed=x)
	d = ImageDraw.Draw(layer)
	for t in (0.3, 0.6):
		px, py = base[0] + (mid[0] - base[0]) * t * 1.6, base[1] + (mid[1] - base[1]) * t * 1.6
		d.line([(px - width * 0.3, py), (px + width * 0.3, py - 2)], fill=ROCK[1] + (255,))
	art.alpha_composite(outline(layer))


def dome(pulse=0, crack=0):
	art = blank(DW, DH)
	cx, floor = DW / 2, DH - 2
	for side in (-1, 1):
		claw(art, side, 76, 50, 16, 9, BODY[0], BODY[3])
	ys, xs = np.mgrid[0:DH, 0:DW]
	nx, ny = (xs - cx) / 74, (floor - ys) / 58
	d = np.sqrt(nx ** 2 + ny ** 2)
	lobes = 0.035 * np.sin(np.arctan2(ny, nx) * 11) + 0.02 * np.sin(np.arctan2(ny, nx) * 23 + 1)
	inside = (d < 1 + lobes) & (ys <= floor)
	light = (0.55 - nx * 0.45 + ny * 0.75) * (1 - 0.35 * d)
	bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16
	tone = np.clip(np.floor(light * 3.6 + bayer[ys % 4, xs % 4] * 0.6), 0, 3).astype(int)
	px = np.zeros((DH, DW, 4), np.uint8)
	for i in range(4):
		px[inside & (tone == i)] = (BODY[0], BODY[1], (38, 21, 60), BODY[2])[i] + (255,)
	# lit along the brow
	px[inside & (d > 0.95 + lobes) & (nx < 0.45)] = BODY[4] + (255,)
	layer = Image.fromarray(px)
	layer = speckle(layer, BODY[1], 0.07, 2, only=(38, 21, 60))
	layer = speckle(layer, BODY[0], 0.09, 3, only=BODY[1])
	draw = ImageDraw.Draw(layer)
	# the folds: crooked ridges running down the flanks, and warts between them
	rnd = random.Random(19)
	for k in (-0.82, -0.56, -0.2, 0.34, 0.68):
		x, y = cx + k * 26, floor - 52
		pts = [(x, y)]
		for i in range(1, 8):
			t = i / 7
			pts.append((cx + k * (26 + 46 * math.sin(t * 1.45)) + rnd.randint(-3, 3), floor - 52 + 52 * t ** 1.3 + rnd.randint(-1, 1)))
		draw.line(pts, fill=BODY[0] + (255,), width=2)
		draw.line([(x - 2, y) for x, y in pts[1:-1]], fill=BODY[2] + (255,))
	for _ in range(46):
		x, y = cx + rnd.uniform(-68, 68), floor - rnd.uniform(3, 46)
		r = rnd.choice([1, 2, 2, 3])
		draw.ellipse([x - r, y - r, x + r, y + r], fill=BODY[1] + (255,))
		draw.arc([x - r, y - r, x + r, y + r], 180, 300, fill=BODY[2 if x > cx + 20 else 3] + (255,))
	# veins of light from the node down to the floor
	vein = [PINK[1], PINK[2], PINK[3], PINK[2]]
	rnd = random.Random(9)
	for n, (dx, dy) in enumerate([(-56, 30), (-40, 52), (-14, 46), (16, 44), (42, 52), (58, 28)]):
		x, y = cx + (dx / 5), floor - 52
		pts = [(x, y)]
		for i in range(1, 8):
			t = i / 7
			pts.append((cx + dx * (t ** 0.8) + rnd.randint(-3, 3), floor - 52 + dy * t + rnd.randint(-2, 2)))
		colour = vein[(pulse + n) % 4]
		draw.line(pts, fill=colour + (255,))
		for x, y in pts[2::2]:
			draw.line([(x, y), (x + rnd.choice([-6, 6]), y + rnd.randint(2, 7))], fill=PINK[0] + (255,))
		bead = pts[1 + (pulse * 2 + n) % 6]
		draw.rectangle([bead[0] - 1, bead[1], bead[0], bead[1] + 1], fill=PINK[4] + (255,))
	# cracks that burn while the fuse does
	if crack:
		rnd = random.Random(4)
		for x0, y0 in [(cx, floor - 2), (cx - 34, floor - 14), (cx + 32, floor - 10), (cx - 8, floor - 40), (cx + 50, floor - 24), (cx - 56, floor - 20)][:2 * crack]:
			for way in (-1, 1):
				x, y = x0, y0
				for _ in range(3 + crack * 2):
					nx_, ny_ = x + rnd.randint(1, 6) * way, y - rnd.randint(-2, 6)
					draw.line([(x + 1, y), (nx_ + 1, ny_)], fill=(214, 74, 40, 255))
					draw.line([(x, y), (nx_, ny_)], fill=(255, 208, 120, 255) if crack < 3 else (255, 244, 214, 255))
					x, y = nx_, ny_
	alpha = np.array(layer)[..., 3]
	px = np.array(layer)
	px[~inside] = 0
	px[..., 3][inside] = alpha[inside]
	art.alpha_composite(outline(Image.fromarray(px)))
	# petals of flesh cup the node from below, then the plates in front
	for side in (-1, 1):
		for x, h, lean, w, tone in ((22, 68, -5, 7, 1), (27, 61, -8, 6, 2), (13, 55, 3, 5, 2)):
			layer = blank(DW, DH)
			draw = ImageDraw.Draw(layer)
			limb(draw, bezier((cx + side * (x - 8), floor - 46), (cx + side * (x + 3), floor - 48), (cx + side * (x + 8), floor - h + 7), (cx + side * (x + lean), floor - h)), [w - (w - 1) * (i / 12) ** 1.5 for i in range(13)], BODY[tone] + (255,))
			art.alpha_composite(outline(rim(layer, BODY[4])))
	for side in (-1, 1):
		claw(art, side, 66, 38, 15, 11, ROCK[2], BODY[4])
		claw(art, side, 50, 22, 12, 8, ROCK[1], BODY[3])
		claw(art, side, 84, 24, 8, 7, ROCK[2], BODY[4])
	return art


def domes():
	save(strip([dome(p) for p in range(4)] + [dome(0, c) for c in (1, 2, 3)]), "cave-dome")
	save(strip([orb((46, 24), 18, 9, p, 6, veins=9, deep=True) for p in range(4)]), "cave-node")


# ---------------------------------------------------------------- the sea

def boulder(art, x, y, w, h, seed, tone=2):
	rnd = random.Random(seed)
	layer = blank(art.width, art.height)
	d = ImageDraw.Draw(layer)
	pts = [(x + w / 2 + math.cos(i / 9 * math.tau) * w / 2 * rnd.uniform(0.8, 1.1), y + h / 2 + math.sin(i / 9 * math.tau) * h / 2 * rnd.uniform(0.8, 1.1)) for i in range(9)]
	d.polygon(pts, fill=ROCK[tone] + (255,))
	d.polygon([pts[4], pts[5], pts[6], pts[7], (x + w / 2, y + h / 2)], fill=ROCK[tone + 1] + (255,))
	d.polygon([pts[0], pts[1], pts[2], (x + w / 2, y + h / 2)], fill=ROCK[tone - 1] + (255,))
	layer = rim(layer, ROCK[min(5, tone + 3)])
	layer = rim(layer, (110, 34, 92), dx=1 if x > art.width / 2 else -1, dy=0, chance=0.8, seed=seed)
	art.alpha_composite(outline(layer))


def sea():
	W, H = 108, 46
	frames = []
	for f in range(6):
		art = blank(W, H)
		floor = H - 1
		# the heap behind the mouth
		for i, (x, y, w, h) in enumerate([(2, 22, 30, 26), (18, 6, 30, 30), (40, 0, 34, 28), (68, 7, 28, 30), (80, 20, 28, 28)]):
			boulder(art, x, y, w, h, 20 + i, 1)
		d = ImageDraw.Draw(art)
		# the throat
		d.pieslice([18, 12, 90, 66], 180, 360, fill=LINE + (255,))
		d.pieslice([22, 16, 86, 64], 180, 360, fill=(36, 6, 34, 255))
		# hanging teeth of stone
		for x, n in [(30, 7), (40, 11), (52, 6), (64, 12), (76, 8)]:
			top = 41 - 28 * math.sqrt(max(0, 1 - ((x - 54) / 34) ** 2))
			d.polygon([(x - 3, top), (x, top + n), (x + 3, top)], fill=ROCK[2] + (255,))
			d.line([(x - 2, top), (x, top + n - 1)], fill=ROCK[4] + (255,))
		# the ooze: a slow swell of pink that spills over the sill
		surface = [(x, 33 + 2.2 * math.sin(x * 0.21 + f * math.tau / 6) + 1.2 * math.sin(x * 0.47 - f * math.tau / 3)) for x in range(22, 87, 4)]
		d.polygon(surface + [(92, floor), (16, floor)], fill=PINK[1] + (255,))
		d.line([(x, y + 1) for x, y in surface], fill=PINK[3] + (255,))
		d.line(surface, fill=PINK[4] + (255,))
		d.polygon([(30, 39), (50, 37), (72, 40), (60, 43), (38, 43)], fill=PINK[2] + (255,))
		rnd = random.Random(8)
		for b in range(9):
			x, size, start = rnd.randint(26, 80), rnd.choice([2, 3, 3, 5]), rnd.randint(0, 5)
			age = (f + start) % 6
			y = 35 - (0, 1, 2, 4, 6, 6)[age] + rnd.randint(-1, 2)
			if age < 4:
				r = size * (0.4 + 0.2 * age)
				d.ellipse([x - r, y - r, x + r, y + r], fill=PINK[2] + (255,), outline=PINK[4] + (255,))
				d.point([(int(x - r * 0.35), int(y - r * 0.35))], fill=PINK[5] + (255,))
			else:
				for dx, dy in ((-size, 0), (size, -1), (0, -size)):
					d.point([(x + dx, y + dy - (age - 4))], fill=PINK[4] + (255,))
		# boulders in front, with the ooze running between them
		for i, (x, y, w, h) in enumerate([(0, 33, 22, 16), (12, 39, 14, 9), (86, 31, 22, 18), (80, 39, 14, 9)]):
			boulder(art, x, y, w, h, 40 + i)
		d = ImageDraw.Draw(art)
		for x, y, n in [(24, 40, 4), (62, 42, 3), (74, 41, 4)]:
			d.ellipse([x - n * 2, floor - 3, x + n * 2, floor + 2], fill=PINK[1] + (255,))
			d.line([(x - n, floor - 3), (x + n - 1, floor - 3)], fill=PINK[3] + (255,))
		frames.append(art)
	save(strip(frames), "cave-sea")


# ---------------------------------------------------------------- the way out, the stones, the fire

def portal():
	W, H = 34, 66
	frames = []
	bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16
	ys, xs = np.mgrid[0:H, 0:W]
	cx, cy = (W - 1) / 2, H / 2 - 1
	for f in range(8):
		nx, ny = (xs - cx) / 13, (ys - cy) / 30
		r = np.sqrt(nx ** 2 + ny ** 2)
		a = np.arctan2(ny, nx)
		swirl = np.sin(a * 3 - r * 9 + f * math.tau / 8) * 0.5 + 0.5
		ragged = 0.06 * np.sin(a * 7 + f * math.tau / 4) + 0.04 * np.sin(a * 13 - f * math.tau / 8 * 3)
		v = swirl * 2.6 + (1 - r) * 2.4 + bayer[ys % 4, xs % 4] * 0.7
		tone = np.clip(np.floor(v), 0, 5).astype(int)
		tone[r < 0.2] = 5
		tone[(r > 0.86 + ragged)] = 4
		px = np.zeros((H, W, 4), np.uint8)
		for i, c in enumerate(PINK):
			px[(tone == i) & (r < 1 + ragged)] = c + (255,)
		art = Image.fromarray(px)
		art = outline(art, PINK[0])
		d = ImageDraw.Draw(art)
		rnd = random.Random(6)
		for i in range(8):
			a0 = rnd.random() * math.tau + f * math.tau / 8 * (1 if i % 2 else -1) * 0.5
			k = 1.12 + 0.1 * math.sin(f * math.tau / 8 + i)
			x, y = cx + math.cos(a0) * 13 * k, cy + math.sin(a0) * 30 * k
			if 0 <= x < W - 1 and 0 <= y < H - 1:
				d.rectangle([x, y, x, y + i % 2], fill=PINK[4] + (255,))
		frames.append(art)
	save(strip(frames), "cave-portal")


def stones():
	"""Three sizes of fallen stone, two shapes of each."""
	for n, size in enumerate((7, 12, 19)):
		frames = []
		for v in range(2):
			rnd = random.Random(n * 10 + v + 1)
			art = blank(size + 2, size + 1)
			d = ImageDraw.Draw(art)
			c = (size + 2) / 2, (size + 1) / 2
			count = 5 + n
			pts = [(c[0] + math.cos(i / count * math.tau + v) * size / 2 * rnd.uniform(0.62, 1.05), c[1] + math.sin(i / count * math.tau + v) * size / 2 * rnd.uniform(0.55, 0.95)) for i in range(count)]
			d.polygon(pts, fill=(62, 46, 82, 255))
			d.polygon([pts[count - 3], pts[count - 2], pts[count - 1], c], fill=(98, 76, 118, 255))
			d.polygon([pts[0], pts[1], pts[2], c], fill=(38, 27, 54, 255))
			# pale edges: the hall is nearly black and a falling stone must be read at once
			art = rim(art, (240, 218, 255))
			# the fire they fall towards lights one side
			art = rim(art, (255, 176, 96), dx=-1, dy=0, chance=0.8, seed=n + v)
			frames.append(outline(art))
		save(strip(frames), "cave-stone-%d" % n)


def fractf(v):
	return v - np.floor(v)


def hsh(x, y):
	a, b, c = fractf(x * 0.1031), fractf(y * 0.1031), fractf(x * 0.1031)
	dot = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33)
	a, b, c = a + dot, b + dot, c + dot
	return fractf((a + b) * c)


def noise(x, y):
	ix, iy = np.floor(x), np.floor(y)
	fx, fy = x - ix, y - iy
	fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
	top = hsh(ix, iy) * (1 - fx) + hsh(ix + 1, iy) * fx
	low = hsh(ix, iy + 1) * (1 - fx) + hsh(ix + 1, iy + 1) * fx
	return top * (1 - fy) + low * fy


def fbm(x, y):
	return noise(x, y) * 0.55 + noise(x * 2.03 + 7.1, y * 2.03 + 7.1) * 0.29 + noise(x * 4.1 + 3.7, y * 4.1 + 3.7) * 0.16


def smooth(a, b, v):
	k = np.clip((v - a) / (b - a), 0, 1)
	return k * k * (3 - 2 * k)


def fire_wall():
	"""The wall of fire for a screen without the shader: the same living front, frozen four times (west edge first)."""
	W, H = 120, 200
	bayer = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16
	ys, xs = np.mgrid[0:H, 0:W]
	b = bayer[ys % 4, xs % 4]
	v = H - 1 - ys
	u = xs - 62.0
	frames = []
	for f in range(4):
		t = 3.0 + f * 0.11
		k = np.clip(v / H, 0, 1)
		curl = 22 * np.sin(k * 3.1416 * 0.86) - 14 * k * k
		lobes = (1 - np.abs(2 * noise(v * 0.026 - t * 0.9, np.full(v.shape, t * 0.8)) - 1) - 0.5) * 30
		tongues = (1 - np.abs(2 * noise(v * 0.075 - t * 2.4, np.full(v.shape, t * 1.5 + 9)) - 1) - 0.4) * 14
		tips = noise(v * 0.15 - t * 4, np.full(v.shape, t * 2.6 + 31)) ** 3 * 16
		d = u + (curl + lobes + tongues + tips)
		qx, qy = xs + t * 74, v * 1.12 - t * 58
		wx = noise(qx * 0.021 + t * 0.7, qy * 0.021 + t * 0.7) - 0.5
		wy = noise(qx * 0.021 + 17 - t * 0.6, qy * 0.021 + 17 - t * 0.6) - 0.5
		n = fbm(qx * 0.034 + wx * 2.6, qy * 0.034 + wy * 2.6)
		fine = noise(qx * 0.13 + wx * 5, qy * 0.13 + wy * 5)
		heart = smooth(-14, 20, d) * (1 - 0.5 * smooth(40, 110, d))
		heat = heart * 0.86 + (n - 0.5) * 1.15 + (fine - 0.5) * 0.24 - 0.30 * smooth(0.42, 1.05, v / H)
		heat = np.maximum(heat, 0.60 - 0.16 * np.abs(d - 9) / 9 - 0.6 * smooth(20, 46, d) + (fine - 0.5) * 0.22)
		heat = heat + (b - 0.5) * 0.07
		px = np.zeros((H, W, 4), np.uint8)
		body = d > 0
		px[body & (n + (b - 0.5) * 0.2 < 0.5)] = (32, 10, 19, 255)
		px[body & (n + (b - 0.5) * 0.2 >= 0.5)] = (74, 22, 27, 255)
		for level, colour in [(0.20, (120, 23, 23)), (0.34, (194, 43, 20)), (0.50, (242, 92, 23)), (0.68, (255, 153, 41)), (0.86, (255, 212, 92)), (1.03, (255, 247, 199))]:
			px[body & (heat > level)] = colour + (255,)
		px[body & (d < 2.5)] = (204, 48, 18, 255)
		# billows of smoke pushed ahead of the fire
		w_x, w_y = u * 0.040 - t * 0.5, v * 0.036 - t * 0.85
		w_x, w_y = w_x + 0.55 * (noise(w_x * 1.9 + t, w_y * 1.9 + t) - 0.5), w_y + 0.55 * (noise(w_x * 1.9 + 11 - t, w_y * 1.9 + 11 - t) - 0.5)
		puff, nearer = fbm(w_x, w_y), fbm(w_x + 0.20, w_y - 0.12)
		thick = puff * 1.55 - 0.26 + 0.16 * smooth(0.05, 0.7, v / H) + d * 0.0165
		shine = (puff - nearer) * 3.2 + thick * 0.75 + 0.42 * smooth(-11, 0, d) + (b - 0.5) * 0.12
		smoke = ~body & (u > -58) & (thick > 0.26) & ((thick > 0.33) | (b < 0.5))
		px[smoke] = (38, 11, 22, 255)
		for level, colour in [(0.30, (60, 16, 26)), (0.56, (89, 23, 27)), (0.80, (128, 34, 23)), (1.02, (178, 51, 20))]:
			px[smoke & (shine > level)] = colour + (255,)
		# torn bits of flame ahead
		rnd = random.Random(70 + f)
		for _ in range(46):
			x, y = rnd.randint(2, 56), rnd.randint(2, H - 4)
			if not px[y, x, 3] or rnd.random() < 0.3:
				px[y:y + 2, x:x + rnd.randint(2, 4)] = (255, 219, 107, 255) if rnd.random() < 0.3 else (255, 128, 33, 255)
		# it thins out into the rolls drawn behind the picture: a dithered edge, no seam
		fade = smooth(W - 38, W - 1, xs.astype(float))
		px[(smooth(W - 58, W - 14, xs.astype(float)) > b) & (heat > 0.55) & body] = (194, 43, 20, 255)
		px[fade > b] = (0, 0, 0, 0)
		frames.append(Image.fromarray(px))
	save(strip(frames), "cave-fire-wall")


def fire_body():
	"""What burns behind the front on a screen without the shader: dark rolls with red veins, both edges thinned out so that one lies over the next."""
	W, H = 96, 200
	bayer = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16
	ys, xs = np.mgrid[0:H, 0:W]
	b = bayer[ys % 4, xs % 4]
	v = H - 1 - ys
	frames = []
	for f in range(4):
		t = 3.0 + f * 0.11
		qx, qy = xs + t * 74 + 300, v * 1.12 - t * 58
		wx = noise(qx * 0.024 + t * 0.7, qy * 0.024 + t * 0.7) - 0.5
		wy = noise(qx * 0.024 + 17 - t * 0.6, qy * 0.024 + 17 - t * 0.6) - 0.5
		heat = fbm(qx * 0.036 + wx * 2.8, qy * 0.030 + wy * 2.8) + (b - 0.5) * 0.07
		px = np.zeros((H, W, 4), np.uint8)
		px[...] = (74, 22, 27, 255)
		px[heat < 0.40] = (44, 13, 22, 255)
		px[heat < 0.31] = (26, 8, 18, 255)
		for level, colour in [(0.55, (120, 23, 23)), (0.64, (194, 43, 20)), (0.72, (242, 92, 23)), (0.80, (255, 153, 41))]:
			px[heat > level] = colour + (255,)
		edge = smooth(2, 26, np.minimum(xs, W - 1 - xs).astype(float))
		px[edge <= b] = (0, 0, 0, 0)
		frames.append(Image.fromarray(px))
	save(strip(frames), "cave-fire-body")


def card():
	"""The picture on the card of the hub: two incubators with their cores, and the Overmind in front of them."""
	W, H, foot = 160, 132, 122
	out = Image.new("RGBA", (W, H), (6, 3, 13, 255))

	def frame(name, w, i=0):
		im = Image.open(os.path.join(ROOT, name + ".png")).convert("RGBA")
		im = im.resize((im.width // 2, im.height // 2), Image.NEAREST)
		return im.crop((i * w, 0, i * w + w, im.height))

	def over(im, x, y):
		layer = blank(W, H)
		layer.paste(im, (x, y))
		out.alpha_composite(layer)

	over(frame("cave-back-far", 640), -100, H - 200)
	over(frame("cave-back-mid", 720), -330, H - 200)
	for x in (-38, 70):
		over(frame("cave-incubator", 128), x, foot - 114)
		over(frame("cave-core", 30, 1), x + 49, foot - 77)
	over(frame("cave-ledge", 384), -100, foot - 6)
	over(frame("cave-dome", 180), -10, foot - 70)
	over(frame("cave-node", 46, 1), W // 2 - 23, foot - 66)
	out.save(os.path.join(ROOT, "cave-card.png"))


if __name__ == "__main__":
	for make in (far_plate, mid_plate, near_plate, ledge, incubators, cores, curtain, domes, sea, portal, stones, fire_wall, fire_body, card):
		make()
	for name in sorted(os.listdir(ROOT)):
		if name.startswith("cave-"):
			print(name, Image.open(os.path.join(ROOT, name)).size, os.path.getsize(os.path.join(ROOT, name)))
