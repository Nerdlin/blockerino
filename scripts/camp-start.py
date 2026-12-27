"""The camp of the first day and the building sites of what is not built yet: assets/camp/camp-start.png, the hearths of
levels 1 and 2 (fire-classic-1/2.png) and <building>-<look>-0.png.

Own pixels only, on the grid the renderer draws (six pixels to a world cell), saved twice as large like the neighbours.
Everything here stands on ONE flat line, the last row of its picture: no mounds, no soil ellipses, no empty rows below
(constants/Footing.test.ts measures it). Run again to rebuild:
  python scripts/camp-start.py
"""
import math
import os
import random
import re

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "camp")
# the first camp is painted here and brought to the grid by scripts/grid_pass.py, to be run after this
SIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "art", "siege", "six")
LOOKS = ["classic", "ember", "jade", "bone", "royal", "crystal"]

LINE = (34, 21, 24)
WOOD = [(58, 34, 28), (84, 50, 34), (116, 72, 44), (150, 98, 58), (188, 134, 82)]
CUT = [(142, 96, 58), (206, 158, 100), (232, 192, 136)]
STONE = [(52, 54, 66), (78, 82, 94), (108, 113, 122), (142, 147, 150), (180, 183, 178)]
CLOTH = [(92, 66, 52), (128, 96, 68), (162, 126, 86), (192, 156, 108), (218, 186, 136)]
RED = [(92, 24, 34), (142, 36, 40), (188, 54, 48), (224, 92, 66)]
GOLD = [(150, 98, 34), (222, 168, 62), (250, 220, 128)]
ROPE = [(120, 88, 56), (178, 140, 90)]
STEEL = [(74, 82, 96), (138, 148, 160), (206, 214, 218)]


class Art:
	def __init__(self, w, h):
		self.w, self.h = w, h
		self.px = np.zeros((h, w, 4), np.uint8)

	def put(self, x, y, c):
		x, y = int(round(x)), int(round(y))
		if 0 <= x < self.w and 0 <= y < self.h:
			self.px[y, x] = (*c, 255)

	def solid(self, x, y):
		return 0 <= x < self.w and 0 <= y < self.h and self.px[y, x, 3] > 0

	def line(self, x0, y0, x1, y1, c, thick=1):
		n = int(max(abs(x1 - x0), abs(y1 - y0), 1))
		for i in range(n + 1):
			for t in range(thick):
				self.put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n + t, c)

	def poly(self, pts, shade):
		"""Fills a polygon; shade(x, y) gives the colour."""
		ys = [p[1] for p in pts]
		for y in range(int(math.floor(min(ys))), int(math.ceil(max(ys))) + 1):
			xs = []
			for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
				if (ay <= y < by) or (by <= y < ay):
					xs.append(ax + (y - ay) * (bx - ax) / (by - ay))
			if y == max(ys):
				xs = [p[0] for p in pts if p[1] == y]
			xs.sort()
			for a, b in zip(xs[::2], xs[1::2]):
				for x in range(int(round(a)), int(round(b)) + 1):
					self.put(x, y, shade(x, y))

	def outline(self, c=LINE):
		"""A line round the shape inside its own box: the foot keeps its flat last row."""
		m = self.px[..., 3] > 0
		g = m.copy()
		g[1:] |= m[:-1]
		g[:-1] |= m[1:]
		g[:, 1:] |= m[:, :-1]
		g[:, :-1] |= m[:, 1:]
		self.px[g & ~m] = (*c, 255)

	def over(self, other, x, y):
		for j in range(other.h):
			for i in range(other.w):
				if other.px[j, i, 3]:
					self.put(x + i, y + j, tuple(int(v) for v in other.px[j, i, :3]))

	def save(self, name):
		Image.fromarray(self.px).resize((self.w * 2, self.h * 2), Image.NEAREST).save(os.path.join(SIX if name == "camp-start" else ROOT, name + ".png"))


