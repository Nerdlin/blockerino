# OLD ART: do not run, it writes over the pictures now made by scripts/mounts_sheets.py.
# The great stag and the griffin (assets/camp/people-hero_mount_*.png, 8 frames of 80 x 80, the measure of the chestnut, so
# that every rider layer sits on their backs), the griffin's beating wings, and every mount with its head down in the grass
# (people-hero_graze_*.png): frames 0-2 the head goes down, 3-7 it chews and flicks its tail.
# The older mounts and the legends are not redrawn: their own pictures are bent at the neck.
#   python scripts/mounts-art.py [proof.png]        after scripts/hero-parts.py
import importlib.util, math, os, sys
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CAMP = os.path.join(ROOT, "assets", "camp")
spec = importlib.util.spec_from_file_location("hero_parts", os.path.join(ROOT, "scripts", "hero-parts.py"))
hp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hp)
SIZE, FRAMES, BOB = hp.SIZE, hp.FRAMES, hp.BOB
CLEAR = (0, 0, 0, 0)

def hx(h, a=255):
	return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

def ramp(s):
	return [hx(c) for c in s.split()]

class Canvas:
	"""A frame in the coordinates of the 80 px sheet, shifted by (ox, oy) for the larger frames of flight."""
	def __init__(self, size=SIZE, ox=0, oy=0):
		self.size, self.ox, self.oy = size, ox, oy
		self.im = Image.new("RGBA", (size, size))
		self.p = self.im.load()

	def put(self, x, y, c):
		u, v = int(math.floor(x)) + self.ox, int(math.floor(y)) + self.oy
		if 0 <= u < self.size and 0 <= v < self.size:
			self.p[u, v] = c

	def capsule(self, a, b, ra, rb, r, depth=0.0, soft=1.0):
		"""a rounded limb, lit from the upper left; `depth` steps it darker (the far side)"""
		(ax, ay), (bx, by) = a, b
		vx, vy = bx - ax, by - ay
		ll = vx * vx + vy * vy or 1
		for y in range(int(min(ay - ra, by - rb)) - 1, int(max(ay + ra, by + rb)) + 2):
			for x in range(int(min(ax - ra, bx - rb)) - 1, int(max(ax + ra, bx + rb)) + 2):
				px, py = x + .5, y + .5
				t = max(0, min(1, ((px - ax) * vx + (py - ay) * vy) / ll))
				rad = ra + (rb - ra) * t
				dx, dy = px - ax - vx * t, py - ay - vy * t
				if math.hypot(dx, dy) > rad:
					continue
				light = (-dx * .5 - dy * .86) / max(1, rad)
				v = (len(r) - 1) * .54 + light * (len(r) - 1) * .38 * soft - depth
				self.put(x, y, r[max(0, min(len(r) - 1, int(v + .5)))])

	def poly(self, points, c):
		m = Image.new("1", (self.size, self.size))
		ImageDraw.Draw(m).polygon([(x + self.ox, y + self.oy) for x, y in points], fill=1, outline=1)
		a = m.load()
		for y in range(self.size):
			for x in range(self.size):
				if a[x, y]:
					self.p[x, y] = c

	def line(self, points, c, w=1):
		for (ax, ay), (bx, by) in zip(points, points[1:]):
			n = int(max(abs(bx - ax), abs(by - ay)) * 2) or 1
			for k in range(n + 1):
				x, y = ax + (bx - ax) * k / n, ay + (by - ay) * k / n
				for i in range(w):
					for j in range(w):
						self.put(x + i, y + j, c)

	def over(self, other):
		self.im.alpha_composite(other.im)
		self.p = self.im.load()

	def outline(self, strength=.3):
		hp.outline(self.im, strength)
		self.p = self.im.load()
		return self

	def layer(self):
		return Canvas(self.size, self.ox, self.oy)

# ---------------------------------------------------------------- the walk
def stride(k, phase, reach, lift):
	"""Where a hoof is on frame k: how far ahead of its rest and how high. Planted it slides back; lifted it swings on."""
	u = (k / FRAMES + phase) % 1
	if u < .62:
		return reach - u / .62 * 2 * reach, 0
	s = (u - .62) / .38
	return -reach + s * 2 * reach, math.sin(s * math.pi) * lift

# near fore, far fore, near hind, far hind: the chestnut lifts the near fore on frame 0
PHASES = (.66, .16, .91, .41)

# ---------------------------------------------------------------- the great stag
HIDE = ramp("1c0f14 3a1e1c 5a301f 7c4626 a26232 c68a4a e2b474")
CREAM = ramp("4a3330 8a6a54 bc9a74 dcc095 f0dcb4 fff1d0")
ANTLER = ramp("2e1c18 5c402c 8c6a44 bc9a68 e2c894 fff0c8")
HOOF = ramp("0e0810 221820 3a2c32 5a4a4c")

