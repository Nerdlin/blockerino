# The building looks are cut from an atlas, and some caught slivers of the picture above them: a bar floating over a spire in the
# cards. This takes away everything that lies wholly above the building itself. Run after bake-siege-looks.js.
import glob, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "camp")

def trim(path):
	img = Image.open(path).convert("RGBA")
	a = img.load()
	seen, parts = set(), []
	for y in range(img.height):
		for x in range(img.width):
			if a[x, y][3] and (x, y) not in seen:
				stack, part = [(x, y)], []
				seen.add((x, y))
				while stack:
					u, v = stack.pop()
					part.append((u, v))
					for q in ((u + i, v + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
						if 0 <= q[0] < img.width and 0 <= q[1] < img.height and q not in seen and a[q][3]:
							seen.add(q)
							stack.append(q)
				parts.append(part)
	if not parts:
		return 0
	top = min(v for _, v in max(parts, key=len))
	loose = [p for part in parts if max(v for _, v in part) < top for p in part]
	for p in loose:
		a[p] = (0, 0, 0, 0)
	if loose:
		img.save(path)
	return len(loose)

if __name__ == "__main__":
	for building in ("wall", "tower", "fire", "flag"):
		for path in sorted(glob.glob(os.path.join(ROOT, f"{building}-*-[1-6].png"))):
			n = trim(path)
			if n:
				print(os.path.basename(path), n)
