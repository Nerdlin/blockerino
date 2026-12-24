# Those who are met on the road, cut out of the SpriteCook sheets in scripts/art/siege: the dog (dog-run, dog-bark), and the
# merchant with his donkey and cart (merchant-walk). Writes assets/camp/dog.png, two rows of eight (running, barking), and
# assets/camp/merchant-man.png, -donkey.png, -cart.png, eight steps each. The hermits (keepers.png) are used as they are.
#   python scripts/npc_sheets.py
import colorsys
import numpy as np
from PIL import Image
from folk_sheets import ART, OUT, pieces, sheet

def clean(im, least=40):
	a = np.asarray(im.convert("RGBA")).copy(); on = a[:, :, 3] > 90; keep = np.zeros_like(on)
	for p in pieces(on):
		if len(p) >= least: ys, xs = np.array(p).T; keep[ys, xs] = True
	a[~keep] = 0; a[keep, 3] = 255
	return a

def ginger(a):
	"""The red of his patches is a shade too bright for the wood: a fox's brown."""
	for y, x in zip(*np.nonzero(a[:, :, 3])):
		h, s, v = colorsys.rgb_to_hsv(*(a[y, x, :3] / 255))
		if s > .45 and (h > .93 or h < .06):
			a[y, x, :3] = [round(c * 255) for c in colorsys.hsv_to_rgb(.055, s * .86, min(1, v * 1.06))]
	return a

def strip(frames, w, h, name, mids):
	out = Image.new("RGBA", (w * len(frames), h))
	for i, (a, mid) in enumerate(zip(frames, mids)):
		last = np.nonzero(a[:, :, 3].any(1))[0][-1]
		im = Image.fromarray(a[:last + 1])
		cell = Image.new("RGBA", (w, h)); cell.paste(im, (round(w / 2 - mid), h - im.height)); out.paste(cell, (i * w, 0))
	out.save(OUT / f"{name}.png", optimize=True)
	print(name, [int(np.ptp(np.nonzero(a[:, :, 3])[0]) + 1) for a in frames])

def main():
	dog = Image.new("RGBA", (118 * 8, 168))
	for row, name in enumerate(("dog-run", "dog-bark")):
		for i, f in enumerate(sheet(name)):
			# the leap leaves the ground: every frame keeps the ground line of the sheet
			dog.paste(Image.fromarray(ginger(clean(f))[118 - 84:]), (i * 118, row * 84))
	dog.save(OUT / "dog.png", optimize=True)
	man, donkey, cart = [], [], []
	for f in sheet("merchant-walk"):
		a = clean(f, 12); cols = (a[:, :, 3] > 0).sum(0)
		part = min(range(46, 62), key=lambda x: (cols[x], abs(x - 54)))
		for to, x0, x1 in ((man, 0, part), (donkey, part, 137), (cart, 137, 244)):
			b = np.zeros_like(a); b[:, x0:x1] = a[:, x0:x1]; to.append(clean(Image.fromarray(b), 12))
	hips = [np.nonzero(a[-44:-28, :, 3])[1].mean() for a in man]
	strip(man, 64, 92, "merchant-man", hips)
	strip(donkey, 92, 80, "merchant-donkey", [np.nonzero(a[-50:-36, :, 3])[1].mean() for a in donkey])
	strip(cart, 112, 84, "merchant-cart", [191] * 8)

if __name__ == "__main__":
	main()