def stag(k):
	b = BOB[k]
	c = Canvas()

	def hind(phase, depth, x):
		sx, up = stride(k, phase, 5.5, 5)
		hip = (x, 49 + b)
		hock = (x - 5 + sx * .55, 65 - up * .7)
		foot = (x - 2 + sx, 77 - up)
		c.capsule(hip, (x - 1 + sx * .25, 57 + b * .5 - up * .3), 5.2, 3.2, HIDE, depth)
		c.capsule((x - 1 + sx * .25, 57 + b * .5 - up * .3), hock, 3, 1.7, HIDE, depth)
		c.capsule(hock, foot, 1.55, 1.3, HIDE, depth)
		c.capsule(foot, (foot[0] + .8, foot[1] + 1.6), 1.6, 2, HOOF, depth * .5)

	def fore(phase, depth, x):
		sx, up = stride(k, phase, 6, 7)
		top = (x, 51 + b)
		knee = (x + sx * .5 + up * .45, 64 - up * .75)
		foot = (x + sx - up * .2, 77 - up)
		c.capsule(top, knee, 3.8, 1.8, HIDE, depth)
		c.capsule(knee, foot, 1.55, 1.25, HIDE, depth)
		c.capsule(foot, (foot[0] + .8, foot[1] + 1.6), 1.6, 2, HOOF, depth * .5)

	def antler(q, dx, depth):
		beam = [(60 + dx, 27 + b), (55 + dx, 21 + b), (49 + dx, 16 + b), (46 + dx, 10 + b), (47 + dx, 4 + b)]
		tines = [[(58 + dx, 24 + b), (65 + dx, 21 + b), (68 + dx, 16 + b)], [(53 + dx, 19 + b), (56 + dx, 13 + b), (56 + dx, 8 + b)],
			[(46 + dx, 10 + b), (41 + dx, 7 + b), (40 + dx, 3 + b)]]
		if depth:   # the far one shows only its crown behind the near
			tines = tines[1:]
		main, light, tip = ANTLER[2 - depth], ANTLER[3 - depth], ANTLER[5 - depth]
		for path, w in [(beam, 2)] + [(t, 1) for t in tines]:
			q.line(path, main, w)
			if w == 1:
				q.line(path[1:], light)
			q.put(*path[-1], tip)
		q.line(beam[:3], light)

	fore(PHASES[1], 2.1, 50)
	hind(PHASES[3], 2.1, 25)
	far = c.layer()
	antler(far, 8, 1)
	far.outline(.25)
	c.over(far)
	# the body: a deep chest, a level back under the saddle, a round haunch
	c.capsule((23, 50 + b), (32, 51 + b), 9, 8.4, HIDE)
	c.capsule((30, 50.5 + b), (48, 50 + b), 8.4, 9.6, HIDE)
	c.capsule((47, 49 + b), (53, 51 + b), 9.4, 7.6, HIDE)
	for x in range(27, 48):   # the pale belly, a soft curve under the girth
		u = (x - 27) / 20
		low = max((y for y in range(52, 66) if c.p[x, y][3]), default=0)
		for y in range(low - (1 if u < .15 or u > .85 else 2), low + 1):
			c.p[x, y] = CREAM[1 if y == low else 2]
	for x, y in ((20, 46), (24, 44), (27, 48), (22, 52), (47, 46), (49, 54)):   # dapples
		c.put(x, y + b, HIDE[6])
		c.put(x + 1, y + b, HIDE[5])
	# the white rump and its short tail
	c.capsule((15.5, 47 + b), (15.5, 53 + b), 3, 2.6, CREAM, .6)
	flick = (0, 0, 1, 1, 0, 0, -1, 0)[k]
	c.capsule((15.5, 45 + b), (11, 49 + b - flick), 2.4, 1.2, HIDE, .5)
	c.put(11, 50 + b - flick, CREAM[4])
	c.put(12, 49 + b - flick, CREAM[3])
	# the neck, its shaggy throat
	c.capsule((52, 49 + b), (61, 34 + b), 7.6, 4.6, HIDE)
	c.capsule((57, 47 + b), (62, 37 + b), 3.4, 2.6, CREAM, .9)
	for i, (x, y) in enumerate(((55, 54), (57, 51), (59, 49), (60, 46), (62, 43), (63, 40), (58, 55), (61, 52))):
		c.put(x, y + b + (i + k // 2) % 2 * 0, CREAM[2 if i < 6 else 1])
		c.put(x - 1, y + 1 + b, CREAM[1])
	# the head: a long face, a pale muzzle, a dark eye, a leaf of an ear
	c.capsule((62, 32 + b), (67, 34 + b), 5, 4.2, HIDE)
	c.capsule((66, 34 + b), (73, 38 + b), 3.8, 2.3, HIDE, -.2)
	c.capsule((71, 38.5 + b), (73.5, 39.5 + b), 2.2, 1.8, CREAM, .5)
	c.line([(66, 38 + b), (72, 41 + b)], CREAM[2])
	for x, y in ((74, 38), (74, 39), (73, 38)):
		c.put(x, y + b, HOOF[0])
	c.put(66, 32 + b, HOOF[0]); c.put(65, 32 + b, HOOF[0]); c.put(66, 33 + b, HOOF[0]); c.put(65, 31 + b, CREAM[4]); c.put(67, 31 + b, HIDE[1]); c.put(64, 31 + b, HIDE[2])
	c.capsule((60, 29 + b), (55, 25 + b), 2.6, .9, HIDE, -.3)
	c.line([(59, 28 + b), (56, 26 + b)], CREAM[2])
	near = c.layer()
	antler(near, 0, 0)
	near.outline(.25)
	c.over(near)
	fore(PHASES[0], 0, 53)
	hind(PHASES[2], 0, 19)
	c.outline(.18)
	l = hp.Layer(0, 0)
	l.im = c.im
	hp.saddle(l, b)
	# a collar of green leather with a golden bell of the wood
	for i in range(9):
		c.put(55 + i * .9, 42 + i * .55 + b, hx("2f5a3a"))
		c.put(55 + i * .9, 43 + i * .55 + b, hx("1c3a28"))
	c.put(62, 48 + b, hx("ffd45a")); c.put(63, 48 + b, hx("e2a02a")); c.put(62, 49 + b, hx("a3611c"))
	return c.im

# ---------------------------------------------------------------- the griffin
FUR = ramp("24121a 46241e 6e3c22 9a5c28 c28434 e0ac4c f4d480")
PLUME = ramp("3c3550 6c6884 9c9ab0 c8c8d4 e8e8ee ffffff")
WING = ramp("1e1018 3a2022 5c3428 82502e a87638 cca050")
BEAK = ramp("4a2410 9a5412 d8901c ffc234 ffe680")
INK = hx("0c0810")

def feather(c, root, tip, width, tones):
	"""a long leaf: the upper side light, the quill and the lower side dark"""
	(ax, ay), (bx, by) = root, tip
	d = math.hypot(bx - ax, by - ay) or 1
	nx, ny = -(by - ay) / d, (bx - ax) / d
	if ny > 0:
		nx, ny = -nx, -ny
	mid = (ax + (bx - ax) * .55, ay + (by - ay) * .55)
	c.poly([(ax, ay), (mid[0] + nx * width, mid[1] + ny * width), (bx, by), (mid[0] - nx * width, mid[1] - ny * width)], tones[0])
	c.poly([(ax, ay), (mid[0] + nx * width, mid[1] + ny * width), (bx, by)], tones[1])
	c.line([(ax, ay), (bx, by)], tones[2])

def folded_wing(c, b, depth=0):
	"""the wing laid back along the flank, its long quills crossing over the croup"""
	w = c.layer()
	t = lambda i: WING[max(0, i - depth)]
	for root, tip, wide in (((36, 47), (4, 36), 2.6), ((38, 50), (7, 43), 2.8), ((40, 53), (12, 49), 2.8)):
		feather(w, (root[0], root[1] + b), (tip[0], tip[1] + b), wide, (t(1), t(3), t(2)))
	for i in range(5):
		feather(w, (50 - i * 2, 45 + i * 1.6 + b), (27 - i * 2.4, 40 + i * 3.4 + b), 2.4, (t(2), t(4), t(3)))
	w.capsule((52, 46 + b), (40, 45 + b), 4.4, 3.6, WING[1:] if not depth else WING, depth)
	for i in range(4):
		feather(w, (52 - i * 3.4, 44 + i * .5 + b), (43 - i * 3.6, 50 + i * .8 + b), 2, (t(3), t(5), t(4)))
	w.outline(.3)
	c.over(w)

def eagle_head(c, b, dx=0, dy=0):
	X, Y = lambda x: x + dx, lambda y: y + dy + b
	c.capsule((X(52), Y(47)), (X(62), Y(33)), 8, 5, PLUME, .2)
	for i, (x, y) in enumerate(((47, 50), (50, 54), (53, 56), (57, 55), (59, 51), (55, 52), (51, 48))):   # the ruff ends in points
		c.poly([(X(x), Y(y - 4)), (X(x + 3), Y(y - 3)), (X(x), Y(y + 2))], PLUME[3 if i % 2 else 2])
		c.put(X(x), Y(y + 1), PLUME[1])
	c.capsule((X(62), Y(31)), (X(65), Y(32)), 6, 5.6, PLUME, -.3)
	for x, y in ((55, 37), (58, 40), (54, 43), (60, 44), (57, 47)):
		c.put(X(x), Y(y), PLUME[2]); c.put(X(x + 1), Y(y - 1), PLUME[2])
	# ear tufts, a fierce brow, the golden eye, the hooked beak
	c.poly([(X(59), Y(28)), (X(52), Y(19)), (X(63), Y(25))], PLUME[3])
	c.line([(X(53), Y(20)), (X(60), Y(26))], PLUME[5])
	c.poly([(X(56), Y(30)), (X(50), Y(26)), (X(58), Y(27))], PLUME[1])
	c.poly([(X(69), Y(30)), (X(74), Y(30)), (X(77), Y(34)), (X(77), Y(39)), (X(75), Y(40)), (X(74), Y(36)), (X(69), Y(36))], BEAK[2])
	c.line([(X(69), Y(30)), (X(74), Y(30)), (X(76), Y(33))], BEAK[4])
	c.line([(X(70), Y(31)), (X(74), Y(32))], BEAK[3], 2)
	c.line([(X(69), Y(35)), (X(74), Y(35))], BEAK[0])
	c.line([(X(69), Y(37)), (X(72), Y(38))], BEAK[1], 2)
	c.line([(X(62), Y(28)), (X(68), Y(29))], PLUME[0])
	for x, y, tone in ((65, 30, BEAK[3]), (66, 30, INK), (65, 31, BEAK[2]), (66, 31, INK), (64, 30, BEAK[4])):
		c.put(X(x), Y(y), tone)

def lion_leg(c, k, phase, depth, x, b):
	sx, up = stride(k, phase, 5.5, 5)
	knee = (x + 2 + sx * .3, 60 + b * .5 - up * .3)
	hock = (x - 4 + sx * .65, 68 - up * .7)
	foot = (x - 1 + sx, 77 - up)
	c.capsule((x, 50 + b), knee, 6, 3.4, FUR, depth)
	c.capsule(knee, hock, 3.2, 2.1, FUR, depth)
	c.capsule(hock, foot, 2, 1.8, FUR, depth)
	c.capsule(foot, (foot[0] + 3, foot[1] + .6), 2.2, 2, FUR, depth - .3)
	for i in (1, 3, 5):
		c.put(foot[0] + i, foot[1] + 2, FUR[1])

def talon_leg(c, k, phase, depth, x, b):
	sx, up = stride(k, phase, 5.5, 6)
	knee = (x + sx * .45 - 1 + up * .3, 64 - up * .7)
	foot = (x + sx - up * .2, 76 - up)
	c.capsule((x, 51 + b), knee, 4.6, 2.6, PLUME if depth == 0 else FUR, depth + .6)
	c.capsule(knee, foot, 2, 1.7, BEAK, depth * .6)
	for i in range(3):   # scales
		c.put(knee[0] + (foot[0] - knee[0]) * (i + 1) / 4, knee[1] + (foot[1] - knee[1]) * (i + 1) / 4, BEAK[1])
	for tx, ty in ((4, 2), (2, 3), (-3, 2)):
		c.line([foot, (foot[0] + tx, foot[1] + ty - 1)], BEAK[max(0, 2 - int(depth))], 1)
		c.put(foot[0] + tx + (1 if tx > 0 else -1), foot[1] + ty, INK)

def lion_tail(c, b, sway):
	pts = [(16, 48 + b), (10, 50 + b), (7, 56 + b + sway * .4), (8, 63 + sway), (6 + sway, 67)]
	for a, z in zip(pts, pts[1:]):
		c.capsule(a, z, 1.8, 1.5, FUR, .4)
	c.capsule((6 + sway, 66), (4 + sway * 1.5, 70), 2.8, 1.4, WING, -.6)

def lion_body(c, b):
	c.capsule((22, 50 + b), (32, 51 + b), 9.4, 8.6, FUR)
	c.capsule((30, 50.5 + b), (46, 49.5 + b), 8.4, 9, FUR)
	c.capsule((45, 49 + b), (53, 50 + b), 9, 8, FUR)
	for x, y in ((18, 47), (19, 52), (23, 56), (15, 54)):
		c.put(x, y + b, FUR[2]); c.put(x + 1, y + 1 + b, FUR[2])

def griffin(k):
	b = BOB[k]
	c = Canvas()
	talon_leg(c, k, PHASES[1], 2.2, 50, b)
	lion_leg(c, k, PHASES[3], 2.2, 25, b)
	far = c.layer()
	for i, (root, tip) in enumerate((((44, 46), (12, 26)), ((43, 48), (11, 32)), ((42, 50), (16, 38)))):
		feather(far, (root[0], root[1] + b), (tip[0], tip[1] + b), 2.6, (WING[0], WING[2], WING[1]))
	far.outline(.3)
	c.over(far)
	lion_tail(c, b, (0, 1, 2, 1, 0, -1, -2, -1)[k])
	lion_body(c, b)
	eagle_head(c, b)
	folded_wing(c, b)
	talon_leg(c, k, PHASES[0], 0, 54, b)
	lion_leg(c, k, PHASES[2], 0, 19, b)
	c.outline(.18)
	l = hp.Layer(0, 0)
	l.im = c.im
	hp.saddle(l, b)
	return c.im

# the flight frame is larger: the 80 px walking frame (and every rider layer) lies at FLY_AT inside it
FLY_SIZE, FLY_AT = 104, (12, 20)
# where the near wing's wrist and its tip are on each of the four frames, from the shoulder at (48, 46)
BEAT = (((-8, -30), (-34, -44)), ((-18, -16), (-46, -18)), ((-12, 12), (-34, 34)), ((-18, -2), (-44, 8)))
LIFT = (1, 0, -2, -1)

def spread_wing(c, f, b, far):
	w = c.layer()
	(wx, wy), (tx, ty) = BEAT[f]
	sx, sy = (52, 43 + b) if far else (48, 46 + b)
	if far:
		wx, wy, tx, ty = wx + 10, wy * .9, tx + 16, ty * .85
	wrist, tip = (sx + wx, sy + wy), (sx + tx, sy + ty)
	d = 1 if far else 0
	t = lambda i: WING[max(0, i - d)]
	bend = (f == 3) * 6
	back = (-1, -.15) if f < 2 else (-1, .1)
	# the long quills fan from the wrist to the tip, the shorter ones hang from the arm
	for i in range(6):
		u = i / 5
		end = (tip[0] + u * 13 - 2 * u * u, tip[1] + u * (17 if f < 2 else -2 if f == 2 else 13) + bend * u)
		if f == 2:
			end = (tip[0] - u * 6 + u * u * 2, tip[1] - u * 17)
		feather(w, wrist, end, 3, (t(1), t(3), t(2)))
	for i in range(6):
		u = i / 5
		root = (sx + (wrist[0] - sx) * u, sy + (wrist[1] - sy) * u)
		end = (root[0] - 14 - 3 * u, root[1] + (13 if f < 2 else -8 if f == 2 else 9) - 2 * u)
		feather(w, root, end, 3, (t(2), t(4), t(3)))
	for i in range(5):
		u = i / 4.4
		root = (sx + (wrist[0] - sx) * u, sy + (wrist[1] - sy) * u)
		end = (root[0] - 8, root[1] + (7 if f < 2 else -4 if f == 2 else 5))
		feather(w, root, end, 2.2, (t(3), t(5), t(4)))
	w.capsule((sx, sy), wrist, 3.6, 2.4, WING, d - .6)
	w.capsule(wrist, (wrist[0] + (tip[0] - wrist[0]) * .5, wrist[1] + (tip[1] - wrist[1]) * .5), 2.4, 1.2, WING, d - .6)
	w.outline(.3)
	c.over(w)

def griffin_flap(f):
	b = LIFT[f]
	c = Canvas(FLY_SIZE, *FLY_AT)
	spread_wing(c, f, b, True)
	# legs tucked up under the belly, hanging a little on the down stroke
	hang = (0, 1, 3, 2)[f]
	c.capsule((50, 53 + b), (57, 62 + b + hang), 3.6, 2, FUR, 2)
	c.capsule((57, 62 + b + hang), (55, 68 + b + hang), 1.7, 1.5, BEAK, 1.4)
	c.capsule((22, 52 + b), (16, 61 + b + hang), 4.6, 2.2, FUR, 2)
	c.capsule((16, 61 + b + hang), (9, 65 + b + hang), 2, 1.6, FUR, 2)
	pts = [(16, 48 + b), (8, 50 + b), (0, 50 + b - (f - 1)), (-5, 53 + b - (f - 1) * 2)]
	for a, z in zip(pts, pts[1:]):
		c.capsule(a, z, 1.8, 1.5, FUR, .4)
	c.capsule(pts[-1], (pts[-1][0] - 5, pts[-1][1] + 1), 2.8, 1.2, WING, -.6)
	lion_body(c, b)
	eagle_head(c, b, 1, 1)
	c.capsule((52, 54 + b), (60, 63 + b + hang), 4, 2.2, PLUME, .7)
	c.capsule((60, 63 + b + hang), (66, 66 + b + hang), 2, 1.7, BEAK)
	for tx, ty in ((4, -1), (4, 2), (1, 4)):
		c.line([(66, 66 + b + hang), (66 + tx, 66 + b + hang + ty)], BEAK[2])
		c.put(66 + tx, 66 + b + hang + ty + 1, INK)
	c.capsule((19, 52 + b), (24, 62 + b + hang), 5.4, 3, FUR)
	c.capsule((24, 62 + b + hang), (16, 68 + b + hang), 2.4, 1.8, FUR)
	c.capsule((16, 68 + b + hang), (13, 71 + b + hang), 2.2, 1.8, FUR, -.3)
	c.outline(.18)
	l = hp.Layer(*FLY_AT)
	# the saddle goes on before the near wing: on the down stroke the wing passes in front of it
	l.im = c.im
	l.shape([(29, 42 + b), (43, 42 + b), (42, 50 + b), (31, 50 + b)], hp.ramp("3c1026", "6e1a2c", "8f2a34"))
	l.line([(31, 50 + b), (42, 50 + b)], hp.rgb("c4923c"))
	l.shape([(29, 38 + b), (31, 38 + b), (33, 41 + b), (40, 41 + b), (43, 37 + b), (44, 38 + b), (43, 44 + b), (32, 45 + b), (30, 43 + b)], hp.ramp("2c1520", "5a3128", "8a5435"))
	c.p = c.im.load()
	spread_wing(c, f, b, False)
	return c.im

# ---------------------------------------------------------------- the head goes down to the grass
def inside(pts, x, y):
	hit = False
	for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
		if (ay > y) != (by > y) and x < ax + (y - ay) / (by - ay) * (bx - ax):
			hit = not hit
	return hit

SS = 7

def smooth(a, b, x):
	u = max(0, min(1, (x - a) / (b - a)))
	return u * u * (3 - 2 * u)

def spin(q, about, degrees):
	a = math.radians(degrees)
	x, y = q[0] - about[0], q[1] - about[1]
	return (about[0] + x * math.cos(a) - y * math.sin(a), about[1] + x * math.sin(a) + y * math.cos(a))

def bend(img, part, pivot, turn, soft=(5, 17), head=None, outline=True):
	"""Turns what lies inside the polygon `part` about `pivot` by `turn` degrees (clockwise on screen: the head of a beast that
	faces east goes down). Near the pivot nothing moves and the further a pixel is the more of the turn it takes, so a neck
	bends and is not cut off. `head` = (poll, turn): what lies past the poll rides on it and turns by its own, smaller angle,
	so that a muzzle meets the grass pointing down instead of curling back under the neck."""
	if not turn:
		return img.copy()
	size = img.width
	src = img.load()
	out = img.copy()
	o = out.load()
	moving = []
	for y in range(size):
		for x in range(size):
			if src[x, y][3] and inside(part, x + .5, y + .5):
				moving.append((x, y))
				o[x, y] = CLEAR
	bins = {}
	r0, r1 = soft
	if head:
		poll, own, pull = head
		reach = math.hypot(poll[0] - pivot[0], poll[1] - pivot[1])
		axis = ((poll[0] - pivot[0]) / reach, (poll[1] - pivot[1]) / reach)
		carried = spin(poll, pivot, turn)
		carried = (carried[0] - pull, carried[1])
	for x, y in moving:
		c = src[x, y]
		for j in range(SS):
			for i in range(SS):
				q = (x + (i + .5) / SS, y + (j + .5) / SS)
				dx, dy = q[0] - pivot[0], q[1] - pivot[1]
				nx, ny = spin(q, pivot, turn * smooth(r0, r1, math.hypot(dx, dy)))
				if head:
					v = smooth(reach - 5, reach + 1, dx * axis[0] + dy * axis[1])
					if v:
						hx_, hy_ = spin((carried[0] + q[0] - poll[0], carried[1] + q[1] - poll[1]), carried, own)
						nx, ny = nx + (hx_ - nx) * v, ny + (hy_ - ny) * v
				key = (int(math.floor(nx)), int(math.floor(ny)))
				if 0 <= key[0] < size and 0 <= key[1] < size:
					bins.setdefault(key, {})
					bins[key][c] = bins[key].get(c, 0) + 1
	placed = []
	for (x, y), votes in bins.items():
		if sum(votes.values()) >= SS * SS * .42:
			o[x, y] = max(votes.items(), key=lambda kv: kv[1])[0]
			placed.append((x, y))
	if outline:
		# close the rim where the turning opened it
		rim = []
		for x, y in placed:
			c = o[x, y]
			if c[0] + c[1] + c[2] < 150:
				continue
			for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
				a, z = x + dx, y + dy
				if 0 <= a < size and 0 <= z < size and not o[a, z][3]:
					rim.append((a, z, (int(c[0] * .2 + 4), int(c[1] * .2 + 3), int(c[2] * .2 + 26), 255)))
		for a, z, c in rim:
			o[a, z] = c
	return out

# how far down, the nibble (degrees of the head), the tail's swing
GRAZE = ((.34, 0, 0), (.72, 0, 0), (1.0, 0, 0), (1.0, -6, 0), (1.0, 0, 1), (.98, -2, -1), (1.0, -7, 0), (1.0, 0, 0))

def head_of(x0, top, low=47, back=43):
	"""the usual neck and head of a horse seen from its left, faced east"""
	return [(back, 43), (back + 4, 31), (x0, top), (80, top), (80, low), (66, low + 1), (60, 49), (55, 54), (49, 49)]

# sheet: (neck and head, pivot, turn of the neck, soft, (poll, turn of the head), tail polygon, tail root)
HORSE_TAIL = [(0, 38), (16, 38), (13, 48), (13, 62), (14, 72), (0, 72)]
HORSE = ((49, 50), 86, (3, 16), ((62, 32), 34))
MOUNT_GRAZE = {
	"chestnut": (head_of(54, 14), *HORSE, HORSE_TAIL, (16, 43)),
	"bone": ([(47, 45), (49, 38), (58, 18), (80, 18), (80, 50), (62, 50), (55, 48), (51, 47)], (50, 48), 84, (2, 13), ((62, 33), 30), [(0, 42), (17, 42), (15, 50), (14, 64), (0, 64)], (18, 46)),
	"unicorn": (head_of(54, 8), *HORSE, HORSE_TAIL, (16, 43)),
	"fire": ([(38, 37), (38, 20), (46, 10), (80, 10), (80, 47), (66, 48), (60, 49), (55, 54), (49, 49), (43, 43), (43, 37)], *HORSE, [(0, 36), (17, 38), (14, 48), (15, 62), (14, 73), (0, 73)], (17, 43)),
	"wolf": ([(46, 41), (52, 28), (58, 16), (80, 16), (80, 54), (66, 54), (60, 50), (52, 50)], (49, 50), 78, (3, 15), ((63, 36), 22), [(0, 40), (16, 40), (15, 52), (13, 66), (0, 66)], (17, 49)),
	"crocodile": ([(50, 45), (80, 45), (80, 73), (58, 73), (52, 66), (48, 60)], (47, 68), 9, (2, 12), None, [(0, 56), (18, 56), (18, 80), (0, 80)], (20, 70)),
	"stag": ([(43, 42), (46, 34), (34, 0), (80, 0), (80, 47), (66, 48), (61, 52), (55, 55), (50, 47)], (50, 50), 98, (3, 17), ((62, 32), 4), [(0, 40), (15, 42), (15, 54), (0, 54)], (15, 46)),
	"griffin": ([(43, 42), (47, 30), (48, 14), (80, 14), (80, 47), (66, 50), (61, 57), (52, 59), (44, 56), (47, 48)], (49, 49), 84, (3, 17), ((62, 32), 30), [(0, 46), (14, 46), (13, 62), (13, 76), (0, 76)], (15, 49)),
}

def graze_frames(standing, spec_):
	part, pivot, full, soft, head, tail, root = spec_
	out = []
	for share, nibble, flick in GRAZE:
		small = full < 20
		turn = full * share + (nibble * .3 if small else 0)
		# half way down the head is drawn in toward the chest, or the muzzle would leave the frame
		im = bend(standing, part, pivot, turn, soft, head and (head[0], head[1] * share + nibble, 6 * math.sin(math.pi * share)))
		if flick:
			im = bend(im, tail, root, -16 * flick, (2, 14))
		out.append(im)
	return out

def cell(path, k, size):
	return Image.open(path).convert("RGBA").crop((k * size, 0, k * size + size, size))

def strip(frames):
	w, h = frames[0].size
	sheet = Image.new("RGBA", (w * len(frames), h))
	for i, f in enumerate(frames):
		sheet.paste(f, (i * w, 0))
	return sheet

# the legends are one picture with their riders (76 px): the same bend, leaving the rider where he sits
LEGEND = 76
LEGEND_GRAZE = {
	"silver": ([(43, 41), (47, 33), (55, 14), (76, 14), (76, 44), (62, 46), (56, 52), (48, 47)], (48, 49), 82, (3, 15), ((60, 31), 30), [(0, 36), (16, 36), (13, 48), (13, 70), (0, 70)], (17, 43)),
	"fire": ([(45, 33), (46, 12), (76, 12), (76, 48), (62, 48), (57, 52), (49, 46), (46, 40)], (49, 49), 80, (3, 16), ((60, 30), 30), [(0, 34), (21, 34), (19, 46), (14, 60), (0, 60)], (20, 44)),
	"frost": ([(46, 40), (46, 29), (40, 0), (76, 0), (76, 42), (63, 42), (60, 48), (52, 47)], (50, 47), 92, (3, 15), ((59, 30), 2), [(0, 38), (17, 38), (16, 52), (0, 52)], (18, 44)),
	"void": ([(50, 40), (53, 33), (58, 24), (76, 24), (76, 52), (63, 52), (55, 50)], (52, 48), 44, (3, 12), ((61, 38), 6), [(0, 46), (16, 50), (16, 68), (0, 68)], (16, 59)),
	"sun": ([(49, 38), (48, 26), (52, 22), (76, 22), (76, 54), (62, 56), (53, 52), (48, 46)], (51, 50), 34, (2, 13), None, [(0, 46), (16, 50), (16, 68), (0, 68)], (16, 58)),
}

def legend_standing(name):
	if name == "silver":
		return cell(os.path.join(ROOT, "assets", "kingdom", "monarch-idle.png"), 0, LEGEND)
	return cell(os.path.join(CAMP, f"people-hero_legend_{name}.png"), 0, LEGEND)

def toad_frames():
	"""the toad does not graze: it bows its broad head and whips its tongue into the grass"""
	stand = cell(os.path.join(CAMP, "people-hero_legend_toxic.png"), 0, LEGEND)
	head = [(47, 28), (76, 28), (76, 58), (62, 60), (54, 56), (48, 46)]
	out = []
	for k, (turn, reach) in enumerate(((6, 0), (12, 0), (17, 0), (17, .55), (17, 1), (17, .45), (15, 0), (18, 0))):
		im = bend(stand, head, (46, 52), turn, (2, 14))
		if reach:
			d = ImageDraw.Draw(im)
			mouth, tip = (65, 53), (65 + 7 * reach, 53 + 20 * reach)
			d.line([mouth, (mouth[0] + 6 * reach, mouth[1] + 8 * reach), tip], fill=hx("5a1420"), width=3)
			d.line([mouth, (mouth[0] + 6 * reach, mouth[1] + 8 * reach), tip], fill=hx("e0606c"), width=1)
			d.ellipse([tip[0] - 2, tip[1] - 1, tip[0] + 1, tip[1] + 2], fill=hx("f08890"), outline=hx("5a1420"))
		out.append(im)
	return out

def bake():
	sheets = {
		"mount_stag": [stag(k) for k in range(FRAMES)],
		"mount_griffin": [griffin(k) for k in range(FRAMES)],
		"mount_griffin_flap": [griffin_flap(f) for f in range(4)],
	}
	# the frame a beast stands in is the first of its walk, the one the rider's layers hold still on
	for name, spec_ in MOUNT_GRAZE.items():
		standing = sheets[f"mount_{name}"][0] if f"mount_{name}" in sheets else cell(os.path.join(CAMP, f"people-hero_mount_{name}.png"), 0, SIZE)
		sheets[f"graze_{name}"] = graze_frames(standing, spec_)
	for name, spec_ in LEGEND_GRAZE.items():
		sheets[f"graze_legend_{name}"] = graze_frames(legend_standing(name), spec_)
	sheets["graze_legend_toxic"] = toad_frames()
	for name, frames in sheets.items():
		strip(frames).save(os.path.join(CAMP, f"people-hero_{name}.png"), optimize=True)
	return sheets

if __name__ == "__main__":
	made = bake()
	print(len(made), "sheets")
	if len(sys.argv) > 1:
		names = list(made)
		proof = Image.new("RGBA", (FLY_SIZE * 9, FLY_SIZE * len(names)), (90, 110, 140, 255))
		for j, n in enumerate(names):
			for k, f in enumerate(made[n]):
				proof.alpha_composite(f, (k * f.width, j * FLY_SIZE))
		proof.save(sys.argv[1])