def stone(w, h, seed):
	"""A field stone with a flat foot, lit from the upper left."""
	r = random.Random(seed)
	a = Art(w + 2, h + 1)
	for y in range(h):
		cut = 1 if y == 0 and w > 3 else 0
		for x in range(cut, w - cut):
			lit = 3 if y == 0 or (y == 1 and x < w * .55) else 2 if x < w * .7 and y < h - 1 else 1
			if r.random() < .1:
				lit = max(1, lit - 1)
			a.put(x + 1, y + 1, STONE[lit])
	a.outline()
	return a


def log(length, r, tilt, seed, cut_left=False, cut_right=True):
	"""A log seen from the side, turned by `tilt` rows from one end to the other."""
	rnd = random.Random(seed)
	h = r * 2 + abs(tilt) + 2
	a = Art(length + 2, h)
	for x in range(length):
		y0 = 1 + (tilt * x / (length - 1) if tilt >= 0 else -tilt + tilt * x / (length - 1))
		for t in range(r * 2):
			tone = 3 if t == 0 else 1 if t == r * 2 - 1 else 2
			if rnd.random() < .16:
				tone = max(0, tone - 1)
			a.put(x + 1, y0 + t, WOOD[tone])
		end = (cut_right and x >= length - 2) or (cut_left and x < 2)
		if end:
			for t in range(r * 2):
				a.put(x + 1, y0 + t, CUT[1 if 0 < t < r * 2 - 1 else 0])
	a.outline()
	return a


def hearth(w, stones, high, logs):
	"""A ring of stones seen from the side, every stone on the ground, logs stacked inside."""
	a = Art(w + 1, 26)
	foot = a.h
	for args in logs:
		art, x, up = args
		a.over(art, x, foot - up - art.h)
	# the far side of the ring looks out between the logs
	step = w / stones
	for i in range(stones):
		x0, x1 = round(i * step), round((i + 1) * step)
		tall = high - (1 if i % 3 == 1 else 0) + (1 if i in (0, stones - 1) else 0)
		art = stone(x1 - x0, tall, i * 7 + w)
		a.over(art, x0, foot - art.h)
	return a


def crop(a):
	rows = np.where(a.px[..., 3].any(axis=1))[0]
	out = Art(a.w, a.h - rows[0])
	out.px = a.px[rows[0]:].copy()
	return out


def small_hearth():
	return crop(hearth(27, 5, 4, [(log(15, 2, 8, 3, True, False), 6, 2), (log(16, 2, -8, 4, False, True), 5, 2), (log(11, 2, 0, 5, True, True), 8, 2)]))


def big_hearth():
	return crop(hearth(37, 6, 5, [(log(17, 2, 11, 11, True, False), 10, 3), (log(17, 2, -11, 8), 10, 3), (log(23, 2, 6, 12, True, False), 6, 3), (log(23, 2, -6, 9), 8, 3), (log(15, 2, 0, 10, True, True), 11, 3)]))


