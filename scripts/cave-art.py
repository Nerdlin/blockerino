"""Everything drawn for the cave under the eastern portal: assets/camp/cave-*.png.

Own pixels only. The three planes of the back are made on the grid the renderer draws (`CELL` pixels to a world cell, as in
siege-engine/grid.ts): they are told in sixths of a cell and sampled at every pixel. The things that stand in the hall were set
pixel by pixel at six to a cell and are saved twice as large. Outlines are dark violet, never black. Run again to rebuild:
  python scripts/cave-art.py [plates]
"""
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "camp")

LINE = (20, 9, 34)
BODY = [(19, 10, 32), (30, 16, 49), (46, 26, 70), (72, 40, 98), (118, 68, 142), (170, 112, 178)]
PINK = [(92, 14, 70), (148, 22, 100), (208, 36, 128), (248, 74, 164), (255, 148, 206), (255, 226, 242)]
ROCK = [(15, 11, 26), (25, 19, 40), (37, 29, 56), (52, 41, 74), (71, 58, 96), (96, 80, 120)]
EYE = (255, 214, 236)


CELL = 8
U = CELL / 6


def pix(v):
	"""So many sixths of a cell in whole pixels."""
	return int(math.floor(v * U + 0.5))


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

# Three planes, their sizes in sixths of a cell. Widths differ, so their repeats never line up. In the middle and near ones the
# alpha byte also says what a pixel is, for siege-engine/shaders/caveBack.ts: all of them are as good as opaque.
FAR, MID, NEAR = (1280, 208), (960, 200), (832, 112)
ROCKY, WET, VEIN, GLOW = 255, 254, 253, 252
# the near plate holds the vault in its top rows and the floor under them
VAULT = 64


def plate(art, name):
	"""A plane is saved as it is, a pixel for a pixel of the grid."""
	art.save(os.path.join(ROOT, name + ".png"), optimize=True)


def grain(w, h):
	"""Where every pixel of a plane `w` by `h` lies, in sixths of a cell."""
	ys, xs = np.mgrid[0:pix(h), 0:pix(w)]
	return ys * (h / pix(h)), xs * (w / pix(w))


def cloud(w, h, sx, sy, seed):
	"""Smooth value noise, 0..1, that wraps along x."""
	nx, ny = max(1, round(w / sx)), int(h / sy) + 3
	lattice = np.random.RandomState(seed).rand(ny, nx)
	ys, xs = grain(w, h)
	fx, fy = xs * nx / w, ys / sy
	ix, iy = fx.astype(int), fy.astype(int)
	tx, ty = fx - ix, fy - iy
	tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
	a = lattice[iy, ix % nx] * (1 - tx) + lattice[iy, (ix + 1) % nx] * tx
	b = lattice[iy + 1, ix % nx] * (1 - tx) + lattice[iy + 1, (ix + 1) % nx] * tx
	return a * (1 - ty) + b * ty


def steps(t):
	"""A whole step of a ramp: flat tones that meet in a clean edge."""
	return np.floor(t + 0.5).astype(int)


def ramp(t, colours):
	c = np.array(colours, float)
	return c[np.clip(steps(t * (len(c) - 1)), 0, len(c) - 1)]


def across(w, xs, cx):
	return (xs - cx + w / 2) % w - w / 2


def shifted(m, dx, dy):
	"""The mask moved by (dx, dy) pixels, wrapping along x only."""
	out = np.roll(m, dx, axis=1)
	out = np.roll(out, dy, axis=0)
	if dy > 0:
		out[:dy] = m[:1]
	elif dy < 0:
		out[dy:] = m[-1:]
	return out


def curve(y, points, i):
	return np.interp(y, [p[0] for p in points], [p[i] for p in points])


