# The eight mounts, from the SpriteCook sheets (scripts/art/siege/mounts-*.png, four mounts to a sheet, eight frames across).
# Every frame is cut out whole, its back is laid on one line so the saddle never slides, and its feet stay on the ground.
#   python scripts/mounts_sheets.py
import numpy as np
from collections import deque
from PIL import Image

ART, OUT = "scripts/art/siege/", "assets/camp/people-hero_"
SIZE, BASE, SADDLE_X = 80, 79, 42
# how the back rises and falls: the rider's layers (rider_sheets.py) move by the same numbers
BOB = (0, -1, -1, 0, 0, -1, -1, 0)
RUN = (3, 4, 5, 6, 7)          # the frames of the gallop: gather, lift, push, stretch, land
RUN_BOB = (-2, -4, -3, -1, 0)
# mount: sheet, column, row, x of the saddle and y of the back in the first frame
MOUNTS = {
	"chestnut": ("a", 0, 0, 30, 56), "bone": ("a", 1, 0, 129, 57), "unicorn": ("a", 0, 1, 30, 133), "fire": ("a", 1, 1, 130, 137),
	"wolf": ("b", 0, 0, 32, 59), "crocodile": ("b", 1, 0, 128, 75), "stag": ("b", 0, 1, 31, 136), "griffin": ("b", 1, 1, 132, 138),
}

def parts(a):
	"""Connected pieces of an RGBA array, as arrays of (y, x)."""
	m = a[:, :, 3] > 90
	seen = np.zeros(m.shape, bool)
	for y, x in zip(*np.nonzero(m)):
		if seen[y, x]: continue
		seen[y, x] = True
		q, found = deque([(y, x)]), []
		while q:
			cy, cx = q.popleft()
			found.append((cy, cx))
			for v in range(max(0, cy - 1), min(m.shape[0], cy + 2)):
				for u in range(max(0, cx - 1), min(m.shape[1], cx + 2)):
					if m[v, u] and not seen[v, u]:
						seen[v, u] = True
						q.append((v, u))
		yield np.array(found)