def tent():
	"""The king's first tent: a ridge tent with its gable to the left, both long edges of its foot on the ground."""
	w, h = 54, 58
	a = Art(w, h)
	foot = h - 1
	A, B = (14, 17), (38, 20)          # the two ends of the ridge
	BL, BR, FR = (1, foot), (26, foot), (50, foot)
	rnd = random.Random(12)
	# poles, crossed over the ridge
	for (x, y) in (A, B):
		a.line(x - 3, y - 5, x + 1, y + 2, WOOD[2], 2)
		a.line(x + 3, y - 5, x - 1, y + 2, WOOD[3], 2)
	# the long side: folds run from the ridge to the hem
	def side(x, y):
		v = (y - 18) / (foot - 18)
		left, right = A[0] + (BR[0] - A[0]) * v, B[0] + (FR[0] - B[0]) * v
		u = (x - left) / max(1, right - left)
		fold = math.sin(u * 17 + v * 1.4) * .7 + math.sin(u * 41) * .25
		tone = 2.3 - v * .8 + fold * .55 - (.7 if u > .9 else 0)
		if v < .07:
			tone += 1.2
		if (x * 7 + y * 13) % 11 == 0:
			tone -= .35
		return CLOTH[max(0, min(4, int(round(tone))))]
	a.poly([A, B, FR, BR], side)
	# a red band along the hem, with a gold thread
	def hem():
		for x in range(0, FR[0]):
			for k, c in ((6, GOLD[0]), (5, RED[2]), (4, RED[1]), (3, RED[1])):
				if a.solid(x, foot - k):
					a.put(x, foot - k, c if (x // 3) % 4 or k != 5 else RED[3])
	hem()
	# a patch with its stitches
	for y in range(30, 38):
		for x in range(33 + (y - 30) // 4, 41 + (y - 30) // 4):
			edge = y in (30, 37) or x in (33 + (y - 30) // 4, 40 + (y - 30) // 4)
			a.put(x, y, CLOTH[0] if edge and (x + y) % 2 else CLOTH[1])
	# the gable
	def gable(x, y):
		v = (y - A[1]) / (foot - A[1])
		mid = A[0] + (13.5 - A[0]) * v
		t = abs(x - mid) / max(1, 12.5 * v)
		tone = 4 - t * 1.6 - (.8 if x > mid else 0) + math.sin(x * 1.9) * .35
		return CLOTH[max(1, min(4, int(round(tone))))]
	a.poly([A, BR, BL], gable)
	hem()
	a.line(BR[0], foot, BR[0] - 6, foot - 21, CLOTH[0])
	# the opening, a lamp burning inside
	def inside(x, y):
		v = (y - 24) / (foot - 24)
		glow = max(0, 1 - math.hypot((x - 13) / 6, (y - foot + 7) / 12))
		return (int(38 + 150 * glow ** 1.6), int(22 + 78 * glow ** 1.6), int(28 + 20 * glow))
	a.poly([(14, 24), (19, foot), (7, foot)], inside)
	for y in range(24, foot + 1):
		v = (y - 24) / (foot - 24)
		a.put(14 - 7 * v - 1, y, CLOTH[0])
		a.put(14 + 5 * v + 1, y, CLOTH[0])
	# the lamp
	for x, y, c in ((13, foot - 8, GOLD[0]), (12, foot - 7, GOLD[1]), (13, foot - 7, GOLD[2]), (14, foot - 7, GOLD[1]), (12, foot - 6, GOLD[1]), (13, foot - 6, (255, 244, 200)), (14, foot - 6, GOLD[1]), (13, foot - 5, GOLD[0])):
		a.put(x, y, c)
	# red ties on the flaps
	for x, y in ((9, 40), (19, 40)):
		a.put(x, y, RED[2]); a.put(x, y + 1, RED[1])
	a.outline()
	# the mast and the king's pennant
	a.line(14, 1, 14, 11, WOOD[2])
	a.put(14, 0, GOLD[1])
	for i in range(12):
		half = 3 - i // 4 if i < 9 else 1
		wave = round(math.sin(i * .7))
		for t in range(-half, half + 1):
			if i > 8 and t == 0:
				continue
			a.put(15 + i, 4 + t + wave, RED[3] if t == -half else RED[1] if t == half else RED[2])
	# a rope from the far end of the ridge to its peg
	a.line(40, 21, 52, foot - 2, ROPE[1])
	a.line(52, foot - 3, 53, foot, WOOD[1])
	return a


def camp_start():
	a = Art(82, 58)
	a.over(tent(), 28, 0)
	h = small_hearth()
	a.over(h, 0, a.h - h.h)
	return a


def register(sizes):
	"""The places of the level 0 sprites in constants/CampSprites.ts: the middle of the site, standing on row 24."""
	path = os.path.join(ROOT, "..", "..", "constants", "CampSprites.ts")
	text = open(path, encoding="utf8", newline="").read()
	for name, (mid, art) in sizes.items():
		w, h = art.w / 6, art.h / 6
		for look in LOOKS:
			text, n = re.subn(r'("%s-%s-0": \{ src: require\([^)]*\)), x: [^}]*\}' % (name, look),
				lambda m: "%s, x: %.4g, y: %.4g, w: %.4g, h: %.4g }" % (m.group(1), mid - w / 2, 24 - h, w, h), text)
			assert n == 1, (name, look)
	open(path, "w", encoding="utf8", newline="").write(text)


def fire_canvas(art):
	"""On the canvas of the other hearths, so that the flame sheets still fit over it."""
	a = Art(42, 54)
	a.over(art, (42 - art.w) // 2, 54 - art.h)
	return a


def firewood():
	"""Where the fire will be: split logs in a stack, and an axe left in the block."""
	a = Art(48, 26)
	foot = a.h
	for row, n in enumerate((5, 4, 3)):
		for i in range(n):
			x, y = 1 + row * 3 + i * 6, foot - 6 - row * 5
			for dy in range(6):
				for dx in range(6):
					d = math.hypot(dx - 2.5, dy - 2.5)
					if d < 3.1:
						a.put(x + dx, y + dy, CUT[2] if d < 1 else CUT[1] if d < 2.2 else WOOD[2 if dy < 3 else 1])
	a.outline()
	# the block
	b = Art(14, 26)
	for y in range(26 - 9, 26):
		for x in range(1, 13):
			b.put(x, y, CUT[2 if x < 7 else 1] if y < 26 - 7 else WOOD[3 if x < 3 else 1 if x > 9 or (x * 5 + y) % 7 == 0 else 2])
	b.outline()
	b.line(7, 15, 12, 2, WOOD[3])
	b.line(8, 15, 13, 2, WOOD[1])
	for x, y, c in ((4, 13, STEEL[1]), (5, 13, STEEL[1]), (6, 13, STEEL[0]), (7, 13, STEEL[0]), (4, 14, STEEL[2]), (5, 14, STEEL[1]), (6, 14, STEEL[1]), (7, 14, STEEL[0]), (4, 15, STEEL[2]), (5, 15, STEEL[2]), (6, 15, STEEL[1]), (4, 16, STEEL[2]), (5, 16, STEEL[2])):
		b.put(x, y, c)
	a.over(b, 34, 0)
	return a


def stoneyard():
	"""Where the tower will be: dressed blocks under a hoist of three poles, one block on the rope."""
	a = Art(54, 46)
	foot = a.h
	def block(x, y, w, h, seed):
		r = random.Random(seed)
		b = Art(w + 2, h + 1)
		for j in range(h):
			for i in range(w):
				t = 4 if j == 0 else 3 if i == 0 else 1 if j == h - 1 or i == w - 1 else 2
				if t == 2 and r.random() < .12:
					t = 1
				b.put(i + 1, j + 1, STONE[t])
		b.outline()
		a.over(b, x, y)
	# the hoist stands behind the stack
	for x0, x1 in ((27, 10), (27, 44), (28, 30)):
		a.line(x0, 4, x1, foot - 1, LINE, 1)
		for d, c in ((1, WOOD[3]), (2, WOOD[2]), (3, WOOD[1])):
			a.line(x0 + d, 4, x1 + d, foot - 1, c)
		a.line(x0 + 4, 4, x1 + 4, foot - 1, LINE)
	for y in range(4, 9):
		for x in range(25, 34):
			a.put(x, y, LINE if y in (4, 8) else ROPE[1 if y in (5, 6) else 0])
	for y in range(9, 18):
		a.put(24, y, ROPE[y % 2])
	block(19, 18, 9, 7, 3)
	# mortar tub on the right, the stack in the middle
	for i, (x, y, w) in enumerate(((6, 8, 11), (18, 8, 12), (31, 8, 10), (11, 15, 11), (23, 15, 10))):
		block(x, foot - y, w, 7 if y == 8 else 6, i + 20)
	tub = Art(11, 9)
	for y in range(1, 9):
		for x in range(1, 10):
			tub.put(x, y, STONE[4] if y < 3 else WOOD[3 if x % 3 == 1 else 1 if x % 3 == 0 else 2] if y not in (4, 7) else STEEL[0])
	tub.outline()
	a.over(tub, 43, foot - 9)
	return a


def marker():
	"""Where the banner will be: a short mast in a cairn with the king's first pennant."""
	a = Art(26, 42)
	foot = a.h
	for y in range(3, foot - 4):
		a.put(8, y, WOOD[3]); a.put(9, y, WOOD[1])
	for x, y, c in ((8, 1, GOLD[2]), (9, 1, GOLD[1]), (8, 2, GOLD[1]), (9, 2, GOLD[0])):
		a.put(x, y, c)
	for i in range(14):
		wave = round(math.sin(i * .55 + .4) * 1.2)
		for t in range(9):
			if i > 9 and abs(t - 4) < i - 9:
				continue
			tone = RED[3] if t == 0 or math.sin(i * .55) > .8 and t < 5 else RED[1] if t > 6 else RED[2]
			a.put(10 + i, 5 + t + wave, GOLD[1] if t in (1, 7) and i < 12 else tone)
	a.outline()
	for y in (17, 18, 27):
		a.put(8, y, ROPE[1]); a.put(9, y, ROPE[0])
	for x, up, w, h in ((0, 0, 6, 4), (5, 0, 7, 5), (11, 0, 6, 4), (3, 4, 6, 3), (8, 4, 5, 3)):
		s = stone(w, h, x + up * 3)
		a.over(s, x, foot - up - s.h)
	return a


def stakes():
	"""Where the wall will be: two stakes already in, the rest sharpened and stacked beside them."""
	a = Art(54, 30)
	foot = a.h
	def stake(x, tall):
		s = Art(7, tall)
		for y in range(tall):
			half = min(2, y // 2)
			for d in range(-half, half + 1):
				s.put(3 + d, y, CUT[2 if d < 0 else 1] if y < 6 else WOOD[3 if d == -2 else 1 if d == 2 else 2])
		s.outline()
		for d in range(-2, 3):
			for y in (tall - 9, tall - 8):
				s.put(3 + d, y, ROPE[(d + y) % 2])
		a.over(s, x, foot - tall)
	stake(1, 28)
	stake(7, 25)
	for row, n in enumerate((3, 2, 1)):
		for i in range(1):
			l = log(34 - row * 5, 2, 0, row + 31, True, False)
			a.over(l, 17 + row * 3, foot - l.h - row * 5 + (0 if row else 1))
			# a sharpened tip
			tip = 17 + row * 3 + l.w - 1
			y = foot - l.h - row * 5 + (0 if row else 1)
			for k, (lo, hi) in enumerate(((1, 5), (2, 4), (2, 3))):
				for yy in range(lo, hi):
					a.put(tip + k, y + yy, CUT[1])
	for x in (26, 42):
		for y in range(foot - 16, foot):
			if a.solid(x, y):
				a.put(x, y, ROPE[y % 2]); a.put(x + 1, y, ROPE[(y + 1) % 2])
	return a


if __name__ == "__main__":
	camp_start().save("camp-start")
	fire_canvas(small_hearth()).save("fire-classic-1")
	fire_canvas(big_hearth()).save("fire-classic-2")
	sites = {"fire": (42, firewood()), "tower": (52.5, stoneyard()), "flag": (59, marker()), "wall": (7.5, stakes())}
	register(sites)
	for name, (_, art) in sites.items():
		for look in LOOKS:
			art.save(f"{name}-{look}-0")
	print("done")
