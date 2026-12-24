"""Puts every foot of the camp's buildings on the ground: assets/camp/<building>-<look>-<level>.png.

Some legs and corner stones were drawn a few pixels higher than the middle of the building, as if seen from above, and the
scene is seen from the side: there they hung in the air. A leg that ends up to `REACH` pixels over the last row is drawn
longer: its end moves down and the row above it is repeated. A fire is a bowl on short legs with a belly between them: it
is let down into the grass until its legs stand. Running it again changes nothing.
The houses of the districts were painted a little from above too: their walls ended three or four rows over the sacks and
anvils in front of them, and the fence showed under the house. They are not stretched: a low plinth of stones is laid under
every column of a wall that stops short (`footing`), in the still picture and in each frame that replaces it.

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


# how far a wall may stop over the last row and still be a wall and not an eave; and how much of it must stand above
FOOTING, WALL = 7, 8
INK = (14, 6, 3, 255)
STONES = ((50, 50, 56), (74, 76, 76), (100, 102, 96), (130, 130, 116))


def footing(px):
	"""A plinth of stones under every column of a wall that does not reach the last row."""
	h, w = px.shape[:2]
	solid = px[..., 3] >= 128
	out = px.copy()
	laid = 0
	for x in range(w):
		column = np.flatnonzero(solid[:, x])
		if not len(column):
			continue
		low = column[-1]
		gap = h - 1 - low
		if not 0 < gap <= FOOTING or low < WALL or not solid[low - WALL + 1:low + 1, x].all():
			continue
		for y in range(low + 1, h):
			# courses two rows high, the joints of one half a stone from the next
			course = (h - 1 - y) // 2
			joint = (x + course * 3) % 7 == 0
			top = (h - 1 - y) % 2 == 1
			stone = (x + course * 3) // 7
			tone = 2 + (stone * 5 + course) % 2 - (0 if top else 1)
			out[y, x] = INK if y == h - 1 and gap > 2 else (*STONES[0 if joint else tone], 255)
		laid += 1
	return out, laid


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


# the pictures of the districts and the house that stood where the mill stands, with how many frames lie side by side
HOUSES = {
	"mill-1": 1, "mill-2": 1, "mill-3": 1, "mill-2-body": 1, "mill-3-body": 1,
	"forge-1": 1, "forge-2": 1, "forge-3": 1, "forge-1-fire": 6, "forge-2-fire": 6, "forge-3-fire": 6,
	"range-1": 1, "range-2": 1, "range-3": 1, "range-2-cloth": 6, "range-3-cloth": 6, "../kingdom/shed": 1,
}


if __name__ == "__main__":
	for name, frames in HOUSES.items():
		path = os.path.join(ROOT, name + ".png")
		im = np.asarray(Image.open(path).convert("RGBA"))
		width = im.shape[1] // frames
		parts = [footing(im[:, n * width:(n + 1) * width]) for n in range(frames)]
		laid = sum(part[1] for part in parts)
		if laid:
			Image.fromarray(np.concatenate([part[0] for part in parts], axis=1)).save(path, optimize=True)
			print(name, "footing", laid)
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
