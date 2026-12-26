# The walls, towers, hearths and banners in the six looks, six levels each, from the SpriteCook sheets (scripts/art/siege/
# fort-<look>.png: towers over walls; camp-<look>.png: hearths over banners; flames.png: one flame a look, eight frames).
# walls-slim.png: the classic walls, narrow and tall, whole over broken; the other looks are drawn in and broken the same way.
# Writes assets/camp/{wall,tower,fire,flag}-<look>-<level>.png, flame-<look>-<level>.png, ramparts.png and
# constants/BuildingArt.ts. Towers and walls are baked at the size they have in the scene, a pixel for a pixel.
#   python scripts/fort_sheets.py [lookouts]
import sys
import time
from pathlib import Path
import numpy as np
from PIL import Image
from folk_sheets import pieces
from rider_sheets import shrink

ROOT = Path(__file__).resolve().parent.parent
ART, OUT = ROOT / "scripts/art/siege", ROOT / "assets/camp"
LOOKS = ["classic", "ember", "jade", "bone", "royal", "crystal"]          # the order of STYLE_IDS and of the flames
TOWER = [39, 47, 51, 58, 72, 77]                                          # rows a tower has in the scene, by level
WALL = [38, 46, 48, 58, 62, 66]                                           # rows of a wall
WIDE = [27, 32, 30, 32, 32, 32]                                           # and its columns
DECK = [29, 37, 39, 49, 53, 57]                                           # where the archers stand on it
CROWN = {"bone": [4, 6, 0, 0, 0, 6]}                                      # carved heads over the stakes, not part of the height
FOOT_X = 4                                                                # the outer foot of a wall in its cell of the atlas
FLAME = [34, 42, 44, 46, 46, 48]                                          # rows of the flame, by level of the hearth
BED = [12, 12, 25, 34, 45, 54]                                            # where the flame stands in the hearth

def opaque(im):
	a = np.asarray(im.convert("RGBA")).copy(); on = a[:, :, 3] > 90
	keep = np.zeros_like(on)
	for p in pieces(on):
		if len(p) >= 9: ys, xs = np.array(p).T; keep[ys, xs] = True
	a[~keep] = 0; a[keep, 3] = 255
	return a

def spans(line, least=4):
	out, x = [], 0
	while x < len(line):
		if line[x]:
			s = x
			while x < len(line) and line[x]: x += 1
			if x - s >= least: out.append((s, x))
		x += 1
	return out

def cells(name):
	"""The two rows of six of a sheet, each piece cut to its own box."""
	a = opaque(Image.open(ART / f"{name}.png"))
	rows = spans(a[:, :, 3].any(1), 12)
	assert len(rows) == 2, (name, rows)
	out = []
	for y0, y1 in rows:
		band = a[y0:y1]; cols = spans(band[:, :, 3].any(0))
		assert len(cols) == 6, (name, cols)
		line = []
		for x0, x1 in cols:
			c = band[:, x0:x1]; r = np.nonzero(c[:, :, 3].any(1))[0]
			line.append(Image.fromarray(c[r[0]:r[-1] + 1]))
		out.append(line)
	return out

def scale2x(im):
	"""Twice as large, corners rounded off the way pixel art is (EPX)."""
	a = np.asarray(im); p = np.pad(a, ((1, 1), (1, 1), (0, 0)))
	eq = lambda u, v: (u == v).all(-1)
	up, dn, lf, rt = p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
	flat = eq(up, dn) | eq(lf, rt)
	out = np.repeat(np.repeat(a, 2, 0), 2, 1)
	for (y, x), (u, v) in {(0, 0): (up, lf), (0, 1): (up, rt), (1, 0): (dn, lf), (1, 1): (dn, rt)}.items():
		m = eq(u, v) & ~flat
		part = out[y::2, x::2]; part[m] = u[m]
	return Image.fromarray(out)

def rows_to(im, want):
	"""Courses taken out or laid in, two rows of the art at a time, where it shows least; the crown is never touched."""
	a = np.asarray(im)
	if (len(a) - want) % 2: a = a[:-1] if len(a) > want else np.concatenate([a, a[-1:]])
	while len(a) != want:
		cut = len(a) > want
		def cost(y): return np.abs(a[y - 1].astype(int) - a[y + 1 if cut else y].astype(int)).sum()
		ys = [y for y in range(20, len(a) - 6, 2)]
		y = min(ys, key=cost)
		a = np.concatenate([a[:y], a[y + 2:]]) if cut else np.concatenate([a[:y], a[y - 2:y], a[y:]])
	return Image.fromarray(a)

