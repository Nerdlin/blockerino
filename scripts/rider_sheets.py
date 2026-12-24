# The layers of the rider, from the SpriteCook sheets (scripts/art/siege/rider-*.png): cape, head, clothes and weapon, each for the
# walk and for the gallop. They move by the numbers of mounts_sheets.py, so whoever is worn sits in one saddle on every mount.
#   python scripts/rider_sheets.py
import math
from pathlib import Path
import numpy as np
from PIL import Image
from mounts_sheets import ART, OUT, SIZE, BASE, SADDLE_X, BOB, RUN_BOB, heights

ART = Path(ART)
K = .72                                       # the painted riders are taller than the horses they were painted for
SEAT = BASE - heights()["chestnut"]           # where the back of the chestnut is; the others shift the layers (constants/CampHero.ts)
SIT = (20, 41)                                # the seat of a painted rider, in his own cell
LEAN = 13                                     # at a gallop he leans a pixel forward for so many above the saddle

def tones(a):
	return np.unique(a[a[:, :, 3] > 200][:, :3].astype(float), axis=0)

def shrink(im, k, turn=0):
	"""A smaller copy with hard edges: every pixel is the mean of what it covers, then the nearest colour of the original."""
	big = 4
	a = np.asarray(im.convert("RGBA")).astype(float)
	pal = tones(a)
	a[:, :, :3] *= a[:, :, 3:] / 255
	src = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA").resize((im.width * big, im.height * big), Image.NEAREST)
	if turn:
		src = src.rotate(turn, Image.NEAREST, expand=True)
	w, h = max(1, round(src.width * k / big)), max(1, round(src.height * k / big))
	b = np.asarray(src.resize((w, h), Image.BOX)).astype(float)
	al = b[:, :, 3:]
	rgb = np.where(al > 0, b[:, :, :3] * 255 / np.maximum(al, 1), 0)
	out = np.zeros((h, w, 4), np.uint8)
	for y, x in zip(*np.nonzero(al[:, :, 0] > 104)):
		out[y, x] = (*pal[np.abs(pal - rgb[y, x]).sum(1).argmin()], 255)
	return Image.fromarray(out)

def cut(im, box):
	c = im.crop(box)
	return c.crop(c.getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox())

def skin(p):
	r, g, b, a = (int(v) for v in p)
	return a > 90 and r > 140 and r > g + 25 and g > b + 5 and b > 40 and r - b < 150

def frame(im, x, y):
	out = Image.new("RGBA", (SIZE, SIZE))
	out.paste(im, (round(x), round(y)), im)
	return out

# ---- the clothes: the cell of the sheet, and in it the opening of the face -----------------------------------------------------
CELLS = {"king": (0, 0), "knight": (42, 0), "ranger": (84, 0), "wizard": (0, 64), "pirate": (42, 64), "ninja": (84, 64)}
# everything in these boxes goes (x0, y0, x1, y1 in the cell): the head of the race shows there
FACE = {"king": [(14, 13, 28, 20)], "knight": [(20, 13, 27, 18)], "ranger": [(20, 12, 26, 19)],
	"wizard": [(17, 13, 27, 20)], "pirate": [(13, 13, 26, 18)], "ninja": [(20, 13, 26, 16)]}
FACE_ONLY_SKIN = {"ranger"}
HANDS = (22, 26, 40, 40)

def clothes():
	src = Image.open(ART / "rider-outfits.png").convert("RGBA")
	worn, hands = {}, None
	for name, (cx, cy) in CELLS.items():
		c = Image.new("RGBA", (56, 64))
		c.paste(src.crop((cx, cy, min(cx + 44, 128), cy + 64)), (6, 0))
		a = np.array(c)
		if cx < 84: a[:, 6 + 42:] = 0
		if cx: a[:, :6 + (0 if name != "ranger" else 5)] = 0
		palm = np.zeros_like(a)
		for y in range(HANDS[1], HANDS[3]):
			for x in range(HANDS[0] + 6, HANDS[2] + 6):
				if skin(a[y, x]):
					palm[y, x] = a[y, x]
					a[y, x] = 0
		if name == "king": hands = palm
		for x0, y0, x1, y1 in FACE[name]:
			for y in range(y0, y1):
				for x in range(x0 + 6, x1 + 6):
					if name not in FACE_ONLY_SKIN or skin(a[y, x]) or a[y, x][0] > 110: a[y, x] = 0
		worn[name] = Image.fromarray(a)
	# a crown and a brimmed hat sit on top of any head, not on its brow
	for name, brim, up in (("king", 13, 2), ("wizard", 13, 2), ("pirate", 13, 2)):
		a = np.array(worn[name])
		top = a[:brim].copy()
		a[:brim] = 0
		a[:brim - up] = top[up:]
		worn[name] = Image.fromarray(a)
	bare = np.array(worn["king"])
	bare[:13] = 0
	worn["king_bare"] = Image.fromarray(bare)
	return worn, hands

