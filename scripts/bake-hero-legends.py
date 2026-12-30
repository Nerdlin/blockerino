# The legends of the camp hero (hero_legend_<name> in constants/CampPeople.ts): the painted riders of scripts/art/siege/riders.png,
# walking in eight frames and galloping in ten. The silver knight is not made here: he is assets/kingdom/monarch-walk.png.
# These were the first legends. The walks and the gallops in the game are made by scripts/legend_gaits.py now: running this one
# puts the old ones back.
# Run: python scripts/bake-hero-legends.py [preview.png]
import os, sys
from rider_grid import registered
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_rig import cut, place, walk, hop, strip, despeck

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SIZE = 76
riders = Image.open(os.path.join(ROOT, "scripts", "art", "siege", "riders.png")).convert("RGBA")

def still(i):
	x, y = i % 3 * 128, i // 3 * 128
	s = cut(riders, x, y, x + 128, y + 128)
	k = min(70 / s.width, 71 / s.height)
	return place(s, SIZE, 38, 76, k * s.width, k * s.height)

# (x0, x1, hip, foot, is_front) of the far hind, far fore, near hind and near fore leg
LEGS = {
	"fire": ((25, 38, 58, 73, False), (51, 60, 58, 74, True), (12, 25, 58, 75, False), (41, 51, 58, 75, True)),
	"frost": ((21, 30, 57, 73, False), (46, 54, 56, 75, True), (9, 21, 57, 75, False), (38, 46, 56, 75, True)),
	"void": ((27, 40, 58, 75, False), (53, 62, 58, 75, True), (15, 27, 58, 75, False), (43, 53, 58, 75, True)),
	"sun": ((27, 40, 61, 74, False), (53, 64, 61, 75, True), (16, 27, 61, 75, False), (43, 53, 61, 75, True)),
}
# the order the feet leave the ground: a four-beat walk, and a gallop that throws the pairs
WALK = (0.5, 0.75, 0.0, 0.25)
RUN = (0.45, 0.9, 0.55, 0.0)

def sheets(name, i):
	art = still(i)
	for run, n, suffix in ((False, 8, ""), (True, 10, "_run")):
		if name == "toxic":
			frames = [hop(art, k, n, 4 if run else 2, 50) for k in range(n)]
		else:
			legs = [(x0, x1, hip, foot, p, front) for (x0, x1, hip, foot, front), p in zip(LEGS[name], RUN if run else WALK)]
			frames = [walk(art, legs, k, n, 5 if run else 2.6, 5 if run else 3, 2) for k in range(n)]
		yield suffix, strip([despeck(f) for f in frames])

if __name__ == "__main__":
	preview = []
	for i, name in enumerate(("fire", "frost", "toxic", "void", "sun")):
		for suffix, img in sheets(name, i):
			if suffix:
				# Use the same registered native source as rider_grid.py.
				img = registered(f"legend_{name}{suffix}", img)
			img.save(os.path.join(ROOT, "assets", "camp", f"people-hero_legend_{name}{suffix}.png"))
			preview.append(img)
	if len(sys.argv) > 1:
		out = Image.new("RGBA", (SIZE * 10, SIZE * len(preview)), (58, 70, 98, 255))
		for i, img in enumerate(preview):
			out.alpha_composite(img, (0, i * SIZE))
		out.resize((out.width * 3, out.height * 3), 0).save(sys.argv[1])
	print("legends baked")