def cols_to(im, want):
	"""One stretch taken out of the middle, so that both ends of the wall stay whole."""
	a = np.asarray(im).astype(int); gone = a.shape[1] - want
	if gone <= 0: return im
	def cost(x): return np.abs(a[:, x - 1] - a[:, x + gone - 1]).sum() + np.abs(a[:, x] - a[:, x + gone]).sum()
	x = min(range(10, a.shape[1] - gone - 10), key=cost)
	return Image.fromarray(np.concatenate([a[:, :x], a[:, x + gone:]], 1).astype(np.uint8))

def drawn_in(wall, rows, wide):
	"""A broad wall made narrow: whatever hangs loose after the middle is taken out is dropped, and it stands on its foot again."""
	a = np.asarray(cols_to(rows_to(wall, rows), wide)).copy()
	keep = np.zeros(a.shape[:2], bool); ys, xs = np.array(max(pieces(a[:, :, 3] > 90), key=len)).T; keep[ys, xs] = True
	a[~keep] = 0
	a = np.asarray(cut_box(Image.fromarray(a)))
	# the foot is evened out: a row that is mostly there is there
	while (a[-1, :, 3] > 90).mean() < .7: a = a[:-1]
	return rows_to(Image.fromarray(a), rows if (len(a) - rows) % 2 == 0 else rows - 1) if len(a) < rows else Image.fromarray(a)

def slim():
	"""The classic walls: six whole ones over the same six after a siege."""
	im = Image.open(ART / "walls-slim.png").convert("RGBA"); w, h = im.width // 6, im.height // 2
	return [[cut_box(im.crop((i * w, r * h, (i + 1) * w, (r + 1) * h))) for i in range(6)] for r in range(2)]

def cut_box(im):
	return im.crop(im.getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox())

def lift(im):
	"""Dark stone and black wood are brought up, so that they do not turn into a hole at dusk; the outline stays."""
	a = np.asarray(im).astype(float); on = a[:, :, 3] > 90
	light = a[:, :, :3].max(-1); mean = light[on].mean()
	if mean >= 104: return im
	g = np.log(100 / 255) / np.log(mean / 255)                              # a curve, not a gain: the lights are not blown
	k = np.clip((light - 26) / 40, 0, 1)
	want = 255 * (light / 255) ** g
	a[:, :, :3] *= (1 + k * (want / np.maximum(light, 1) - 1))[:, :, None]
	return Image.fromarray(a.round().astype(np.uint8))

def ruin(wall, broken, whole):
	"""`wall` broken off where the classic one is; the stones at the foot take its colours."""
	out = np.zeros((broken.height, broken.width, 4), np.uint8); b, w = np.asarray(broken), np.asarray(wall)
	dx, dy = (broken.width - wall.width) // 2, broken.height - wall.height
	on = b[:, :, 3] > 90
	tone = lambda a: a[a[:, :, 3] > 90][:, :3].mean(0)
	tint = tone(w) / tone(np.asarray(whole))
	for y, x in zip(*np.nonzero(on)):
		v, u = y - dy, x - dx
		inside = 0 <= u < w.shape[1] and 0 <= v < w.shape[0] and w[v, u, 3] > 90
		dark = b[y, x, :3].max() < 78                                          # the torn edge and what is seen behind it
		edge = y == 0 or not on[y - 1, x]
		out[y, x] = (*(np.clip(b[y, x, :3] * tint, 0, 255) if not inside or dark or edge and v > 4 else w[v, u, :3]), 255)
	return Image.fromarray(out.astype(np.uint8))

def fit(im, rows):
	out = shrink(im, rows / im.height)
	b = out.getbbox(); return out.crop(b)

