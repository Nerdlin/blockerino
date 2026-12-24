"""Cuts the moving parts of the district buildings out of their own art (assets/camp/mill-*, forge-*, range-*).

The originals are only read. An output that already exists is left alone: delete it to bake it again.
Run from anywhere: python scripts/bake-building-parts.py
"""
import math
from collections import Counter
from pathlib import Path
from PIL import Image

CAMP = Path(__file__).resolve().parent.parent / "assets" / "camp"
NONE = (0, 0, 0, 0)
INK = (14, 6, 3, 255)  # the black line of the art
SAIL_FRAMES, FRAMES = 8, 6

def load(name):
	return Image.open(CAMP / f"{name}.png").convert("RGBA")

def save(image, name):
	path = CAMP / f"{name}.png"
	if path.exists():
		print("kept  ", path.name)
		return
	image.save(path)
	print("wrote ", path.name, image.size)

def strip(frames):
	w, h = frames[0].size
	sheet = Image.new("RGBA", (w * len(frames), h), NONE)
	for i, frame in enumerate(frames):
		sheet.paste(frame, (i * w, 0))
	return sheet

def inside(poly, x, y):
	hit = False
	for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
		if (ay > y) != (by > y) and x < ax + (y - ay) / (by - ay) * (bx - ax):
			hit = not hit
	return hit

# ---- mills: the wheel is a little taller than wide (seen at an angle), so it turns in a plane squeezed by `squash`

MILLS = {
	"mill-2": dict(hub=(97.0, 17.5), squash=1.1, tips=[(83.5, 2.5), (111.0, 3.0), (110.0, 33.0), (85.0, 31.5)], template=1, half=3.0, sky=(83, 44),
		# what stands behind the wheel: the tower with its cap, and the barn roof
		tower=[(92, 5.5), (96, 7.5), (99, 12), (101, 16), (102, 22), (102, 32), (103, 44), (85, 44), (82, 32), (82.5, 20), (84, 14), (86.5, 10), (89, 7)],
		roof=[(74, 22), (81, 26), (85, 31), (90, 39), (95, 44), (74, 44)]),
	"mill-3": dict(hub=(99.5, 23.5), squash=1.17, tips=[(82.0, 3.5), (116.0, 3.5), (116.0, 43.0), (85.0, 42.0)], template=1, half=3.3, sky=(80, 46),
		tower=[(90, 15.5), (95, 15.5), (99, 17), (102, 19), (104, 22), (106, 26), (105, 28), (104, 30), (105, 44), (107, 53), (82, 53), (82, 28), (80, 27), (81, 22), (84, 18)],
		roof=[(74, 28), (80, 30), (83, 37), (86, 43), (90, 49), (93, 53), (74, 53)]),
}

def blades(mill):
	cx, cy = mill["hub"]
	for tx, ty in mill["tips"]:
		u, v = tx - cx, (ty - cy) / mill["squash"]
		yield math.atan2(v, u), math.hypot(u, v)

def wheel(mill, x, y):
	"""A point of the picture as distance and angle on the wheel."""
	cx, cy = mill["hub"]
	u, v = x - cx, (y - cy) / mill["squash"]
	return math.hypot(u, v), math.atan2(v, u)

def on_sail(mill, x, y):
	r, a = wheel(mill, x, y)
	if r < 4.2:
		return True
	for angle, length in blades(mill):
		u, v = r * math.cos(a - angle), r * math.sin(a - angle)
		if 0 < u < length + 1.6 and abs(v) < mill["half"] + 1.1:
			return True
	return False