def frames(kind, sheet):
	"""frames[k][(column, row)] = that mount alone, still in the place it had in the sheet."""
	a = np.array(Image.open(f"{ART}mounts-{kind}-{sheet}.png").convert("RGBA"))
	f = a.shape[0]
	out = []
	for k in range(a.shape[1] // f):
		cell, found = a[:, k * f:(k + 1) * f], {}
		for p in parts(cell):
			# the model sometimes adds a stray animal at the top of the sheet: it stands on neither of the two lines
			if len(p) < 200 or p[:, 0].max() < 70: continue
			alone = np.zeros_like(cell)
			alone[p[:, 0], p[:, 1]] = cell[p[:, 0], p[:, 1]]
			alone[:, :, 3] = np.where(alone[:, :, 3] > 90, 255, 0)
			found[(int(p[:, 1].mean() > f / 2), int(p[:, 0].max() > 110))] = alone
		out.append(found)
	return out

def slide(first, now, x, y, w=9):
	"""How far the back has moved since the first frame: the flank is matched colour by colour."""
	patch = first[y + 2:y + 12, x - w:x + w - 1].astype(int)
	best = None
	for dy in range(-8, 9):
		for dx in range(-9, 10):
			t = now[y + 2 + dy:y + 12 + dy, x - w + dx:x + w - 1 + dx].astype(int)
			if t.shape != patch.shape: continue
			cost = np.abs(t - patch).sum() + 60 * (abs(dx) + abs(dy))
			if best is None or cost < best[0]: best = (cost, dx, dy)
	return best[1], best[2]

def settle(cell, x, back, foot, bob, high):
	"""The mount in its frame: back at `high` + bob over the saddle's column, feet where they were above the ground."""
	out = np.zeros((SIZE, SIZE, 4), np.uint8)
	air = foot - (np.nonzero(cell[:, :, 3].any(1))[0].max())      # how far above the ground this frame flies
	want, sole = BASE - high + bob, BASE - air
	low = np.nonzero(cell[:, :, 3].any(1))[0].max()
	# above the hip the body moves as one, below it the legs give; the crocodile has none to speak of and leaps whole
	hip = low if high < 20 else back + round((low - back) * .55)
	for v in range(SIZE):
		if v <= want + (hip - back): src = back + (v - want)
		else:
			t = (v - want - (hip - back)) / max(1, sole - want - (hip - back))
			if t > 1 or hip == low: continue
			src = round(hip + t * (low - hip))
		if not 0 <= src < cell.shape[0]: continue
		for u in range(SIZE):
			s = u - SADDLE_X + x
			if 0 <= s < cell.shape[1]: out[v, u] = cell[src, s]
	return out

def heights():
	"""The back of every mount above the ground, in sheet pixels."""
	return {name: (91 if not row else 167) - back if sheet == "a" else (89 if not row else 165) - back for name, (sheet, col, row, x, back) in MOUNTS.items()}

# The model loses the unicorn's horn as soon as she moves. It is put back by hand: where it grows from and which way it points.
UP = (1, -1)
HORN = {
	"walk": [((x, y), UP) for x, y in ((71, 34), (71, 33), (70, 33), (71, 34), (72, 33), (71, 33), (71, 34), (71, 35))],
	"run": [((x, y), UP) for x, y in ((69, 33), (68, 31), (67, 28), (68, 30), (70, 33))],
	"graze": [((71, 34), UP), ((72, 35), UP), ((74, 41), (1, -.4)), ((77, 51), (1, 0)), ((76, 65), (1, .3)), ((74, 66), (1, .2)), ((73, 67), (1, .2)), ((72, 68), (1, .2))],
}
def horn(cell, at, way):
	(x, y), (dx, dy) = at, way
	for i in range(7):
		u, v = round(x + i * dx), round(y + i * dy)
		tone = [(236, 214, 158), (250, 238, 204), (206, 170, 104)][i % 3]
		# two pixels thick at the root, one at the tip, with a dark edge below it
		for w in range(2 if i < 4 else 1):
			if 0 <= u < SIZE and 0 <= v + w < SIZE: cell[v + w, u] = (*(tone if not w else (150, 112, 74)), 255)

def soot(cell):
	"""The fire horse trails a grey smear here and there: smoke the model began and did not finish."""
	c = cell[:, :, :3].astype(int)
	cell[(cell[:, :, 3] > 0) & (c.min(2) > 90) & (c.max(2) - c.min(2) < 45)] = 0

def flap():
	"""One beat of the griffin's wings, in a frame with room for them: the walking frame lies at 12, 20 inside it."""
	src = Image.open(ART + "griffin-flap.png").convert("RGBA")
	out = Image.new("RGBA", (104 * 4, 104))
	for i, k in enumerate((2, 3, 4, 5)):
		out.paste(src.crop((56 * k, 0, 56 * k + 56, 56)), (104 * i + 12 + 15, 20 + BASE - 56))
	return out

def sheet(cells):
	im = Image.new("RGBA", (SIZE * len(cells), SIZE))
	for i, c in enumerate(cells): im.paste(Image.fromarray(c), (i * SIZE, 0))
	return im

def build():
	art = {(kind, s): frames(kind, s) for kind in ("walk", "run", "graze") for s in "ab"}
	high = heights()
	made = {}
	for name, (s, col, row, x, back) in MOUNTS.items():
		foot = back + high[name]
		for kind, order, bobs in (("walk", range(8), BOB), ("run", RUN, RUN_BOB), ("graze", range(8), (0,) * 8)):
			set_ = art[kind, s]
			first, cells = set_[0][col, row], []
			for i, k in enumerate(order):
				now = set_[k][col, row]
				dx, dy = slide(first, now, x, back)
				# its scales all look alike: the crocodile is known to keep its place
				if name == "crocodile": dx = 0
				cells.append(settle(now, x + dx, back + dy, foot, bobs[i], high[name]))
				if name == "fire": soot(cells[-1])
				if name == "unicorn": horn(cells[-1], *HORN[kind][i])
			made[name, kind] = cells
	return made, high

if __name__ == "__main__":
	made, high = build()
	print(high)
	for (name, kind), cells in made.items():
		sheet(cells).save(OUT + {"walk": f"mount_{name}", "run": f"mount_{name}_run", "graze": f"graze_{name}"}[kind] + ".png", optimize=True)
	flap().save(OUT + "mount_griffin_flap.png", optimize=True)