def stand(im, w, h):
	out = Image.new("RGBA", (w, h)); out.paste(im, ((w - im.width) // 2, h - im.height), im); return out

def brazier(cell, x, top):
	"""An iron basket on the inner end of the battlements: the torch of the wall burns in it."""
	iron, light, dark = (52, 50, 62, 255), (112, 108, 122, 255), (30, 27, 38, 255)
	for dx, dy, c in [(i, 0, light if i in (0, 6) else iron) for i in range(7)] + [(i, 1, iron) for i in range(1, 6)] + [(i, 2, dark) for i in range(2, 5)] + [(3, d, iron if d < 5 else dark) for d in range(3, 7)]:
		cell.putpixel((x + dx, 107 - top - 5 + dy), c)

def keep(im, path):
	"""Windows now and then refuses a file somebody is looking at for a moment: it is asked again."""
	for turn in range(6):
		try: return im.save(path, optimize=True)
		except OSError:
			if turn == 5: raise
			time.sleep(.5)

# the gallery under the roof of the last two towers: rows the posts grow by, and rows the roof and the shaft give up for it
GALLERY = {5: (10, 4, 4), 6: (8, 4, 4)}
def raise_roof(im, n):
	"""A man is eighteen rows tall, and the painted gallery eight: the posts are drawn out until he and his engine stand under the roof."""
	if n not in GALLERY: return im
	more, less, low = GALLERY[n]
	a = np.asarray(im); on = (a[:, :, 3] > 128).sum(1)
	brim = 6 + int(np.argmax(on[6:26]))                                       # the widest row of the roof, and under it the one with least but the posts
	eave = brim + int(np.argmin(on[brim:brim + 8]))
	roof = a[:eave]; drop = set(np.linspace(4, eave - 8, less).round().astype(int))
	roof = np.stack([row for y, row in enumerate(roof) if y not in drop])
	# the shaft loses a course where the rows above and below the cut are most alike
	body = a[eave + 1:].astype(int)
	seam = min(range(18, len(body) - 18), key=lambda y: np.abs(body[y] - body[y + low]).sum())
	body = np.concatenate([body[:seam], body[seam + low:]]).astype(np.uint8)
	return Image.fromarray(np.concatenate([roof, np.repeat(a[eave:eave + 1], more + 1, 0), body]))

# the lookouts that were painted shut: (rows from the ground, columns of the picture) that are taken out, front face and side face,
# and the row the archer leans on. He stands inside, behind the boards, and shoots out of the opening (SceneScale.towerFloor).
SHUT = {(look, 2): ([(34, 42, 41, 52), (34, 39, 57, 61)], 33) for look in ("classic", "ember", "jade", "royal", "crystal")} | {
	("bone", 2): ([(27, 35, 42, 52), (36, 36, 43, 51), (37, 37, 44, 51), (38, 38, 45, 50), (27, 31, 56, 60)], 26),
	("jade", 3): ([(31, 40, 43, 51), (31, 40, 55, 58)], 30),
	("jade", 4): ([(37, 47, 42, 52), (37, 47, 56, 60)], 36),
}
def open_up(im, look, n):
	if (look, n) not in SHUT: return im
	holes, rail = SHUT[look, n]; a = np.asarray(im).copy(); foot = len(a) - 1
	for low, high, left, right in holes: a[foot - high:foot - low + 1, left:right + 1] = 0
	if not np.asarray(im)[foot - holes[0][1], holes[0][2], 3]: return im    # open already
	if n == 2 and look != "bone":                                           # what was left of the painted window is boarded over
		for row, like in zip(range(29, 34), (26, 27, 28, 26, 27)): a[foot - row, 41:53] = a[foot - like, 41:53]
	left, right = holes[0][2], holes[-1][3]
	board = a[foot - rail, left:right + 1]                                  # its edge catches the light
	board[:, :3] = np.clip(board[:, :3] * 1.25 + 14, 0, 255)
	return Image.fromarray(a)

def main():
	atlas = Image.new("RGBA", (576, 648 * 3))
	whole, broken = slim()
	whole = [fit(im, r) for im, r in zip(whole, WALL)]
	# the fourth gives way on the side the raiders come from
	broken = [shrink(im.transpose(Image.FLIP_LEFT_RIGHT) if i == 3 else im, w.width / cut_box(slim()[0][i]).width) for i, (im, w) in enumerate(zip(broken, whole))]
	rows = {k: {} for k in ("tower", "flag", "fire", "wall")}
	flames = opaque(Image.open(ART / "flames.png"))
	for j, look in enumerate(LOOKS):
		towers, walls = cells(f"fort-{look}")
		hearths, banners = cells(f"camp-{look}")
		fine = look in ("jade", "royal")                                       # painted twice as finely as the other four
		for i in range(6):
			n = i + 1
			def save(id, im, w, h):
				im = stand(im, w, h); keep(im, OUT / f"{id}-{look}-{n}.png")
				on = np.asarray(im)[:, :, 3].any(1)[::-1]
				rows[id].setdefault(look, []).append(int(np.argmin([*on, False])))
			save("tower", open_up(stand(lift(raise_roof(fit(towers[i] if fine else scale2x(towers[i]), TOWER[i]), n)), 102, 144), look, n), 102, 144)
			save("flag", banners[i], 60, 120)
			save("fire", hearths[i], 84, 108)
			wall = walls[i] if fine else scale2x(walls[i])
			wall = whole[i] if look == "classic" else drawn_in(wall, WALL[i] + CROWN.get(look, [0] * 6)[i], WIDE[i])
			torn = broken[i] if look == "classic" else ruin(wall, broken[i], whole[i])
			wall, torn = lift(wall), lift(torn)
			for row, part in ((1, torn), (2, rows_to(torn, max(26, round(torn.height * .6))))):
				spot = Image.new("RGBA", (96, 108)); spot.paste(part, (max(0, FOOT_X + (WIDE[i] - part.width) // 2), 108 - part.height), part)
				atlas.paste(spot, (i * 96, j * 108 + row * 648))
			cell = Image.new("RGBA", (96, 108)); cell.paste(wall, (FOOT_X, 108 - wall.height), wall)
			if n >= 4: brazier(cell, FOOT_X + WIDE[i] - 10, WALL[i])
			atlas.paste(cell, (i * 96, j * 108))
			save("wall", wall, 144, 120)
			sheet = Image.new("RGBA", (84 * 8, 108))
			tongues = [Image.fromarray(flames[:, f * 256 + j * 42 + (2 if j else 0):f * 256 + j * 42 + 42 + (2 if j else 0)]) for f in range(8)]
			tall = max(t.getbbox()[3] - t.getbbox()[1] for t in tongues)
			for f, t in enumerate(tongues):
				small = shrink(t.crop((0, t.getbbox()[1], t.width, t.getbbox()[3])), FLAME[i] / tall)
				b = small.getbbox(); a = np.asarray(small)[-8:, :, 3]
				mid = np.nonzero(a)[1].mean()
				sheet.paste(small, (f * 84 + round(42.5 - mid), 108 - BED[i] - b[3]), small)
			sheet.save(OUT / f"flame-{look}-{n}.png", optimize=True)
	atlas.save(OUT / "ramparts.png", optimize=True)
	body = "\n".join(f"\t{id}: {{\n" + "\n".join(f"\t\t{look}: [{', '.join(map(str, v))}]," for look, v in table.items()) + "\n\t}," for id, table in rows.items())
	(ROOT / "constants/BuildingArt.ts").write_text(f"""// Generated by scripts/fort_sheets.py: how the pictures of the buildings are made, in pixels of the art, six to a cell.
import type {{ BuildingId, StyleId }} from "./Camp";

/** rows from the ground to the top, by level from the first */
export const BUILDING_ROWS: Record<BuildingId, Record<StyleId, readonly number[]>> = {{
{body}
}};
/** a tower and a wall in the scene, and the walkway of the wall, by level from nought */
export const TOWER_ROWS = [0, {', '.join(str(r + (lambda g: g[0] - g[1] - g[2])(GALLERY.get(i + 1, (0, 0, 0)))) for i, r in enumerate(TOWER))}] as const;
export const WALL_ROWS = [0, {', '.join(map(str, WALL))}] as const;
export const WALL_DECK = [0, {', '.join(map(str, DECK))}] as const;
/** the faces of a wall on assets/camp/ramparts.png: its outer foot, and how wide it is, by level from nought */
export const WALL_FOOT = {FOOT_X};
export const WALL_WIDE = [0, {', '.join(map(str, WIDE))}] as const;
""", encoding="utf-8", newline="\n")
	for id, t in rows.items(): print(id, t)

if __name__ == "__main__":
	# `lookouts` opens the pictures that are there already, without painting the whole camp again
	if sys.argv[1:] == ["lookouts"]:
		for look, n in SHUT: keep(open_up(Image.open(OUT / f"tower-{look}-{n}.png").convert("RGBA"), look, n), OUT / f"tower-{look}-{n}.png")
	else: main()
