"""The pictures of the Siege campaign: assets/camp/campaign-*.png.

Own pixels only. Each picture is made on the grid the renderer draws (six pixels to a world cell) and saved twice as
large, twelve to a cell like the neighbours. Outlines are coloured, never black; the light comes from the upper left.
Frames stand side by side in one strip. Run again to rebuild (the same bytes every time):
  python scripts/siege-campaign-art.py
"""
import io
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "camp")
# painted at six pixels to a cell and brought to the grid by scripts/grid_pass.py, to be run after this
SIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "art", "siege", "six")

LINE = (30, 18, 34)
WOOD = [(50, 27, 32), (80, 42, 34), (114, 63, 39), (150, 89, 48), (188, 122, 62), (222, 164, 90)]
STONE = [(40, 40, 62), (64, 66, 88), (94, 98, 116), (130, 135, 146), (168, 172, 172), (208, 208, 196)]
RED = [(78, 20, 40), (124, 28, 42), (174, 44, 46), (214, 72, 54), (242, 116, 72)]
CREAM = [(128, 100, 100), (178, 152, 132), (216, 194, 160), (240, 224, 186), (252, 242, 214)]
GOLD = [(100, 54, 34), (156, 92, 32), (212, 142, 38), (246, 192, 62), (255, 228, 120), (255, 248, 204)]
STEEL = [(46, 50, 74), (78, 88, 112), (122, 136, 158), (178, 192, 204), (226, 236, 238)]
GREEN = [(24, 52, 56), (38, 80, 58), (62, 112, 58), (100, 146, 60), (152, 182, 72), (200, 214, 104)]
ROPE = [(88, 62, 46), (140, 106, 66), (194, 160, 100)]


# ---------------------------------------------------------------- canvas

class Art:
	def __init__(self, w, h):
		self.w, self.h = w, h
		self.px = np.zeros((h, w, 4), np.uint8)

	# masks
	def _mask(self, draw):
		im = Image.new("L", (self.w, self.h))
		draw(ImageDraw.Draw(im))
		return np.array(im) > 0

	def poly(self, pts):
		return self._mask(lambda d: d.polygon([(round(x), round(y)) for x, y in pts], fill=255, outline=255))

	def ell(self, x0, y0, x1, y1):
		return self._mask(lambda d: d.ellipse([round(x0), round(y0), round(x1), round(y1)], fill=255))

	def rect(self, x0, y0, x1, y1):
		m = np.zeros((self.h, self.w), bool)
		m[max(0, round(y0)):max(0, round(y1) + 1), max(0, round(x0)):max(0, round(x1) + 1)] = True
		return m

	def stroke(self, pts, widths):
		"""A tapering line through the points."""
		if not isinstance(widths, (list, tuple)):
			widths = [widths] * len(pts)

		def draw(d):
			for (x0, y0), (x1, y1), w0, w1 in zip(pts, pts[1:], widths, widths[1:]):
				n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
				for i in range(n + 1):
					t = i / n
					x, y, w = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w0 + (w1 - w0) * t
					a, b = round(x - (w - 1) / 2), round(y - (w - 1) / 2)
					k = max(1, round(w))
					if k < 4:
						d.rectangle([a, b, a + k - 1, b + k - 1], fill=255)
					else:
						d.ellipse([a, b, a + k - 1, b + k - 1], fill=255)
		return self._mask(draw)

	@property
	def yx(self):
		y, x = np.mgrid[0:self.h, 0:self.w]
		return y.astype(float), x.astype(float)

	@property
	def m(self):
		return self.px[..., 3] > 0

	# paint
	def fill(self, m, c, a=255):
		self.px[m] = (*c, a)

	def tone(self, m, ramp, field, a=255):
		"""Paints the mask with the tones of a ramp; `field` is a number or an array of tone places."""
		f = np.broadcast_to(np.asarray(field, float), m.shape)
		i = np.clip(np.floor(f + .5).astype(int), 0, len(ramp) - 1)
		table = np.array([(*c, a) for c in ramp], np.uint8)
		self.px[m] = table[i[m]]

	def put(self, x, y, c, a=255):
		x, y = int(round(x)), int(round(y))
		if 0 <= x < self.w and 0 <= y < self.h:
			self.px[y, x] = (*c, a)

	def line(self, x0, y0, x1, y1, c, a=255):
		n = int(max(abs(x1 - x0), abs(y1 - y0), 1))
		for i in range(n + 1):
			self.put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c, a)

	def grid(self, rows, x, y, pal, a=255):
		for j, row in enumerate(rows):
			for i, ch in enumerate(row):
				if ch in pal:
					self.put(x + i, y + j, pal[ch], a)

	def outline(self, c=LINE, a=255):
		m = self.m
		g = grow(m)
		self.px[g & ~m] = (*c, a)
		return self

	def over(self, other, dx=0, dy=0):
		base = Image.fromarray(self.px)
		top = Image.new("RGBA", base.size)
		top.paste(Image.fromarray(other.px), (round(dx), round(dy)))
		base.alpha_composite(top)
		self.px = np.array(base)
		return self

	def image(self):
		return Image.fromarray(self.px)


def grow(m):
	g = m.copy()
	g[1:] |= m[:-1]
	g[:-1] |= m[1:]
	g[:, 1:] |= m[:, :-1]
	g[:, :-1] |= m[:, 1:]
	return g


def shift(m, dx, dy):
	out = np.zeros_like(m)
	h, w = m.shape
	out[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
	return out


def top_edge(m, n=1):
	return m & ~shift(m, 0, n)


def left_edge(m, n=1):
	return m & ~shift(m, n, 0)


def right_edge(m, n=1):
	return m & ~shift(m, -n, 0)


def bottom_edge(m, n=1):
	return m & ~shift(m, 0, -n)


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32


def bayer(h, w):
	return np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]