def far_plate():
	"""Vaults and arches too big to see whole, chasms between them, all sinking into a lilac haze."""
	W, H = FAR
	ys, xs = grain(W, H)
	warp = (cloud(W, H, 34, 26, 1) - 0.5) * 9 + (cloud(W, H, 11, 9, 2) - 0.5) * 4
	lift = (cloud(W, H, 27, 31, 3) - 0.5) * 9 + (cloud(W, H, 9, 12, 4) - 0.5) * 4
	x, y = xs + warp, ys + lift

	# the air itself, deepest of all: dark overhead, pale behind the middle of the hall, thick and dim below
	stops = [0, 40, 84, 128, 158, 184, 208]
	air = np.stack([np.interp(ys, stops, [c[i] for c in
		[(9, 6, 20), (16, 11, 34), (34, 23, 62), (58, 39, 94), (60, 40, 92), (34, 23, 60), (20, 14, 39)]]) for i in range(3)], -1)
	# pale banks of it, where the hall goes on and on
	bank = np.zeros(ys.shape)
	for cx, cy, rx, ry, k in [(175, 118, 130, 60, 1.0), (585, 128, 170, 55, 0.8), (880, 140, 80, 40, 1.1), (1115, 100, 120, 70, 0.9)]:
		bank += k * np.exp(-((across(W, xs, cx) / rx) ** 2 + ((ys - cy) / ry) ** 2) * 1.6)
	bank *= 0.65 + 0.7 * cloud(W, H, 90, 26, 5)
	t = steps(np.clip(bank, 0, 1.2) * 6)[..., None] / 6
	col = air + t * np.array([30, 22, 40])

	def paint(mask, dark, near, far, rimlight=True):
		"""A plane of rock: it takes the dark's colour by `near` overhead and by `far` down in the haze."""
		nonlocal col
		k = np.interp(ys, [0, 70, 120, 165, 208], [near, near, (near + far) / 2, far, far * 0.8])
		k = steps(k * 16) / 16
		# broad facets and crevices running down the stone
		face = cloud(W, H, 22, 48, 11) * 0.65 + cloud(W, H, 7, 26, 12) * 0.35
		k = np.clip(k + np.where(face > 0.60, -0.09, 0) + np.where(face < 0.37, 0.08, 0), 0, 1)[..., None]
		rock = col * (1 - k) + np.array(dark) * k
		col = np.where(mask[..., None], rock, col)
		if rimlight:
			# the haze catches the underside and the left flank of what stands before it
			edge = mask & ~(shifted(mask, 1, 0) & shifted(mask, 0, -1))
			col = np.where((edge & (ys > 24))[..., None], col * 0.72 + (air + t * np.array([30, 22, 40])) * 0.28 + 3, col)

	def opening(cx, hw, apex, power=2.4):
		d = np.abs(across(W, x, cx)) / hw
		return (d < 1) & (y > apex + (H + 30 - apex) * d ** power)

	def hole(cx, cy, rx, ry):
		return (across(W, x, cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1

	# the farthest things: spires and one thin arch seen through the openings
	spires = np.zeros(ys.shape, bool)
	rnd = random.Random(7)
	for cx in [70, 128, 150, 232, 505, 540, 632, 868, 905, 1060, 1150, 1182]:
		tall, hw = rnd.randint(36, 96), rnd.randint(7, 17)
		up = np.clip((y - (H - tall)) / tall, 0, 1)
		spires |= (y > H - tall) & (np.abs(across(W, x, cx)) < 1.5 + hw * up ** 1.6)
	bow = 84 + 0.0042 * across(W, x, 600) ** 2
	spires |= (np.abs(across(W, x, 600)) < 150) & (y > bow) & (y < bow + 11 + np.abs(across(W, x, 600)) * 0.09)
	paint(spires, (26, 17, 52), 0.55, 0.28, False)

	# a colonnade far off, small with distance: piers of different heights under pointed arches, some of them fallen
	arcade = np.zeros(ys.shape, bool)

	def gallery(left, bays, bay, deck, thick, fallen):
		"""One tier of little arches on their piers; the far end of it has come down."""
		nonlocal arcade
		for n in range(bays + 1):
			drop = rnd.choice([0, 0, 0, 30]) if fallen else 0
			arcade |= (np.abs(across(W, x, left + n * bay)) < thick + np.clip((y - 180) / 9, 0, 5)) & (y > deck + drop)
		u = across(W, x, left + bays * bay / 2)
		span = ((x - left) % bay) / bay * 2 - 1
		top = (np.abs(u) < bays * bay / 2 + thick + 1) & (y > deck - 5) & (y < deck + 3 + (bay * 0.62) * np.abs(span) ** 1.7)
		if fallen:
			top &= ~((np.abs(u - bay * 0.7) < bay * 0.45) & (y < deck + 20))
		arcade |= top

	gallery(96, 4, 40, 114, 4, True)
	# two tiers, one on the other, the upper one finer
	gallery(512, 4, 36, 140, 4, False)
	gallery(530, 6, 18, 116, 2, True)
	gallery(806, 2, 62, 104, 5, False)
	gallery(1080, 6, 17, 138, 2, True)
	paint(arcade, (30, 20, 58), 0.56, 0.32, False)

	# a wall pierced by great pointed arches: (centre, half width, apex, how far down they spring)
	arches = [(170, 112, 34, 82), (578, 142, 40, 92), (884, 62, 82, 52), (1116, 108, 22, 88)]

	def arch(cx, hw, apex, rise, grow=0):
		t = np.clip((y - (apex - grow)) / (rise + grow), 0, 1)
		# two arcs that meet in a point, then jambs that stand almost straight
		return (y > apex - grow) & (np.abs(across(W, x, cx)) < (hw + grow) * np.sqrt(t * (2 - t)) + np.clip(y - apex - rise, 0, None) * 0.07)

	holes = np.zeros(ys.shape, bool)
	for a in arches:
		holes |= arch(*a)
	holes |= hole(392, 66, 13, 30) | hole(424, 104, 7, 14) | hole(983, 58, 17, 24)
	paint(~holes, (21, 14, 44), 0.72, 0.36)
	# each is turned in two orders of stone, on capitals, and the piers below are bundles of shafts
	for cx, hw, apex, rise in arches:
		spring = apex + rise
		for grow, width, add in [(0, 7, 11), (12, 3, 7)]:
			ring = arch(cx, hw, apex, rise, grow + width) & ~arch(cx, hw, apex, rise, grow) & ~holes & (ys < spring)
			angle = np.arctan2(y - spring, across(W, x, cx))
			joint = (np.abs(angle * (hw + 10)) % 15) < 1.2
			col = np.where((ring & ~joint)[..., None], col + add * np.clip((190 - ys) / 90, 0, 1)[..., None], col)
			col = np.where((ring & joint)[..., None], col * 0.82, col)
		for side in (-1, 1):
			u = across(W, xs, cx) * side - hw
			for off, wide, add in [(3, 3, 9), (11, 2, 6), (21, 1, 4)]:
				k = np.clip((182 - ys) / 70, 0, 1)[..., None]
				shaft = (u >= off) & (u < off + wide) & (ys > spring) & ~holes
				col = np.where(shaft[..., None], col + add * k, col)
				col = np.where((shaft & (shifted(shaft, -1, 0) == False))[..., None], col * (1 - 0.16 * k), col)
			capital = (u > -3) & (u < 27) & (ys >= spring - 2) & (ys < spring + 4) & ~holes
			col = np.where(capital[..., None], col + np.array([11, 8, 16]), col)
			col = np.where((capital & (ys >= spring + 2))[..., None], col * 0.72, col)

	# nearer: buttresses thick as towers, a bridge over a chasm, the roots of the roof
	mass = np.zeros(ys.shape, bool)
	for cx, pts in [
			(352, [(0, 74), (30, 40), (86, 27), (140, 33), (208, 62)]),
			(752, [(0, 46), (36, 21), (104, 15), (160, 26), (208, 40)]),
			(1262, [(0, 108), (40, 62), (92, 44), (150, 58), (208, 90)])]:
		lean = (y - 100) * (0.10 if cx == 752 else -0.05)
		mass |= np.abs(across(W, x, cx) - lean) < curve(y, [(p[0], p[1]) for p in pts], 1)
	span = across(W, x, 552) / 200
	deck = 112 - 16 * np.clip(1 - span ** 2, 0, 1) + span * 9
	mass |= (np.abs(span) < 1.02) & (y > deck) & (y < deck + 9 + 36 * np.abs(span) ** 4)
	roof = 8 + 30 * cloud(W, H, 116, 400, 21) ** 2
	for cx, hw, down in [(60, 40, 54), (250, 22, 30), (478, 30, 62), (520, 12, 40), (660, 46, 34), (820, 26, 74), (990, 58, 46), (1044, 14, 68)]:
		d = np.clip(1 - np.abs(across(W, x, cx)) / hw, 0, 1)
		roof = np.maximum(roof, 14 + down * d ** 1.7)
	mass |= y < roof
	paint(mass, (15, 10, 32), 0.90, 0.50)
	for cx, lean, pts in [(352, -0.05, [(0, 74), (30, 40), (86, 27), (140, 33), (208, 62)]), (752, 0.10, [(0, 46), (36, 21), (104, 15), (160, 26), (208, 40)]),
			(1262, -0.05, [(0, 108), (40, 62), (92, 44), (150, 58), (208, 90)])]:
		u = (across(W, x, cx) - (y - 100) * lean) / curve(y, pts, 1)
		k = np.clip((180 - ys) / 90, 0, 1)
		for at_, wide, add in [(-0.72, 0.16, 9), (-0.22, 0.12, 5), (0.34, 0.10, 3)]:
			col = col + np.where((u > at_) & (u < at_ + wide), add * k, 0)[..., None]
			col = col * np.where((u >= at_ + wide) & (u < at_ + wide + 0.14), 1 - 0.2 * k, 1)[..., None]
		for level in (58, 118):
			on = (np.abs(u) < 1.0) & (ys >= level + (np.abs(u) * 4).astype(int))
			col = col + np.where(on & (ys < level + 2 + (np.abs(u) * 4).astype(int)), 8 * k, 0)[..., None]
			col = col * np.where(on & (ys >= level + 2 + (np.abs(u) * 4).astype(int)) & (ys < level + 7 + (np.abs(u) * 4).astype(int)), 1 - 0.18 * k, 1)[..., None]

	# broken stone along the floor of the chasm, half drowned in the haze
	floor = 186 - 22 * cloud(W, H, 60, 400, 31) - 9 * cloud(W, H, 17, 400, 32)
	paint(ys > floor, (24, 16, 46), 0.62, 0.62)
	# a thread of water falling into the chasm, barely seen
	for fx, top, end in [(486, 78, 172), (890, 100, 180)]:
		k = np.clip(1 - np.abs(ys - (top + end) / 2) / ((end - top) / 2), 0, 1) * (0.5 + 0.5 * cloud(W, H, 4, 7, 33))
		k = (steps(k * 4) / 4 * 0.3 * (np.abs(across(W, xs, fx)) < 0.4))[..., None]
		col = col * (1 - k) + np.array([130, 112, 180]) * k
	# the plate meets the dark of the roof
	top = steps(np.clip(ys / 22, 0, 1) * 5)[..., None] / 5
	col = np.array([9, 6, 20]) * (1 - top) + col * top
	out = np.dstack([np.clip(col, 0, 255), np.full(ys.shape, 255)]).astype(np.uint8)
	plate(Image.fromarray(out), "cave-back-far")


STONE = [(9, 5, 17), (14, 9, 26), (22, 14, 39), (33, 22, 56), (49, 32, 79), (66, 45, 100)]
FOOT = (38, 26, 66)
CAPS = {"violet": [(92, 40, 140), (158, 86, 226), (222, 176, 255)], "magenta": [(116, 18, 84), (214, 46, 140), (255, 156, 208)],
	"teal": [(14, 84, 92), (34, 168, 158), (150, 244, 222)]}


class Plane:
	"""Colour and kind of every pixel of a plane that lets the farther ones through."""

	def __init__(self, w, h):
		self.w, self.h = w, h
		self.ux = pix(w) / w
		self.col = np.zeros((pix(h), pix(w), 3))
		self.a = np.zeros((pix(h), pix(w)), int)

	def at(self, x, y):
		"""The pixel a place lies in."""
		return int(math.floor(x * self.ux)), int(math.floor(y * U))

	def dot(self, x, y, colour, kind=ROCKY):
		"""One pixel; `x` and `y` are pixels."""
		x %= self.a.shape[1]
		if 0 <= y < self.a.shape[0]:
			self.col[y, x] = colour
			self.a[y, x] = kind

	def put(self, mask, colour, kind=ROCKY):
		self.col[mask] = colour[mask] if np.ndim(colour) == 3 else colour
		self.a[mask] = kind

	def save(self):
		return np.dstack([np.clip(self.col, 0, 255), self.a]).astype(np.uint8)


def rock(plane, pts, seed, tones=STONE, rimlight=(78, 54, 128), rough=1.0, lit=1.0):
	"""A round mass of dripstone: (y, centre, half width) from its top to its foot."""
	W, H = plane.w, plane.h
	ys, xs = grain(W, H)
	y = ys + (cloud(W, H, 13, 9, seed) - 0.5) * 7 * rough
	cx = curve(ys, pts, 1)
	hw = curve(ys, pts, 2) * (1 + (cloud(W, H, 400, 13, seed + 1) - 0.5) * 0.34 * rough)
	hw = hw + (cloud(W, H, 7, 6, seed + 2) - 0.5) * 5 * rough
	d = across(W, xs, cx)
	mask = (np.abs(d) < hw) & (y >= pts[0][0]) & (y <= pts[-1][0])
	u = np.clip(d / np.maximum(hw, 1), -1, 1)
	# a cylinder lit from the left and front, fluted where the water ran down it
	light = -0.42 * u + 0.62 * np.sqrt(1 - u * u)
	flute = np.sin(np.arcsin(u) * 6.5 + cloud(W, H, 23, 62, seed + 3) * 9)
	shelf = cloud(W, H, 30, 7, seed + 4)
	t = 0.04 + 0.56 * light * lit + 0.19 * flute * np.sqrt(1 - u * u * 0.8) + np.where(shelf > 0.67, 0.14, 0) - np.where(shelf < 0.3, 0.12, 0)
	col = ramp(np.clip(t, 0, 1), tones)
	# the far air shows round the right flank and, thinly, the left one
	col[mask & ~shifted(mask, -1, 0)] = rimlight
	col[mask & ~shifted(mask, 1, 0)] = tones[-2]
	plane.put(mask, col)
	# water stands on every shoulder and runs down some ridges
	lip = mask & ~shifted(mask, 0, 1) & (ys > 1)
	plane.put(lip, np.array(rimlight) * 1.12, WET)
	plane.put(shifted(lip, 0, 1) & mask, np.array(tones[1], float), ROCKY)
	seep = mask & (flute > 0.93) & (cloud(W, H, 3, 8, seed + 5) > 0.64) & (u < 0.55)
	plane.put(seep, np.array(tones[-1]) * 1.06, WET)
	return mask


def root(plane, points, thick, seed, glow=None, on=None):
	"""A root winding along the points, with a vein of light in some stretches of it."""
	rnd = random.Random(seed)
	pts = []
	for (x0, y0), (x1, y1) in zip(points, points[1:]):
		n = int(max(abs(x1 - x0), abs(y1 - y0)) * U) + 1
		pts += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
	wave = rnd.random() * 6
	core, run = [], 0
	for step, (x, y) in enumerate(pts):
		i, t = step / U, step / max(1, len(pts) - 1)
		x += math.sin(i * 0.13 + wave) * 2.4 + math.sin(i * 0.41) * 0.8
		y += math.sin(i * 0.09 + wave * 2) * 2.0
		r = max(0.5, thick * (1 - 0.55 * t) * (0.75 + 0.3 * math.sin(i * 0.071 + wave) + 0.18 * math.sin(i * 0.33)) / 2)
		r *= U
		px, py = plane.at(x, y)
		for oy in range(-int(r + 1), int(r + 2)):
			for ox in range(-int(r + 1), int(r + 2)):
				if ox * ox + oy * oy <= r * r + 0.3:
					shade = (50, 26, 70) if oy < -r + 1.4 else (10, 5, 18) if oy > r - 1.4 else (36, 19, 54) if oy < -r + 2.4 else (24, 12, 38)
					plane.dot(px + ox, py + oy, shade)
		core.append((px, py))
		# rootlets
		if thick > 2 and rnd.random() < 0.035 / U:
			dx, long = rnd.choice([-1, 1]), pix(rnd.randint(4, 13))
			for k in range(long):
				plane.dot(px + dx * (k // 4), py + k, (30, 15, 46) if k < long - 4 else (50, 26, 70))
	if glow is None:
		return
	i = pix(rnd.randint(2, 14))
	while i < len(core):
		n = pix(rnd.randint(9, 26))
		for j, (x, y) in enumerate(core[i:i + n]):
			plane.dot(x, y, glow[1] if n * 0.25 < j < n * 0.75 else glow[0], VEIN)
		i += n + pix(rnd.randint(8, 30))


def fungi(plane, x, y, tone, seed, count=5, spread=9):
	"""A clutch of little lamps on their stalks, and what they light round themselves."""
	rnd = random.Random(seed)
	W, H = plane.w, plane.h
	ys, xs = grain(W, H)
	d = np.hypot(across(W, xs, x), (ys - (y - 3)) * 1.25)
	halo = steps(np.clip(1 - d / (spread * 1.7), 0, 1) * 4) / 4 * 0.42
	m = (plane.a == ROCKY) | (plane.a == WET)
	plane.col[m] = (plane.col * (1 - halo[..., None]) + np.array(CAPS[tone][0]) * halo[..., None])[m]
	dim, mid, hot = CAPS[tone]
	for i in range(count):
		# a stalk, a cap of two rows, and on the big ones a darker underside
		wide = 3 if i == 0 else rnd.choice([1, 2, 2])
		tall = pix(rnd.randint(1, 3) + (3 if i == 0 else 0))
		cx, foot = plane.at(x + rnd.uniform(-spread, spread), y + rnd.uniform(-1, 2))
		for k in range(tall):
			plane.dot(cx, foot - k, dim, GLOW)
		top = foot - tall
		for ox in range(-wide, wide + 1):
			plane.dot(cx + ox, top, dim if wide > 2 and abs(ox) in (0, 2) else mid, GLOW)
			if abs(ox) < wide:
				plane.dot(cx + ox, top - 1, mid, GLOW)
		if wide > 2:
			for ox in (-1, 0, 1):
				plane.dot(cx + ox, top - 2, mid, GLOW)
		plane.dot(cx - (wide > 1), top - 1 - (wide > 2), hot, GLOW)


def mist(plane, height, most):
	"""The foot of the plane goes under in the haze, so that whoever stands on the ledge is seen against it."""
	ys, xs = grain(plane.w, plane.h)
	t = np.clip((ys - (plane.h - height)) / (height * 0.7), 0, 1)
	k = (steps(t * 6) / 6 * most)[..., None]
	m = (plane.a == ROCKY) | (plane.a == WET)
	plane.col[m] = (plane.col * (1 - k) + np.array(FOOT) * k)[m]
	plane.a[(plane.a == WET) & (t > 0.35)] = ROCKY


def mid_plate():
	"""Columns, stalactites reaching for stalagmites and the roots that hold them: none like its neighbour."""
	W, H = MID
	p = Plane(W, H)
	# a great waisted column with a thin one in its shadow
	rock(p, [(0, 112, 17), (40, 116, 8), (96, 110, 6), (150, 118, 10), (200, 122, 18)], 40, lit=0.7)
	rock(p, [(0, 62, 62), (16, 66, 38), (42, 70, 23), (92, 67, 17), (118, 71, 24), (130, 68, 19), (168, 66, 33), (200, 62, 56)], 10)
	# a pair that has not met yet, and their small kin
	rock(p, [(0, 262, 44), (22, 258, 25), (30, 259, 29), (58, 254, 12), (92, 257, 7), (112, 256, 0)], 50)
	rock(p, [(0, 292, 12), (26, 291, 6), (54, 290, 0)], 52)
	rock(p, [(134, 262, 0), (146, 263, 7), (170, 260, 13), (180, 262, 22), (200, 262, 38)], 60)
	rock(p, [(162, 292, 0), (184, 294, 9), (200, 296, 17)], 62)
	# one drip that did meet, thin as a wrist
	rock(p, [(0, 505, 26), (18, 500, 9), (62, 497, 4), (96, 501, 6), (108, 498, 3), (150, 503, 7), (184, 500, 14), (200, 500, 30)], 70)
	# a single long tooth over the open stretch
	rock(p, [(0, 650, 34), (14, 646, 17), (46, 650, 12), (54, 649, 14), (96, 646, 4), (128, 647, 0)], 80)
	rock(p, [(152, 678, 0), (166, 676, 10), (200, 680, 27)], 82)
	# the thick leaning trunk of stone
	rock(p, [(0, 846, 58), (20, 836, 39), (52, 826, 31), (70, 822, 37), (80, 820, 28), (136, 806, 30), (158, 806, 44), (200, 798, 68)], 90)
	rock(p, [(70, 884, 0), (88, 882, 6), (120, 880, 9), (160, 878, 14), (200, 884, 26)], 92, lit=0.7)
	rock(p, [(0, 930, 15), (24, 928, 8), (44, 929, 0)], 94)

	# roots: round the columns, then slung from one to the next
	pink, violet, teal = [(96, 26, 98), (176, 52, 146)], [(70, 34, 116), (128, 72, 188)], [(18, 82, 96), (42, 150, 148)]
	root(p, [(34, 4), (58, 26), (86, 44), (80, 56)], 7, 1, pink)
	root(p, [(50, 70), (68, 86), (90, 100), (84, 112)], 5, 2, pink)
	root(p, [(46, 124), (66, 138), (96, 150), (108, 170), (132, 196)], 8, 3, violet)
	root(p, [(94, 14), (140, 46), (190, 58), (232, 44), (246, 24)], 7, 4, violet)
	root(p, [(280, 22), (316, 50), (336, 45)], 5, 5)
	root(p, [(494, 14), (462, 24), (444, 44), (420, 40), (414, 58)], 6, 15, violet)
	root(p, [(508, 60), (494, 80), (505, 104), (495, 124), (508, 150), (490, 178), (466, 200)], 4, 6, teal)
	root(p, [(622, 6), (640, 36), (660, 52), (652, 74)], 4, 7, pink)
	root(p, [(878, 8), (846, 28), (806, 50), (814, 66)], 8, 8, violet)
	root(p, [(850, 74), (822, 96), (786, 112), (792, 128)], 6, 9, violet)
	root(p, [(836, 140), (810, 158), (770, 170), (744, 188), (730, 200)], 9, 10, pink)
	root(p, [(786, 40), (752, 70), (722, 74), (712, 92)], 5, 11)
	# loose ends hanging
	for n, (x, y, n_long) in enumerate([(154, 50, 34), (186, 57, 20), (430, 38, 22), (720, 80, 24)]):
		root(p, [(x, y), (x + 3, y + n_long * 0.5), (x - 2, y + n_long)], 2, 30 + n, teal if n == 3 else None)

	mist(p, 68, 0.82)
	fungi(p, 92, 171, "magenta", 1, 6)
	fungi(p, 57, 44, "violet", 2, 3, 6)
	fungi(p, 248, 24, "violet", 3, 4, 8)
	fungi(p, 268, 176, "violet", 4, 4, 7)
	fungi(p, 503, 186, "teal", 5, 5, 9)
	fungi(p, 660, 55, "magenta", 6, 3, 5)
	fungi(p, 818, 78, "violet", 7, 6, 10)
	fungi(p, 786, 166, "magenta", 8, 4, 8)
	fungi(p, 826, 138, "teal", 9, 3, 4)
	plate(Image.fromarray(p.save()), "cave-back-mid")


def near_plate():
	"""Overhead, what is left of a built vault and its teeth; underfoot, the broken masonry along the back of the ledge."""
	W, H = NEAR
	p = Plane(W, H)
	ys, xs = grain(W, H)
	rnd = random.Random(31)
	dark = [(6, 3, 12), (10, 6, 19), (15, 10, 28), (21, 14, 37)]
	wet = (52, 36, 82)

	# the vault
	edge = 3 + 15 * cloud(W, H, 70, 400, 41) + 5 * cloud(W, H, 15, 400, 42)
	for cx, hw, down in [(36, 16, 30), (58, 7, 17), (178, 30, 22), (196, 8, 42), (318, 11, 27), (452, 44, 18), (540, 9, 34), (556, 20, 20), (668, 6, 46), (744, 34, 28), (806, 8, 22)]:
		d = np.clip(1 - np.abs(across(W, xs + (cloud(W, H, 9, 7, 43) - 0.5) * 5, cx)) / hw, 0, 1)
		edge = np.maximum(edge, 8 + down * d ** 1.6)
	hang = ys < np.minimum(edge, VAULT - 2)
	col = ramp(np.clip(cloud(W, H, 9, 22, 44) * 1.6 - 0.45, 0, 1), dark[:3])
	p.put(hang, col)
	p.put(hang & ~shifted(hang, 1, 0), np.array(dark[3], float))
	p.put(hang & ~shifted(hang, 0, -1), np.array(wet) * 0.9, WET)

	def block(x, y, w, h, tilt=0.0, tone=2, limit=None):
		"""A dressed stone, chipped, with a wet upper edge."""
		u = across(W, xs, x)
		v = ys - y - u * tilt
		m = (np.abs(u) <= w / 2) & (v >= 0) & (v <= h)
		if limit is not None:
			m &= limit
		cut = [rnd.randint(0, 3) for _ in range(4)]
		for k, (sx, sy) in enumerate([(-1, 0), (1, 0), (-1, 1), (1, 1)]):
			m &= ~((w / 2 - u * sx) + np.abs(v - sy * h) < cut[k])
		if not m.any():
			return
		p.put(m, np.array(dark[tone], float))
		p.put(m & (cloud(W, H, 4, 3, int(x * 7 + y) % 997) > 0.68), np.array(dark[tone - 1], float))
		p.put(m & ~shifted(m, -1, 0), np.array(dark[0], float))
		p.put(m & ~shifted(m, 0, -1), np.array(dark[0], float))
		p.put(m & ~shifted(m, 0, 1), np.array(wet if tone > 2 else dark[3], float), WET)

	# broken arches: a turned band of stones that springs from a corbel, the wall above it gone ragged
	for cx, side, rad, sweep in [(96, 1, 66, 1.05), (420, -1, 54, 0.85), (640, 1, 46, 0.7)]:
		u = across(W, xs, cx) * side
		cy = 4 + rad
		r = np.hypot(u - rad * 0.9, ys - cy)
		angle = np.arctan2(cy - ys, rad * 0.9 - u)  # 0 at the springing, a quarter turn at the crown
		ragged = (cloud(W, H, 6, 5, cx) - 0.5) * 0.22
		on = (angle > 0.05) & (angle + ragged < sweep) & (ys < VAULT - 2)
		band = on & (r >= rad) & (r < rad + 9)
		above = on & (r >= rad + 9) & (r < rad + 19 + ragged * 34) & (angle + ragged * 2 < sweep - 0.18)
		joint = ((angle * rad) % 10) < 1.2
		p.put(above, np.array(dark[1], float))
		p.put(above & (((ys % 6) < 0.74) | (((xs + (ys // 6) * 7) % 15) < 0.74)), np.array(dark[0], float))
		p.put(band, np.array(dark[3], float))
		p.put(band & (r > rad + 6), np.array(dark[2], float))
		p.put(band & joint, np.array(dark[0], float))
		p.put(band & (r < rad + 0.9), np.array(wet, float), WET)
		# the corbel it stands on
		for k, half in enumerate((9, 7, 4)):
			p.put((np.abs(u + 3) < half) & (ys >= cy - rad * 0.05 - 1 + k * 4) & (ys < cy - rad * 0.05 + 3 + k * 4) & (ys < VAULT - 2), np.array(dark[3 - k], float))

	for x, long in [(130, 30), (137, 17), (420, 36), (615, 24), (700, 40), (262, 21)]:
		root(p, [(x, 4), (x + 4, long * 0.6), (x - 1, long + 8)], 2, x)

	# the floor: stumps of walls in courses, fallen blocks and rubble, with long bare stretches between
	def wall(x, heights, seed):
		"""Courses of dressed stone, broken off at a different height every few paces."""
		r = random.Random(seed)
		top = H - 3 - np.array(heights)[np.clip(((across(W, xs, x) + len(heights) * 6.5) // 13).astype(int), 0, len(heights) - 1)]
		body = (np.abs(across(W, xs, x)) <= len(heights) * 6.5) & (ys >= top + (cloud(W, H, 5, 4, seed) - 0.5) * 5)
		for row in range(6):
			left = x - len(heights) * 7 - r.randint(0, 9)
			while left < x + len(heights) * 7:
				wide = r.randint(9, 18)
				block(left + wide / 2, H - 3 - (row + 1) * 7, wide - 1, 6, 0, r.choice([1, 2, 2, 2]), body)
				left += wide

	wall(62, [6, 35, 35, 20, 20, 7], 1)
	wall(262, [7, 14, 7], 2)
	wall(404, [7, 14, 14, 21, 28, 14, 14, 7], 3)
	wall(612, [14, 21], 4)
	wall(734, [7, 7, 14, 6], 5)
	for x, y, w, h, tilt in [(130, 99, 17, 9, 0.35), (152, 104, 11, 7, -0.2), (292, 102, 21, 9, -0.3), (486, 101, 15, 10, 0.5), (505, 106, 10, 5, 0.0),
			(660, 100, 22, 8, 0.22), (790, 98, 12, 12, -0.45)]:
		block(x, y, w, h, tilt, 3)
	for _ in range(90):
		x = rnd.choice([40, 130, 250, 300, 400, 488, 600, 660, 730, 795]) + rnd.randint(-26, 26)
		w, h = rnd.randint(3, 8), rnd.randint(2, 4)
		block(x, H - h - rnd.randint(1, 3), w, h, rnd.uniform(-0.3, 0.3), rnd.choice([1, 2, 2, 3]))
	ground = ys >= H - 3
	p.put(ground, np.array(dark[1], float))
	# all of it sinks a little into the air low down
	low = (steps(np.clip((ys - (H - 30)) / 26, 0, 1) * 4) / 4 * 0.42)[..., None] * ((ys >= VAULT) & (p.a > 0))[..., None]
	p.col = p.col * (1 - low) + np.array(FOOT) * low
	fungi(p, 100, H - 4, "violet", 11, 3, 6)
	fungi(p, 471, H - 5, "magenta", 12, 4, 7)
	fungi(p, 724, H - 11, "teal", 13, 3, 6)
	plate(Image.fromarray(p.save()), "cave-back-near")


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
	# only cliff-art.py takes it from here: the game shows the portal in the cliff
	save(strip(frames), os.path.join("..", "..", "scripts", "art", "siege", "cave-portal"))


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
		# in sixths of a cell, as this picture is told
		size = {"cave-back-far": FAR, "cave-back-mid": MID}.get(name, (im.width // 2, im.height // 2))
		im = im.resize(size, Image.NEAREST)
		return im.crop((i * w, 0, i * w + w, im.height))

	def over(im, x, y):
		layer = blank(W, H)
		layer.paste(im, (x, y))
		out.alpha_composite(layer)

	over(frame("cave-back-far", FAR[0]), -100, H - FAR[1])
	over(frame("cave-back-mid", MID[0]), -20, H - MID[1])
	for x in (-38, 70):
		over(frame("cave-incubator", 128), x, foot - 114)
		over(frame("cave-core", 30, 1), x + 49, foot - 77)
	over(frame("cave-ledge", 384), -100, foot - 6)
	over(frame("cave-dome", 180), -10, foot - 70)
	over(frame("cave-node", 46, 1), W // 2 - 23, foot - 66)
	out.save(os.path.join(ROOT, "cave-card.png"))


if __name__ == "__main__":
	plates = (far_plate, mid_plate, near_plate)
	for make in plates if "plates" in sys.argv else (*plates, ledge, incubators, cores, curtain, domes, sea, portal, stones, fire_wall, fire_body, card):
		make()
	for name in sorted(os.listdir(ROOT)):
		if name.startswith("cave-"):
			print(name, Image.open(os.path.join(ROOT, name)).size, os.path.getsize(os.path.join(ROOT, name)))
