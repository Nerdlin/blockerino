# The walls, towers, hearths and banners in the six looks, six levels each, from the SpriteCook sheets (scripts/art/siege/
# fort-<look>.png: towers over walls; camp-<look>.png: hearths over banners; flames.png: one flame a look, eight frames).
# Writes assets/camp/{wall,tower,fire,flag}-<look>-<level>.png, flame-<look>-<level>.png, ramparts.png and
# constants/BuildingArt.ts. Towers and walls are baked at the size they have in the scene, a pixel for a pixel.
#   python scripts/fort_sheets.py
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
WIDE = [44, 50, 52, 56, 60, 64]                                           # and its columns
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

def main():
	atlas = Image.new("RGBA", (576, 648))
	rows = {k: {} for k in ("tower", "flag", "fire", "wall")}
	flames = opaque(Image.open(ART / "flames.png"))
	for j, look in enumerate(LOOKS):
		towers, walls = cells(f"fort-{look}")
		hearths, banners = cells(f"camp-{look}")
		fine = look in ("jade", "royal")                                       # painted twice as finely as the other four
		for i in range(6):
			n = i + 1
			def save(id, im, w, h):
				im = stand(im, w, h); im.save(OUT / f"{id}-{look}-{n}.png", optimize=True)
				on = np.asarray(im)[:, :, 3].any(1)[::-1]
				rows[id].setdefault(look, []).append(int(np.argmin([*on, False])))
			save("tower", fit(towers[i] if fine else scale2x(towers[i]), TOWER[i]), 102, 144)
			save("flag", banners[i], 60, 120)
			save("fire", hearths[i], 84, 108)
			wall = walls[i] if fine else scale2x(walls[i])
			wall = cols_to(rows_to(wall, WALL[i] + CROWN.get(look, [0] * 6)[i]), WIDE[i])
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
export const TOWER_ROWS = [0, {', '.join(map(str, TOWER))}] as const;
export const WALL_ROWS = [0, {', '.join(map(str, WALL))}] as const;
export const WALL_DECK = [0, {', '.join(map(str, DECK))}] as const;
/** the faces of a wall on assets/camp/ramparts.png: its outer foot, and how wide it is, by level from nought */
export const WALL_FOOT = {FOOT_X};
export const WALL_WIDE = [0, {', '.join(map(str, WIDE))}] as const;
""", encoding="utf-8", newline="\n")
	for id, t in rows.items(): print(id, t)

if __name__ == "__main__":
	main()