def vnoise(h, w, cell, seed):
	"""Soft blotches, 0..1."""
	r = np.random.RandomState(seed).rand(h // cell + 3, w // cell + 3)
	im = Image.fromarray((r * 255).astype(np.uint8)).resize(((w // cell + 3) * cell, (h // cell + 3) * cell), Image.BICUBIC)
	return np.array(im)[cell:cell + h, cell:cell + w] / 255.0


def save(frames, name):
	w, h = sum(f.w for f in frames), frames[0].h
	out = Image.new("RGBA", (w, h))
	x = 0
	for f in frames:
		out.paste(f.image(), (x, 0))
		x += f.w
	out = out.resize((w * 2, h * 2), Image.NEAREST)
	path = os.path.join(SIX if name in ("ship", "bell", "mine") else ROOT, "campaign-%s.png" % name)
	colours = 0
	while True:
		buf = io.BytesIO()
		(out if not colours else out.quantize(colours, method=Image.FASTOCTREE, dither=Image.Dither.NONE)).save(buf, "PNG", optimize=True)
		if buf.tell() <= 60000 or 0 < colours <= 24:
			break
		colours = colours // 2 if colours else 192
	with open(path, "wb") as f:
		f.write(buf.getvalue())
	print("%-10s %5d x %-4d %6d bytes%s" % (name, w, h, buf.tell(), " (%d colours)" % colours if colours else ""))


# ---------------------------------------------------------------- 1. the ghost of the old king

G = [(46, 62, 128), (78, 112, 176), (122, 166, 214), (172, 210, 238), (216, 240, 252), (250, 255, 255)]
GLINE = (48, 58, 122)
GGOLD = {"q": (150, 128, 118), "g": (214, 186, 126), "G": (246, 224, 152), "h": (255, 250, 214), "r": (214, 118, 168), "b": (96, 196, 236)}

# crown, head and the top of the beard, facing right
KING = [
	"..........h..........",
	".....h...qGg....h....",
	".....G...gGg....G....",
	"....qGg..gGGg..qGg...",
	"....qGGggGhGGggGGg...",
	"....qGGGGGGGGGGGGg...",
	"....ghhrhhhbhhhrhg...",
	"....qqggggggggggqq...",
	"...23344555555553....",
	"..2334423444422 5....",
	"..234423445WWW455....",
	"..2344344 42e244.....",
	".23443443 44e3455....",
	".234434433443 4554...",
	".23443443344331443...",
	".2344332355555WWW4...",
	"..2343 345WW55555WW..",
	"..23432455555WWWW554.",
]
KPAL = {"1": G[1], "2": G[2], "3": G[3], "4": G[4], "5": G[5], "W": (255, 255, 255), "e": (38, 44, 104), " ": G[3]}
KPAL.update(GGOLD)


SKIN = [(92, 98, 168), (132, 140, 204), (172, 182, 232), (204, 212, 246)]


def king_head():
	a = Art(34, 48)
	_, xs = a.yx
	# the long hair behind, a tone under the beard
	hair = a.poly([(10, 8), (8, 11), (7, 16), (5, 20), (7, 20), (7, 23), (10, 21), (12, 18), (13, 9)])
	a.tone(hair, G, 3.1 - (xs - 5) * .05 - ((xs.astype(int) % 3) == 0) * .9)
	a.tone(left_edge(hair), G, 3.8)
	face = a.poly([(12, 8), (20, 8), (21, 11), (21, 12), (23, 14), (23, 15), (21, 15), (21, 18), (12, 18)])
	skin = SKIN
	a.tone(face, skin, 2.4)
	a.tone(top_edge(face), skin, 1)          # the shade of the crown
	a.tone(a.rect(12, 9, 13, 17) & face, skin, 1.2)
	for x, y, t in ((21, 12, 3), (22, 13, 3), (22, 14, 3), (21, 15, 0), (22, 15, 1), (20, 14, 1), (16, 15, 3), (17, 15, 3)):
		a.put(x, y, skin[t])
	# the line of the hair against the face
	for y in range(9, 17):
		a.put(12, y, G[1])
	# the bushy brow and the eye under it
	for x, y in ((15, 11), (16, 10), (17, 10), (18, 10), (19, 10), (20, 11), (17, 11), (18, 11), (19, 11)):
		a.put(x, y, G[5])
	a.put(17, 12, skin[0]); a.put(18, 12, skin[0])
	a.put(18, 13, (30, 36, 100)); a.put(19, 13, (240, 252, 255)); a.put(17, 13, skin[3])
	a.put(19, 16, (140, 120, 186))
	# the ear
	a.put(14, 13, skin[0]); a.put(14, 14, skin[0]); a.put(15, 14, skin[3])
	# crown
	a.grid(KING[0:8], 6, 1, GGOLD)
	return a


def king_beard(phase):
	"""Moustache and a long forked beard that sways towards its ends."""
	a = Art(34, 48)
	ys, xs = a.yx
	off = np.array([math.sin(phase + (y - 17) * .42) * max(0, y - 21) / 7 for y in range(a.h)])
	sway = lambda y: off[int(y)]
	left = [(13, 15), (13, 18), (12, 22), (13, 26), (14, 29), (15, 34)]
	right = [(21, 16), (24, 19), (23, 23), (22, 27), (20, 29), (19, 33)]
	m = a.poly([(x + sway(y), y) for x, y in left] + [(16.5 + sway(29), 29)] + [(x + sway(y), y) for x, y in right[::-1]])
	lock = np.floor(xs - off[:, None] + (ys * .4).astype(int))
	field = 5 - (xs - 13) * .06 - np.clip(ys - 20, 0, 20) * .1
	field -= ((lock % 4) == 0) * 1.3
	a.tone(m, G, field)
	a.tone(right_edge(m), G, 2.4)
	a.tone(left_edge(m), G, 3.4)
	a.tone(shift(bottom_edge(m), 0, 0), G, 2.2)
	must = a.stroke([(21, 16), (19, 17), (16, 18), (13, 20 + math.sin(phase) * .5)], [2, 3, 2, 1]) | a.stroke([(21, 16), (23, 17), (25, 19 + math.sin(phase + 1) * .5)], [2, 2, 1])
	a.tone(shift(must, 0, 1) & m & ~must, G, 1.8)
	a.tone(must, G, 5)
	a.tone(bottom_edge(must) & ~a.rect(20, 0, 23, 16), G, 4)
	return a


def ghost(frame):
	point = frame >= 8
	skin = SKIN
	t = (frame - 8) / 4 if point else frame / 8
	phase = t * math.tau
	bob = round(.5 + .5 * math.sin(phase)) if point else round(1 + math.sin(phase))
	W, H = 34, 48
	body = Art(W, H)
	ys, xs = body.yx

	# the robe: shoulders, then a bell that breaks into three tails
	def wave(y, k):
		return math.sin(phase - (y - 30) * .38 + k) * max(0, y - 30) / 6

	left = [(10, 18), (8, 22), (7, 26), (8, 29), (7, 33), (6, 37)]
	right = [(21, 18), (23, 22), (23, 27), (22, 31), (23, 35), (24, 38)]
	robe = body.poly([(x + wave(y, 0) * .6, y) for x, y in left] + [(x + wave(y, 1) * .6, y) for x, y in right[::-1]])
	for base, tip, wid, k in (((10, 34), (3, 44), 6, 0), ((15, 34), (12, 46), 7, 2), ((20, 34), (21, 43), 6, 4)):
		pts = []
		for i in range(6):
			u = i / 5
			x = base[0] + (tip[0] - base[0]) * u + math.sin(phase - u * 4 + k) * u * 2.2
			y = base[1] + (tip[1] - base[1]) * u
			pts.append((x, y))
		robe |= body.stroke(pts, [wid, wid - 1, wid - 2, wid - 3, 2, 1])

	lag = np.array([wave(y, .5) for y in range(H)])[:, None]
	fold = xs - lag * .7 - (ys - 20) * (xs - 15) * .018
	field = 1.75 - (xs - 14) * .06 + np.clip(ys - 34, 0, 9) * .2
	col = np.floor(fold + .5).astype(int)
	field -= np.isin(col, (10, 15, 21)) * 1.15
	field += np.isin(col, (8, 12, 18)) * .9
	body.tone(robe, G, field)
	body.tone(left_edge(robe), G, 3.4)
	body.tone(right_edge(robe), G, .6)
	# the gold hem of the opening and the belt
	for y in range(25, 39):
		x = 17 + round(wave(y, .5) * .7) + (y - 25) // 6
		if robe[y, x]:
			body.put(x, y, GGOLD["g" if y % 3 else "G"])
	for x in range(W):
		for y, c in ((30, GGOLD["g"]), (31, GGOLD["q"])):
			if robe[y, x]:
				body.put(x, y, c)
	body.put(19, 30, GGOLD["h"]); body.put(20, 30, GGOLD["G"]); body.put(19, 31, GGOLD["G"]); body.put(20, 31, GGOLD["g"])

	# the alpha: the head is nearly solid, the hem is mist
	fade = np.clip(1 - (ys - 34) / 20, .48, 1)
	body.px[..., 3] = (body.px[..., 3] * np.where(ys < 33, .94, .94 * fade)).astype(np.uint8)

	head = king_head()
	beard = king_beard(phase)

	# the ermine mantle over the shoulders, its tails black-blue
	cape = Art(W, H)
	cm = cape.poly([(11, 17), (8, 18), (6, 21), (5, 25), (9, 27), (14, 27), (19, 26), (23, 25), (25, 23), (24, 20), (21, 17)])
	cape.tone(cm, G, 2.3 - np.clip(xs - 9, -4, 30) * .11 - np.clip(ys - 19, 0, 9) * .08)
	cape.tone(top_edge(cm), G, 3.4)
	trim = bottom_edge(cm, 2) & (ys > 22)
	cape.tone(trim, G, 5 - (xs > 19) * 1)
	for x in (7, 11, 15, 19):
		col = np.where(trim[:, x])[0]
		if len(col):
			cape.put(x, col.max(), (40, 48, 112))
	cape.outline(G[0])

	# the near arm rests on the belt; to point, he lifts that arm and reaches out ahead
	arm = Art(W, H)
	if not point:
		sway = round(math.sin(phase + 1) * .6)
		sleeve = arm.poly([(8, 23), (11, 23), (12, 28), (15, 31), (15, 34), (12 + sway, 36), (8 + sway, 36), (6 + sway, 31), (6, 26)])
		arm.tone(sleeve, G, 2.6 - (xs - 7) * .12 - (ys - 27) * .1)
		arm.tone(top_edge(sleeve), G, 3.6)
		arm.tone(arm.stroke([(9, 26), (10, 31), (13, 33)], 1) & sleeve, G, .8)
		arm.fill(arm.stroke([(15, 31), (15, 34), (12 + sway, 36)], 1) & grow(sleeve), GGOLD["g"])
		arm.outline(G[0])
		for x, y, c in ((16, 32, 3), (17, 32, 3), (18, 32, 2), (16, 33, 2), (17, 33, 1)):
			arm.put(x, y, skin[c])
		for x, y in ((16, 31), (17, 31), (18, 31), (19, 32), (18, 33), (17, 34), (16, 34)):
			arm.put(x, y, G[0])
	else:
		lift = round(.5 * math.sin(phase + 1.2) + .5)
		droop = round(math.sin(phase))
		y = 24 - lift
		sleeve = arm.poly([(8, 22), (12, 23), (17, 26), (26, y), (27, y + 4), (23, y + 6), (20 + droop, y + 11), (15, y + 8), (9, 29), (7, 25)])
		arm.tone(sleeve, G, 2.5 - (ys - 26) * .2 - (xs - 14) * .02)
		arm.tone(top_edge(sleeve), G, 3.8)
		arm.tone(arm.stroke([(10, 25), (17, 29), (24, y + 3)], 1) & sleeve, G, .9)
		arm.tone(arm.stroke([(18, 29), (20 + droop, y + 9)], 1) & sleeve, G, .9)
		arm.fill(arm.stroke([(26, y), (27, y + 4), (23, y + 6), (20 + droop, y + 11)], 1) & sleeve, GGOLD["g"])
		arm.outline(G[0])
		# the hand: a small fist and one long finger, in the colour of the face
		hand = Art(W, H)
		for x, dy, c in ((28, 0, 3), (28, 1, 3), (29, 1, 3), (30, 1, 3), (31, 1, 3), (32, 1, 3), (28, 2, 2), (29, 2, 2), (28, 3, 1), (29, 3, 1)):
			hand.put(x, y + dy, skin[c])
		hand.outline(G[0])
		arm.over(hand)

	art = Art(W, H)
	art.over(body)
	art.over(head)
	art.over(cape)
	soft = beard.m
	art.px[grow(soft) & ~soft & art.m] = (*G[2], 255)
	art.over(beard)
	art.over(arm)

	# outline that thins out with the mist
	m = art.px[..., 3] > 40
	ring = grow(m) & ~m
	alpha = np.clip(235 - np.clip(ys - 32, 0, 20) * 11, 60, 235).astype(np.uint8)
	art.px[ring] = 0
	art.px[ring, :3] = GLINE
	art.px[ring, 3] = alpha[ring]
	# the soft light round it
	m = art.px[..., 3] > 0
	g1 = grow(m) & ~m
	g2 = grow(grow(m)) & ~m & ~g1
	for ring, a in ((g1, 80), (g2, 32)):
		art.px[ring] = (158, 218, 255, a)
	# motes that drift up out of the tails
	for i, (x, y) in enumerate(((28, 43), (4, 37), (26, 34), (29, 9), (3, 13))):
		u = (t + i * .23) % 1
		yy = y - round(u * 5)
		art.put(x + round(math.sin(u * 5 + i)), yy, (226, 248, 255), int(220 * math.sin(u * math.pi)) + 20)

	out = Art(W, H)
	out.over(art, 0, bob - 1)
	return out


# ---------------------------------------------------------------- 2. the ship

BASE = 89
HX0, HX1 = 24, 128


def sheer(x):
	"""The top edge of the hull."""
	u = (x - 76) / 52
	return 63 - 9 * u ** 4 - 2 * u * u


def keel(x):
	u = (x - 76) / 54
	return 83 - 9 * abs(u) ** 5


def hull_mask(a, top=sheer, x0=HX0, x1=HX1):
	ys, xs = a.yx
	t = np.array([top(x) for x in range(a.w)])
	b = np.array([keel(x) for x in range(a.w)])
	return (ys >= np.round(t)[None, :]) & (ys <= np.round(b)[None, :]) & (xs >= x0) & (xs <= x1)


def planks(a, m, ragged=False):
	"""Overlapping strakes that follow the sheer."""
	ys, xs = a.yx
	t = np.array([sheer(x) for x in range(a.w)])
	b = np.array([keel(x) for x in range(a.w)])
	v = np.clip((ys - t[None, :]) / (b - t)[None, :], 0, 1)
	s = v * 4.9
	k = np.floor(s)
	part = s - k
	u = (xs - HX0) / (HX1 - HX0)
	field = 3.7 - v * 1.9 - np.clip(u - .7, 0, 1) * 2.2 + np.clip(.3 - u, 0, 1) * 1.2
	field = field + (part < .34) * .8 - (part > .74) * 1.7
	# butt joints and grain
	seg = (xs.astype(int) + k.astype(int) * 13) % 29
	field = field - (seg == 0) * 1.4 - (((xs.astype(int) * 7 + ys.astype(int) * 3) % 23) < 2) * .5 * (part < .7)
	a.tone(m, WOOD, field)
	nails = ((seg == 2) | (seg == 27)) & (part > .3) & (part < .55)
	a.tone(m & nails, WOOD, 5)
	a.tone(m & (ys >= b[None, :] - 1.2), WOOD, 0)


def rail(a, x0=HX0, x1=HX1):
	for x in range(x0, x1 + 1):
		y = round(sheer(x))
		a.put(x, y - 1, WOOD[5] if x < 100 else WOOD[4])
		a.put(x, y, WOOD[4] if x < 100 else WOOD[3])
		a.put(x, y + 1, WOOD[1])


def stem(a, carved=True):
	"""The bow at the left rises into the dragon's neck."""
	lay = Art(a.w, a.h)
	ys, xs = a.yx
	pts = [(33, 78), (25, 72), (21, 65), (19, 56), (19, 48), (21, 42), (19, 37)]
	m = lay.stroke(pts, [9, 9, 8, 7, 6, 6, 6]) if carved else lay.stroke(pts[:-3], [6, 6, 5, 4])
	lay.tone(m, WOOD, 2.4)
	lay.tone(left_edge(m, 2), WOOD, 3.8)
	lay.tone(left_edge(m), WOOD, 4.6)
	lay.tone(right_edge(m, 2), WOOD, 1.2)
	if carved:
		# scales on the throat
		lay.tone(m & (((ys + (xs // 2)) % 4) == 0) & (ys < 70) & ~left_edge(m, 2), WOOD, 1.2)
		for y in range(40, 68, 5):          # the crest down the back of the neck
			x = np.where(m[y])[0].max()
			lay.put(x + 1, y, GOLD[3]); lay.put(x + 2, y - 1, GOLD[2]); lay.put(x + 1, y + 1, GOLD[1])
	lay.outline()
	a.over(lay)


DRAGON = [
	"..............55.......",
	"...........55.54.......",
	"............5544..55...",
	"..........33355..543...",
	"........3455554.544....",
	".......455555555443....",
	"......45oKy45554433....",
	"...4555KKK44444433.....",
	".4555554444443333......",
	"45n55444433333322......",
	"4555444333322233222....",
	".3wrwrwrr222 .33322....",
	"..rrrrrrr1.....33322...",
	"..wrwrr11.....333322...",
	".43333221.....33322....",
	"..3332211.....33322....",
]


def dragon_head(a, x=5, y=23):
	lay = Art(a.w, a.h)
	lay.grid(DRAGON, x, y, {"1": WOOD[1], "2": WOOD[2], "3": WOOD[3], "4": WOOD[4], "5": WOOD[5], " ": WOOD[1],
		"o": (255, 236, 130), "y": (232, 150, 40), "K": (40, 16, 30), "n": WOOD[0], "r": (120, 26, 40), "w": CREAM[4]})
	lay.outline()
	a.over(lay)


def stern(a, curl=True):
	lay = Art(a.w, a.h)
	ys, xs = a.yx
	pts = [(118, 79), (126, 73), (131, 65), (133, 56), (133, 48)]
	w = [9, 9, 8, 6, 5]
	if curl:
		pts += [(135, 43), (139, 41), (143, 43), (143, 47), (140, 49), (138, 47)]
		w += [5, 5, 4, 4, 3, 2]
	else:
		pts, w = pts[:3], [6, 6, 5]
	m = lay.stroke(pts, w)
	lay.tone(m, WOOD, 2.6)
	lay.tone(left_edge(m, 2), WOOD, 3.7)
	lay.tone(top_edge(m), WOOD, 4.5)
	lay.tone(right_edge(m, 2), WOOD, 1.2)
	lay.outline()
	a.over(lay)


def beam(a, x0, y0, x1, y1, w=3, ramp=WOOD, base=3):
	"""A squared timber, lit on its upper left."""
	lay = Art(a.w, a.h)
	m = lay.stroke([(x0, y0), (x1, y1)], w)
	lay.tone(m, ramp, base)
	lay.tone(left_edge(m) | top_edge(m), ramp, base + 1.4)
	lay.tone((right_edge(m) | bottom_edge(m)) & ~left_edge(m), ramp, base - 1.4)
	lay.outline()
	a.over(lay)


def shields(a):
	kinds = [(RED, GOLD), (GOLD, STEEL), (STEEL, RED), (GREEN, GOLD), (RED, CREAM), (GOLD, WOOD), (STEEL, GOLD)]
	for i, (face, boss) in enumerate(kinds):
		cx = 38 + i * 13
		cy = round(sheer(cx)) + 4
		lay = Art(a.w, a.h)
		ys, xs = lay.yx
		d = np.hypot(xs - cx, ys - cy)
		m = d <= 5.3
		lit = (cx - xs + cy - ys) / 4.5
		base = 3 if face is not STEEL else 2.4
		lay.tone(m, face, base + lit)
		lay.tone(m & (d > 3.7), STEEL, 1.2 + lit * 1.3)
		if i % 2 == 0:
			lay.tone(m & (d <= 3.6) & ((np.abs(xs - cx) < .6) | (np.abs(ys - cy) < .6)), CREAM, 2.5 + lit)
		lay.tone(d <= 1.6, boss, 3 + lit * 1.6)
		lay.put(cx - 1, cy - 1, (255, 252, 232))
		lay.outline()
		a.over(lay)


def mast(a, top=6, yard=True):
	beam(a, 76, 66, 76, top, 4, WOOD, 2.8)
	for x in (74, 75, 76, 77, 78):
		a.put(x, top - 1, GOLD[3 if x < 77 else 2])
	a.put(75, top - 2, GOLD[4]); a.put(76, top - 2, GOLD[3]); a.put(77, top - 2, GOLD[2])


def rigging(a, top):
	for x1, y1 in ((17, 40), (133, 50), (58, 63), (100, 63)):
		a.line(76, top + 1, x1, y1, ROPE[0])


def furled(a):
	beam(a, 46, 17, 106, 17, 3, WOOD, 3)
	lay = Art(a.w, a.h)
	ys, xs = lay.yx
	m = np.zeros((a.h, a.w), bool)
	for x in range(48, 105):
		u = ((x - 48) % 14) / 14
		h = 6 + round(2.6 * math.sin(u * math.pi))
		if x in (48, 104):
			h -= 3
		m[19:19 + h, x] = True
	stripe = ((xs.astype(int) - 48) // 7) % 2
	light = 3.3 - (ys - 19) * .42 + np.sin((xs - 48) / 14 * math.pi * 2 + 1) * .5
	lay.tone(m & (stripe == 0), RED, light)
	lay.tone(m & (stripe == 1), CREAM, light + .3)
	for x in (48, 62, 76, 90, 104):
		for y in range(16, 26):
			if m[y, x] or y < 19:
				lay.put(x, y, ROPE[2 if y < 20 else 1])
	lay.outline()
	a.over(lay)


def pennant(a, top):
	lay = Art(a.w, a.h)
	m = lay.poly([(79, top - 1), (86, top - 1), (93, top), (100, top + 2), (92, top + 3), (86, top + 5), (79, top + 4)])
	ys, _ = lay.yx
	lay.tone(m, RED, 3.6 - (ys - top) * .45)
	lay.line(80, top + 2, 92, top + 2, GOLD[3])
	lay.outline()
	a.over(lay)


def keel_blocks(a, xs=(46, 66, 88, 108)):
	for x in xs:
		beam(a, x - 4, BASE - 2, x + 4, BASE - 2, 3, WOOD, 2)
		beam(a, x - 3, BASE - 5, x + 3, BASE - 5, 3, WOOD, 2.6)


def props(a, pairs):
	for x0, y0, x1 in pairs:
		beam(a, x0, y0, x1, BASE - 2, 3, WOOD, 3)
		a.line(x1 - 3, BASE, x1 + 3, BASE, WOOD[1])


def ribs(a, low=0.0):
	"""The frames of the hull; the far side shows between them, darker."""
	for x in range(36, 122, 10):
		top = sheer(x) + 3
		beam(a, x + 6, top + 4, x + 3, keel(x) - 6, 2, WOOD, 1.2)
	for x in range(32, 126, 10):
		top = sheer(x) + 1
		lay = Art(a.w, a.h)
		m = lay.stroke([(x - 1, top), (x, top + (keel(x) - top) * .6), (x + 3, keel(x) - 2)], [4, 4, 4])
		lay.tone(m, WOOD, 3.3)
		lay.tone(left_edge(m), WOOD, 4.8)
		lay.tone(right_edge(m), WOOD, 2)
		lay.outline()
		a.over(lay)


def keel_timber(a):
	pts = [(x, keel(x) - 2) for x in range(32, 123, 6)]
	lay = Art(a.w, a.h)
	m = lay.stroke(pts, 5)
	lay.tone(m, WOOD, 2.6)
	lay.tone(top_edge(m), WOOD, 4.4)
	lay.tone(bottom_edge(m, 2), WOOD, 1.2)
	lay.outline()
	a.over(lay)


def whole_hull(a):
	lay = Art(a.w, a.h)
	m = hull_mask(lay)
	planks(lay, m)
	rail(lay)
	lay.outline()
	stern(a)
	stem(a)
	a.over(lay)
	dragon_head(a)


def ladder(a, x, top, lean=5):
	beam(a, x, BASE - 1, x + lean, top, 2, WOOD, 3.4)
	beam(a, x + 7, BASE - 1, x + 7 + lean, top, 2, WOOD, 2.6)
	for y in range(BASE - 6, top + 2, -5):
		t = (BASE - 1 - y) / (BASE - 1 - top)
		a.line(x + lean * t + 1, y, x + 6 + lean * t, y, WOOD[4])


def ship_keel():
	a = Art(150, 90)
	# the far stem and stern posts
	stem(a, carved=False)
	stern(a, curl=False)
	beam(a, 21, 60, 20, 47, 4)
	beam(a, 131, 65, 133, 50, 4)
	ribs(a)
	# a ribband that ties the frames together
	for x0 in range(30, 124, 8):
		beam(a, x0, sheer(x0) + 2, x0 + 8, sheer(x0 + 8) + 2, 2, WOOD, 2.6)
	keel_timber(a)
	keel_blocks(a)
	props(a, ((30, 70, 16), (58, 76, 50), (98, 76, 106), (128, 68, 142)))
	return a


def ship_half():
	a = Art(150, 90)
	stern(a, curl=False)
	beam(a, 131, 65, 133, 50, 4)
	ribs(a)
	for x0 in range(30, 124, 8):
		beam(a, x0, sheer(x0) + 2, x0 + 8, sheer(x0 + 8) + 2, 2, WOOD, 2.6)
	lay = Art(150, 90)
	# strakes laid from the keel up, the upper ones still short
	ys, xs = lay.yx
	edge = np.where(xs < 66, 73, np.where(xs < 96, 69, 76))
	m = hull_mask(lay) & (ys >= edge)
	planks(lay, m)
	lay.tone(top_edge(m), WOOD, 5)
	lay.outline()
	stem(a, carved=False)
	a.over(lay)
	beam(a, 21, 60, 20, 47, 4)
	keel_blocks(a)
	# scaffold at both ends, a plank walk on it
	for x in (11, 40):
		beam(a, x, BASE - 1, x, 44, 3, WOOD, 3)
	beam(a, 11, 64, 40, 82, 2, WOOD, 2)
	beam(a, 6, 60, 47, 60, 3, WOOD, 3.6)
	for x in (112, 141):
		beam(a, x, BASE - 1, x, 50, 3, WOOD, 3)
	beam(a, 112, 84, 141, 68, 2, WOOD, 2)
	beam(a, 106, 66, 146, 66, 3, WOOD, 3.6)
	ladder(a, 66, 66)
	# a stack of boards waiting
	for i, (x0, x1) in enumerate(((86, 108), (88, 106), (87, 103))):
		beam(a, x0, BASE - 2 - i * 3, x1, BASE - 2 - i * 3, 2, WOOD, 4 - (i == 0))
	return a


def ship_hull():
	a = Art(150, 90)
	mast(a, 8)
	a.line(76, 9, 19, 40, ROPE[0]); a.line(76, 9, 134, 46, ROPE[0])
	whole_hull(a)
	keel_blocks(a)
	props(a, ((36, 72, 26), (62, 76, 55), (94, 76, 101), (120, 72, 131)))
	return a


def ship_done():
	a = Art(150, 90)
	mast(a, 8)
	rigging(a, 8)
	furled(a)
	pennant(a, 4)
	whole_hull(a)
	shields(a)
	# rollers under the keel
	for x in (40, 56, 72, 88, 104, 118):
		lay = Art(150, 90)
		ys, xs = lay.yx
		cy = BASE - 4
		d = np.hypot(xs - x, ys - cy)
		lay.tone(d <= 3.6, WOOD, 2.2 + (x - xs + cy - ys) / 3.5)
		lay.tone(d <= 2.2, WOOD, 4.6 + (x - xs + cy - ys) / 4)
		lay.put(x, cy, WOOD[2])
		lay.outline()
		a.over(lay)
	a.line(20, BASE, 134, BASE, (60, 40, 36))
	return a


def tuft(a, x, h, seed, wide=5):
	r = random.Random(seed)
	lay = Art(a.w, a.h)
	for i in range(-wide, wide + 1, 2):
		tall = max(2, int(h * (1 - abs(i) / (wide + 2)) + r.randint(-1, 1)))
		lean = r.choice([-2, -1, 0, 1, 2])
		m = lay.stroke([(x + i, BASE), (x + i + lean, BASE - tall)], [2, 1])
		lay.tone(m, GREEN, 3 + (i < 0) - (r.random() < .35))
		lay.put(x + i + lean, BASE - tall, GREEN[5])
	lay.fill(lay.rect(x - wide, BASE - 1, x + wide, BASE) & lay.m, GREEN[2])
	lay.outline(GREEN[0])
	a.over(lay)


def ship_wreck():
	a = Art(150, 90)
	# the snapped mast: a stump, and the rest lying over the stern
	beam(a, 75, 80, 73, 48, 5, WOOD, 2.4)
	for x, y in ((71, 46), (72, 45), (74, 47), (75, 44), (73, 46), (74, 46), (72, 47)):
		a.put(x, y, WOOD[5])
	beam(a, 80, 50, 139, 79, 4, WOOD, 2.8)
	# the two broken halves, each slumped and settled into the ground
	full = Art(150, 90)
	m = hull_mask(full)
	planks(full, m)
	rail(full)
	rend = random.Random(5)
	jag = [rend.randint(-3, 3) for _ in range(90 // 3 + 2)]

	def half(x0, x1, cut_right, drop, slope, pivot):
		out = Art(150, 90)
		for x in range(x0, x1 + 1):
			dy = drop + round((x - pivot) * slope)
			for y in range(90):
				j = jag[y // 3]
				if cut_right and x > x1 - 4 + j:
					continue
				if not cut_right and x < x0 + 4 + j:
					continue
				yy = y + dy
				# holes where strakes are gone
				if full.px[y, x, 3] and 0 <= yy <= BASE - 1:
					out.px[yy, x] = full.px[y, x]
		for hx, hy, hw, hh in ((44, 73, 11, 4), (58, 70, 7, 3), (105, 74, 13, 4), (94, 70, 6, 3)):
			if x0 <= hx <= x1:
				dy = drop + round((hx - pivot) * slope)
				hole = out.poly([(hx, hy + dy), (hx + 3, hy - 2 + dy), (hx + hw, hy - 1 + dy), (hx + hw - 2, hy + hh + dy), (hx + 2, hy + hh - 1 + dy)]) & out.m
				out.tone(hole, WOOD, 0)
				for rx in range(hx + 2, hx + hw - 1, 4):
					out.fill(out.rect(rx, hy - 2 + dy, rx + 1, hy + hh + dy) & hole, WOOD[2])
		return out.outline()

	right = half(80, HX1, False, 7, -.02, 100)
	tail = Art(150, 90)
	stern(tail)
	a.over(tail, 0, 8)
	a.over(right)
	left = half(HX0, 72, True, 3, .16, 48)
	neck = Art(150, 90)
	stem(neck, carved=False)
	a.over(neck, 0, 3)
	a.over(left)
	# ribs standing bare in the gap
	for x, top, lean in ((71, 66, -3), (78, 70, 1), (85, 68, 4)):
		beam(a, x, BASE - 3, x + lean, top, 3, WOOD, 3)
	# a torn rag of the striped sail over the broken mast
	lay = Art(150, 90)
	ys, xs = lay.yx
	rag = lay.poly([(96, 57), (104, 61), (114, 66), (112, 75), (108, 72), (106, 81), (102, 73), (99, 77), (97, 68), (93, 70)])
	stripe = ((xs.astype(int) + (ys.astype(int) // 6) - 93) // 5) % 2
	light = 3.2 - (ys - 57) * .09 + np.sin(xs * .8) * .7
	lay.tone(rag & (stripe == 0), RED, light)
	lay.tone(rag & (stripe == 1), CREAM, light + .2)
	lay.outline()
	a.over(lay)
	# the dragon's head in the grass, and planks about
	head = Art(150, 90)
	dragon_head(head, 2, 73)
	a.over(head)
	beam(a, 4, 86, 22, 79, 3, WOOD, 3.4)
	beam(a, 126, 87, 146, 85, 3, WOOD, 3.2)
	beam(a, 133, 82, 140, 72, 3, WOOD, 2.8)
	beam(a, 62, 87, 80, 84, 3, WOOD, 3.8)
	for x, h, seed, wide in ((8, 8, 1, 6), (27, 11, 2, 8), (41, 9, 3, 7), (55, 7, 4, 6), (68, 10, 5, 5), (90, 8, 6, 7), (104, 11, 7, 8), (119, 9, 8, 7), (135, 10, 9, 6), (145, 6, 10, 3)):
		tuft(a, x, h, seed, wide)
	return a


def ship():
	return [ship_wreck(), ship_keel(), ship_half(), ship_hull(), ship_done()]


# ---------------------------------------------------------------- 3. the bell of the pier

def bell(frame):
	a = Art(26, 46)
	ang = [0, .42, .08, -.42, -.08][frame]
	# posts and the cross beam
	for x in (4, 21):
		beam(a, x, 44, x, 11, 3, WOOD, 3)
		beam(a, x - 2, 44, x + 2, 44, 2, STONE, 2.6)
	beam(a, 6, 17, 9, 13, 2, WOOD, 2.4)
	beam(a, 19, 17, 16, 13, 2, WOOD, 2.4)
	beam(a, 3, 12, 22, 12, 3, WOOD, 3.2)
	# the little roof of shingles
	roof = Art(26, 46)
	ys, xs = roof.yx
	m = roof.poly([(12, 1), (13, 1), (24, 9), (24, 10), (1, 10), (1, 9)])
	field = np.where(xs < 13, 3.4, 2.0) - ((ys.astype(int) % 3) == 0) * 1.3 + (((xs.astype(int) + (ys.astype(int) // 3) * 2) % 4) == 0) * -.8
	roof.tone(m, RED, field)
	roof.tone(top_edge(m), RED, 4)
	roof.fill(roof.rect(1, 10, 24, 10) & m, WOOD[1])
	roof.put(12, 1, GOLD[4]); roof.put(13, 1, GOLD[3])
	roof.outline()
	a.over(roof)
	# the rope from the tongue, then the bell over it
	pivot = 14
	dx = lambda y, k=1.0: round(ang * k * (y - pivot))
	clap = dx(27, 1.7)
	sag = [0, -1, 0, 1, 0][frame]
	for y in range(27, 41):
		t = (y - 27) / 13
		a.put(12.5 + clap * (1 - t) + sag * math.sin(t * math.pi), y, ROPE[2 if y % 3 else 1])
		a.put(13.5 + clap * (1 - t) + sag * math.sin(t * math.pi), y, ROPE[0])
	for y in (39, 40, 41):
		a.put(12, y, ROPE[2]); a.put(13, y, ROPE[1]); a.put(14, y, ROPE[0])
	lay = Art(26, 46)
	# half widths of the bell, row by row from its crown
	halves = [2, 3, 4, 4, 4, 5, 5, 5, 6, 7, 8]
	for i, half in enumerate(halves):
		y = 16 + i
		for x in range(13 - half, 13 + half):
			u = (x - (13 - half)) / (2 * half - 1)
			tone = [2.2, 4.4, 3.6, 3, 2.4, 1.6, 1.4][min(6, int(u * 7))]
			if i == 0:
				tone += .6
			if i == 8:
				tone -= 1.3
			if i == 10:
				tone = 4.3 if u < .35 else 3 if u < .7 else 1.6
			lay.put(x + dx(y), y, GOLD[max(0, min(5, int(round(tone))))])
	lay.put(10 + dx(19), 19, GOLD[5]); lay.put(10 + dx(20), 20, GOLD[5])
	for y in (14, 15):
		lay.put(12 + dx(y), y, STEEL[2]); lay.put(13 + dx(y), y, STEEL[1])
	lay.outline()
	a.over(lay)
	tongue = Art(26, 46)
	for x in (12, 13):
		for y in (28, 29):
			tongue.put(x + clap, y, STEEL[3 if (x, y) == (12, 28) else 1])
	tongue.outline()
	a.over(tongue)
	# rings of sound, on the side the bell has swung to
	sides = [(), (-1,), (-1, 1), (1,), (-1, 1)][frame]
	for s in sides:
		arc = Art(26, 46)
		for x, y in ((0, -2), (1, -1), (1, 0), (1, 1), (0, 2)):
			arc.put((1 if s < 0 else 24) + s * x, 31 + y, GOLD[4])
		arc.outline(GOLD[0])
		a.over(arc)
	return a


# ---------------------------------------------------------------- 4. the mines

QUARRY = [(36, 34, 58), (58, 56, 82), (86, 84, 106), (118, 116, 130), (154, 150, 152), (192, 186, 176)]
IRON = [(32, 22, 42), (50, 36, 54), (72, 52, 66), (98, 72, 76), (128, 96, 90), (162, 128, 112)]


def facet(a, pts, ramp, tone, crack=None):
	lay = Art(a.w, a.h)
	m = lay.poly(pts)
	ys, _ = lay.yx
	lay.tone(m, ramp, tone)
	lay.tone(top_edge(m, 2), ramp, tone + 1.1)
	lay.tone(left_edge(m), ramp, tone + .9)
	lay.tone(right_edge(m, 2) | bottom_edge(m), ramp, tone - 1)
	a.over(lay)


def outcrop(ramp, seed):
	a = Art(84, 64)
	ground = 63
	whole = [(1, ground), (3, 48), (9, 44), (10, 30), (18, 24), (22, 12), (32, 8), (38, 3), (48, 6), (53, 13), (62, 14), (66, 26), (74, 30), (76, 44), (82, 50), (83, ground)]
	facet(a, whole, ramp, 2)
	blocks = [
		([(22, 12), (32, 8), (38, 3), (41, 12), (34, 20), (24, 22)], 3.1),
		([(38, 3), (48, 6), (53, 13), (46, 18), (41, 12)], 2.3),
		([(10, 30), (18, 24), (24, 22), (27, 33), (20, 42), (9, 44)], 3),
		([(3, 48), (9, 44), (20, 42), (18, 56), (12, ground), (1, ground)], 2.4),
		([(46, 18), (53, 13), (62, 14), (66, 26), (57, 30), (48, 26)], 2.1),
		([(57, 30), (66, 26), (74, 30), (76, 44), (66, 46), (60, 40)], 1.6),
		([(62, 48), (76, 44), (82, 50), (83, ground), (66, ground)], 1.5),
		([(24, 22), (34, 20), (46, 18), (48, 26), (38, 28), (27, 28)], 2.6),
	]
	for pts, tone in blocks:
		facet(a, pts, ramp, tone)
	rnd = random.Random(seed)
	for x0, y0, x1, y1 in ((30, 13, 27, 20), (55, 18, 58, 27), (14, 33, 17, 39), (70, 34, 68, 42), (8, 50, 11, 57), (74, 52, 71, 60), (43, 8, 45, 14)):
		a.line(x0, y0, (x0 + x1) // 2 + rnd.randint(-1, 1), (y0 + y1) // 2, ramp[0])
		a.line((x0 + x1) // 2, (y0 + y1) // 2, x1, y1, ramp[0])
		a.line(x0 + 1, y0 + 1, x1 + 1, y1, ramp[4])
	return a


def moss(a, spots):
	for x, y, n in spots:
		for i in range(n):
			top = y
			while top < a.h - 1 and not a.px[top, x + i, 3]:
				top += 1
			a.put(x + i, top, GREEN[4 if i < n / 2 else 3])
			a.put(x + i, top + 1, GREEN[3 if i % 3 else 2])
			if i % 3 == 1:
				a.put(x + i, top + 2, GREEN[2])


def rubble(a, x, y, w, h, ramp, tone=3):
	lay = Art(a.w, a.h)
	m = lay.poly([(x, y + h), (x + 1, y + h * .35), (x + w * .35, y), (x + w * .75, y + h * .1), (x + w, y + h * .55), (x + w - 1, y + h)])
	lay.tone(m, ramp, tone - .6)
	lay.tone(m & shift(m, 2, 2) == False, ramp, tone - .6) if False else None
	lay.tone(top_edge(m, max(1, h // 2)) & ~right_edge(m, max(1, w // 2)), ramp, tone + 1)
	lay.tone(top_edge(m), ramp, tone + 1.8)
	lay.tone(bottom_edge(m), ramp, tone - 1.6)
	lay.outline()
	a.over(lay)


def portal(a, iron, work, flicker):
	x0, x1, top, ground = 24, 50, 30, 63
	hole = Art(a.w, a.h)
	m = hole.poly([(x0 + 1, ground), (x0 + 2, top + 4), (x0 + 7, top), (x1 - 7, top), (x1 - 2, top + 4), (x1 - 1, ground)])
	hole.fill(m, (26, 16, 34))
	ys, xs = hole.yx
	if work:
		d = np.hypot((xs - 30) / 1.2, ys - 42)
		b = bayer(a.h, a.w)
		hole.fill(m & (d + b * 3 < 15 + flicker), (50, 28, 38))
		hole.fill(m & (d + b * 3 < 9 + flicker), (84, 44, 40))
		# props further in
		for x in (31, 43):
			hole.fill(hole.rect(x, top + 8, x + 1, ground) & m, (66, 36, 36))
		hole.fill(hole.rect(31, top + 8, 44, top + 9) & m, (78, 44, 38))
	else:
		hole.fill(m & (ys > ground - 8), (40, 28, 46))
	a.over(hole)
	for x in (x0, x1):
		beam(a, x, ground - 1, x, top + 1, 4, WOOD, 3 if x == x0 else 2.6)
		beam(a, x - 2, ground - 1, x + 2, ground - 1, 3, STONE, 2.6)
	beam(a, x0, top + 9, x0 + 7, top + 1, 3, WOOD, 2.2)
	beam(a, x1, top + 9, x1 - 7, top + 1, 3, WOOD, 2.2)
	beam(a, x0 - 4, top - 1, x1 + 4, top - 1, 5, WOOD, 3.2)
	for x in (x0 - 2, x1 + 2):
		a.put(x, top - 2, STEEL[4]); a.put(x, top - 1, STEEL[1])
	if iron:
		for x in (x0, x1):
			for y in (top + 14, top + 26):
				for i in range(-1, 3):
					a.put(x + i, y, STEEL[3 if i < 1 else 1]); a.put(x + i, y + 1, STEEL[0])
		for x in (x0 + 5, x1 - 5):
			for y in range(top - 3, top + 2):
				a.put(x, y, STEEL[2]); a.put(x + 1, y, STEEL[1])
			a.put(x, top - 2, STEEL[4])


def boards(a, iron):
	beam(a, 23, 37, 52, 58, 4, WOOD, 3)
	beam(a, 23, 57, 52, 40, 4, WOOD, 3.4)
	beam(a, 24, 48, 50, 49, 3, WOOD, 2.6)
	for x, y in ((25, 38), (49, 56), (25, 55), (49, 42), (37, 48)):
		a.put(x, y, STEEL[4]); a.put(x + 1, y + 1, STEEL[0])
	if iron:
		# a chain and its lock
		for i in range(12):
			x, y = 25 + i * 2.2, 44 + math.sin(i / 11 * math.pi) * 5
			a.put(x, y, STEEL[3]); a.put(x + 1, y, STEEL[1]); a.put(x, y + 1, STEEL[0])
		lay = Art(a.w, a.h)
		lay.tone(lay.rect(35, 50, 40, 55), STEEL, 2)
		lay.tone(lay.rect(35, 50, 40, 51), STEEL, 3.4)
		lay.put(37, 53, STEEL[0]); lay.put(38, 53, STEEL[0])
		lay.outline()
		a.over(lay)


def lantern(a, x, y, flicker):
	lay = Art(a.w, a.h)
	ys, xs = lay.yx
	d = np.hypot(xs - x, ys - y - 2)
	lay.fill(d < 8.5 + flicker, (255, 176, 70), 34)
	lay.fill(d < 5.5 + flicker * .6, (255, 196, 90), 62)
	a.over(lay)
	a.line(x, y - 5, x, y - 3, STEEL[1])
	l = Art(a.w, a.h)
	l.fill(l.rect(x - 1, y - 2, x + 1, y - 2), STEEL[2])
	l.fill(l.rect(x - 2, y - 1, x + 2, y + 4), GOLD[3])
	l.fill(l.rect(x - 1, y, x + 1, y + 3), GOLD[4])
	l.fill(l.rect(x, y + 1 - flicker, x, y + 2), (255, 252, 224))
	l.fill(l.rect(x - 2, y + 5, x + 2, y + 5), STEEL[1])
	l.outline()
	a.over(l)


def cart(a, iron, x, jolt):
	ground = 63
	for i in range(x - 4, 83):
		a.put(i, ground, STEEL[3 if i % 7 else 1])
		if (i - x) % 6 == 0:
			a.put(i, ground - 1, WOOD[2]); a.put(i + 1, ground - 1, WOOD[1])
	load = Art(a.w, a.h)
	a_y = ground - 14 - jolt
	stones = [(x + 1, a_y - 3, 7, 6), (x + 13, a_y - 3, 7, 6), (x + 7, a_y - 6, 8, 7)]
	for n, (sx, sy, w, h) in enumerate(stones):
		rubble(load, sx, sy, w, h, IRON if iron else STONE, 2.8 if iron else 3.4)
		if iron:
			for dx, dy, c in ((2, 2, (214, 112, 52)), (3, 2, (246, 160, 76)), (4, 3, (168, 74, 48)), (w - 3, 4, (214, 112, 52))):
				load.put(sx + dx, sy + dy, c)
			load.put(sx + 3, sy + 1, (255, 214, 150))
	a.over(load)
	box = Art(a.w, a.h)
	ramp = STEEL if iron else WOOD
	m = box.poly([(x - 1, a_y + 1), (x + 22, a_y + 1), (x + 19, a_y + 10), (x + 2, a_y + 10)])
	_, xs = box.yx
	box.tone(m, WOOD, 3 - (xs - x) * .06 - ((xs.astype(int) - x) % 5 == 0) * 1.2)
	box.tone(box.rect(x - 1, a_y + 1, x + 22, a_y + 2) & m, ramp, 2.6 if iron else 4.6)
	for bx in (x + 3, x + 17):
		box.tone(box.rect(bx, a_y + 1, bx + 1, a_y + 10) & m, STEEL, 2 if bx < x + 10 else 1.2)
	box.tone(bottom_edge(m), ramp, 1)
	box.outline()
	a.over(box)
	for wx in (x + 5, x + 16):
		w = Art(a.w, a.h)
		ys, xs = w.yx
		cy = ground - 4
		d = np.hypot(xs - wx, ys - cy)
		w.tone(d <= 3.6, STEEL, 1.6 + (wx - xs + cy - ys) / 3)
		w.fill(d <= 1.5, STEEL[3])
		w.put(wx, cy, STEEL[0])
		w.outline()
		a.over(w)


def winch(a, turn):
	"""A windlass on a frame over the ledge, hauling a bucket."""
	beam(a, 62, 32, 67, 12, 2, WOOD, 3)
	beam(a, 76, 36, 69, 12, 2, WOOD, 2.2)
	beam(a, 62, 13, 80, 13, 3, WOOD, 3.2)
	lay = Art(a.w, a.h)
	ys, xs = lay.yx
	d = np.hypot(xs - 68, ys - 21)
	lay.tone(d <= 4.4, WOOD, 3 + (68 - xs + 21 - ys) / 4)
	lay.fill(d <= 2.6, ROPE[1])
	lay.outline()
	a.over(lay)
	ang = turn * math.pi / 4 + .3
	for s in (1, -1):
		a.line(68, 21, 68 + math.cos(ang) * 4 * s, 21 + math.sin(ang) * 4 * s, WOOD[5])
		a.line(68, 21, 68 - math.sin(ang) * 4 * s, 21 + math.cos(ang) * 4 * s, WOOD[4])
	a.put(68, 21, STEEL[3])
	length = 19 if turn == 0 else 14
	a.line(79, 14, 79, 14 + length, ROPE[1])
	b = Art(a.w, a.h)
	y = 14 + length
	m = b.poly([(76, y + 1), (82, y + 1), (81, y + 7), (77, y + 7)])
	b.tone(m, WOOD, 2.6)
	b.fill(b.rect(76, y + 2, 82, y + 2) & m, STEEL[3])
	b.fill(b.rect(77, y + 5, 81, y + 5) & m, STEEL[1])
	for x, c in ((77, (214, 112, 52)), (78, (246, 160, 76)), (79, IRON[4]), (80, (214, 112, 52))):
		b.put(x, y, c)
	b.outline()
	a.over(b)


def mine(frame):
	iron = frame >= 3
	work = frame not in (0, 3)
	step = (frame - 1) if not iron else (frame - 4)
	flicker = step if work else 0
	rock = outcrop(IRON if iron else QUARRY, 7 if iron else 3)
	if iron:
		# veins of rust that glint
		for path in (((12, 34), (17, 36), (21, 33), (26, 25), (31, 22)), ((54, 16), (58, 22), (57, 27), (63, 34), (71, 37)), ((5, 52), (10, 53), (15, 49)), ((66, 52), (71, 50), (77, 54)), ((35, 8), (39, 13), (44, 14))):
			for (ax, ay), (bx, by) in zip(path, path[1:]):
				rock.line(ax, ay, bx, by, (176, 84, 50))
				rock.line(ax, ay + 1, bx, by + 1, (108, 46, 46))
			for x, y in path[1:-1]:
				rock.put(x, y, (248, 166, 80)); rock.put(x + 1, y, (214, 112, 52))
	a = Art(84, 64)
	rock.outline()
	a.over(rock)
	if not iron:
		moss(a, [(33, 4, 10), (18, 20, 6), (58, 11, 7), (72, 28, 5), (4, 40, 5)])
	portal(a, iron, work, flicker)
	if work:
		lantern(a, 19, 40, flicker)
		if iron:
			winch(a, step)
		cart(a, iron, 55, step)
		for x, w, h in ((3, 8, 6), (10, 6, 4), (15, 5, 3)):
			rubble(a, x, 63 - h, w, h, IRON if iron else STONE, 3)
	else:
		boards(a, iron)
		for x, w, h in ((53, 10, 7), (61, 7, 5), (12, 8, 5), (68, 9, 6)):
			rubble(a, x, 63 - h, w, h, IRON if iron else STONE, 2.6 if iron else 3)
		for x, y, h in ((18, 63, 4), (21, 63, 6), (57, 63, 3), (78, 63, 5)):
			a.line(x, y, x - 1, y - h, GREEN[3]); a.line(x + 1, y, x + 2, y - h + 1, GREEN[2])
	return a


# ---------------------------------------------------------------- 5. the chart

PAPER = [(96, 62, 50), (134, 92, 62), (170, 128, 82), (198, 160, 106), (214, 182, 128), (224, 196, 142), (232, 208, 156)]


def chart():
	W, H = 384, 216
	a = Art(W, H)
	ys, xs = a.yx
	b = bayer(H, W)
	# the table: dark boards
	plank = (ys.astype(int) // 27)
	grain = vnoise(H, W, 3, 2) * .4 + np.roll(vnoise(H, W, 24, 3), 0, 1)
	table = [(28, 16, 24), (44, 25, 30), (60, 35, 34), (78, 46, 38), (100, 62, 44)]
	a.tone(np.ones((H, W), bool), table, 1.4 + grain * 1.2 + (plank % 2) * .5 - ((ys.astype(int) % 27) == 0) * 2 + ((ys.astype(int) % 27) == 1) * .7)
	for k in range(9):
		y = 11 + k * 27 % (H - 16)
		for x0 in (3 + k * 41 % 30, W - 40 + k * 17 % 30):
			a.line(x0, y, x0 + 7, y, table[0])
	# the sheet with its worn edge
	r = np.random.RandomState(9)

	def ragged(n, base):
		v = np.array([base])
		out = []
		cur = 0.0
		for i in range(n):
			if i % 3 == 0:
				cur = max(-2, min(2, cur + r.randint(-1, 2)))
			out.append(base + cur)
		return np.array(out)

	top, bot = ragged(W, 9), ragged(W, H - 10)
	lef, rig = ragged(H, 9), ragged(H, W - 10)
	for x0, w, deep in ((60, 9, 4), (250, 14, 3)):
		top[x0:x0 + w] += np.round(np.sin(np.linspace(0, math.pi, w)) * deep)
	for x0, w, deep in ((130, 8, -3), (310, 12, -4)):
		bot[x0:x0 + w] += np.round(np.sin(np.linspace(0, math.pi, w)) * deep)
	lef[140:152] += np.round(np.sin(np.linspace(0, math.pi, 12)) * 4)
	sheet = (ys >= top[None, :]) & (ys <= bot[None, :]) & (xs >= lef[:, None]) & (xs <= rig[:, None])
	# corners worn round
	for cx, cy in ((9, 9), (W - 10, 9), (9, H - 10), (W - 10, H - 10)):
		sheet &= np.hypot(xs - cx, ys - cy) > 6 + vnoise(H, W, 4, 11) * 3
	shade = shift(sheet, 3, 4) & ~sheet
	a.tone(shade, table, 0)
	edge = np.minimum.reduce([ys - top[None, :], bot[None, :] - ys, xs - lef[:, None], rig[:, None] - xs])
	blot = vnoise(H, W, 26, 4)
	fine = vnoise(H, W, 7, 5)
	field = 5.15 + (blot - .5) * 1.5 + (fine - .5) * .5
	field -= np.clip((22 - edge - (blot - .5) * 14) / 8, 0, 3)
	a.tone(sheet, PAPER, field + (b - .5) * .55)
	a.tone(sheet & (edge < 2), PAPER, 1.6 + (fine - .5) * 2)
	a.tone(sheet & (edge < 1), PAPER, .5)
	a.tone(top_edge(sheet) | left_edge(sheet), PAPER, 4)

	def ink(x, y, c, k):
		x, y = int(round(x)), int(round(y))
		if 0 <= x < W and 0 <= y < H and sheet[y, x]:
			base = a.px[y, x, :3].astype(float)
			a.px[y, x, :3] = (base * (1 - k) + np.array(c) * k).astype(np.uint8)

	brown = (112, 68, 52)
	# the double frame and the grid
	for inset, k in ((17, .55), (20, .3)):
		for x in range(inset, W - inset):
			ink(x, inset, brown, k); ink(x, H - 1 - inset, brown, k)
		for y in range(inset + 1, H - 1 - inset):
			ink(inset, y, brown, k); ink(W - 1 - inset, y, brown, k)
	for x in range(20, W - 20):
		if (x // 8) % 2 == 0:
			ink(x, 18, brown, .5); ink(x, 19, brown, .5); ink(x, H - 20, brown, .5); ink(x, H - 19, brown, .5)
	for y in range(20, H - 20):
		if (y // 8) % 2 == 0:
			for x in (18, 19, W - 20, W - 19):
				ink(x, y, brown, .5)
	for x in range(52, W - 40, 40):
		for y in range(21, H - 21):
			if y % 4 < 2:
				ink(x, y, brown, .13)
	for y in range(48, H - 30, 40):
		for x in range(21, W - 21):
			if x % 4 < 2:
				ink(x, y, brown, .13)
	# rhumb lines out of the rose
	cx, cy = W - 56, H - 54
	for i in range(16):
		ang = i * math.tau / 16
		for d in range(30, 420):
			x, y = cx + math.cos(ang) * d, cy + math.sin(ang) * d
			if 21 < x < W - 22 and 21 < y < H - 22 and d % 6 < 3:
				ink(x, y, brown, .1 if i % 2 else .16)
	# little waves
	rnd = random.Random(31)
	spots = []
	while len(spots) < 46:
		x, y = rnd.randint(28, W - 44), rnd.randint(28, H - 34)
		if math.hypot(x - cx, y - cy) < 38 or any(abs(x - p) < 24 and abs(y - q) < 14 for p, q in spots):
			continue
		spots.append((x, y))
		for row, (ox, oy) in enumerate(((0, 0), (5, 4))[:rnd.choice([1, 2, 2])]):
			for i, dy in enumerate((2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2)):
				ink(x + ox + i, y + oy + dy, brown, .34)
	# a sea serpent, far in the upper right
	sx, sy = W - 76, 40
	for hump in range(3):
		for i in range(0, 40):
			ang = math.pi + i / 39 * math.pi
			for t, k in ((0, .5), (1, .4), (2, .22)):
				ink(sx + hump * 14 + math.cos(ang) * (5 - t), sy + math.sin(ang) * (6 - t), brown, k)
	for j, row in enumerate((".....##...", "...#####..", "..##.####.", ".#########", "..##...###", ".#.....###", "#.#....###", ".......###", ".......###")):
		for i, ch in enumerate(row):
			if ch == "#":
				ink(sx - 18 + i, sy - 8 + j, brown, .55)
	for x, y in ((36, -1), (37, -2), (38, -3), (39, -4), (39, -5), (38, -6), (37, -6), (40, -2), (41, -1)):
		ink(sx + x, sy + y, brown, .55)
	for x in range(-18, 44):
		if x % 6 < 4:
			ink(sx + x, sy + 2, brown, .3)
	# the rose: eight points, the long ones split into a dark and a light half
	rose = Art(W, H)
	for r0, k in ((26, .5), (24, .28), (11, .4)):
		for i in range(720):
			ang = i * math.tau / 720
			ink(cx + math.cos(ang) * r0, cy + math.sin(ang) * r0, brown, k)
	for i in range(32):
		ang = i * math.tau / 32
		ink(cx + math.cos(ang) * 25, cy + math.sin(ang) * 25, brown, .7)
	for i, (length, width) in enumerate([(19, 5), (32, 6)] * 4):
		ang = (i // 2) * math.pi / 2 + (0 if i % 2 else math.pi / 4)
		ux, uy = math.cos(ang), math.sin(ang)
		tip = (cx + ux * length, cy + uy * length)
		for side, colour in ((1, (104, 58, 48)), (-1, (238, 214, 160))):
			m = rose.poly([(cx, cy), tip, (cx - uy * side * width * .75 + ux * width * .75, cy + ux * side * width * .75 + uy * width * .75)])
			rose.fill(m, colour if not (i == 7 and side == 1) else RED[2])
	rose.outline((120, 76, 56))
	m = rose.m & sheet
	a.px[m] = rose.px[m]
	d = np.hypot(xs - cx, ys - cy)
	a.tone(d <= 4, GOLD, 3 + (cx - xs + cy - ys) / 4)
	a.fill((d > 4) & (d <= 5), brown)
	a.grid(["r...r", "rr..r", "r.r.r", "r..rr", "r...r"], cx - 2, cy - 40, {"r": RED[1]})
	# brass pins at the corners
	for px_, py in ((14, 14), (W - 15, 14), (14, H - 15), (W - 15, H - 15)):
		d = np.hypot(xs - px_, ys - py)
		a.tone(shift(d <= 3, 1, 2), PAPER, 2)
		a.tone(d <= 3.4, GOLD, 2.6 + (px_ - xs + py - ys) / 2.2)
		a.fill((d > 3.4) & (d <= 4.3), GOLD[0])
		a.put(px_ - 1, py - 1, GOLD[5])
	return a


# ---------------------------------------------------------------- 6. the islands

def blob(cx, cy, rx, ry, seed, wobble=.16, n=22):
	r = random.Random(seed)
	pts = []
	for i in range(n):
		ang = i * math.tau / n
		k = 1 + r.uniform(-wobble, wobble)
		pts.append((cx + math.cos(ang) * rx * k, cy + math.sin(ang) * ry * k))
	return pts


def land(a, pts, top_ramp, side_ramp, beach, depth, seed, surface=2.6):
	"""An isle seen from a little above: foam, cliff or shore below, ground on top."""
	lay = Art(a.w, a.h)
	m = lay.poly(pts)
	side = m.copy()
	for i in range(1, depth + 1):
		side |= shift(m, 0, i)
	foam = grow(grow(grow(side))) & ~grow(grow(side))
	ys, xs = lay.yx
	b = ((xs.astype(int) // 3 + ys.astype(int)) % 4) != 0
	sea = Art(a.w, a.h)
	sea.fill(grow(grow(side)) & ~side, (86, 150, 156), 120)
	sea.fill(foam & b, (226, 240, 222), 210)
	a.over(sea)
	_, xs = lay.yx
	lay.tone(side, side_ramp, 2.6 - (xs - a.w / 2) / a.w * 3 - (((xs.astype(int) + seed) % 7) < 2) * 1)
	lay.tone(bottom_edge(side), side_ramp, .4)
	noise = vnoise(a.h, a.w, 5, seed)
	lay.tone(m, top_ramp, surface - (xs - a.w / 2) / a.w * 1.6 + (noise > .66) * 1 - (noise < .3) * 1)
	rim = m & ~(shift(m, 2, 0) & shift(m, -2, 0) & shift(m, 0, 2) & shift(m, 0, -2))
	if beach:
		lay.tone(rim, beach, 2.6 - (xs - a.w / 2) / a.w * 2)
		lay.tone(bottom_edge(m), beach, 3.4)
	else:
		lay.tone(top_edge(m), top_ramp, surface + 2)
		lay.tone(bottom_edge(m), top_ramp, surface + 1.6)
	lay.outline((46, 34, 52))
	a.over(lay)


def round_tree(a, x, y, r, seed):
	lay = Art(a.w, a.h)
	ys, xs = lay.yx
	lay.fill(lay.rect(x, y, x, y + 2), WOOD[2])
	m = np.hypot(xs - x, (ys - (y - r + 1)) * 1.1) <= r + .3
	lit = (x - xs + (y - r) - ys) / r
	lay.tone(m, GREEN, 2.5 + lit * 1.7)
	lay.put(x - r // 2, y - r - r // 3, GREEN[5])
	lay.outline((22, 44, 52))
	a.over(lay)


def fir(a, x, y, h, snow=False):
	ramp = [(20, 40, 58), (30, 66, 76), (48, 98, 92), (80, 134, 106), (132, 176, 132)]
	lay = Art(a.w, a.h)
	for i in range(h):
		half = max(0, (i + 1) // 2 - (1 if i % 3 == 0 else 0))
		for dx in range(-half, half + 1):
			lay.put(x + dx, y - h + i, ramp[3 if dx < 0 else 2 if dx == 0 else 1])
		if snow and i % 3 == 2 and half:
			lay.put(x - half, y - h + i, (226, 240, 250))
	lay.put(x, y - h, ramp[4])
	lay.put(x, y, WOOD[1])
	lay.outline((20, 34, 54))
	a.over(lay)


def crag(a, x, base, w, h, rock, seed, lean=0):
	"""A broken needle of rock: a ragged outline, a lit face and a shaded one."""
	r = random.Random(seed)
	lay = Art(a.w, a.h)
	tip = (x + lean, base - h)
	left = [(x - w / 2, base), (x - w * .4, base - h * .3), (x - w * .18 + lean * .4, base - h * .42), (x - w * .22 + lean * .7, base - h * .74), (x - 1 + lean * .8, base - h * .7), tip]
	right = [(x + lean * .9 + 2, base - h * .72), (x + lean * .7 + w * .24, base - h * .78), (x + w * .2 + lean * .5, base - h * .45), (x + w * .44, base - h * .32), (x + w / 2, base)]
	m = lay.poly(left + right)
	ridge = [tip, (x + lean * .6 + 1 + r.randint(-1, 1), base - h * .58), (x + lean * .3 - 1, base - h * .32), (x + 2, base)]
	dark = lay.poly(ridge + right[::-1]) & m
	lay.tone(m, rock, 3.2)
	lay.tone(left_edge(m), rock, 4.4)
	lay.tone(dark, rock, 1.2)
	for k in (.28, .55):
		y = round(base - h * k)
		lay.tone(lay.stroke([(x - w * .3, y), (x, y + 2)], 1) & m & ~dark, rock, 1.8)
		lay.tone(lay.stroke([(x + 2, y + 1), (x + w * .3, y - 1)], 1) & dark, rock, .2)
	lay.outline((34, 24, 44))
	a.over(lay)


def peak(a, x, base, w, h, rock, snow=None, seed=1, lean=0):
	"""A mountain with a lit face and a shaded face."""
	lay = Art(a.w, a.h)
	tip = (x + lean, base - h)
	lit = lay.poly([(x - w / 2, base), (x - w * .22, base - h * .5), tip, (x + lean * .4 + 1, base - h * .45), (x, base)])
	dark = lay.poly([tip, (x + w * .3, base - h * .55), (x + w / 2, base), (x, base), (x + lean * .4 + 1, base - h * .45)])
	lay.tone(dark, rock, 1.4)
	lay.tone(lit, rock, 3.4)
	lay.tone(left_edge(lit), rock, 4.4)
	if snow:
		ys, xs = lay.yx
		line = base - h * .55 + ((xs.astype(int) + seed) % 4 < 2) * 2
		lay.tone((lit | dark) & (ys < line), snow, 0)
		lay.tone(dark & (ys < line) & ~lit, snow, 1)
	lay.outline((34, 28, 52))
	a.over(lay)


def dead_tree(a, x, y, h):
	c = (62, 40, 50)
	a.line(x, y, x, y - h, c)
	a.line(x, y - h * .5, x - 3, y - h * .5 - 3, c)
	a.line(x, y - h * .7, x + 3, y - h * .7 - 2, c)
	a.line(x - 1, y, x - 1, y - h * .5, (150, 110, 100))


def island(n):
	a = Art(72, 54)
	sand = [(128, 92, 76), (168, 130, 90), (204, 170, 112), (232, 206, 142), (248, 230, 176)]
	if n == 0:          # the green isle, the smallest
		land(a, blob(35, 29, 20, 11, 2), GREEN[1:], [(70, 46, 50), (108, 74, 60), (150, 108, 72), (188, 148, 92)], sand, 3, 4, 2.4)
		for x, y, r in ((27, 25, 4), (35, 22, 5), (43, 26, 4), (22, 30, 3), (31, 31, 3), (48, 31, 3)):
			round_tree(a, x, y, r, x)
		for x, y in ((38, 34), (40, 35), (25, 36)):
			a.put(x, y, (246, 236, 180))
	elif n == 1:        # the ochre quarry
		ochre = [(92, 52, 50), (136, 82, 52), (178, 118, 58), (214, 158, 74), (238, 196, 102), (252, 224, 140)]
		land(a, blob(36, 32, 26, 12, 8, .14), ochre, ochre[:4], None, 5, 9, 2.8)
		# terraces stepping up
		for i, (cx, cy, rx, ry) in enumerate(((27, 30, 15, 7), (25, 26, 11, 5), (23, 22, 7, 3))):
			land_step = Art(72, 54)
			m = land_step.poly(blob(cx, cy, rx, ry, 20 + i, .12, 14))
			side = m | shift(m, 0, 1) | shift(m, 0, 2) | shift(m, 0, 3)
			_, xs = land_step.yx
			land_step.tone(side, ochre, 1.6 - (xs - cx) / rx * .8 - ((xs.astype(int) % 5) == 0))
			land_step.tone(m, ochre, 3.6 + i * .3 - (xs - cx) / rx * .6)
			land_step.tone(top_edge(m), ochre, 5)
			land_step.outline(ochre[0])
			a.over(land_step)
		# the arch
		arch = Art(72, 54)
		m = arch.poly([(42, 37), (42, 24), (45, 18), (50, 16), (56, 17), (60, 21), (61, 37), (56, 37), (55, 27), (52, 24), (49, 25), (47, 28), (47, 37)])
		ys, xs = arch.yx
		arch.tone(m, ochre, 3.3 - (xs - 50) / 8 - (((ys.astype(int)) % 6) == 0) * 1.2)
		arch.tone(top_edge(m, 2), ochre, 4.6)
		arch.tone(left_edge(m), ochre, 4.4)
		arch.outline((74, 40, 46))
		a.over(arch)
		for x, y, w in ((33, 37, 4), (38, 39, 3), (16, 36, 4)):
			rubble(a, x, y, w, 3, STONE, 3.4)
		round_tree(a, 58, 40, 2, 1)
	elif n == 2:        # snow and firs
		teal = [(28, 56, 70), (44, 88, 92), (66, 122, 108), (104, 156, 122), (156, 194, 150), (206, 228, 188)]
		rock = [(46, 52, 86), (68, 80, 116), (94, 112, 146), (130, 152, 178), (176, 196, 210)]
		snow = [(244, 250, 255), (170, 196, 232)]
		land(a, blob(36, 34, 28, 13, 14, .14), teal, rock[:4], [(70, 90, 110), (110, 140, 150), (160, 192, 190), (208, 228, 220), (240, 248, 240)], 4, 3, 2.3)
		peak(a, 48, 32, 22, 21, rock, snow, 2, 1)
		peak(a, 24, 31, 20, 18, rock, snow, 1, -1)
		peak(a, 36, 36, 26, 29, rock, snow, 3)
		for x, y, h in ((14, 37, 8), (19, 40, 9), (25, 41, 7), (30, 44, 8), (45, 41, 9), (51, 39, 8), (56, 41, 7), (60, 36, 8), (39, 45, 7), (11, 33, 6)):
			fir(a, x, y, h, True)
	elif n == 3:        # iron and rust
		rust = [(58, 32, 46), (92, 50, 48), (128, 72, 52), (164, 100, 60), (196, 136, 80), (224, 176, 112)]
		steel = [(36, 36, 56), (58, 60, 82), (88, 92, 112), (126, 132, 148), (172, 180, 188)]
		land(a, blob(36, 34, 27, 12, 31, .22, 24), rust, steel[:4], None, 5, 11, 2.4)
		crag(a, 20, 33, 15, 20, steel, 1, -4)
		crag(a, 51, 31, 15, 25, steel, 2, 4)
		crag(a, 36, 35, 19, 30, rust[1:], 3, 1)
		crag(a, 28, 39, 11, 13, steel, 4, -2)
		crag(a, 55, 40, 12, 14, rust[1:], 5, 3)
		for x, y, h in ((13, 38, 8), (45, 42, 9), (64, 35, 7), (22, 43, 6)):
			dead_tree(a, x, y, h)
		for x, y in ((38, 43), (39, 43), (52, 44), (33, 44)):
			a.put(x, y, (246, 150, 70))
		for x, y, w in ((26, 43, 4), (54, 43, 5)):
			rubble(a, x, y, w, 3, steel, 2.6)
	else:               # the last isle: violet and crimson, its spire broken
		violet = [(36, 18, 52), (60, 30, 76), (90, 42, 98), (126, 58, 112), (168, 80, 122), (212, 120, 134)]
		crimson = [(66, 16, 46), (112, 26, 56), (162, 42, 62), (206, 70, 66)]
		land(a, blob(36, 36, 29, 13, 42, .18, 26), violet, violet[:4], None, 5, 13, 2.4)
		crag(a, 17, 38, 17, 22, violet, 11, -3)
		crag(a, 56, 37, 19, 26, violet, 12, 3)
		crag(a, 13, 43, 10, 11, violet, 13, -2)
		# the spire
		s = Art(72, 54)
		m = s.poly([(28, 39), (30, 22), (31, 12), (33, 9), (34, 13), (37, 7), (38, 14), (41, 11), (41, 22), (44, 39)])
		ys, xs = s.yx
		s.tone(m, violet, 4.2 - (xs - 28) * .26 - (((ys.astype(int)) % 5) == 0) * .9)
		s.tone(left_edge(m), violet, 5)
		s.outline((30, 12, 40))
		for x, y in ((35, 17), (35, 18), (35, 19), (36, 25), (36, 26), (33, 30), (33, 31)):
			s.put(x, y, (255, 146, 190)); s.put(x + 1, y, (196, 54, 130))
		s.line(39, 20, 37, 30, violet[0]); s.line(37, 30, 39, 37, violet[0])
		a.over(s)
		# the fallen top, afloat above
		for pts in (((33, 3), (37, 1), (39, 3), (36, 5)), ((44, 8), (46, 6), (47, 9), (45, 10))):
			f = Art(72, 54)
			f.tone(f.poly(pts), violet, 3.6)
			f.outline((30, 12, 40))
			a.over(f)
		# rivers of crimson down the ground
		for path in (((36, 40), (33, 43), (35, 46), (31, 50)), ((42, 40), (48, 43), (55, 43), (60, 46))):
			for (ax, ay), (bx, by) in zip(path, path[1:]):
				a.line(ax, ay, bx, by, crimson[3])
				a.line(ax, ay + 1, bx, by + 1, crimson[1])
		crag(a, 22, 45, 9, 10, crimson, 14)
		crag(a, 51, 43, 9, 13, crimson, 15, 1)
		for x, y, h in ((27, 46, 6), (60, 41, 7), (43, 48, 5)):
			dead_tree(a, x, y, h)
	return a


# ---------------------------------------------------------------- 7. the marks on the chart

MARK_PAL = {
	"a": STONE[1], "b": STONE[2], "c": STONE[3], "d": STONE[4], "e": STONE[5],
	"k": (24, 10, 36), "m": (110, 24, 96), "p": (208, 40, 134), "P": (255, 112, 186), "Q": (255, 208, 232),
	"g": GREEN[3], "G": GREEN[4], "h": GREEN[5], "t": GREEN[1],
	"1": WOOD[1], "2": WOOD[2], "3": WOOD[3], "4": WOOD[4], "5": WOOD[5],
	"r": RED[1], "R": RED[2], "S": RED[3], "w": CREAM[3], "W": CREAM[4], "v": CREAM[2],
	"y": GOLD[2], "Y": GOLD[3], "z": GOLD[4], "Z": GOLD[5], "o": GOLD[1],
	"f": (122, 132, 176), "F": (166, 180, 212), "i": (210, 222, 240), "I": (244, 250, 255),
}

MARKS = [
	[  # the cave, open
		"....................",
		"....................",
		"........ddcc........",
		"......deeddccb......",
		".....deddcccbbb.....",
		"....dedcmmmmbbbb....",
		"....ddcmpPPpmbbb....",
		"...ddcmpPkkPpmbba...",
		"...dccmPkkkkPmbba...",
		"..ddcmpkkkkkkpmbaa..",
		"..dccmPkkkkkkPmbaa..",
		"..dccmpkQkkQkpmbaa..",
		".dccbmpkkkkkkpmabaa.",
		".dcbbmmkkkkkkmmaaaa.",
		".cbbaPpmpPPpmpPaaaa.",
		"....mpPpppppPpm.....",
		"......mmppppmm......",
		"....................",
		"....................",
		"....................",
	],
	[  # the cave, fallen in, a sprout on it
		"....................",
		"....................",
		"....................",
		".........h...hh.....",
		"........hGh.hGg.....",
		".........gGhGg......",
		"..........tgt.......",
		".......eed.g........",
		"......eddcbgee......",
		"......ddccbdddc.....",
		"....ee.bbbkdccbb....",
		"...eddckkaeddcbbee..",
		"...ddccbakddcbaeddc.",
		"..ddcbbakkkbbaaddcb.",
		".eeccbeedkaeedkccbb.",
		".edcbaddcbkddcbbbaa.",
		".ccbaaccbbaccbbaaaa.",
		"....................",
		"....................",
		"....................",
	],
	[  # the lighthouse that is not there yet
		"....................",
		".........ff.........",
		"........f..f........",
		".......f....f.......",
		"......ffffffff......",
		".......f.ff.f.......",
		".......f.ff.f.......",
		"......ffffffff......",
		".......f....f.......",
		"........ffff........",
		".......f....f.......",
		"....................",
		".......f....f.......",
		"......ffffffff......",
		"....................",
		"......f......f......",
		"....ff.f....f.ff....",
		"...f.....ff.....f...",
		"..ffffffffffffffff..",
		"....................",
	],
	[  # the lighthouse, lit
		".........SR.........",
		"........SRRr........",
		"..Z....SSRRrr....Z..",
		"...zz.11111111.zz...",
		".......ZzZz1z.......",
		"..zzzz.zZZz1z.zzzz..",
		".......ZzZz1y.......",
		"...zz.11111111.zz...",
		"..Z....WWwwvv....Z..",
		".......SSRRrr.......",
		".......SRRRrr.......",
		".......WWwwvv.......",
		"......WWWkkvvv......",
		"......SSRkkrrr......",
		"......SRRRRrrr......",
		".....deeddcccbb.....",
		"....deddccccbbbaa...",
		"...dddccbbbbaaaaaa..",
		"..FiIIFF..FiIIFF....",
		"....................",
	],
	[  # a little ship
		"....................",
		"....................",
		".........2..........",
		".........2RSR.......",
		".....2222322222.....",
		"......RSWWRRwv......",
		"......RSWWRRwv......",
		"......RSWWRRwv......",
		".55...RRWwRRwv...4..",
		".5345.rRwwrRvv..43..",
		"...33....2......33..",
		"....335445444444332.",
		"....2yRy3wWw3yRy321.",
		"....33333333333321..",
		".....222222222221...",
		"......1111111111....",
		"..FFii..FFii..FFii..",
		"....ff....ff....ff..",
		"....................",
		"....................",
	],
	[  # you are here: the crown on its pennant
		"...z....Z....z......",
		"...Yz..ZzY..zY......",
		"...YzZzzzzzzzY......",
		"...YSzzZbzzSzy......",
		"...oyyyyyyyyyo......",
		"....ZY..............",
		"....zySSSSS.........",
		"....zySSSRRSSS......",
		"....zyRRRzzRRRSSS...",
		"....zyRRzzzzRRRRSS..",
		"....zyRRRzzRRRRr....",
		"....zyrRRRRRRr......",
		"....zyrrrr.rr.......",
		"....zy..............",
		"....zy..............",
		"....zy..............",
		"....zy..............",
		"..bddddcb...........",
		".abccccbbba.........",
		"....................",
	],
	[  # fog: an isle nobody has seen, under lock
		"....................",
		".......iIIIi........",
		".....iIIIIIIi.ii....",
		"....iIIii33iiIIIi...",
		"...iIIi33..33iIIIi..",
		"..iIIi.3....3.iiFi..",
		"..iIFi.3....3.iFFi..",
		".iiFF.111111111FFii.",
		".iFFf.zzzzzzzy1ffFi.",
		"iIiff.zYYkkYYo1.fiIi",
		"IIIi..zYYkkYYo1.iIII",
		"IIii..zYYYkYYo1.iiII",
		"iiFF..yooooooo1.FFii",
		".FFfiIIIi....iIIIfF.",
		"..ffiIIIIIiiIIIIiff.",
		"....iiIIIIIIIIFFf...",
		".....fFFFFffFFff....",
		"......ffff..fff.....",
		"....................",
		"....................",
	],
	[  # a wall coming down
		"....................",
		"....................",
		"..ee.dd.............",
		"..ed.dc.............",
		"..ddkdcb....ee......",
		"..bbbbbbk...ed......",
		"..eddckeddc.........",
		"..dccbkddcb.....ee..",
		"..bbbbkbbbbk....db..",
		"..dkeddckeddc.......",
		"..ckddcbkddkb..ed...",
		"..bkbbbbkbkbb..cb...",
		"..eddckekddckeddc...",
		"..dccbkdkccbkkccbee.",
		"..bbbbkbbbbbkbbbbdc.",
		".gGdgbbaagGbbaagGba.",
		".tgtttgtttgttgtttgt.",
		"....................",
		"....................",
		"....................",
	],
]


def mark(n):
	a = Art(20, 20)
	a.grid(MARKS[n], 0, 0, MARK_PAL)
	if n == 2:
		a.px[a.m, 3] = 190
		ghost_ = Art(20, 20)
		ghost_.fill(ghost_.poly([(7, 5), (12, 5), (12, 9), (13, 13), (15, 17), (4, 17), (6, 13), (7, 9)]), (150, 160, 200), 54)
		ghost_.over(a)
		return ghost_
	line = {0: (28, 12, 40), 3: (40, 20, 40), 6: (60, 66, 118)}.get(n, LINE)
	a.outline(line)
	return a


# ---------------------------------------------------------------- 8. the trophy

def gem(a, cx, cy, ramp, r=3):
	lay = Art(a.w, a.h)
	m = lay.poly([(cx - r, cy), (cx - r + 1, cy - r + 1), (cx, cy - r), (cx + r - 1, cy - r + 1), (cx + r, cy), (cx, cy + r)])
	ys, xs = lay.yx
	lay.tone(m, ramp, 1.6 + ((cx - xs) + (cy - ys)) / r * 1.1)
	lay.tone(lay.poly([(cx, cy), (cx + r - 1, cy), (cx, cy + r - 1)]), ramp, 2.4)
	lay.put(cx - 1, cy - 1, (255, 255, 255))
	lay.outline(GOLD[0])
	a.over(lay)


GEMS = [
	[(22, 74, 58), (40, 130, 72), (86, 188, 90), (180, 238, 140)],          # green
	[(120, 62, 28), (184, 108, 34), (236, 164, 52), (255, 222, 126)],       # ochre
	[(44, 92, 156), (72, 150, 210), (130, 208, 238), (214, 248, 255)],      # ice
	[(90, 26, 34), (146, 46, 38), (200, 80, 48), (250, 150, 96)],           # rust
	[(58, 28, 108), (100, 52, 166), (156, 92, 220), (224, 176, 255)],       # violet
]


def sparkle(a, x, y, r):
	a.put(x, y, (255, 255, 250))
	for i in range(1, r + 1):
		c, al = ((255, 244, 190), 255 if i < r else 150)
		for dx, dy in ((i, 0), (-i, 0), (0, i), (0, -i)):
			a.put(x + dx, y + dy, c, al)


def leaf(a, x, y, ang, size=6):
	ux, uy = math.cos(ang), math.sin(ang)
	lay = Art(a.w, a.h)
	tip = (x + ux * size, y + uy * size)
	mid = (x + ux * size * .5, y + uy * size * .5)
	m = lay.poly([(x, y), (mid[0] - uy * 2.2, mid[1] + ux * 2.2), tip, (mid[0] + uy * 2.2, mid[1] - ux * 2.2)])
	ys, xs = lay.yx
	side = (xs - mid[0]) * -uy + (ys - mid[1]) * ux
	upper = 1 if ux < 0 else -1
	lay.tone(m, GREEN, 3.2 + np.where(side * upper > 0, 1.1, -.5))
	lay.line(x, y, mid[0], mid[1], GREEN[2])
	lay.outline(GREEN[0])
	a.over(lay)


def block(a, x0, y0, x1, y1, ramp=STONE, tone=3):
	lay = Art(a.w, a.h)
	m = lay.rect(x0, y0, x1, y1)
	_, xs = lay.yx
	u = (xs - x0) / max(1, x1 - x0)
	lay.tone(m, ramp, tone + .5 - (u > .72) * 1 + (u < .1) * .8)
	lay.tone(lay.rect(x0, y0, x1, y0 + 1), ramp, tone + 1.8 - (u > .72) * .8)
	lay.tone(lay.rect(x0, y1 - 1, x1, y1), ramp, tone - 1.2)
	lay.outline()
	a.over(lay)


def trophy():
	a = Art(72, 84)
	# rays of light behind the crown
	ys, xs = a.yx
	ang = np.arctan2(ys - 24, xs - 36)
	d = np.hypot(xs - 36, ys - 24)
	ray = (np.floor((ang + math.pi) / math.tau * 24) % 2 == 0)
	a.fill(ray & (d < 34) & (d > 14), (255, 224, 130), 46)
	a.fill(ray & (d < 27) & (d > 14), (255, 232, 150), 82)
	a.fill(d < 21, (255, 236, 160), 40)
	# the pedestal: plinth, shaft, capital
	block(a, 10, 77, 61, 82, STONE, 2.4)
	block(a, 14, 72, 57, 76, STONE, 3)
	block(a, 19, 55, 52, 71, STONE, 2.8)
	block(a, 16, 50, 55, 54, STONE, 3.4)
	block(a, 13, 45, 58, 49, STONE, 3)
	# carved panel with a shield
	a.fill(a.rect(24, 58, 47, 69), STONE[1])
	a.fill(a.rect(25, 59, 47, 69), STONE[3])
	a.fill(a.rect(25, 59, 46, 68), STONE[2])
	sh = Art(72, 84)
	m = sh.poly([(31, 60), (40, 60), (40, 64), (36, 68), (35, 68), (31, 64)])
	sh.tone(m, STONE, 4.2 - (xs - 31) * .24)
	sh.outline(STONE[0])
	sh.line(35, 61, 35, 66, STONE[1]); sh.line(33, 63, 38, 63, STONE[1])
	a.over(sh)
	for x, y in ((21, 57), (50, 57), (21, 69), (50, 69), (17, 47), (54, 47)):
		a.put(x, y, STONE[5]); a.put(x + 1, y + 1, STONE[0])
	for x0, y0, x1, y1 in ((52, 72, 50, 76), (22, 55, 23, 57), (45, 45, 44, 49)):
		a.line(x0, y0, x1, y1, STONE[1])
	# the laurel: two branches from the foot of the shaft, clear of its carving
	for s in (1, -1):
		path = [(36 - s * 8, 76), (36 - s * 19, 73), (36 - s * 26, 66), (36 - s * 28, 58), (36 - s * 26, 51)]
		for (ax, ay), (bx, by) in zip(path, path[1:]):
			a.line(ax, ay, bx, by, WOOD[2])
			a.line(ax, ay + 1, bx, by + 1, WOOD[0])
		for (ax, ay), (bx, by) in zip(path, path[1:]):
			heading = math.atan2(by - ay, bx - ax)
			x, y = ax + (bx - ax) * .45, ay + (by - ay) * .45
			leaf(a, x, y, heading - .8, 7)
			leaf(a, x, y, heading + .8, 6)
		leaf(a, path[-1][0], path[-1][1], -math.pi / 2 + s * .25, 7)
		for x, y in ((path[2][0] + s, path[2][1] - 1),):
			a.put(x, y, RED[3]); a.put(x + 1, y, RED[2]); a.put(x, y + 1, RED[1])
	# the cushion
	c = Art(72, 84)
	m = c.poly([(19, 39), (22, 37), (49, 37), (52, 39), (54, 43), (51, 45), (20, 45), (17, 43)])
	c.tone(m, RED, 3.2 - (ys - 38) * .3 - (xs - 36) * .045)
	c.tone(top_edge(m), RED, 4)
	c.fill(c.rect(19, 43, 52, 43) & m, GOLD[2])
	c.outline()
	for x in (16, 55):
		for y, col in ((43, GOLD[4]), (44, GOLD[3]), (45, GOLD[2]), (46, GOLD[1]), (47, GOLD[3])):
			c.put(x, y, col); c.put(x + (1 if x < 36 else -1), y, GOLD[1])
	a.over(c)
	# the crown: the back of the ring, five points, the band
	cr = Art(72, 84)
	u = (xs - 19) / 34
	# polished metal: a bright stripe left of the middle, a dark one near the right, a glint at the far edge
	light = np.interp(u, [0, .1, .25, .34, .5, .7, .82, .9, 1], [2.4, 3.2, 4.6, 4.2, 3, 2.2, 1.4, 1.8, 2.8])
	back = cr.poly([(21, 30), (25, 19), (31, 28), (41, 28), (47, 19), (51, 30)])
	cr.tone(back, GOLD, light - 2)
	points = cr.poly([(19, 33), (18, 19), (24, 27), (27, 14), (31, 26), (36, 8), (41, 26), (45, 14), (48, 27), (54, 19), (53, 33)])
	cr.tone(points, GOLD, light)
	cr.tone(left_edge(points), GOLD, 4.6)
	band = cr.poly([(19, 30), (53, 30), (52, 39), (47, 40), (36, 41), (25, 40), (20, 39)])
	cr.tone(band, GOLD, light)
	cr.tone(top_edge(band), GOLD, light + 1.6)
	cr.tone(shift(top_edge(band), 0, 2) & band, GOLD, light - 1.8)
	cr.tone(bottom_edge(band, 2) & ~bottom_edge(band), GOLD, light - 1.6)
	cr.tone(bottom_edge(band), GOLD, light + .6)
	cr.outline(GOLD[0])
	for x, y in ((18, 18), (27, 12), (36, 6), (45, 12), (54, 18)):
		p = Art(72, 84)
		p.tone(p.ell(x - 2, y - 2, x + 2, y + 2), GOLD, 3.2 + (x - xs + y - ys) / 1.8)
		p.put(x - 1, y - 1, (255, 255, 255))
		p.outline(GOLD[0])
		cr.over(p)
	a.over(cr)
	for (x, y, r), ramp in zip(((23, 35, 3), (29, 35, 3), (36, 35, 4), (43, 35, 3), (49, 35, 3)), GEMS):
		gem(a, x, y, ramp, r)
	for x, y in ((26, 35), (32, 35), (40, 35), (46, 35)):
		a.put(x, y, CREAM[4]); a.put(x, y + 1, CREAM[1])
	for x, y, r in ((10, 16, 3), (61, 11, 4), (58, 33, 2), (13, 34, 2), (47, 4, 2), (23, 5, 1)):
		sparkle(a, x, y, r)
	return a


# ---------------------------------------------------------------- 9. the finale

SKY = [(38, 28, 82), (60, 40, 108), (92, 52, 126), (134, 66, 130), (178, 82, 122), (218, 104, 106), (244, 136, 90), (252, 174, 88), (254, 208, 108), (255, 232, 150), (255, 248, 208)]
DARK = [(30, 16, 46), (46, 24, 58), (68, 36, 68), (98, 52, 72)]
RIM = [(178, 84, 62), (240, 150, 68), (255, 206, 100), (255, 240, 176)]
HORIZON = 62
SUN = (150, 62)


def rimlit(a, m, base=0, inner=True):
	"""A dark shape against the sun: gold on the edges that face it."""
	lay = Art(a.w, a.h)
	_, xs = lay.yx
	lay.tone(m, DARK, base)
	toward = np.where(xs < SUN[0], right_edge(m), left_edge(m))
	lay.tone(top_edge(m), RIM, 1)
	lay.tone(toward, RIM, 1.6)
	lay.tone(top_edge(m) & toward, RIM, 3)
	if inner:
		second = (shift(top_edge(m), 0, 1) | np.where(xs < SUN[0], shift(toward, -1, 0), shift(toward, 1, 0))) & m & ~top_edge(m) & ~toward
		lay.tone(second, DARK, base + 2)
	lay.outline(DARK[0])
	a.over(lay)


def finale():
	W, H = 240, 110
	a = Art(W, H)
	ys, xs = a.yx
	b = bayer(H, W)
	d = np.hypot((xs - SUN[0]) / 1.7, ys - SUN[1])
	t = np.clip(ys / HORIZON, 0, 1)
	field = t * 7 + np.clip(1 - d / 56, 0, 1) * 3.4
	step = np.floor(field)
	part = np.clip((field - step - .5) * 2.6 + .5, 0, 1)
	a.tone(ys < HORIZON, SKY, step + (part > b))
	# rays
	ang = np.arctan2(ys - SUN[1], xs - SUN[0])
	ray = ((np.floor((ang + math.pi) / math.tau * 28) % 2) == 0) & (ys < HORIZON) & (d < 66) & (d > 17)
	lift = np.array([(*c, 255) for c in SKY], np.uint8)
	for i in range(len(SKY) - 2, -1, -1):
		sel = ray & np.all(a.px[..., :3] == SKY[i], axis=-1)
		a.px[sel] = ((np.array(SKY[i]) * 2 + np.array(SKY[i + 1])) // 3).tolist() + [255]
	# the sun
	ds = np.hypot(xs - SUN[0], ys - SUN[1])
	a.fill((ds < 17) & (ys < HORIZON), (255, 224, 130))
	a.fill((ds < 14) & (ys < HORIZON), (255, 244, 186))
	a.fill((ds < 10) & (ys < HORIZON), (255, 253, 232))
	# stars that are going out
	rnd = random.Random(4)
	for _ in range(34):
		x, y = rnd.randint(1, W - 2), rnd.randint(1, 24)
		a.put(x, y, SKY[5] if rnd.random() < .7 else SKY[10])
	# long clouds, lit from below
	for cx, cy, w, h in ((62, 24, 52, 5), (188, 18, 44, 4), (212, 36, 40, 4), (96, 42, 38, 3), (34, 46, 46, 4), (198, 52, 30, 2), (118, 12, 30, 3)):
		m = a.ell(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2) | a.ell(cx - w / 4, cy - h, cx + w / 5, cy + h / 2) | a.ell(cx, cy - h * .7, cx + w * .38, cy + h / 2)
		m &= ys <= cy + 1
		k = 2 + int(cy / HORIZON * 3)
		a.tone(m, SKY, k)
		a.tone(bottom_edge(m), SKY, k + 4)
		a.tone(shift(bottom_edge(m), 0, -1) & m, SKY, k + 2)
	# a far headland on the left
	rimlit(a, a.poly([(0, 62), (0, 53), (9, 51), (15, 54), (24, 52), (33, 57), (46, 59), (58, 62)]), 2, False)
	# the sea
	sea = [(34, 26, 74), (52, 36, 94), (78, 48, 108), (112, 60, 116), (156, 74, 108), (204, 100, 96)]
	depth = np.clip((ys - HORIZON) / 40, 0, 1)
	water = ys >= HORIZON
	wf = 4.4 - depth * 4.6
	a.tone(water, sea, np.floor(wf) + ((wf - np.floor(wf)) > b))
	a.tone(ys == HORIZON, SKY, 7.4 - np.clip(np.abs(xs - SUN[0]) / 36, 0, 4))
	rnd = random.Random(8)
	# ripples
	for _ in range(330):
		y = HORIZON + 2 + int(rnd.random() ** 1.3 * 46)
		x = rnd.randint(0, W - 1)
		n = 2 + (y - HORIZON) // 6 + rnd.randint(0, 3)
		base = 4.4 - min(1, (y - HORIZON) / 40) * 4.6
		a.tone(a.rect(x, y, x + n, y) & water, sea, base + rnd.choice([1.2, 1.2, -1.1]))
	# the road of light
	for y in range(HORIZON + 1, H, 2):
		spread = 6 + (y - HORIZON) * .55
		for _ in range(int(3 + spread / 5)):
			x = SUN[0] + rnd.gauss(0, spread / 2)
			n = rnd.randint(1, 3 + (y - HORIZON) // 7)
			k = abs(x - SUN[0]) / spread
			c = (255, 250, 214) if k < .25 else (255, 214, 116) if k < .6 else (244, 142, 92)
			a.fill(a.rect(x - n, y + rnd.randint(0, 1), x + n, y + rnd.randint(0, 1)) & water, c)
	a.fill(a.rect(SUN[0] - 17, HORIZON + 1, SUN[0] + 17, HORIZON + 1), (255, 244, 186))
	# the ship below, riding in the light
	wake = [(118, 84, 196), (108, 86, 200)]
	rimlit(a, a.poly([(136, 76), (139, 72), (141, 75), (144, 78), (171, 78), (175, 75), (177, 70), (179, 74), (175, 82), (169, 85), (146, 85), (140, 81)]), 0)
	mast_ = Art(W, H)
	mast_.fill(mast_.rect(157, 50, 158, 78), DARK[0])
	mast_.fill(mast_.rect(144, 53, 171, 54), DARK[0])
	a.over(mast_)
	sail = Art(W, H)
	m = sail.poly([(146, 55), (169, 55), (171, 63), (168, 72), (147, 72), (149, 63)])
	stripe = ((xs.astype(int) - 146 + ((ys > 59) & (ys < 69))) // 4) % 2
	sail.tone(m & (stripe == 0), RED, 2.2 - (ys - 55) * .06)
	sail.tone(m & (stripe == 1), CREAM, 2.4 - (ys - 55) * .05)
	sail.tone(left_edge(m) | right_edge(m), RIM, 1.6)
	sail.outline(DARK[0])
	a.over(sail)
	for x in (146, 151, 156, 161, 166, 171):
		a.put(x, 79, RIM[1]); a.put(x, 80, DARK[3])
	a.line(157, 50, 140, 72, DARK[1]); a.line(158, 50, 176, 72, DARK[1])
	for x, y, n in ((128, 86, 12), (171, 86, 14), (144, 88, 26), (136, 91, 9), (168, 90, 8)):
		a.line(x, y, x + n, y, (255, 214, 150))
	# purple smoke, thinning out at the right edge
	noise = vnoise(H, W, 9, 6) * .6 + vnoise(H, W, 4, 7) * .4
	smoke = np.zeros((H, W))
	for cx, cy, rx, ry in ((238, 58, 20, 14), (228, 47, 17, 10), (236, 33, 13, 12), (224, 25, 16, 6), (210, 21, 14, 4), (217, 60, 16, 5)):
		smoke = np.maximum(smoke, 1 - np.hypot((xs - cx) / rx, (ys - cy) / ry))
	v = np.where(smoke > 0, smoke + (noise - .5) * .9, -1)
	for lo, c, al in ((.06, (116, 54, 138), 110), (.3, (88, 38, 118), 190), (.56, (62, 28, 94), 240)):
		sel = v > lo
		layer = Art(W, H)
		layer.fill(sel, c, al)
		layer.fill(top_edge(sel, 1), (196, 92, 150), al)
		a.over(layer)
	for x, y in ((206, 30), (214, 41), (203, 53), (222, 14)):
		a.put(x, y, (230, 110, 190)); a.put(x + 1, y - 1, (160, 66, 150))
	# the cliff we stand on
	cliff = a.poly([(0, 110), (0, 79), (8, 77), (20, 80), (34, 78), (48, 80), (66, 79), (84, 81), (96, 84), (101, 88), (97, 93), (103, 99), (99, 104), (104, 110)])
	rimlit(a, cliff, 0)
	rnd = random.Random(14)
	for x0, y0, x1, y1 in ((95, 88, 88, 96), (99, 101, 92, 108), (74, 90, 68, 101), (40, 92, 44, 104), (16, 88, 12, 98), (60, 100, 58, 110)):
		a.line(x0, y0, x1, y1, DARK[2])
		a.line(x0 + 1, y0, x1 + 1, y1, DARK[0])
	for x in range(1, 96, 3):
		col = np.where(cliff[:, x])[0]
		y = col.min()
		h = rnd.randint(1, 4)
		a.line(x, y - 1, x + rnd.choice([-1, 0, 1]), y - 1 - h, DARK[0])
		a.put(x + 1, y - 1, RIM[0])
	# banners planted beside the king
	for px_, top, flip in ((14, 30, 1), (88, 42, 1)):
		pole = Art(W, H)
		pole.fill(pole.rect(px_, top, px_ + 1, 82), DARK[0])
		pole.fill(pole.rect(px_ + 1, top + 1, px_ + 1, 80), RIM[0])
		a.over(pole)
		cloth = Art(W, H)
		m = cloth.poly([(px_ + 2, top + 2), (px_ + 9, top + 4), (px_ + 16, top + 2), (px_ + 24, top + 5), (px_ + 18, top + 9), (px_ + 23, top + 15), (px_ + 15, top + 13), (px_ + 8, top + 16), (px_ + 2, top + 14)])
		cloth.tone(m, RED, 1.4 + np.sin((xs - px_) * .55) * 1.1)
		cloth.tone(top_edge(m), RIM, 1.4)
		cloth.tone(right_edge(m), RIM, 1)
		cloth.outline(DARK[0])
		for x, y in ((8, 7), (10, 7), (12, 7), (8, 8), (9, 8), (10, 8), (11, 8), (12, 8), (8, 9), (9, 9), (10, 9), (11, 9), (12, 9)):
			cloth.put(px_ + x, top + y, GOLD[3])
		a.over(cloth)
		a.put(px_, top - 1, RIM[2]); a.put(px_ + 1, top - 1, RIM[1]); a.put(px_, top - 2, RIM[3])
	rider(a, 36, 80)
	return a


def rider(a, x, foot):
	"""The king on horseback, side on, looking out to the right; about fifty pixels high."""
	def p(pts):
		return a.poly([(x + px_, foot + py) for px_, py in pts])

	def s(pts, w):
		return a.stroke([(x + px_, foot + py) for px_, py in pts], w)

	# the far legs
	far = s([(8, -17), (7, -9), (9, -4), (8, 0)], [5, 3, 2, 3]) | s([(27, -16), (31, -11), (28, -7), (29, -5)], [5, 3, 3, 3])
	rimlit(a, far, 1, False)
	tail = p([(4, -26), (0, -25), (-4, -20), (-5, -13), (-8, -6), (-4, -8), (-2, -5), (0, -12), (2, -18), (6, -21)])
	rimlit(a, tail, 0)
	# barrel, quarters, chest, neck and head
	body = a.ell(x + 2, foot - 28, x + 17, foot - 13) | a.ell(x + 8, foot - 26, x + 30, foot - 13) | a.ell(x + 20, foot - 28, x + 32, foot - 14)
	neck = p([(22, -26), (27, -34), (32, -40), (37, -39), (36, -33), (33, -26), (31, -20), (24, -20)])
	head = p([(31, -40), (33, -43), (37, -41), (41, -36), (44, -33), (44, -30), (41, -29), (37, -32), (33, -34)])
	ears = p([(32, -41), (31, -46), (35, -42)]) | p([(35, -41), (36, -45), (38, -40)])
	legs = s([(6, -18), (3, -10), (4, -4), (4, 0)], [6, 3, 2, 3]) | s([(24, -17), (25, -9), (25, -4), (26, 0)], [5, 3, 2, 3])
	rimlit(a, body | neck | head | ears | legs, 0)
	mane = p([(31, -43), (28, -41), (25, -36), (20, -31), (22, -31), (21, -28), (25, -30), (28, -34), (31, -37)])
	rimlit(a, mane, 0, False)
	a.put(x + 37, foot - 37, RIM[3])
	a.line(x + 43, foot - 31, x + 24, foot - 33, DARK[3])
	# saddle cloth
	cloth = p([(8, -27), (23, -27), (23, -18), (19, -16), (15, -18), (11, -16), (8, -19)])
	lay = Art(a.w, a.h)
	_, xs = lay.yx
	lay.tone(cloth, RED, 1.2 - (xs - x - 8) * .03 + (right_edge(cloth)) * 1.8)
	lay.tone(bottom_edge(cloth), RIM, .6)
	lay.outline(DARK[0])
	a.over(lay)
	# the rider: cape streaming back, body, leg, head, crown
	cape = p([(17, -42), (12, -40), (6, -35), (0, -31), (-7, -30), (-3, -27), (-7, -23), (1, -24), (6, -23), (10, -26), (14, -27), (20, -28), (21, -38)])
	lay = Art(a.w, a.h)
	_, xs = lay.yx
	lay.tone(cape, RED, 1.3 + np.sin((xs - x) * .6) * .9)
	lay.tone(top_edge(cape), RIM, 1.6)
	lay.tone(shift(top_edge(cape), 0, 1) & cape, RED, 3)
	lay.outline(DARK[0])
	a.over(lay)
	torso = p([(16, -28), (15, -36), (17, -42), (21, -43), (24, -40), (24, -33), (22, -27)])
	leg = s([(18, -28), (24, -24), (22, -17), (25, -15)], [6, 5, 3, 3])
	arm = s([(21, -39), (24, -33), (27, -33)], [4, 3, 3])
	rimlit(a, torso | leg, 0)
	rimlit(a, arm, 1, False)
	headk = a.ell(x + 16, foot - 51, x + 24, foot - 43)
	rimlit(a, headk, 0)
	beard = p([(21, -45), (26, -46), (25, -40), (22, -39)])
	rimlit(a, beard, 2, False)
	lay = Art(a.w, a.h)
	for dx, dy, c in ((16, -51, 2), (17, -51, 3), (18, -51, 2), (19, -51, 3), (20, -51, 2), (21, -51, 3), (22, -51, 2), (23, -51, 3), (24, -51, 2), (16, -52, 3), (16, -53, 2), (18, -52, 2), (20, -52, 3), (20, -53, 3), (20, -54, 2), (22, -52, 2), (24, -52, 3), (24, -53, 2)):
		lay.put(x + dx, foot + dy, GOLD[c + 1])
	lay.outline(DARK[0])
	a.over(lay)


# ----------------------------------------------------------------

if __name__ == "__main__":
	# the ghost is now a painted one: scripts/ghost_art.py
	save(ship(), "ship")
	save([bell(i) for i in range(5)], "bell")
	save([mine(i) for i in range(6)], "mine")
	save([chart()], "map")
	save([island(i) for i in range(5)], "islands")
	save([mark(i) for i in range(8)], "marks")
	save([trophy()], "trophy")
	save([finale()], "finale")