def mill_body(name):
	mill, art = MILLS[name], load(name)
	src, body = art.load(), art.copy()
	out = body.load()
	w, h = art.size
	sail = {(x, y) for y in range(h) for x in range(w) if on_sail(mill, x + .5, y + .5)}
	solid = lambda x, y: inside(mill["tower"], x + .5, y + .5) or inside(mill["roof"], x + .5, y + .5)
	# the barn roof in front of the tower was never covered except by the lowest tip
	for x, y in sail:
		out[x, y] = NONE
	part = lambda x, y: "roof" if inside(mill["roof"], x + .5, y + .5) else "tower"
	holes = sorted((p for p in sail if solid(*p)), key=lambda p: (p[1], p[0]))
	def clean(x, y, kind):
		return 0 <= x < w and 0 <= y < h and (x, y) not in sail and src[x, y][3] > 200 and solid(x, y) and part(x, y) == kind and sum(src[x, y][:3]) > 60
	for x, y in holes:
		kind, found = part(x, y), None
		# from the same course of stones or boards, a brick's width away, then from the next course
		for dy in (0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 8, -8, 10, -10):
			steps = [d for k in range(6, 22) for d in ((k, -k) if x < 93 else (-k, k))] + [d for k in range(1, 6) for d in (k, -k)]
			for dx in steps:
				if clean(x + dx, y + dy, kind) and abs(dx) <= 14:
					found = src[x + dx, y + dy]
					break
			if found:
				break
		out[x, y] = found or (70, 50, 40, 255)
	# above the roofs, right of the barn, there is only the tower: anything else is a crumb of the wheel
	for y in range(mill["sky"][1]):
		for x in range(mill["sky"][0], w):
			if not solid(x, y):
				out[x, y] = NONE
			elif not solid(x, y - 1) or not solid(x - 1, y) or not solid(x + 1, y):
				out[x, y] = INK
	# the black line around the tower where the wheel used to hide it
	for x, y in holes:
		if any(not (0 <= x + i < w and 0 <= y + j < h) or out[x + i, y + j][3] == 0 for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))):
			out[x, y] = INK
	# specks of the old outline that now hang in the sky
	seen, stack = set(), [(x, h - 1) for x in range(w) if out[x, h - 1][3] > 0]
	while stack:
		p = stack.pop()
		if p in seen or not (0 <= p[0] < w and 0 <= p[1] < h) or out[p][3] == 0:
			continue
		seen.add(p)
		stack += [(p[0] + i, p[1] + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
	for y in range(h):
		for x in range(w):
			if out[x, y][3] and (x, y) not in seen:
				out[x, y] = NONE
	return body

def sail_box(mill):
	"""The frame of the sail strip: left, top, width, height in art pixels (it may stick out above the picture)."""
	cx, cy = mill["hub"]
	reach = max(length for _, length in blades(mill)) + 5
	left, top = math.floor(cx - reach), math.floor(cy - reach * mill["squash"])
	return left, top, math.ceil(cx + reach) - left, math.ceil(cy + reach * mill["squash"]) - top

def sail_frames(name):
	"""Four copies of the cleanest blade of the art, turned; 8 frames cover a quarter turn."""
	mill, art = MILLS[name], load(name)
	src, (w, h) = art.load(), art.size
	angle, length = list(blades(mill))[mill["template"]]
	cx, cy = mill["hub"]
	left, top, bw, bh = sail_box(mill)

	def blade_pixel(u, v):
		a = angle
		x = cx + u * math.cos(a) - v * math.sin(a)
		y = cy + (u * math.sin(a) + v * math.cos(a)) * mill["squash"]
		if not (0 <= x < w and 0 <= y < h):
			return None
		p = src[int(x), int(y)]
		return p[:3] + (255,) if p[3] > 128 else None

	frames = []
	for f in range(SAIL_FRAMES):
		turn = f / SAIL_FRAMES * math.pi / 2
		fill = {}
		for py in range(bh):
			for px in range(bw):
				votes = []
				for sy in (.17, .5, .83):
					for sx in (.17, .5, .83):
						r, a = wheel(mill, left + px + sx, top + py + sy)
						got = None
						for k in range(4):
							d = a - (angle + turn + k * math.pi / 2)
							u, v = r * math.cos(d), r * math.sin(d)
							if 2.5 < u < length + .4 and abs(v) <= mill["half"] - .35:
								got = blade_pixel(u, v)
								break
						votes.append(got)
				opaque = [c for c in votes if c]
				if len(opaque) >= 5:
					fill[px, py] = votes[4] or Counter(opaque).most_common(1)[0][0]
		frame = Image.new("RGBA", (bw, bh), NONE)
		out = frame.load()
		for (px, py), c in fill.items():
			out[px, py] = c
		for px, py in fill:
			for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)):
				x, y = px + i, py + j
				if 0 <= x < bw and 0 <= y < bh and (x, y) not in fill:
					out[x, y] = INK
		# the iron hub stays put
		for py in range(bh):
			for px in range(bw):
				d = math.hypot(left + px + .5 - cx, (top + py + .5 - cy) / mill["squash"])
				if d < 3.6:
					out[px, py] = INK if d > 2.5 else (148, 126, 104, 255) if d < 1.1 else (66, 45, 33, 255)
		frames.append(frame)
	return frames

# ---- forges: the fire breathes between the art's own oranges

FIRES = {
	"forge-1": [(15, 43, 22, 53), (60, 43, 66, 53), (76, 52, 88, 63)],
	"forge-2": [(23, 46, 30, 55), (53, 69, 63, 82), (72, 76, 85, 90)],
	"forge-3": [(20, 29, 27, 40), (43, 27, 48, 37), (94, 27, 101, 37), (53, 52, 59, 62), (66, 64, 86, 80)],
}
# the painted cloud above this row of forge-2 is replaced by moving puffs
SMOKE_ROWS = {"forge-2": 20}
BREATH = (0, 1, 2, 0, -1, 1)

