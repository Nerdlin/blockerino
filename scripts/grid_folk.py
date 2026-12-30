# Everybody who walks the island, from the sheets drawn a pixel to a pixel of the grid (scripts/art/siege/grid/<name>.png; sheets.json
# beside them says how large a frame is and how many there are). A sheet counts from the moment it lies there: run this again and it
# takes the place of the old, denser picture; take it away and the old one is back.
#
# Out of a sheet comes a strip whose figures stand on the last row, hips in the middle of the frame, all frames moved as one, so
# neither a pose nor a tool makes anybody jump. The folk are dyed into the six looks and the colours of the squads: only cloth,
# leather and metal, by the ramps below; face, hands and tools stay. Writes assets/camp/grid/*.png, constants/GridFolk.ts and
# constants/CampFolk.ts.
#   python scripts/grid_folk.py [--art <folder>] [--sheet <preview.png>]
import json, re, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT, PPC = ROOT / "assets/camp/grid", 8     # pixels to a cell: CELL of siege-engine/grid.ts
# what of the folder is alive; the rest belongs to scripts/grid_art.py
PEOPLE = r"(folk|rest|spear|squire|knight|merchant|hermit|banker|brute|greed|mask|flyer|hunter|mount)(-|$)"
ROLES = ["poor", "villager", "farmer", "builder", "archer"]
LOOKS = {"classic": 0, "forest": 15, "ember": 50, "frost": 110, "royal": 220, "bone": 380}   # look -> stones to unlock it
# pose -> (the sheet it comes from, who holds it)
POSES = {"hammer": ("folk-hammer", "builder"), "reap": ("folk-reap", "farmer"), "shot": ("folk-shot", "archer"),
	**{f"run-{r}": (f"folk-run-{r}", r) for r in ROLES}, **{f"rest-{r}": (f"rest-{r}", r) for r in ROLES}}
SQUAD = {"walk": "folk-archer", "rest": "rest-archer", "shot": "folk-shot", "run": "folk-run-archer"}

# The run as it was drawn has its pictures out of their turn. A step is: foot down, body over it, push, flight. The others are
# in order as they are.
RUN = {"villager": [2, 3, 1, 4, 6, 7, 5, 0], "poor": [2, 3, 1, 4, 6, 7, 5, 0]}
# the hand before him in each picture of the farmer's run
HANDS = [(22, 15), (20, 17), (22, 14), (20, 14), (22, 14), (20, 17), (22, 14), (20, 14)]

# dark, middle and light of each material; None keeps it as drawn
def ramp(*c): return np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in c], float)
DYES = {
	"classic": {},
	"forest": dict(main=ramp("1D3F1E", "3F7B32", "8CC45B"), light=ramp("626B46", "B8C08E", "EBF0C8"), leather=ramp("3B2518", "7A4E2D", "BD8552")),
	"ember": dict(main=ramp("5A1410", "B8321C", "F57C3C"), light=ramp("6E4636", "D6A884", "FBE0BE"), leather=ramp("3D1E18", "7E3C26", "C46D42"), metal=ramp("4B3E40", "9A8580", "E6D3C4")),
	"frost": dict(main=ramp("1A3A5C", "3B82B8", "9CE0F8"), light=ramp("546C84", "B8D4E8", "F4FBFF"), leather=ramp("26354A", "506E90", "94B6D4"), metal=ramp("3E5670", "8FB0C8", "E6F6FF")),
	"royal": dict(main=ramp("3A145E", "7D38B8", "D294F6"), light=ramp("6E5640", "DEC084", "FFF0B8"), leather=ramp("4A2A14", "9C6624", "E8B654"), metal=ramp("5A4326", "BE9440", "FFE49A")),
	"bone": dict(main=ramp("2D2838", "685E7A", "B8B0C8"), light=ramp("6A6050", "D8CCA8", "FAF3DC"), leather=ramp("362E2A", "746458", "B8A892"), metal=ramp("44404A", "8E8890", "D8D4D0")),
	"squad": dict(main=ramp("1B3158", "3B6CC0", "8BB8F2"), light=ramp("4A586C", "AAB8C8", "ECF2F8")),
}

