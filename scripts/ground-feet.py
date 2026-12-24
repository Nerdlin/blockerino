"""Puts every foot of the camp's buildings on the ground: assets/camp/<building>-<look>-<level>.png.

Some legs and corner stones were drawn a few pixels higher than the middle of the building, as if seen from above, and the
scene is seen from the side: there they hung in the air. A leg that ends up to `REACH` pixels over the last row is drawn
longer: its end moves down and the row above it is repeated. A fire is a bowl on short legs with a belly between them: it
is let down into the grass until its legs stand. Running it again changes nothing.
Run it after scripts/bake-camp-buildings.py and before scripts/camp-start.py:
  python scripts/ground-feet.py
"""
import glob
import os
import re

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "camp")
# in drawn pixels: most pictures hold each of them twice, some lie half a pixel off that grid and are worked on as they are
REACH = 4


def ground(px, k):
	"""`k`: how many pixels of the array make a drawn one."""
	h, w = px.shape[:2]
	solid = px[..., 3] >= 128
	low = np.where(solid.any(0), h - 1 - solid[::-1].argmax(0), -1)
	foot = low.max()
	out = px.copy()
	moved = 0
	for x in range(w):
		gap = foot - low[x]
		if low[x] < 3 * k or not 0 < gap <= REACH * k:
			continue
		# the overhang of a roof or a horn is not a foot: a foot has something above it
		if not solid[max(0, low[x] - 4 * k):low[x] + 1, x].all():
			continue
		end = low[x]
		top = end + 1 - 2 * k
		out[top + gap:end + 1 + gap, x] = px[top:end + 1, x]
		out[top:top + gap, x] = px[top - 1, x]
		moved += 1
	return out, moved


def sink(px):
	"""Lets the picture down, two pixels at a time and eight at most, until most of its foot is on the last rows."""
	h, w = px.shape[:2]
	out, down = px, 0
	while down < 8:
		solid = out[..., 3] >= 128
		low = np.where(solid.any(0), h - 1 - solid[::-1].argmax(0), -1)
		near = low[low.max() - low < 9]
		if (low.max() - near <= 2).mean() > 0.7:
			break
		down += 2
		out = np.zeros_like(px)
		out[down:] = px[:-down]
	return out, down


if __name__ == "__main__":
	for path in sorted(glob.glob(os.path.join(ROOT, "*.png"))):
		if not re.match(r"(wall|tower|fire)-[a-z]+-[1-6]\.png$", os.path.basename(path)):
			continue
		im = np.asarray(Image.open(path).convert("RGBA"))
		if os.path.basename(path).startswith("fire"):
			done, down = sink(im)
			if down:
				Image.fromarray(done).save(path, optimize=True)
				print(os.path.basename(path), "down", down)
			continue
		small = im[::2, ::2]
		twice = np.array_equal(np.repeat(np.repeat(small, 2, 0), 2, 1), im)
		done, moved = ground(small, 1) if twice else ground(im, 2)
		if moved:
			Image.fromarray(np.repeat(np.repeat(done, 2, 0), 2, 1) if twice else done).save(path, optimize=True)
			print(os.path.basename(path), moved)
