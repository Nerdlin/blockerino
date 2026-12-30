"""The gaits of the legends whose mounts are drawn in SpriteCook: one sheet is exactly one stride.

The painted gallops of scripts/art/siege/legends hold two strides in ten pictures. The game takes a sheet for one turn of the legs, so
they ran at twice the pace of the ground and of the hoofbeats. Here the pictures of both strides are put in the order of a single one,
the air first and the landing at about 0.45 of the turn, where siege-engine/audio/rhythm.ts lets the hooves fall.

Run from the repository root: python scripts/legend_gaits.py
"""
import re
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts/art/siege/legends"
OUT = ROOT / "assets/camp"
SIZE = 76

# launch and flight, then the landing legs, the support and the push
GALLOP = {
    "frost": [8, 3, 9, 4, 5, 0, 1, 2],
    "fire": [2, 8, 3, 9, 4, 5, 6, 1],
    "sun": [2, 9, 3, 4, 5, 6, 7, 1, 8],
    "void": [2, 7, 3, 4, 9, 1],
    "toxic": [2, 3, 4, 5, 0, 1],
}

# those who have no drawn walk: the panther lopes on the pictures of her gallop, the toad hops; both start from the pose they rest in
WALK = {"void": [0, 1, 2, 7, 3, 4], "toxic": [0, 1, 2, 3, 4, 5]}


def cells(path):
    a = np.asarray(Image.open(path).convert("RGBA"))
    return [a[:, i:i + a.shape[0]].copy() for i in range(0, a.shape[1], a.shape[0])]


def pieces(frame):
    on = frame[..., 3] > 0
    seen = np.zeros_like(on)
    found = []
    for y, x in zip(*np.nonzero(on)):
        if seen[y, x]:
            continue
        seen[y, x] = True
        queue, piece = deque([(y, x)]), []
        while queue:
            v, u = queue.popleft()
            piece.append((v, u))
            for dv in (-1, 0, 1):
                for du in (-1, 0, 1):
                    q, p = v + dv, u + du
                    if 0 <= q < on.shape[0] and 0 <= p < on.shape[1] and on[q, p] and not seen[q, p]:
                        seen[q, p] = True
                        queue.append((q, p))
        found.append(piece)
    return sorted(found, key=len, reverse=True)


def clean(frame):
    """Takes away what hangs in the air below the saddle (bits of a far leg that lost its body) and lone sparks far from the rest."""
    found = pieces(frame)
    for piece in found[1:]:
        lone = False
        if len(piece) < 6:
            v0, u0 = (max(0, min(q[i] for q in piece) - 2) for i in (0, 1))
            v1, u1 = (max(q[i] for q in piece) + 3 for i in (0, 1))
            lone = np.count_nonzero(frame[v0:v1, u0:u1, 3]) == len(piece)
        if lone or max(v for v, _ in piece) > SIZE * 0.62:
            for v, u in piece:
                frame[v, u] = 0
    return frame


def toad(frames):
    """The leap of the toad: the drawing left the top of the hat above the picture, and black scraps under the belly."""
    hat = frames[1]
    for i in (2, 3):
        frame = frames[i]
        # nothing of the toad is black below her belly and between her feet
        low = frame[56:]
        dark = (low[..., :3].max(-1) < 42) & (low[..., 3] > 0)
        zone = np.zeros_like(dark)
        zone[:, 20:46] = True
        belly = frame[:, :, 3] > 0
        for y, x in zip(*np.nonzero(dark & zone)):
            if not (low[max(0, y - 1):y + 1, x, :3].max() > 60):
                low[y, x] = 0
        assert belly.any()
        # six rows of the haunches and the arms go, and the rider comes down with his hat on
        drop = 6
        taken = np.linspace(44, 66, drop).round().astype(int)
        kept = np.delete(frame, taken, axis=0)
        whole = np.zeros_like(frame)
        whole[drop:] = kept
        # the beak leads: the rider of the crouch is the same drawing, 2 to the left and 8 lower
        for y in range(drop + 1):
            row = y - drop + 8 + 0
            if 0 <= row < SIZE:
                source = np.roll(hat[row], 2, axis=0)
                empty = whole[y, :, 3] == 0
                area = np.zeros(SIZE, bool)
                area[28:46] = True
                whole[y, empty & area] = source[empty & area]
        frames[i] = whole
    return frames


def walk(name):
    """The drawn walks are a stride each, on a sheet of 84: the ground is its bottom, and there are four columns to spare on both sides."""
    if name in WALK:
        frames = cells(SRC / f"{name}-gallop.png")
        if name == "toxic":
            frames = toad(frames)
        return [clean(frames[i]) for i in WALK[name]]
    made = []
    with Image.open(SRC / f"{name}-walk.webp") as film:
        for picture in ImageSequence.Iterator(film):
            a = np.asarray(picture.convert("RGBA")).copy()
            spare = a.shape[0] - SIZE
            top = int(np.nonzero(a[..., 3].any(1))[0][0])
            if name == "frost" and top < spare:
                # the antlers would leave the picture: the legs bend a little more instead
                a = np.delete(a, np.linspace(62, 72, spare - top).round().astype(int), axis=0)
                a = np.pad(a, ((spare - top, 0), (0, 0), (0, 0)))
            side = (a.shape[1] - SIZE) // 2
            foot = int(np.nonzero(a[..., 3].any(1))[0][-1]) + 1
            made.append(clean(a[foot - SIZE:foot, side:side + SIZE].copy()))
    return made


def gallop(name):
    frames = cells(SRC / f"{name}-gallop.png")
    if name == "toxic":
        frames = toad(frames)
    return [clean(frames[i]) for i in GALLOP[name]]


def write(sheet, frames):
    Image.fromarray(np.concatenate(frames, axis=1)).save(OUT / f"people-hero_{sheet}.png", optimize=True)
    table = ROOT / "constants/CampPeople.ts"
    text = table.read_bytes().decode("utf8")
    text, n = re.subn(rf"(\thero_{sheet}: .*?frames: )\d+", rf"\g<1>{len(frames)}", text)
    assert n == 1, sheet
    table.write_bytes(text.encode("utf8"))


if __name__ == "__main__":
    for legend in GALLOP:
        write(f"legend_{legend}", walk(legend))
        write(f"legend_{legend}_run", gallop(legend))