def hsv(p):
	p = p / 255.; hi, lo = p.max(-1), p.min(-1); d = np.maximum(hi - lo, 1e-9); r, g, b = p[..., 0], p[..., 1], p[..., 2]
	h = np.where(hi == r, (g - b) / d % 6, np.where(hi == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
	return np.where(hi - lo < 1e-6, 0, h), np.where(hi > 0, (hi - lo) / np.maximum(hi, 1e-9), 0), hi

def kept(on, h, s, role, w=32):
	"""brown things that are not dyed: hair, the wood of a tool, bare feet"""
	keep = np.zeros_like(on)
	sc = w / 32
	for f in range(on.shape[1] // w):
		q = on[:, f * w:(f + 1) * w]; rows = np.nonzero(q.any(1))[0]; k = keep[:, f * w:(f + 1) * w]
		if not len(rows): continue
		foot, mid = rows[-1], w / 2
		top = foot - round(23 * sc)     # a man is 24 rows, whatever he holds over his head
		if role in ("villager", "builder", "farmer"):
			half, h_pad = round(5 * sc), round(8 * sc)
			x0, x1 = max(0, int(mid) - half), min(w, int(mid) + half + 1)
			k[:top + h_pad, x0:x1] = h[:top + h_pad, f * w + x0:f * w + x1] < (45 if role == "farmer" else 65)
		if role == "poor": k[foot - round(2 * sc):] = True
		def run(line):      # how long the piece of the figure is that a pixel lies in
			out, n = np.zeros(len(line), int), 0
			for i, v in enumerate([*line, False]):
				if v: n += 1
				elif n: out[i - n:i] = n; n = 0
			return out
		thin = np.minimum(np.array([run(r) for r in q]), np.array([run(c) for c in q.T]).T) <= max(2, round(2 * sc))
		far = np.abs(np.arange(w) + .5 - mid) > 5 * sc
		k[:foot - round(8 * sc)] |= (thin & far[None])[:foot - round(8 * sc)]
		k[:max(0, top)] = True      # over his head there is only what he holds
		if role == "archer": k |= thin & (np.arange(w) > mid + 3 * sc)[None]
	return keep

def materials(a, role, w=32):
	"""which pixels are cloth of the trade, linen, leather and metal"""
	on = a[:, :, 3] > 0; h, s, v = hsv(a[:, :, :3].astype(float))
	keep = kept(on, h, s, role, w)
	skin = (h >= 6) & (h <= 29.5) & (s >= .28) & (s <= .66) & (v >= .84)
	straw = (role == "farmer") & (h >= 26) & (h <= 48) & (s >= .42) & (v >= .8)
	outline = v < .28
	free = on & ~skin & ~straw & ~outline
	red = ((h >= 340) | (h <= 10)) & (s >= .5) & (v >= .44) & (v < .84) & (role == "villager")
	bow = (role == "archer") & keep
	main = free & ~bow & (((h >= 65) & (h <= 178) & (s >= .18)) | red)
	metal = free & ~main & (((h > 178) & (h < 250) & (s < .45) & (v > .4)) | ((s < .13) & (v > .42)))
	light = free & ~main & ~metal & (h >= 27) & (h <= 64) & (s < .44) & (v >= .6)
	leather = free & ~main & ~metal & ~light & ((h <= 64) | (h >= 330)) & ~keep
	return dict(main=main, light=light, leather=leather, metal=metal)

def dyed(im, dye, role, w=32):
	if not dye: return im
	a = np.asarray(im).copy(); m = materials(a, role, w); lum = a[:, :, :3].astype(float) @ [.3, .59, .11]
	for name, r in dye.items():
		if name == "metal" and role != "guard": continue     # in the hands of the folk steel is a tool
		on = m[name]
		if r is None or not on.any(): continue
		lo, mid, hi = np.percentile(lum[on], [8, 52, 95])
		if hi - lo < 18: lo, mid, hi = max(0., mid - 25), mid, min(255., mid + 25)
		for c in range(3): a[:, :, c][on] = np.interp(lum[on], [lo, mid, hi], r[:, c]).round()
	return Image.fromarray(a)

def pieces(on):
	seen, out = ~on, []
	for y, x in zip(*np.nonzero(on)):
		if seen[y, x]: continue
		seen[y, x] = True; todo, piece = [(y, x)], []
		while todo:
			v, u = todo.pop(); piece.append((v, u))
			for b in range(max(0, v - 1), min(on.shape[0], v + 2)):
				for q in range(max(0, u - 1), min(on.shape[1], u + 2)):
					if not seen[b, q]: seen[b, q] = True; todo.append((b, q))
		out.append(piece)
	return out

def tidy(im, w, frames):
	"""a pixel that hangs in the air on its own is a slip of the brush"""
	a = np.asarray(im).copy()
	for f in range(frames):
		for p in pieces(a[:, f * w:(f + 1) * w, 3] > 0):
			if len(p) == 1: a[p[0][0], f * w + p[0][1]] = 0
	return Image.fromarray(a)

def turned(strip, order, w, h):
	out = Image.new("RGBA", strip.size)
	for i, f in enumerate(order): out.paste(strip.crop((f * w, 0, (f + 1) * w, h)), (i * w, 0))
	return out

def crown(cell):
	"""the top of his hat"""
	a = np.asarray(cell)[:, :, 3] > 0; y = np.nonzero(a.any(1))[0][0]; xs = np.nonzero(a[y])[0]
	return int((xs[0] + xs[-1]) // 2), int(y)

def shouldered(strip, walk, w, h, across, down):
	"""the scythe of his walk goes with him when he runs: the blade over his hat, the shaft over the shoulder and in the hand before him"""
	ww = walk.height
	first = walk.crop((0, 0, ww, ww))
	if ww != h:
		first = first.resize((w, h), 0)
		blade = [(x, y) for y in range(6, 9) for x in range(10, 15) if first.getpixel((x, y))[3] and first.getpixel((x, y))[0] - first.getpixel((x, y))[2] < 35 and (y < 8 or x < 12)]
		wood = [(79, 45, 35, 255), (124, 75, 50, 255), (149, 89, 56, 255)]
	else:
		blade = [(x, y) for y in range(5, 9) for x in range(10, 18) if first.getpixel((x, y))[3] and (y < 7 or x < 13 and y < 8 or x < 12)]
		wood = [first.getpixel(at) for at in ((11, 9), (12, 11), (13, 12))]
	out = Image.new("RGBA", strip.size)
	for f, (hx, hy) in enumerate(HANDS):
		cell = strip.crop((f * w, 0, (f + 1) * w, h)); cx, cy = crown(cell); dx, dy = cx - 15, cy - 7; back = Image.new("RGBA", (w, h))
		# bent as in his walk: down beside the neck, then behind the trunk to the hand and a little past it
		down_neck = [(11 + dx, 9 + dy), (11 + dx, 10 + dy), (12 + dx, 11 + dy), (12 + dx, 12 + dy), (13 + dx, 13 + dy)]
		a, b = down_neck[-1], (hx + across + 2, hy + down + 2); n = max(b[0] - a[0], b[1] - a[1])
		for i, at in enumerate(down_neck + [(round(a[0] + (b[0] - a[0]) * i / n), round(a[1] + (b[1] - a[1]) * i / n)) for i in range(1, n + 1)]): back.putpixel(at, wood[i % 3])
		for x, y in blade: back.putpixel((x + dx, y + dy), first.getpixel((x, y)))
		back.alpha_composite(cell)
		for i, at in enumerate(down_neck[2:]): back.putpixel(at, wood[i % 3])     # it lies on the shoulder
		out.paste(back, (f * w, 0))
	return out

FOES = r"(brute|greed|mask|flyer|hunter)(-|$)"
def seat(im, w, h, frames, name, foe=False):
	"""feet on the last row, hips in the middle: one move for all frames"""
	a = np.asarray(im)[:, :, 3] > 0
	low = max(np.nonzero(a.any(1))[0]); down = h - 1 - low
	across = 0
	if not foe and not name.startswith("mount-"):
		mids = []
		for f in range(frames):
			q = a[:, f * w:(f + 1) * w]; rows = np.nonzero(q.any(1))[0]
			if len(rows) < 6: continue
			base, tall = rows[-1], rows[-1] - rows[0] + 1
			belt = np.nonzero(q[base - max(3, round(tall * .5)):base - max(1, round(tall * .25))].any(0))[0]
			if len(belt): mids.append((belt[0] + belt[-1] + 1) / 2)
		mid = np.median(mids); across = int(round(w / 2 - mid - 1e-6))
	out = Image.new("RGBA", im.size)
	for f in range(frames):
		cell = im.crop((f * w, 0, (f + 1) * w, h)); box = cell.getbbox()
		if not box: continue
		x = max(0, min(w - (box[2] - box[0]), box[0] + across))     # a tool at the edge is never cut off
		out.paste(cell.crop(box), (f * w + x, box[1] + down))
	return out, down, across

def eye(cell, name, ppc=PPC):
	"""where the one bright dot of a raider is, two pixels by three (scaled by ppc // 8): on the slits of his mask, or in the red hole of the brute"""
	sc = max(1, ppc // 8); ew, eh = 2 * sc, 3 * sc
	h, w = cell.shape[:2]; p = cell.astype(float); on = p[..., 3] > 0; r, g, b = p[..., 0], p[..., 1], p[..., 2]; light = r * .3 + g * .59 + b * .11
	if name.startswith("brute"):
		ys, xs = np.nonzero(on & (r > 100) & (r - g > 70)); return int(np.median(xs)) - sc, int(np.median(ys)) - sc
	face = max(pieces(on & (light > 150) & (r - b < 60) & (g >= b - 7) & (r >= g - 3)), key=len); has = set(face)
	ys, xs = [q[0] for q in face], [q[1] for q in face]; mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
	dark = on & (light < 95); best = (-1e9, 0, 0)
	for y in range(max(0, min(ys)), min(h - eh + 1, max(ys) - eh + 2)):
		for x in range(max(0, min(xs)), min(w - ew + 1, max(xs) - ew + 2)):
			ring = sum((y + j, x + i) in has for i in range(-sc, ew + sc) for j in range(-sc, eh + sc))
			best = max(best, (dark[y:y + eh, x:x + ew].sum() * 2 + ring * .9 - abs(x + (ew - 1) / 2 - mx) * .4 - abs(y + (eh - 1) / 2 - my) * .5, x, y))
	return best[1:]

# Keep the original soldier runs, including the pikeman's lowered spear.
NATIVE_ACTIONS = ("spear-walk", "rest-merchant")


def native_actions():
	spear = np.array(Image.open(OUT / "spear-walk.png").convert("RGBA"))
	frames = np.split(spear, 8, axis=1)
	# Extend the shaft to the grip on both passing poses.
	for i in (2, 6):
		frames[i][30:35, 43] = frames[i][29, 43]
	frames[4][:5] = 0
	Image.fromarray(spear).save(OUT.parent / "native-spear-walk.png")

	merchant = np.array(Image.open(OUT / "merchant.png").convert("RGBA"))[:, :64]
	# Remove the single dark pixel protruding behind the left boot on the shared pose.
	merchant[60, 21] = 0
	result = []
	for lift in (0, 0, 1, 1, 2, 1, 1, 0):
		# The planted staff and boots stay still while he breathes.
		frame = merchant.copy()
		frame[:44, :38] = merchant[lift:44 + lift, :38]
		result.append(frame)
	Image.fromarray(np.concatenate(result, axis=1)).save(OUT.parent / "native-rest-merchant.png")


def main():
	art = Path(sys.argv[sys.argv.index("--art") + 1]) if "--art" in sys.argv else ROOT / "scripts/art/siege/grid"
	said = {name: rule for name, rule in json.loads((art / "sheets.json").read_text("utf8")).items() if re.match(PEOPLE, name)}
	OUT.mkdir(exist_ok=True)
	have, made, shown, moved, ppcs = {}, {}, [], {}, {}
	def save(im, name, w, h, frames, ppc=PPC):
		im.save(OUT / f"{name}.png", optimize=True); made[name] = (w, h, frames, ppc); shown.append((name, im))
	for name, rule in said.items():
		file = art / f"{name}.png"
		if not file.exists(): continue
		(w, h), frames = rule["cell"], rule["frames"]; im = Image.open(file).convert("RGBA")
		if im.size != (w * frames, h): sys.exit(f"{name}.png is {im.size}, not {frames} frames of {w}x{h}")
		a = np.asarray(im).copy(); a[:, :, 3] = np.where(a[:, :, 3] > 127, 255, 0); a[a[:, :, 3] == 0] = 0
		foe = re.match(FOES, name)     # these are set in their frames as they are to be: they only come down to the last row
		strip, down, across = seat(Image.fromarray(a) if foe else tidy(Image.fromarray(a), w, frames), w, h, frames, name, foe); have[name] = (strip, w, h, frames); moved[name] = (across, down); ppcs[name] = rule.get("ppc", PPC)
		print(f"{name}: {frames} x {w}x{h} (ppc {ppcs[name]}), moved {across:+d}, {down:+d}")
	if "folk-run-farmer" in have:
		s, w, h, n = have["folk-run-farmer"]
		if w == 32: have["folk-run-farmer"] = (shouldered(s, have["folk-farmer"][0], w, h, *moved["folk-run-farmer"]), w, h, n)
	for role, order in RUN.items():
		if f"folk-run-{role}" in have:
			s, w, h, n = have[f"folk-run-{role}"]
			if w == 32: have[f"folk-run-{role}"] = (turned(s, order, w, h), w, h, n)
	for name, (strip, w, h, frames) in have.items():
		if name.startswith("folk-") or name[5:] in ROLES and name.startswith("rest-"): continue
		if name.startswith("mount-"):   # the rider's own layers are drawn at two pixels to one of the grid: so is his mount
			save(strip.resize((strip.width * 2, strip.height * 2), 0), name, w * 2, h * 2, frames, 12); continue
		save(strip, name, w, h, frames, ppcs[name])
	for look, dye in DYES.items():
		if look == "squad":
			for pose, sheet in SQUAD.items():
				if sheet in have: s, w, h, n = have[sheet]; save(dyed(s, dye, "archer", w), f"squad-{pose}", w, h, n, ppcs[sheet])
			continue
		for role in ROLES:
			if f"folk-{role}" in have: s, w, h, n = have[f"folk-{role}"]; save(dyed(s, dye, role, w), f"{look}-{role}", w, h, n, ppcs[f"folk-{role}"])
		for pose, (sheet, role) in POSES.items():
			if sheet in have: s, w, h, n = have[sheet]; save(dyed(s, dye, role, w), f"{look}-{pose}", w, h, n, ppcs[sheet])
	for old in OUT.glob("*.png"):
		if old.stem not in made: old.unlink()

	T = '"'
	native_actions()
	for action in NATIVE_ACTIONS:
		made[action] = (64, 64, 8, 16)
	src = lambda n: f'require("../assets/camp/native-{n}.png")' if n in NATIVE_ACTIONS else f'require("../assets/camp/grid/{n}.png")'
	entry = lambda n: "{ src: %s, frames: %d, w: %d, h: %d, ppc: %d }" % (src(n), made[n][2], *made[n][:2], made[n][3])
	others = [n for n in made if not n.startswith(tuple(l + "-" for l in LOOKS))]
	manual = [
		'\t"maker-run-bow": { src: require("../assets/camp/maker-run-bow.png"), frames: 8, w: 32, h: 32, ppc: 8 },',
		'\t"maker-run-hammer": { src: require("../assets/camp/maker-run-hammer.png"), frames: 8, w: 32, h: 32, ppc: 8 },',
		'\t"maker-run-scythe": { src: require("../assets/camp/maker-run-scythe.png"), frames: 8, w: 32, h: 32, ppc: 8 },',
	]
	lines = ["// Generated by scripts/grid_folk.py: the figures drawn a pixel to a pixel of the grid that have come so far. What is not here is still",
		"// drawn from its old, denser picture.", 'import type { PeopleSheet } from "./CampPeople";', "",
		"export const GRID_FOLK: Readonly<Record<string, PeopleSheet | undefined>> = {", *(f"\t{T}{n}{T}: {entry(n)}," for n in others), *manual, "};"]
	(ROOT / "constants/GridFolk.ts").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\r\n")

	eyes = {n: [eye(np.asarray(s)[:, f * w:(f + 1) * w], n, ppcs[n]) for f in range(k)] for n, (s, w, h, k) in have.items() if re.match(FOES, n)}
	lines = ["// Generated by scripts/grid_folk.py: the bright dot of every raider in each of his pictures, left and top of it in pixels of the frame.",
		"export const FOE_EYES: Readonly<Record<string, { w: number; at: readonly (readonly [number, number])[] }>> = {",
		*(f"\t{T}{n}{T}: {{ w: {have[n][1]}, at: [{', '.join(f'[{x}, {y}]' for x, y in e)}] }}," for n, e in eyes.items()), "};"]
	(ROOT / "constants/FoeEyes.ts").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")

	union = lambda names: " | ".join(f'"{n}"' for n in names)
	lines = ["// Generated by scripts/grid_folk.py: the folk of the camp (poor, villagers, farmers, builders, archers) in the looks the village unlocks.",
		'import type { ImageSourcePropType } from "react-native";', "",
		f"export type FolkRole = {union(ROLES)};", "export const FOLK_ROLES: readonly FolkRole[] = [" + ", ".join(f'"{r}"' for r in ROLES) + "];",
		f"export type FolkLook = {union(LOOKS)};", "export const FOLK_LOOKS: readonly FolkLook[] = [" + ", ".join(f'"{l}"' for l in LOOKS) + "];", "",
		"/** Stones the camp must have earned in all before a look is open to wear. */",
		"export const FOLK_UNLOCK: Record<FolkLook, number> = { " + ", ".join(f"{l}: {u}" for l, u in LOOKS.items()) + " };", "",
		"export type FolkSheet = { src: ImageSourcePropType; frames: number; w: number; h: number; ppc: number };", "",
		"export const FOLK: Record<FolkLook, Record<FolkRole, FolkSheet>> = {"]
	for look in LOOKS:
		lines.append(f"\t{look}: {{")
		lines += [f"\t\t{r}: {entry(f'{look}-{r}')}," for r in ROLES]
		lines.append("\t},")
	lines += ["};", "", "/** What they do besides walking: the blow of the hammer, the scythe, the bow, a run, and standing about. Not every look has every one. */",
		f"export type FolkPose = {union(POSES)};", "export const FOLK_POSES: Record<FolkLook, Partial<Record<FolkPose, FolkSheet>>> = {"]
	for look in LOOKS:
		lines.append(f"\t{look}: {{")
		for pose in POSES:
			key = pose if pose.isalpha() else f'"{pose}"'
			if f"{look}-{pose}" in made: lines.append(f"\t\t{key}: {entry(f'{look}-{pose}')},")
		lines.append("\t},")
	lines += ["};", "", "/** The archers of a squad: the bowman of the village in the blue of the squads. */", "export const SQUAD_ART: Record<" + union(SQUAD) + ", FolkSheet> = {"]
	lines += [f"\t{p}: {entry('squad-' + p)}," for p in SQUAD] + ["};"]
	(ROOT / "constants/CampFolk.ts").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
	if "--sheet" in sys.argv:
		W = max(i.width for _, i in shown) + 4; y, H = 2, sum(i.height + 2 for _, i in shown); c = Image.new("RGBA", (W, H + 4), (104, 122, 120, 255))
		for _, i in shown: c.alpha_composite(i, (2, y)); y += i.height + 2
		c.resize((c.width * 4, c.height * 4), 0).save(sys.argv[sys.argv.index("--sheet") + 1])
	print(len(made), "strips")

if __name__ == "__main__":
	main()