def place(im):
	"""A whole cell of the sheet, sat in the saddle."""
	s = shrink(im, K)
	return frame(s, SADDLE_X - (SIT[0] + 6) * K, SEAT - SIT[1] * K)

def crown(im):
	"""At this size the painted teeth run together: three of them are set by hand over the band."""
	px = im.load()
	gold = [(x, y) for y in range(SEAT - 20) for x in range(SIZE) if px[x, y][3] and px[x, y][0] > 170 and px[x, y][1] > 110 and px[x, y][2] < 110]
	left, right, low = min(x for x, _ in gold), max(x for x, _ in gold), max(y for _, y in gold)
	for y in range(low + 1):
		for x in range(left - 2, right + 3): px[x, y] = (0, 0, 0, 0)
	for x in range(left, right + 1):
		px[x, low] = (190, 128, 44, 255)
		px[x, low - 1] = (246, 196, 84, 255) if x != (left + right) // 2 else (176, 44, 52, 255)
		if (x - left) % 2 == 0: px[x, low - 2] = (255, 226, 130, 255)
	px[(left + right) // 2 // 1, low - 3] = (255, 226, 130, 255)
	return im

def saddle(im):
	"""The saddle and its blanket under his leg."""
	out = Image.new("RGBA", im.size)
	px = out.load()
	for dy, x0, x1, c in ((-2, -6, -5, "#3a2320"), (-2, 5, 6, "#3a2320"), (-1, -6, -3, "#6b4030"), (-1, 3, 6, "#6b4030"), (0, -6, 6, "#7d4c36"),
		(1, -7, 7, "#3a2320"), (2, -7, 7, "#7a2f35"), (3, -7, 7, "#7a2f35"), (4, -7, 7, "#64262e"), (5, -7, 7, "#64262e"), (6, -7, 7, "#b08a4a")):
		for x in range(x0, x1 + 1):
			px[SADDLE_X + x, SEAT + dy] = tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
	out.alpha_composite(im)
	return out

# ---- the heads --------------------------------------------------------------------------------------------------------------
RACES = {"human": (28, 16, 58), "skeleton": (70, 16, 100), "orc": (112, 16, 144), "robot": (156, 16, 188), "demon": (200, 16, 230)}
HEAD_K = .31
HEAD_AT = (.9, -14)                        # the middle of the jaw line from the seat, in pixels of the sheet
EYE = {"orc": (246, 210, 90, 255), "robot": (255, 236, 150, 255), "demon": (255, 214, 90, 255)}
PALM = {"human": None, "skeleton": ("#e4dcc0", "#a89a7c"), "orc": ("#5f8a3c", "#36552a"), "robot": ("#b98645", "#74502c"), "demon": ("#a8262c", "#6a161f")}

def heads(hands):
	src = Image.open(ART / "rider-heads.png").convert("RGBA")
	out = {}
	for name, (x0, y0, x1) in RACES.items():
		h = cut(src, (x0, y0, x1, 56))
		s = shrink(h, HEAD_K)
		w = cut(src, (x0, 26, x1, 56)).width * HEAD_K            # horns and a pigtail do not move the face
		im = frame(s, SADDLE_X + HEAD_AT[0] + w / 2 - s.width, SEAT + HEAD_AT[1] - s.height)
		if name in EYE: im.putpixel((SADDLE_X + 4, SEAT - 19), EYE[name])
		p = hands.copy()
		if PALM[name]:
			lit, dark = ([int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in PALM[name])
			on = p[:, :, 3] > 0
			p[on, :3] = np.where((p[on, :3].sum(1) > 420)[:, None], lit, dark)
		im.alpha_composite(place(Image.fromarray(p)))
		out[name] = im
	return out

# ---- the capes: rows and columns ripple, more the farther they are from the clasp --------------------------------------------------
CAPES = {"red": (0, 24), "blue": (86, 24), "violet": (172, 24), "green": (0, 140), "starry": (86, 140), "flame": (172, 140)}
CAPE_K = .33
CLASP = (68, 8)                               # the collar in the cut-out
CLASP_AT = (0, -17)                           # and on his shoulders, from the seat

def cape(src, phase, run):
	a = np.asarray(src)
	h, w = a.shape[:2]
	out = np.zeros((h + 60, w + 70, 4), np.uint8)
	ox, oy = 56, 34
	turn = math.radians(38 if run else 4)
	c, s = math.cos(turn), math.sin(turn)
	for y in range(out.shape[0]):
		for x in range(out.shape[1]):
			dx, dy = x - ox - CLASP[0], y - oy - CLASP[1]
			far = min(1.4, math.hypot(dx, dy) / 70)
			wave = math.sin(phase + far * 4.2) * far
			# back through the ripple, then through the turn that lifts the cloth behind a galloping horse
			dx += wave * (3 if run else 4)
			dy += wave * (9 if run else 5)
			sx, sy = dx * c + dy * -s * -1, dy * c - dx * -s * -1
			u, v = round(CLASP[0] + sx), round(CLASP[1] + sy)
			if 0 <= u < w and 0 <= v < h: out[y, x] = a[v, u]
	small = shrink(Image.fromarray(out), CAPE_K)
	return frame(small, SADDLE_X + CLASP_AT[0] - (ox + CLASP[0]) * CAPE_K, SEAT + CLASP_AT[1] - (oy + CLASP[1]) * CAPE_K)

# ---- the weapons: cut-out, scale, tilt and the point the hand holds (part of the height from the top) ------------------------------
WEAPONS = {"sword": ((30, 74, 56, 154), .34, 24, .84), "spear": ((118, 70, 138, 156), .42, 16, .6), "bow": ((200, 70, 226, 154), .33, 6, .5),
	"hammer": ((28, 172, 58, 246), .36, 22, .66), "staff": ((118, 170, 138, 246), .42, 14, .56), "flame": ((202, 164, 224, 246), .36, 24, .85)}
GRIP = (9.5, -6.5)                            # the fist, from the seat

def weapon(src, name):
	box, k, tilt, hold = WEAPONS[name]
	c = cut(src, box)
	s = shrink(c, k, -tilt)
	t = math.radians(tilt)
	up = (hold - .5) * c.height * k             # the held point from the middle, along the shaft
	side = c.width * k * (.28 if name == "bow" else 0)
	mx, my = -math.sin(t) * up + math.cos(t) * side, math.cos(t) * up + math.sin(t) * side
	return frame(s, SADDLE_X + GRIP[0] - s.width / 2 - mx, SEAT + GRIP[1] - s.height / 2 - my)

# ---- the motion ----------------------------------------------------------------------------------------------------------------
def shift(im, dy, lean=False):
	a = np.asarray(im)
	out = np.zeros_like(a)
	for y in range(SIZE):
		if not 0 <= y + dy < SIZE: continue
		dx = max(0, math.floor((SEAT - y) / LEAN + .5)) if lean else 0
		out[y + dy, dx:] = a[y, :SIZE - dx] if dx else a[y]
	return Image.fromarray(out)

def strip(name, frames):
	sheet = Image.new("RGBA", (SIZE * len(frames), SIZE))
	for i, f in enumerate(frames): sheet.paste(f, (SIZE * i, 0))
	sheet.save(f"{OUT}{name}.png", optimize=True)

def main():
	worn, hands = clothes()
	still = {f"outfit_{n}": saddle(crown(place(im)) if n == "king" else place(im)) for n, im in worn.items()}
	still |= {f"body_{n}": im for n, im in heads(hands).items()}
	arms = Image.open(ART / "rider-heads.png").convert("RGBA")
	still |= {f"weapon_{n}": weapon(arms, n) for n in WEAPONS}
	for name, im in still.items():
		strip(name, [shift(im, b) for b in BOB])
		strip(name + "_run", [shift(im, b, True) for b in RUN_BOB])
	cloth = Image.open(ART / "rider-capes.png").convert("RGBA")
	for name, (x, y) in CAPES.items():
		c = cut(cloth, (x, y, min(x + 85, 256), min(y + 90, 256)))
		strip(f"cape_{name}", [shift(cape(c, -i * math.tau / 8, False), b) for i, b in enumerate(BOB)])
		strip(f"cape_{name}_run", [shift(cape(c, -i * math.tau / 5, True), b, True) for i, b in enumerate(RUN_BOB)])

if __name__ == "__main__":
	main()