def forge_body(name):
	art = load(name)
	px = art.load()
	for y in range(SMOKE_ROWS.get(name, 0)):
		for x in range(art.width):
			px[x, y] = NONE
	return art

def forge_frames(name, body):
	src = body.load()
	fire = []
	for i, (x0, y0, x1, y1) in enumerate(FIRES[name]):
		for y in range(y0, y1):
			for x in range(x0, x1):
				r, g, b, a = src[x, y]
				if a > 200 and r >= 140 and r > b * 2.2 and g >= 40:
					fire.append((x, y, i))
	lum = lambda c: c[0] * .5 + c[1] * .4 + c[2] * .1
	ramp = sorted((src[x, y] for x, y, _ in fire), key=lum)
	levels = [ramp[int((k + .5) / 10 * len(ramp))] for k in range(10)]
	frames = []
	for f in range(FRAMES):
		frame = body.copy()
		out = frame.load()
		for x, y, i in fire:
			# each fire is a moment behind the last one; a few tongues flicker on their own
			g = (f + i * 2) % FRAMES
			step = BREATH[g] - BREATH[(i * 2) % FRAMES]
			if f and (x * 7 + y * 3 + f * 5) % 11 == 0:
				step += 2
			level = min(range(10), key=lambda k: abs(lum(levels[k]) - lum(src[x, y])))
			want = levels[max(0, min(9, level + step))]
			now = levels[level]
			if want != now:
				out[x, y] = want[:3] + (255,)
		frames.append(frame)
	return frames

# ---- ranges: the pennant ripples, the folds of the banners travel down

CLOTH = {
	"range-2": dict(pennant=(88, 0, 103, 9), banners=[(107, 49, 116, 68)]),
	"range-3": dict(pennant=None, banners=[(10, 13, 19, 40), (100, 13, 108, 38), (62, 49, 69, 62), (87, 49, 94, 62)]),
}

def range_frames(name):
	cloth, art = CLOTH[name], load(name)
	src = art.load()
	frames = []
	for f in range(FRAMES):
		frame = art.copy()
		out = frame.load()
		phase = f / FRAMES * math.tau
		if cloth["pennant"]:
			x0, y0, x1, y1 = cloth["pennant"]
			for x in range(x0, x1):
				grow = min(1.0, (x - x0 + 1) / 10)
				wave = lambda p: 1.0 * grow * math.sin(p - (x - x0) * .42)
				shift = round(wave(phase)) - round(wave(0))
				for y in range(y0, y1):
					out[x, y] = src[x, y - shift] if y0 <= y - shift < y1 else NONE
		for i, (x0, y0, x1, y1) in enumerate(cloth["banners"]):
			for y in range(y0, y1):
				wave = lambda p: round(1.4 * math.sin(p - (y - y0) * .5 + i * 1.3))
				light = 1 + .15 * (wave(phase) - wave(0))
				for x in range(x0, x1):
					r, g, b, a = src[x, y]
					if a > 200 and g > r * 1.12 and g > b * 1.25 and g > 45:  # the green cloth only
						out[x, y] = (min(255, round(r * light)), min(255, round(g * light)), min(255, round(b * light)), a)
		frames.append(frame)
	return frames

# ---- windows that give light

def window_of_mill3():
	return load("mill-3").crop((43, 77, 50, 89))

def night_window(name, box):
	"""The dark window of the art with a candle behind it, in the colours of the lit windows of mill-3."""
	part = load(name).crop(box)
	px = part.load()
	w, h = part.size
	for y in range(h):
		for x in range(w):
			if x == w // 2 or y == h // 2:
				px[x, y] = (74, 34, 14, 255)
			else:
				px[x, y] = (246, 188, 84, 255) if y > h // 2 else (224, 138, 46, 255)
	return part

if __name__ == "__main__":
	for name in MILLS:
		save(mill_body(name), f"{name}-body")
		save(strip(sail_frames(name)), f"{name}-sails")
		print(f"  {name} sail frame box (x, y, w, h):", sail_box(MILLS[name]))
	for name in FIRES:
		save(strip(forge_frames(name, forge_body(name))), f"{name}-fire")
	for name in CLOTH:
		save(strip(range_frames(name)), f"{name}-cloth")
	save(window_of_mill3(), "mill-3-window")
	save(night_window("mill-1", (18, 33, 23, 40)), "mill-1-glow")
	save(night_window("mill-2", (23, 37, 28, 44)), "mill-2-glow")
	# nothing to see in it: it only tells the renderer where the light of a hearth comes from
	save(Image.new("RGBA", (4, 4), NONE), "forge-lamp")
