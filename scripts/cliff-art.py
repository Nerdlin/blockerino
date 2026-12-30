"""The cliff the eastern portal is in, and the way out of the cave: from scripts/art/siege/cliff-portal.png (SpriteCook, pixel for
pixel on the grid of the scene). Writes into assets/camp:
  cliff.png         the rock, its opening black, running on to the right as one dark mass
  cliff-sealed.png  the same with the opening closed by fallen stone
  cliff-foot.png    what goes down before the bank into the water
  cliff-portal.png  eight frames of the portal seen from the side in that opening, with its light on the stones round it
Run: python scripts/cliff-art.py"""
import os, random
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "assets", "camp")
# painted at six pixels to a cell; scripts/grid_pass.py (run it after) brings all four to the grid
SIX = os.path.join(ROOT, "scripts", "art", "siege", "six")
rock = Image.open(os.path.join(ROOT, "scripts", "art", "siege", "cliff-portal.png")).convert("RGBA").quantize(40, method=Image.Quantize.FASTOCTREE).convert("RGBA")
W, H = rock.size
px = rock.load()
for y in range(H):
	for x in range(W):
		r, g, b, a = px[x, y]
		px[x, y] = (r, g, b, 255) if a > 127 else (0, 0, 0, 0)
random.seed(5)
LONG, FOOT = 560, 20

# the opening: everything all but black that hangs together with the middle of it
seed = (40, H - 24)
hole, todo = set(), [seed]
while todo:
	x, y = todo.pop()
	if (x, y) in hole or not (0 <= x < W and 0 <= y < H): continue
	r, g, b, a = px[x, y]
	if a == 0 or r + g + b > 24: continue
	hole.add((x, y))
	todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
xs, ys = [p[0] for p in hole], [p[1] for p in hole]
x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
print("opening", x0, x1, y0, y1, len(hole))
assert 200 < len(hole) < 1200

cliff = Image.new("RGBA", (LONG, H))
cliff.alpha_composite(rock)
q = cliff.load()
# the rock runs on: its own dark, with a few facets of the drawn part lying in it further and further apart
dark = px[W - 2, H // 2]
for y in range(H):
	for x in range(W - 3, LONG): q[x, y] = dark
for n in range(26):
	w, h = random.randint(8, 22), random.randint(18, 52)
	sx, sy = random.randint(62, 74), random.randint(0, H - h - 1)
	dx, dy = W + int((n / 26) ** 1.2 * (LONG - W - 30)) + random.randint(-6, 6), random.randint(0, H - h - 1)
	for y in range(h):
		for x in range(w):
			c = px[min(W - 1, sx + x), sy + y]
			lum = sum(c[:3])
			# only what is lit in the drawn rock is taken over, and it is quieter here
			if c[3] and lum > sum(dark[:3]) + 12: q[min(LONG - 1, dx + x), dy + y] = tuple((c[i] * 2 + dark[i] * 3) // 5 for i in range(3)) + (255,)
cliff.save(os.path.join(SIX, "cliff.png"), optimize=True)

# closed: stones of the same rock, laid over one another in the opening, darkest in the seams
sealed = cliff.copy()
s = sealed.load()
stones = [(random.uniform(x0 - 1, x1 + 1), random.uniform(y0, y1), random.uniform(3.2, 5.4)) for _ in range(46)]
tones = [(50, 60, 70), (36, 44, 52), (26, 32, 39), (13, 17, 21)]
for x, y in hole:
	best, second, own = 1e9, 1e9, None
	for i, (sx, sy, r) in enumerate(stones):
		d = ((x - sx) ** 2 + (y - sy) ** 2) ** .5 / r
		if d < best: best, second, own = d, best, stones[i]
		elif d < second: second = d
	lit = -.6 * (x - own[0]) - .8 * (y - own[1])
	s[x, y] = (tones[3] if second - best < .16 else tones[0] if lit > 1.6 else tones[2] if lit < -1.8 else tones[1]) + (255,)
sealed.save(os.path.join(SIX, "cliff-sealed.png"), optimize=True)

# under the road the rock draws back to the right as it goes down into the water
foot = Image.new("RGBA", (LONG, FOOT))
f = foot.load()
edge = 25.0
for y in range(FOOT):
	edge += random.choice([.4, 1.2, 1.6, 2.4])
	for x in range(int(edge), LONG):
		c = q[x, H - 2 - y] if x > x1 + 9 or x < x0 - 8 else px[78, H - 12 - y]
		if c[3] == 0: c = dark
		k = 1.25 if x < edge + 1.5 else .86 - .012 * y
		f[x, y] = tuple(min(255, int(v * k)) for v in c[:3]) + (255,)
foot.save(os.path.join(SIX, "cliff-foot.png"), optimize=True)

# the portal from the side: the disc of the cave's own portal, narrowed to the opening
disc = Image.open(os.path.join(ROOT, "scripts", "art", "siege", "cave-portal.png")).convert("RGBA")
FRAMES, dw = 8, disc.width // 8
PAD = 9
bw, bh = x1 - x0 + 1 + 2 * PAD, y1 - y0 + 1 + PAD
strip = Image.new("RGBA", (bw * FRAMES, bh))
t = strip.load()
for n in range(FRAMES):
	frame = disc.crop((n * dw + 8, 6, (n + 1) * dw - 8, disc.height - 6)).resize((x1 - x0 + 1, y1 - y0 + 1), Image.Resampling.BOX).load()
	for x, y in hole:
		r, g, b, a = frame[x - x0, y - y0]
		# violet at the rim, magenta inside, as deep as the rock round it
		rim = min((abs(x - hx) for hx in (min(p for p, v in hole if v == y), max(p for p, v in hole if v == y))))
		c = (int(r * .92), int(g * .42), int(b * .96)) if a > 60 else (120, 26, 120)
		if rim == 0: c = (96, 24, 128)
		t[n * bw + x - x0 + PAD, y - y0 + PAD] = c + (255,)
	# its light on the stones of the ring, weaker with every pixel
	for y in range(y0 - PAD, y1 + 1):
		for x in range(x0 - PAD, x1 + PAD + 1):
			if (x, y) in hole or not (0 <= x < W and 0 <= y < H) or px[x, y][3] == 0: continue
			d = min(((x - hx) ** 2 + (y - hy) ** 2) ** .5 for hx, hy in ((max(x0, min(x1, x)), max(y0 + 3, min(y1, y))),))
			if d > PAD - 1: continue
			c, k = px[x, y], (1 - d / PAD) * (.52 + .1 * (n % 4 in (1, 2)))
			lum = sum(c[:3]) / 150
			t[n * bw + x - x0 + PAD, y - y0 + PAD] = tuple(min(255, int(c[i] + (208, 52, 196)[i] * k * lum)) for i in range(3)) + (255,)
strip.save(os.path.join(SIX, "cliff-portal.png"), optimize=True)
print("cliff", cliff.size, "portal frame", bw, bh, "at", x0 - PAD, y0 - PAD, "middle", (x0 + x1) / 2)
