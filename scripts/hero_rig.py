# Shared by hero-parts.py and bake-hero-legends.py: placing a painted figure in a frame and making its legs step.
# The rig samples backwards (every target row asks the source for a row), so a bent or lifted leg never has a cut in it.
import math
from PIL import Image

def cut(src, l, t, r, b):
	c = src.crop((l, t, r, b))
	return c.crop(c.getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox())

def place(src, size, cx, base, w, h):
	"""Nearest-neighbour copy of src, w x h, centred on cx and standing on base."""
	w, h = round(w), round(h)
	out = Image.new("RGBA", (size, size))
	sp, op = src.load(), out.load()
	for y in range(h):
		for x in range(w):
			p = sp[x * src.width // w, y * src.height // h]
			u, v = int(cx - w / 2 + x + 0.5), int(base - h + y + 0.5)
			if p[3] >= 85 and 0 <= u < size and 0 <= v < size:
				op[u, v] = p[:3] + (255,)
	return out

def walk(still, legs, k, frames, amp, lift, bounce, run=False):
	"""Frame k of a gait. legs = (x0, x1, hip_y, foot_y, phase, is_front), far legs first; boxes must not overlap."""
	size = still.width
	sp = still.load()
	a = 2 * math.pi * k / frames
	b = round(bounce * math.sin(a) ** 2)
	out = Image.new("RGBA", still.size)
	op = out.load()
	inleg = set()
	for x0, x1, hip, foot, phase, front in legs:
		inleg.update((x, y) for x in range(x0, x1) for y in range(hip, size))
	for x0, x1, hip, foot, phase, front in legs:
		s = a + 2 * math.pi * phase
		swing = amp * math.sin(s)
		up = max(0.0, math.cos(s)) * lift
		bend = up * (0.8 if front else -0.7)
		end = foot - round(up)
		for y in range(hip - 3 - b, end + 1):
			if y <= hip - b:
				sy, dx = y + b, 0
			else:
				t = (y - (hip - b)) / max(1, end - (hip - b))
				sy = hip + round(t * (foot - hip))
				dx = round(swing * min(1.0, t / 0.85) + bend * max(0.0, 1 - abs(t - 0.5) * 2))
			for x in range(x0, x1):
				if 0 <= sy < size and 0 <= x + dx < size and 0 <= y < size and sp[x, sy][3]:
					op[x + dx, y] = sp[x, sy]
	for y in range(size):
		for x in range(size):
			if sp[x, y][3] and (x, y) not in inleg and y - b >= 0:
				op[x, y - b] = sp[x, y]
	return out

def hop(still, k, frames, height, mid):
	"""The frog: it squats, springs and lands. Below `mid` rows are squeezed or stretched, above it the rider just rides."""
	size = still.width
	sp = still.load()
	a = k / frames
	lift = round(height * max(0.0, math.sin(2 * math.pi * (a - 0.15))))
	scale = 1 + 0.09 * math.sin(2 * math.pi * a - 0.4 * math.pi)
	base = still.getbbox()[3] - 1
	low = base - lift - round((base - mid) * scale)  # where the row `mid` lands
	out = Image.new("RGBA", still.size)
	op = out.load()
	for y in range(size):
		if y >= low:
			if y > base - lift:
				continue
			sy = base - round((base - lift - y) / scale)
		else:
			sy = y + (mid - low)
		if 0 <= sy < size:
			for x in range(size):
				if sp[x, sy][3]:
					op[x, y] = sp[x, sy]
	return out

def strip(frames):
	out = Image.new("RGBA", (frames[0].width * len(frames), frames[0].height))
	for i, f in enumerate(frames):
		out.paste(f, (i * f.width, 0))
	return out

def despeck(frame):
	"""Drops specks that float away from everything: under six pixels and further than two from the rest."""
	a = frame.load()
	w, h = frame.size
	seen, pieces = set(), []
	for y in range(h):
		for x in range(w):
			if a[x, y][3] and (x, y) not in seen:
				piece = [(x, y)]
				seen.add((x, y))
				for u, v in piece:
					for q in ((u + i, v + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
						if 0 <= q[0] < w and 0 <= q[1] < h and q not in seen and a[q][3]:
							seen.add(q)
							piece.append(q)
				pieces.append(piece)
	for piece in pieces:
		own = set(piece)
		near = any(0 <= x + i < w and 0 <= y + j < h and a[x + i, y + j][3] and (x + i, y + j) not in own for x, y in piece for i in range(-2, 3) for j in range(-2, 3))
		if len(piece) < 6 and not near:
			for p in piece:
				a[p] = (0, 0, 0, 0)
	return frame
