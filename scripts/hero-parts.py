# OLD ART: do not run, it writes over the pictures now made by scripts/rider_sheets.py.
# The layers of the player's own hero (assets/camp/people-hero_<slot>_<item>.png, 8 frames of 80 x 80), drawn to the measure of the
# silver knight: a slim rider with a small head, an arm on the reins, a leg in the stirrup, a cape over the croup, lit from the
# upper left, outlined in dark tones. Run: python scripts/hero-parts.py [proof.png]
import math, os, random, sys
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_rig import strip

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SIZE, FRAMES = 80, 8
# how high the monarch sits on each frame of his walk; every rider layer follows it, cape and hair one frame behind
BOB = (0, -1, -1, 0, 0, -1, -1, 0)
NAVY = (4, 3, 31)

def rgb(h):
	return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def ramp(*hexes):
	return [rgb(h) for h in hexes]

class Layer:
	"""A frame being drawn. Coordinates are the monarch's 76 px frame; (ox, oy) puts it into ours."""
	def __init__(self, ox=2, oy=4):
		self.im = Image.new("RGBA", (SIZE, SIZE))
		self.ox, self.oy = ox, oy

	def put(self, x, y, c):
		u, v = int(x) + self.ox, int(y) + self.oy
		if 0 <= u < SIZE and 0 <= v < SIZE:
			self.im.putpixel((u, v), c + (255,))

	def mask(self, points):
		m = Image.new("1", (SIZE, SIZE))
		ImageDraw.Draw(m).polygon([(x + self.ox, y + self.oy) for x, y in points], fill=1, outline=1)
		return m

	def fill(self, m, tones):
		"""A shape in (dark, mid, light): the edge that faces the upper left takes the light, the opposite one the dark."""
		dark, mid, light = tones
		a = m.load()
		inside = lambda x, y: 0 <= x < SIZE and 0 <= y < SIZE and a[x, y]
		for y in range(SIZE):
			for x in range(SIZE):
				if not a[x, y]:
					continue
				c = mid
				if not inside(x, y - 1) or not inside(x - 1, y):
					c = light
				elif not inside(x, y + 2) or not inside(x + 2, y):
					c = dark
				self.im.putpixel((x, y), c + (255,))

	def shape(self, points, tones):
		self.fill(self.mask(points), tones)

	def limb(self, points, width, tones):
		m = Image.new("1", (SIZE, SIZE))
		d = ImageDraw.Draw(m)
		p = [(x + self.ox, y + self.oy) for x, y in points]
		d.line(p, fill=1, width=width)
		if width > 2:
			for x, y in p[1:-1]:
				d.ellipse([x - width // 2, y - width // 2, x + width // 2, y + width // 2], fill=1)
		self.fill(m, tones)

	def line(self, points, c):
		m = Image.new("1", (SIZE, SIZE))
		ImageDraw.Draw(m).line([(x + self.ox, y + self.oy) for x, y in points], fill=1)
		for y in range(SIZE):
			for x in range(SIZE):
				if m.getpixel((x, y)):
					self.im.putpixel((x, y), c + (255,))

	def art(self, x, y, rows, key):
		for j, row in enumerate(rows):
			for i, ch in enumerate(row):
				if ch in key:
					self.put(x + i, y + j, key[ch])

def outline(img, strength=0.3):
	"""Sel-out: the rim round a shape is a dark tone of the colour it borders, never plain black."""
	a = img.load()
	add = []
	for y in range(img.height):
		for x in range(img.width):
			if a[x, y][3]:
				continue
			for dx, dy in ((0, 1), (1, 0), (-1, 0), (0, -1)):
				u, v = x + dx, y + dy
				if 0 <= u < img.width and 0 <= v < img.height and a[u, v][3] == 255:
					c = a[u, v]
					add.append((x, y, tuple(int(c[i] * strength + NAVY[i] * (1 - strength)) for i in range(3)) + (255,)))
					break
	for x, y, c in add:
		a[x, y] = c
	return img

# ---------------------------------------------------------------- the mounts
MONARCH = Image.open(os.path.join(ROOT, "assets", "kingdom", "monarch-walk.png")).convert("RGBA")
# the horse's own browns, dark to light; everything else in the monarch's frames is the rider and his cloth
BROWNS = ramp("04030f", "04031f", "1d0f22", "371c2e", "492126", "5c2e2a", "73322f", "733c30", "8f523f", "a05f48", "975331")
COAT = [NAVY, NAVY, rgb("1d0f22"), rgb("371c2e"), rgb("492126"), rgb("5c2e2a"), rgb("5c2e2a"), rgb("733c2f"), rgb("8f523f"), rgb("a05f48"), rgb("975331")]
# everything the rider and his cape cover
RIDER_ZONE = [(12, 6), (44, 6), (44, 30), (43, 36), (43, 52), (30, 53), (22, 50), (15, 42), (12, 35)]

def brown(c):
	best = min(range(len(BROWNS)), key=lambda i: sum((BROWNS[i][n] - c[n]) ** 2 for n in range(3)))
	return best if sum((BROWNS[best][n] - c[n]) ** 2 for n in range(3)) < 260 else None

def bare_horse(k):
	"""Frame k of the monarch's walk with the man taken off and the back, croup and saddle painted where he was."""
	src = MONARCH.crop((k * 76, 0, k * 76 + 76, 76))
	b = BOB[k]
	out = Layer()
	zone = Image.new("1", (76, 76))
	ImageDraw.Draw(zone).polygon([(x, y + b) for x, y in RIDER_ZONE], fill=1)
	for y in range(76):
		for x in range(76):
			p = src.getpixel((x, y))
			i = brown(p) if p[3] else None
			if i is not None and not zone.getpixel((x, y)):
				out.put(x, y, COAT[i])
			elif p[3] and not zone.getpixel((x, y)) and x > 43 and y > 27:
				out.put(x, y, COAT[3])  # the rider's hands and cloth over the neck
	back = out.mask([(x, y + b) for x, y in ((11, 41), (13, 37), (18, 35), (23, 35), (28, 38), (33, 40), (39, 40), (43, 37), (45, 33), (47, 36), (47, 52), (41, 54), (32, 53), (26, 52), (22, 49), (14, 49), (11, 46))])
	for y in range(SIZE):
		for x in range(SIZE):
			if not back.getpixel((x, y)):
				continue
			u, v = x - out.ox, y - out.oy - b
			if out.im.getpixel((x, y))[3] and not zone.getpixel((u, v + b)):
				continue
			croup = math.hypot((u - 18) / 8.5, (v - 42) / 7.5)
			c = COAT[4]
			if croup < 0.55:
				c = COAT[8]
			elif croup < 1.0:
				c = COAT[7]
			if v <= 37 and croup >= 0.55:
				c = COAT[7]
			if v >= 50:
				c = COAT[3]
			if v >= 52 or (croup > 1.0 and croup < 1.18 and u > 18 and v > 40):
				c = COAT[2]
			out.im.putpixel((x, y), c + (255,))
	outline(out.im, 0.12)
	return out

def saddle(l, b, x=0, y=0):
	"""The same leather on every mount: blanket, seat with a high cantle and pommel, girth."""
	l.shape([(29 + x, 42 + y + b), (43 + x, 42 + y + b), (42 + x, 50 + y + b), (31 + x, 50 + y + b)], ramp("3c1026", "6e1a2c", "8f2a34"))
	l.line([(31 + x, 50 + y + b), (42 + x, 50 + y + b)], rgb("c4923c"))
	l.shape([(29 + x, 38 + y + b), (31 + x, 38 + y + b), (33 + x, 41 + y + b), (40 + x, 41 + y + b), (43 + x, 37 + y + b), (44 + x, 38 + y + b), (43 + x, 44 + y + b), (32 + x, 45 + y + b), (30 + x, 43 + y + b)], ramp("2c1520", "5a3128", "8a5435"))
	l.line([(36 + x, 45 + y + b), (36 + x, 53 + y + b)], rgb("2c1520"))
	l.put(36 + x, 48 + y + b, rgb("c4923c"))

def chestnut(k):
	l = bare_horse(k)
	saddle(l, BOB[k])
	return l.im

def tops(img, x0, x1, limit=SIZE):
	"""The first painted row of every column, for hanging a mane on a neck."""
	for x in range(x0, x1):
		for y in range(limit):
			if img.getpixel((x, y))[3]:
				yield x, y
				break

def recolour(img, table):
	out = img.copy()
	a = out.load()
	for y in range(SIZE):
		for x in range(SIZE):
			p = a[x, y]
			if p[3]:
				a[x, y] = table.get(p[:3], p[:3]) + (p[3],)
	return out

def unicorn(k):
	l = bare_horse(k)
	white = [rgb("232048"), rgb("2c2a55"), rgb("4a4874"), rgb("6c6c9a"), rgb("8f93b8"), rgb("b4bcd6"), rgb("c3cbe0"), rgb("dbe2ee"), rgb("f2f5fb"), rgb("ffffff"), rgb("e8edf8")]
	table = {c: white[i] for i, c in enumerate(COAT)}
	table[NAVY] = rgb("232048")
	l.im = recolour(l.im, table)
	mane = ramp("a23d8f", "e56db1", "ffb3d9")
	ears = min(tops(l.im, 58, 74), key=lambda p: p[1])
	for x, y in list(tops(l.im, 46, ears[0] - 1, 52)):
		for n in range(2 + (x + k // 2) % 3):
			l.im.putpixel((x, y + 1 + n), mane[2 if n == 0 else 1 if (x + n) % 3 else 0] + (255,))
	for y in range(SIZE):
		for x in range(0, 16):
			p = l.im.getpixel((x, y))
			if p[3] and p[:3] != table[NAVY]:
				l.im.putpixel((x, y), mane[(x + y // 3) % 3] + (255,))
		for x in range(SIZE):  # golden hooves
			p = l.im.getpixel((x, y))
			if y >= 76 and p[3] and p[:3] != table[NAVY]:
				l.im.putpixel((x, y), rgb("e3b341") + (255,))
	saddle(l, BOB[k])
	hx, hy = ears[0] + 4, ears[1] + 3  # the horn grows from the forehead
	for i, (dx, dy) in enumerate(((0, 0), (1, -1), (2, -2), (2, -3), (3, -4), (4, -5), (5, -6))):
		for t in (0, 1) if i < 4 else (0,):
			l.im.putpixel((min(SIZE - 1, hx + dx + t), hy + dy), rgb("fff3b0" if (i + k // 2) % 3 else "e3b341") + (255,))
	return l.im

FLAME = ramp("a01c14", "e8490f", "ff9a1f", "ffe45c")

def fire_horse(k):
	l = bare_horse(k)
	ash = [NAVY, NAVY, rgb("14090f"), rgb("241018"), rgb("331419"), rgb("46191b"), rgb("46191b"), rgb("5c221c"), rgb("7c2f1d"), rgb("99401f"), rgb("7c2f1d")]
	table = {c: ash[i] for i, c in enumerate(COAT)}
	table[NAVY] = NAVY
	l.im = recolour(l.im, table)
	rnd = random.Random(k)
	ears = min(tops(l.im, 58, 74), key=lambda p: p[1])
	b = BOB[k]
	d = ImageDraw.Draw(l.im)
	# mane: a few broad tongues streaming back over one bed of embers
	neck = list(tops(l.im, 45, ears[0] + 1, 52))
	for x, y in neck:
		for n, t in enumerate((1, 2, 2, 1)):
			l.im.putpixel((x, y + n - 1), FLAME[t] + (255,))
	for i, (x, y) in enumerate(neck[1::5]):
		h = 6 + round(2 * math.sin(i * 2.1 - k * math.pi / 2))
		curl = round(math.sin(i + k * math.pi / 4))
		d.polygon([(x - 2, y + 1), (x + 3, y), (x - 2, y - h // 2), (x - h, y - h + 2 + curl), (x - 3, y - 1)], fill=FLAME[1] + (255,))
		d.polygon([(x - 1, y + 1), (x + 2, y), (x - 2, y - h // 2 + 1)], fill=FLAME[3] + (255,))
		l.im.putpixel((x - h, y - h + 2 + curl), FLAME[0] + (255,))
	# the tail: one plume that ends in licking tongues
	w = lambda i: round(math.sin(k * math.pi / 4 - i) * 2)
	tail = [(16, 40), (10, 37 + w(0)), (5, 40 + w(1)), (7, 43 + w(1)), (1, 46 + w(2)), (5, 49 + w(2)), (1, 55 + w(3)), (5, 55 + w(3)), (3, 65 + w(4)), (8, 58 + w(3)), (9, 63 + w(4)), (11, 54 + w(2)), (14, 57 + w(3)), (13, 47), (16, 45)]
	d.polygon([(u + l.ox, v + b + l.oy) for u, v in tail], fill=FLAME[1] + (255,), outline=FLAME[0] + (255,))
	core = [(15, 41), (10, 40 + w(0)), (7, 46 + w(2)), (6, 53 + w(3)), (9, 50 + w(2)), (9, 55 + w(3)), (13, 45)]
	d.polygon([(u + l.ox, v + b + l.oy) for u, v in core], fill=FLAME[2] + (255,))
	d.line([(u + l.ox, v + b + l.oy) for u, v in ((15, 42), (11, 43 + w(1)), (9, 48 + w(2)))], fill=FLAME[3] + (255,), width=2)
	for y in range(72, SIZE):  # burning hooves
		for x in range(SIZE):
			p = l.im.getpixel((x, y))
			if p[3] and p[:3] != NAVY:
				l.im.putpixel((x, y), FLAME[3 if y >= 77 else 2 if y >= 75 else 1 if y >= 73 else 0] + (255,))
	for x, y in ((20, 46), (21, 47), (22, 47), (23, 48), (50, 45), (50, 46), (49, 47), (49, 48), (19, 55), (20, 54), (52, 53), (51, 54), (60, 33), (61, 34)):
		l.put(x, y + b, FLAME[1 + (x + y + k // 2) % 2])
	saddle(l, b)
	return l.im

def volume(l, masks, tones, up=3, down=4):
	"""A rounded body: the masks fused, a band of light under its upper edge, a belly band of shadow above its lower one."""
	dark, mid, light = tones
	m = Image.new("1", (SIZE, SIZE))
	for part in masks:
		m.paste(1, (0, 0), part)
	a = m.load()
	inside = lambda x, y: 0 <= x < SIZE and 0 <= y < SIZE and a[x, y]
	for y in range(SIZE):
		for x in range(SIZE):
			if not a[x, y]:
				continue
			c = mid
			if not all(inside(x - n // 2, y - n) for n in range(1, up)):
				c = light
			elif not all(inside(x + n // 3, y + n) for n in range(1, down)):
				c = dark
			l.im.putpixel((x, y), c + (255,))

def oval(l, x, y, rx, ry):
	m = Image.new("1", (SIZE, SIZE))
	ImageDraw.Draw(m).ellipse([x - rx + l.ox, y - ry + l.oy, x + rx + l.ox, y + ry + l.oy], fill=1)
	return m

def taper(l, joints, tones):
	"""A leg: a joint is (x, y, half width); the pieces between them are fused and lit as one."""
	masks = []
	for (x0, y0, w0), (x1, y1, w1) in zip(joints, joints[1:]):
		masks.append(l.mask([(x0 - w0, y0), (x0 + w0, y0), (x1 + w1, y1), (x1 - w1, y1)]))
	volume(l, masks, tones, 2, 2)

def melt(near, body, above):
	"""The tops of the near legs sink into the body: neither rim nor light across the haunch, which would read as cut paper."""
	a = near.im.load()
	for y in range(min(SIZE, near.oy + above)):
		for x in range(SIZE):
			if a[x, y][3] and body.im.getpixel((x, y))[3]:
				a[x, y] = (0, 0, 0, 0)

def stride(k, phase, reach, lift):
	s = 2 * math.pi * (k / FRAMES + phase)
	return reach * math.sin(s), max(0.0, math.cos(s)) * lift

# ---- the skeleton horse: bone on bone, lit like the rest
BONES = ramp("8a8070", "c2b99e", "efe9d2")
FARBONE = ramp("4a4350", "6e6668", "928a80")

def bone_leg(l, hip, phase, k, front, tones):
	swing, up = stride(k, phase, 4, 4)
	foot = (hip[0] + swing, 74 - up)
	if front:
		chain = [hip, (hip[0] + swing * 0.4 + up * 0.6, 64 - up * 0.6), foot]
	else:
		chain = [hip, (hip[0] + 3 + swing * 0.2, 59), (hip[0] - 2 + swing * 0.5, 66 - up * 0.6), foot]
	l.line(chain, tones[1])
	l.line([(x + 1, y) for x, y in chain], tones[0])
	for x, y in chain[1:-1]:
		l.art(round(x) - 1, round(y) - 1, ["ab.", "bbc", ".cc"], {"a": tones[2], "b": tones[1], "c": tones[0]})
	x, y = round(foot[0]), round(foot[1])
	l.shape([(x - 1, y), (x + 2, y), (x + 3, y + 1), (x - 1, y + 1)], tones)

def bone(k):
	b = BOB[k]
	far = Layer()
	bone_leg(far, (22, 50 + b), 0.5, k, False, FARBONE)
	bone_leg(far, (48, 50 + b), 0.75, k, True, FARBONE)
	outline(far.im, 0.2)
	l = Layer()
	dark, mid, light = BONES
	for i, x in enumerate(range(27, 45, 3)):  # the ribs hang from the spine
		low = 52 + (2, 3, 4, 4, 3, 2)[i]
		l.line([(x + 1, 42 + b), (x - 1, 46 + b), (x - 1, low - 2 + b), (x + 1, low + b)], mid)
		l.line([(x, 45 + b), (x, low - 3 + b)], dark)
	l.line([(29, 55 + b), (43, 55 + b)], dark)
	for x in range(20, 47, 3):  # the spine, knob by knob
		l.art(x, 40 + b - (1 if x > 41 else 0), ["ll.", "mmm", ".d."], {"l": light, "m": mid, "d": dark})
	l.line([(20, 42 + b), (46, 42 + b)], mid)
	wag = math.sin(2 * math.pi * k / FRAMES)
	l.line([(20, 42 + b), (17, 42 + b), (13, 46 + b), (10, 52 + b), (10, 57 + b)], dark)
	for i, (x, y) in enumerate(((17, 41), (14, 43), (12, 46), (10, 49), (9, 53), (9, 57))):
		l.art(x + round(wag * i / 5), y + b, ["lm", "md"] if i < 4 else ["l", "d"], {"l": light, "m": mid, "d": dark})
	volume(l, [l.mask([(17, 42 + b), (21, 39 + b), (27, 42 + b), (26, 48 + b), (23, 53 + b), (19, 50 + b)])], BONES, 2, 3)  # pelvis
	volume(l, [l.mask([(43, 40 + b), (48, 39 + b), (52, 47 + b), (49, 53 + b), (45, 49 + b)])], BONES, 2, 3)  # shoulder blade
	for x, y in ((21, 46), (22, 47), (47, 44), (48, 45), (47, 45)):
		l.put(x, y + b, NAVY)
	for x, y in ((48, 39), (50, 36), (52, 33), (54, 30), (56, 27), (59, 25)):  # the neck
		l.art(x, y + b, [".ll.", "llmm", "mmmd", ".dd."], {"l": light, "m": mid, "d": dark})
	nod = b + (1 if k % 4 in (1, 2) else 0)
	volume(l, [l.mask([(59, 23 + nod), (64, 22 + nod), (68, 26 + nod), (74, 33 + nod), (73, 36 + nod), (69, 36 + nod), (64, 31 + nod), (60, 30 + nod)])], BONES, 3, 3)
	l.shape([(60, 31 + nod), (64, 33 + nod), (68, 38 + nod), (72, 38 + nod), (71, 40 + nod), (66, 40 + nod), (61, 35 + nod)], BONES)  # the jaw
	l.shape([(60, 23 + nod), (61, 17 + nod), (63, 23 + nod)], BONES)
	for x, y in ((63, 25), (64, 25), (65, 25), (63, 26), (64, 26), (65, 26), (64, 27), (65, 27), (71, 33), (72, 34), (67, 30), (68, 31), (69, 32)):
		l.put(x, y + nod, NAVY)
	l.put(64, 26 + nod, rgb("67e8f9") if k % 4 < 3 else rgb("22a8c4"))
	for x in (68, 70, 72):
		l.put(x, 37 + nod, light)
	outline(l.im, 0.2)
	near = Layer()
	bone_leg(near, (22, 49 + b), 0.0, k, False, BONES)
	bone_leg(near, (48, 49 + b), 0.25, k, True, BONES)
	outline(near.im, 0.2)
	far.im.alpha_composite(l.im)
	far.im.alpha_composite(near.im)
	saddle(far, b)
	return far.im

# ---- the dire wolf
FUR = ramp("333a52", "535c76", "78829c", "a3abbf", "d4d9e4")

def wolf_leg(l, x, phase, k, front, tones):
	b = BOB[k]
	swing, up = stride(k, phase, 4.5, 4)
	paw = (x + swing, 74 - up)
	if front:
		joints = [(x, 50 + b, 4), (x + swing * 0.25 + 1, 61 + b - up * 0.3, 2.4), (x + swing * 0.6 + up * 0.6, 68 - up * 0.7, 1.4), (paw[0], paw[1], 1.4)]
	else:
		joints = [(x, 48 + b, 6), (x + 4 + swing * 0.2, 59 + b - up * 0.3, 3), (x - 3 + swing * 0.5, 66 - up * 0.6, 1.5), (paw[0], paw[1], 1.3)]
	taper(l, joints, tones)
	px, py = round(paw[0]), round(paw[1])
	volume(l, [l.mask([(px - 2, py - 1), (px + 2, py - 1), (px + 4, py + 1), (px - 2, py + 1)])], tones, 2, 2)
	l.put(px + 1, py + 1, NAVY)

def wolf(k):
	"""Long in the leg, deep in the chest, a ruff round the neck and the head carried low and forward."""
	b = BOB[k]
	wag = math.sin(2 * math.pi * k / FRAMES)
	far = Layer()
	wolf_leg(far, 26, 0.5, k, False, (FUR[0], FUR[0], FUR[1]))
	wolf_leg(far, 52, 0.75, k, True, (FUR[0], FUR[0], FUR[1]))
	outline(far.im, 0.2)
	l = Layer()
	body = (FUR[1], FUR[2], FUR[3])
	w = round(wag * 1.5)
	volume(l, [l.mask([(20, 41 + b), (14, 39 + b), (8, 40 + b + w), (3, 45 + b + w), (1, 52 + b + w), (4, 56 + b + w), (6, 53 + b + w), (8, 55 + b + w), (10, 50 + b + w), (13, 49 + b), (20, 49 + b)])], body, 3, 3)
	volume(l, [oval(l, 22, 49 + b, 8, 9), oval(l, 48, 49 + b, 9, 10), l.mask([(20, 41 + b), (30, 42 + b), (40, 42 + b), (48, 38 + b), (54, 42 + b), (50, 57 + b), (38, 55 + b), (28, 53 + b), (18, 55 + b)]),
		l.mask([(44, 40 + b), (52, 32 + b), (60, 31 + b), (62, 38 + b), (60, 45 + b), (56, 52 + b), (48, 48 + b)])], body, 4, 4)
	volume(l, [l.mask([(56, 41 + b), (60, 43 + b), (58, 49 + b), (59, 50 + b), (55, 54 + b), (56, 56 + b), (50, 59 + b), (47, 56 + b), (52, 52 + b), (54, 46 + b)])], (FUR[2], FUR[3], FUR[4]), 3, 3)  # ruff
	volume(l, [l.mask([(19, 41 + b), (30, 42 + b), (40, 42 + b), (48, 38 + b), (55, 31 + b), (60, 31 + b), (56, 37 + b), (51, 42 + b), (45, 46 + b), (40, 45 + b), (36, 48 + b), (30, 45 + b), (25, 47 + b), (20, 45 + b), (16, 46 + b)])], (FUR[0], FUR[1], FUR[2]), 3, 2)
	for x, y in ((23, 41), (27, 42), (31, 42), (44, 39), (47, 37), (50, 33), (53, 31), (55, 30)):  # the hackles
		l.art(x, y - 1 + b, ["m..", "lmm"], {"m": FUR[1], "l": FUR[2]})
	for x, y in ((19, 45), (23, 48), (20, 52), (27, 46), (31, 49), (35, 50), (44, 46), (47, 50), (45, 54), (52, 40), (50, 44), (10, 45), (7, 49), (12, 43), (55, 37), (33, 45), (41, 52)):
		l.line([(x, y + b), (x - 2, y + 2 + b)], FUR[1])
		l.put(x + 1, y - 1 + b, FUR[3])
	for x, y in ((29, 55), (34, 55), (39, 56)):
		l.line([(x, y - 1 + b), (x - 2, y + 1 + b)], FUR[1])
	head = b + (1 if k % 4 in (1, 2) else 0)
	volume(l, [l.mask([(56, 31 + head), (60, 28 + head), (65, 29 + head), (69, 34 + head), (75, 36 + head), (76, 39 + head), (68, 40 + head), (62, 43 + head), (57, 42 + head)])], body, 3, 3)
	volume(l, [l.mask([(61, 39 + head), (68, 40 + head), (75, 39 + head), (73, 43 + head), (65, 45 + head), (60, 44 + head)])], (FUR[2], FUR[3], FUR[4]), 2, 2)
	l.shape([(57, 31 + head), (56, 21 + head), (59, 23 + head), (63, 29 + head)], (FUR[0], FUR[2], FUR[3]))
	l.shape([(63, 29 + head), (65, 23 + head), (67, 24 + head), (68, 32 + head)], (FUR[0], FUR[1], FUR[2]))
	l.line([(58, 25 + head), (60, 29 + head)], rgb("b87886"))
	l.line([(64, 40 + head), (74, 39 + head)], NAVY)
	for x, y, c in ((64, 33, FUR[0]), (65, 33, FUR[0]), (66, 34, FUR[0]), (64, 34, rgb("ffd23c")), (65, 34, rgb("ff8a1f")), (74, 36, NAVY), (75, 36, NAVY), (75, 37, NAVY), (71, 40, rgb("f4f4ee")), (67, 40, rgb("f4f4ee")), (71, 41, rgb("f4f4ee"))):
		l.put(x, y + head, c)
	outline(l.im, 0.2)
	near = Layer()
	wolf_leg(near, 21, 0.0, k, False, body)
	wolf_leg(near, 47, 0.25, k, True, body)
	outline(near.im, 0.2)
	melt(near, l, 53 + b)
	far.im.alpha_composite(l.im)
	far.im.alpha_composite(near.im)
	saddle(far, b)
	far.line([(43, 44 + b), (54, 40 + head), (63, 42 + head)], rgb("2c1520"))
	return far.im

# ---- the crocodile
SCALE = ramp("173423", "2c5a30", "4c8a3c", "77b24a")
BELLY = ramp("7a7a42", "b4ac62", "ded592")

def croc_leg(l, x, phase, k, tones):
	swing, up = stride(k, phase, 3.5, 3)
	paw = (x + swing, 74 - up)
	taper(l, [(x, 64, 4), (x - 3 + swing * 0.4, 69 - up * 0.5, 3), (paw[0], paw[1], 2)], tones)
	px, py = round(paw[0]), round(paw[1])
	volume(l, [l.mask([(px - 2, py), (px + 3, py), (px + 6, py + 1), (px - 2, py + 1)])], tones, 2, 2)
	for n in (1, 4):
		l.put(px + n, py + 1, BELLY[2])

def croc(k):
	a = 2 * math.pi * k / FRAMES
	sway = lambda x: round(math.sin(a + x * 0.2) * 2.2 * max(0, 28 - x) / 26)
	far = Layer()
	croc_leg(far, 29, 0.5, k, (SCALE[0], SCALE[0], SCALE[1]))
	croc_leg(far, 53, 0.0, k, (SCALE[0], SCALE[0], SCALE[1]))
	outline(far.im, 0.2)
	l = Layer()
	top = [(2, 66), (8, 64), (14, 61), (21, 57), (28, 55), (44, 54), (51, 56)]
	low = [(50, 68), (42, 70), (28, 70), (20, 68), (13, 68), (7, 69), (2, 68)]
	head = [(47, 56), (52, 51), (57, 51), (59, 55), (66, 58), (74, 58), (77, 60), (77, 62), (60, 63), (52, 67), (47, 66)]
	volume(l, [l.mask([(x, y + sway(x)) for x, y in top + low]), l.mask(head)], (SCALE[1], SCALE[2], SCALE[3]), 3, 5)
	for x in range(5, 50, 4):  # the ridge of scutes
		y = next(y0 + (y1 - y0) * (x - x0) / (x1 - x0) for (x0, y0), (x1, y1) in zip(top, top[1:]) if x0 <= x <= x1)
		y = round(y) + sway(x)
		l.shape([(x - 1, y + 1), (x, y - 2), (x + 2, y + 1)], (SCALE[0], SCALE[1], SCALE[3]))
	for x in range(12, 49, 4):
		for y in (61, 64):
			xx = x + (2 if y == 64 else 0)
			l.line([(xx, y + sway(xx)), (xx + 1, y + sway(xx))], SCALE[1])
			l.put(xx, y - 1 + sway(xx), SCALE[3])
	volume(l, [l.mask([(x, y + sway(x)) for x, y in ((8, 68), (20, 65), (30, 66), (50, 65), (50, 68), (42, 70), (28, 70), (20, 68), (13, 68))])], BELLY, 2, 2)
	for x in range(14, 50, 4):
		l.line([(x, 66 + sway(x)), (x, 70 + sway(x))], BELLY[0])
	gape = (1, 2, 3, 2, 1, 2, 3, 2)[k]
	l.shape([(56, 63), (76, 63), (76, 63 + gape), (58, 65 + gape)], ramp("4a0b1c", "861b2a", "861b2a"))
	volume(l, [l.mask([(52, 65), (58, 65 + gape), (75, 63 + gape), (76, 65 + gape), (68, 68 + gape), (54, 69), (50, 67)])], BELLY, 2, 2)
	for x in range(60, 76, 3):
		l.put(x, 63, rgb("f8f6e4"))
		l.put(x + 1, 62 + gape, rgb("f8f6e4"))
	for x, y, c in ((53, 53, rgb("ffd23c")), (54, 53, rgb("ffd23c")), (54, 54, rgb("ff8a1f")), (54, 52, NAVY), (53, 52, NAVY), (55, 53, NAVY), (73, 58, SCALE[0]), (74, 59, NAVY)):
		l.put(x, y, c)
	for x, y in ((60, 58), (64, 59), (68, 59), (56, 58)):
		l.line([(x, y), (x + 1, y)], SCALE[1])
	outline(l.im, 0.2)
	near = Layer()
	croc_leg(near, 24, 0.0, k, (SCALE[1], SCALE[2], SCALE[3]))
	croc_leg(near, 47, 0.5, k, (SCALE[1], SCALE[2], SCALE[3]))
	outline(near.im, 0.2)
	melt(near, l, 67)
	far.im.alpha_composite(l.im)
	far.im.alpha_composite(near.im)
	saddle(far, 0, y=SEATS["crocodile"])
	return far.im

MOUNTS = {"chestnut": chestnut, "bone": bone, "unicorn": unicorn, "wolf": wolf, "fire": fire_horse, "crocodile": croc}

# ---------------------------------------------------------------- the rider: cape, body, outfit, weapon
CAPES = {
	"red": ramp("7b0d22", "bf1b1f", "ef4c44"),
	"blue": ramp("1c2364", "2c49a8", "4f7fe0"),
	"violet": ramp("3b1670", "6b2fc0", "9b62f0"),
	"green": ramp("0e4a36", "1f7d4a", "45b86a"),
	"starry": ramp("10122f", "232866", "424a9c"),
	"flame": ramp("a01c14", "e8490f", "ff9a1f"),
}

def cape(name, k):
	dark, mid, light = CAPES[name]
	l = Layer()
	b, lag = BOB[k], BOB[k - 1]
	a = 2 * math.pi * k / FRAMES
	w = lambda i: round(1.6 * math.sin(a - i * 1.3))
	hem = [(31, 49 + lag + w(1) // 2), (28, 47 + lag + w(2) // 2), (24, 49 + lag + w(3)), (19, 45 + lag + w(3)), (15, 44 + lag + w(4)), (12, 45 + lag + w(5))]
	l.shape([(34, 20 + b), (38, 21 + b), (36, 27 + b), (35, 36 + b), (33, 44 + lag)] + hem + [(16, 41 + lag + w(4)), (21, 36 + lag + w(2) // 2), (26, 31 + lag), (30, 25 + b), (32, 21 + b)], (dark, mid, light))
	for i, (top, bottom) in enumerate((((34, 24), (29, 45)), ((32, 26), (23, 45)), ((29, 31), (18, 43)))):
		l.line([(top[0], top[1] + b), ((top[0] + bottom[0]) // 2 + 1, (top[1] + bottom[1]) // 2 + lag), (bottom[0], bottom[1] + lag + w(i + 2) // 2)], dark)
		l.line([(top[0] - 1, top[1] + 1 + b), (bottom[0] - 1, bottom[1] - 2 + lag + w(i + 2) // 2)], light if i != 1 else mid)
	if name == "starry":
		for i, (x, y) in enumerate(((31, 29), (27, 38), (20, 42), (33, 38), (25, 45), (29, 34), (17, 44))):
			if (k // 2 + i) % 4 != 0:
				l.put(x, y + lag, rgb("fff3b0" if i % 2 else "bfe8ff"))
				if (k // 2 + i) % 4 == 2:
					for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
						l.put(x + dx, y + dy + lag, rgb("8f9ae0"))
	if name == "flame":
		for i, (x, y) in enumerate(hem[2:] + [(17, 40 + lag), (22, 35 + lag)]):
			h = 2 + (k + i * 3) % 3
			l.line([(x, y - 1), (x - 1, y + h - 2)], FLAME[2])
			l.put(x - 1, y + h - 1, FLAME[1])
			l.put(x, y - 2, FLAME[3])
			l.put(x + 1, y - 3, FLAME[3])
	return outline(l.im)

SKINS = {
	"human": ramp("8f523f", "c07a62", "ee9e79"),
	"skeleton": ramp("8a8270", "bdb59c", "ece6cf"),
	"orc": ramp("34592c", "5c8a38", "8fbc50"),
	"robot": ramp("4c5470", "7c87a2", "b9c3d8"),
	"demon": ramp("6e1024", "ab2430", "e4523f"),
}
# the face, looking right: h hair or crest, d dark skin, s skin, l light skin, e eye
FACES = {
	"human": (["...hhhh..", ".hhhhhhh.", "hhHHhsll.", "hHhhhsses", ".hhhdsssss", ".hhhddss..", "..hh.dd..."], {"h": "49211c", "H": "8f523f", "e": "1d0f22"}),
	"skeleton": (["...lll...", ".slllll..", "sslsslll.", "sssseeles", "sssseesss.", ".dsssdsd..", "...ddddd.."], {"e": "1d1030"}),
	"orc": (["...hh....", "..hhhssl.", "..ssssll.", "lssdsddes", ".ssdssssss", ".ddsssdws.", "....dddw.."], {"h": "1d0f22", "e": "ffd23c", "w": "f4f4ee"}),
	"robot": ([".llllllll.", ".lssssssd.", ".lsseeeee.", ".lsseEEee.", ".lssssssd.", ".ldsgsgsd.", "..dddddd.."], {"e": "a01c14", "E": "ff5c4c", "g": "333a52"}),
	"demon": (["...ssll..", "..sssslll", ".sssssll.", "lsssddees", "ssssssssss", ".ddssswdd.", "..h.ddd..."], {"h": "1d0f22", "e": "ffd23c", "w": "f4f4ee"}),
}

def body(name, k):
	l = Layer()
	b, lag = BOB[k], BOB[k - 1]
	dark, mid, light = SKINS[name]
	rows, extra = FACES[name]
	key = {"d": dark, "s": mid, "l": light}
	key.update({c: rgb(h) for c, h in extra.items()})
	l.shape([(35, 19 + b), (37, 19 + b), (37, 22 + b), (35, 22 + b)], (dark, dark, mid))  # the neck
	l.art(31, 13 + b, rows, key)
	if name == "human":
		l.line([(31, 16 + lag), (30, 18 + lag), (31, 19 + lag)], rgb("49211c"))
	if name == "skeleton" and k % 4 < 2:
		l.put(37, 16 + b, rgb("67e8f9"))
	if name == "orc":
		l.art(30, 14 + b, ["l.", "sl", ".s"], key)  # a pointed ear
	if name == "robot":
		l.line([(32, 12 + b), (31, 8 + lag)], rgb("7c87a2"))
		l.art(30, 6 + lag, ["yy", "yy"], {"y": rgb("ffd23c" if k % 4 < 2 else "ff5c4c")})
	if name == "demon":
		for x, y, c in ((33, 13, "49211c"), (32, 12, "49211c"), (31, 11, "8f523f"), (31, 10, "c4923c"), (32, 9, "ffe45c"), (39, 13, "49211c"), (40, 12, "8f523f"), (41, 11, "c4923c"), (41, 10, "ffe45c"), (30, 11, "49211c"), (30, 10, "8f523f")):
			l.put(x, y + b, rgb(c))
	outline(l.im)
	hand = Layer()  # the hand that holds the reins and the weapon
	hand.shape([(41, 28 + b), (43, 28 + b), (44, 29 + b), (44, 30 + b), (42, 31 + b), (41, 30 + b)], (dark, mid, light))
	l.im.alpha_composite(outline(hand.im))
	return l.im

# tunic (dark, mid, light), sleeve, legs, boots, trim
OUTFITS = {
	"king": (ramp("1c2045", "2f3a78", "3f66a8"), ramp("474b55", "788588", "a9b4bd"), ramp("474b55", "6d7882", "8f9aa4"), ramp("2c1520", "54303a", "7c4a42"), "f0ba3c"),
	"knight": (ramp("474b63", "7b86a0", "c3cde0"), ramp("474b63", "7b86a0", "c3cde0"), ramp("3c4054", "66708a", "a0aac0"), ramp("2a2d40", "4c5470", "7b86a0"), "e3b341"),
	"ranger": (ramp("14392c", "25603a", "43894a"), ramp("3a2420", "6a4630", "946a40"), ramp("2e2c22", "4e4a34", "706a48"), ramp("2c1520", "54303a", "7c4a42"), "c9a15b"),
	"wizard": (ramp("2a1257", "4c2694", "7446c8"), ramp("2a1257", "4c2694", "7446c8"), ramp("2a1257", "3c1d78", "5a34a8"), ramp("2c1520", "54303a", "7c4a42"), "ffe45c"),
	"pirate": (ramp("4a0b1c", "861b2a", "bc3438"), ramp("4a0b1c", "861b2a", "bc3438"), ramp("1c1a2a", "332f42", "504a60"), ramp("120c14", "2a1c22", "483036"), "f0ba3c"),
	"ninja": (ramp("12111f", "242338", "3d3d5a"), ramp("12111f", "242338", "3d3d5a"), ramp("12111f", "242338", "3d3d5a"), ramp("12111f", "1c1a2a", "332f42"), "e0342c"),
}

def outfit(name, k):
	tunic, sleeve, hose, boots, trim = OUTFITS[name]
	trim = rgb(trim)
	b, lag = BOB[k], BOB[k - 1]
	l = Layer()
	torso = [(34, 21 + b), (39, 21 + b), (41, 24 + b), (40, 28 + b), (40, 34 + b), (33, 34 + b), (33, 27 + b)]
	l.shape(torso, tunic)
	if name in ("wizard", "king"):  # a long coat over the saddle
		l.shape([(33, 32 + b), (39, 32 + b), (37, 40 + lag), (31, 41 + lag), (32, 36 + b)], tunic)
		l.line([(31, 40 + lag), (37, 39 + lag)], trim)
	if name == "knight":
		l.shape([(33, 21 + b), (37, 21 + b), (38, 24 + b), (36, 26 + b), (33, 24 + b)], tunic)
		l.line([(34, 29 + b), (40, 29 + b)], tunic[0])
	l.line([(34, 32 + b), (40, 32 + b)], trim if name != "ninja" else rgb("e0342c"))
	if name in ("king", "pirate"):
		for y in (23, 26, 29):
			l.put(39, y + b, trim)
	if name == "ranger":
		l.line([(34, 22 + b), (40, 30 + b)], rgb("946a40"))
		l.put(37, 26 + b, trim)
	if name == "wizard":
		l.put(37, 25 + b, trim)
		l.put(34, 37 + lag, trim)
	if name == "ninja":
		l.line([(34, 23 + b), (39, 31 + b)], tunic[2])
	outline(l.im)
	leg = Layer()  # thigh forward along the flank, shin down into the stirrup
	leg.limb([(36, 35 + b), (41, 39 + b)], 5, hose)
	leg.limb([(41, 39 + b), (39, 45 + b)], 3, hose)
	leg.shape([(37, 44 + b), (40, 44 + b), (40, 47 + b), (43, 48 + b), (43, 49 + b), (37, 49 + b)], boots)
	if name == "knight":
		leg.art(40, 37 + b, ["ll", "ls"], {"l": hose[2], "s": hose[1]})
	outline(leg.im)
	leg.line([(38, 50 + b), (43, 50 + b)], rgb("a9b4bd"))
	leg.put(37, 49 + b, rgb("788588"))
	l.im.alpha_composite(leg.im)
	arm = Layer()  # bent at the elbow, forward to the reins
	arm.limb([(36, 24 + b), (37, 28 + b)], 3, sleeve)
	arm.limb([(37, 28 + b), (40, 29 + b)], 3, sleeve)
	arm.line([(40, 28 + b), (40, 30 + b)], trim)
	if name in ("knight", "king"):
		arm.shape([(33, 22 + b), (35, 21 + b), (38, 22 + b), (38, 24 + b), (34, 25 + b)], ramp("5a6078", "9aa4bc", "e6ecf8") if name == "knight" else ramp("8a8270", "c8c2b4", "f4f0e4"))
	l.im.alpha_composite(outline(arm.im))
	hat = Layer()
	headgear(hat, name, k, b, lag, tunic)
	l.im.alpha_composite(outline(hat.im))
	return l.im

def headgear(l, name, k, b, lag, tunic):
	if name == "king":
		l.art(32, 9 + b, ["G...G...G", "Gg.gGg.gG", "gGGGGGGGg", "dgrGgbGgd"], {"G": rgb("ffe59c"), "g": rgb("f0ba3c"), "d": rgb("b3662f"), "r": rgb("ef4c44"), "b": rgb("4f7fe0")})
	elif name == "knight":
		steel = ramp("474b63", "7b86a0", "c3cde0")
		l.shape([(32, 13 + b), (34, 11 + b), (38, 11 + b), (41, 13 + b), (41, 19 + b), (38, 21 + b), (33, 20 + b), (32, 17 + b)], steel)
		l.line([(36, 16 + b), (41, 16 + b)], rgb("12111f"))
		l.line([(38, 17 + b), (38, 19 + b)], steel[0])
		l.line([(36, 12 + b), (36, 20 + b)], rgb("e3b341"))
		l.shape([(36, 10 + b), (36, 8 + b), (33, 6 + lag), (29, 8 + lag), (27, 12 + lag), (30, 10 + lag), (32, 11 + lag), (34, 10 + b)], ramp("7b0d22", "bf1b1f", "ef4c44"))
	elif name == "ranger":
		hood = ramp("14392c", "25603a", "43894a")
		l.shape([(31, 14 + b), (34, 11 + b), (38, 11 + b), (41, 14 + b), (36, 14 + b), (35, 17 + b), (35, 21 + b), (31, 21 + b), (30, 18 + lag), (27, 17 + lag)], hood)
		l.line([(33, 11 + b), (29, 7 + lag), (28, 7 + lag)], rgb("e8d26a"))
		l.line([(33, 10 + b), (30, 7 + lag)], rgb("f4f0e4"))
	elif name == "wizard":
		b, lag = b - 1, lag - 1
		l.shape([(29, 14 + b), (43, 14 + b), (43, 15 + b), (29, 15 + b)], tunic)
		l.shape([(32, 13 + b), (40, 13 + b), (37, 8 + b), (33, 4 + lag), (28, 3 + lag), (27, 5 + lag), (31, 6 + lag), (33, 9 + b)], tunic)
		l.line([(33, 13 + b), (39, 13 + b)], rgb("e3b341"))
		l.put(35, 9 + b, rgb("ffe45c"))
		if k % 4 < 2:
			for x, y in ((34, 9), (36, 9), (35, 8), (35, 10)):
				l.put(x, y + b, rgb("c4923c"))
	elif name == "pirate":
		b, lag = b - 2, lag - 2
		black = ramp("12111f", "242338", "454466")
		l.shape([(29, 13 + b), (32, 14 + b), (40, 14 + b), (44, 11 + b), (41, 15 + b), (32, 16 + b), (28, 15 + b)], black)
		l.shape([(32, 14 + b), (33, 10 + b), (36, 9 + b), (39, 10 + b), (41, 13 + b)], black)
		l.line([(32, 14 + b), (41, 13 + b)], rgb("e3b341"))
		l.art(36, 10 + b, ["ww", "ww", ".w"], {"w": rgb("f4f4ee")})
		l.line([(33, 9 + b), (29, 8 + lag)], rgb("ef4c44"))
		l.line([(38, 18 + b), (39, 18 + b)], rgb("12111f"))  # the eye patch
	else:
		black = ramp("12111f", "242338", "3d3d5a")
		l.shape([(32, 14 + b), (34, 12 + b), (38, 12 + b), (41, 14 + b), (41, 15 + b), (35, 16 + b), (35, 18 + b), (41, 18 + b), (39, 21 + b), (33, 21 + b), (32, 18 + b)], black)
		red = rgb("e0342c")
		l.line([(32, 14 + b), (41, 14 + b)], red)
		for dy, phase in ((0, 0), (3, 2)):
			flap = round(math.sin(2 * math.pi * (k + phase) / FRAMES))
			l.line([(32, 14 + b), (28, 14 + dy + lag), (24, 15 + dy + lag + flap)], red if dy == 0 else rgb("8f1a24"))

WEAPONS = ("sword", "spear", "bow", "hammer", "staff", "flame")

def weapon(name, k):
	"""Held in the near hand and leaning forward over the horse's neck, clear of the face."""
	b = BOB[k]
	l = Layer()
	steel = ramp("5a6078", "9aa4bc", "eef2fc")
	wood = ramp("3a2420", "6a4630", "946a40")
	gold = rgb("f0ba3c")
	def blade(edge, core):
		l.shape([(44, 25 + b), (50, 13 + b), (53, 10 + b), (53, 14 + b), (47, 26 + b)], core)
		l.line([(45, 25 + b), (53, 10 + b)], edge)
	if name in ("sword", "flame"):
		l.limb([(40, 33 + b), (45, 25 + b)], 2, wood)
		if name == "sword":
			blade(steel[2], (steel[0], steel[1], steel[2]))
		else:
			blade(FLAME[3], (FLAME[0], FLAME[1], FLAME[2]))
			for i, (x, y) in enumerate(((47, 21), (50, 17), (52, 13), (50, 24), (52, 20), (54, 15))):
				h = (k + i * 3) % 4
				if h < 3:
					l.line([(x - 1, y + 1 + b), (x + 1, y - 1 - h + b)], FLAME[1 + h % 2])
					l.put(x + 1, y - 2 - h + b, FLAME[3])
		l.line([(42, 24 + b), (48, 27 + b)], gold)
		l.line([(42, 25 + b), (47, 28 + b)], rgb("b3662f"))
		l.art(39, 33 + b, ["gg", "gg"], {"g": gold})
	elif name == "spear":
		l.limb([(36, 40 + b), (52, 12 + b)], 2, wood)
		l.shape([(51, 13 + b), (52, 8 + b), (58, 3 + b), (56, 11 + b), (53, 14 + b)], steel)
		l.line([(52, 12 + b), (57, 4 + b)], steel[2])
		flap = round(math.sin(2 * math.pi * k / FRAMES))
		l.shape([(50, 15 + b), (44, 14 + b + flap), (47, 17 + b), (43, 20 + b + flap), (48, 19 + b)], ramp("7b0d22", "bf1b1f", "ef4c44"))
	elif name == "bow":
		for t in (0, 1):
			l.line([(43 + t, 13 + b), (46 + t, 16 + b), (48 + t, 22 + b), (48 + t, 29 + b), (48 + t, 36 + b), (46 + t, 42 + b), (43 + t, 45 + b)], wood[2 - t])
		l.line([(43, 14 + b), (43, 44 + b)], rgb("d9d2b8"))
		l.line([(43, 29 + b), (53, 28 + b)], wood[1])  # an arrow on the rest
		l.art(52, 26 + b, ["s..", "sss", "s.."], {"s": steel[2]})
		l.art(43, 27 + b, ["r", ".", "r"], {"r": rgb("ef4c44")})
		l.shape([(46, 27 + b), (50, 27 + b), (50, 31 + b), (46, 31 + b)], ramp("2c1520", "54303a", "7c4a42"))
		l.line([(42, 29 + b), (47, 29 + b)], wood[0])
	elif name == "hammer":
		l.limb([(39, 35 + b), (50, 17 + b)], 2, wood)
		l.shape([(45, 13 + b), (49, 7 + b), (58, 13 + b), (54, 19 + b)], steel)
		l.line([(47, 10 + b), (56, 16 + b)], gold)
		l.line([(47, 11 + b), (55, 16 + b)], rgb("b3662f"))
	else:
		l.limb([(38, 37 + b), (50, 14 + b)], 2, wood)
		l.art(46, 11 + b, ["g.....g", "gg...gg", ".ggggg."], {"g": gold})
		glow = ramp("1b8fb0", "3cd8ee", "d4fbff")
		l.shape([(48, 6 + b), (51, 5 + b), (53, 8 + b), (51, 11 + b), (48, 11 + b), (47, 8 + b)], glow)
		l.put(49, 7 + b, rgb("ffffff"))
		x, y = ((45, 5), (55, 6), (54, 2), (46, 2))[k // 2]
		l.art(x, y + b, [".w.", "www", ".w."], {"w": glow[2]})
	outline(l.im)
	# the fist closes over the grip: nothing of the weapon is drawn where the fingers are
	for y in range(28, 32):
		for x in range(41, 45):
			l.im.putpixel((x + 2, y + b + 4), (0, 0, 0, 0))
	return l.im

LAYERS = {"cape": (cape, CAPES), "body": (body, SKINS), "outfit": (outfit, OUTFITS), "weapon": (weapon, WEAPONS)}
# how far the riders' layers sit below their place on the chestnut, by mount (constants/CampHero.ts saddleOffset)
SEATS = {"chestnut": 0, "bone": 0, "unicorn": 0, "wolf": 0, "fire": 0, "crocodile": 12}

def bake():
	made = {f"mount_{n}": [make(k) for k in range(FRAMES)] for n, make in MOUNTS.items()}
	for slot, (make, items) in LAYERS.items():
		for n in items:
			made[f"{slot}_{n}"] = [make(n, k) for k in range(FRAMES)]
	for n, frames in made.items():
		strip(frames).save(os.path.join(ROOT, "assets", "camp", f"people-hero_{n}.png"))
	return made

def wear(made, k, mount, cape_, body_, outfit_, weapon_):
	out = Image.new("RGBA", (SIZE, SIZE))
	out.alpha_composite(made[f"mount_{mount}"][k])
	for n in (f"cape_{cape_}", f"body_{body_}", f"outfit_{outfit_}", f"weapon_{weapon_}"):
		top = Image.new("RGBA", (SIZE, SIZE))
		top.paste(made[n][k], (0, SEATS[mount]))
		out.alpha_composite(top)
	return out

if __name__ == "__main__":
	made = bake()
	print(len(made), "sheets")
	if len(sys.argv) > 1:
		knight = [MONARCH.crop((k * 76, 0, k * 76 + 76, 76)) for k in range(FRAMES)]
		sheet = Image.new("RGBA", (SIZE * 9, SIZE * 7), (58, 70, 98, 255))
		for j, m in enumerate(MOUNTS):
			sheet.alpha_composite(knight[0], (0, j * SIZE + 4))
			for k in range(FRAMES):
				sheet.alpha_composite(wear(made, k, m, "red", "human", "king", "sword"), ((k + 1) * SIZE, j * SIZE))
		for k in range(FRAMES):
			sheet.alpha_composite(knight[k], ((k + 1) * SIZE, 6 * SIZE + 4))
		sheet.resize((sheet.width * 4, sheet.height * 4), 0).save(sys.argv[1])
