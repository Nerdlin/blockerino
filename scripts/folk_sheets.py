# What the sheet cutters share (fort_sheets.py, npc_sheets.py): where the SpriteCook sheets lie, how one is cut into frames
# and how the pieces of a picture are found.
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART, OUT = ROOT / "scripts/art/siege", ROOT / "assets/camp"

def pieces(on):
	"""8-connected pieces of a mask, as lists of (y, x)."""
	seen, out = ~on, []
	for y, x in zip(*np.nonzero(on)):
		if seen[y, x]: continue
		seen[y, x] = True
		todo, piece = [(y, x)], []
		while todo:
			v, u = todo.pop(); piece.append((v, u))
			for b in range(max(0, v - 1), min(on.shape[0], v + 2)):
				for a in range(max(0, u - 1), min(on.shape[1], u + 2)):
					if not seen[b, a]: seen[b, a] = True; todo.append((b, a))
		out.append(piece)
	return out

def sheet(name, size=None):
	im = Image.open(ART / f"{name}.png").convert("RGBA")
	size = size or im.height
	return [im.crop((x, 0, x + size, im.height)) for x in range(0, im.width, size)]
