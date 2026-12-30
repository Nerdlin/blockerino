"""Card backs, card suits and the Sea Battle ships: from the SpriteCook sheets in scripts/art/moregames to the game's own pixel grid.

Run from the repository root: python scripts/moregames_art.py
"""
from PIL import Image
import numpy as np

SRC = "scripts/art/moregames/"
SCALE = 4  # every art pixel is stored as 4x4, so phones that smooth pictures keep the pixels crisp


def save(pixels, path):
    image = Image.fromarray(pixels.astype(np.uint8))
    image = image.resize((image.width * SCALE, image.height * SCALE), Image.NEAREST)
    image.quantize(255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)


# ---- card backs: one point per real pixel of the sheet
CARD_W, CARD_H = 52, 72
COLUMNS = [(63, 278), (405, 619), (746, 961)]
ROWS = [(35, 329), (363, 662), (699, 995)]
DECKS = ["classic", "casino", "midnight", "forest", "sakura", "ocean", "noir", "sunset", "royal"]


def card_backs():
    raw = np.array(Image.open(SRC + "card-backs.png").convert("RGB")).astype(int)
    for index, name in enumerate(DECKS):
        x0, x1 = COLUMNS[index % 3]
        y0, y1 = ROWS[index // 3]
        out = np.zeros((CARD_H, CARD_W, 4), int)
        for y in range(CARD_H):
            for x in range(CARD_W):
                cx = int(x0 + (x + 0.5) * (x1 - x0) / CARD_W)
                cy = int(y0 + (y + 0.5) * (y1 - y0) / CARD_H)
                out[y, x] = (*np.median(raw[cy - 1:cy + 2, cx - 1:cx + 2].reshape(-1, 3), axis=0), 255)
        # the side frames of the sheet change their shade with a step half way down: here it changes evenly
        for x in range(6):
            light, dark = out[9, x].copy(), out[CARD_H - 10, x].copy()
            for y in range(9, CARD_H - 9):
                part = (y - 9) / (CARD_H - 19)
                out[y, x] = out[y, CARD_W - 1 - x] = np.round(light + (dark - light) * part)
        for y in range(3):
            for x in range(3 - y):
                for yy, xx in ((y, x), (y, CARD_W - 1 - x), (CARD_H - 1 - y, x), (CARD_H - 1 - y, CARD_W - 1 - x)):
                    out[yy, xx] = 0
        save(out, f"assets/cards/back-{name}.png")


# ---- suits: the 7x7 shapes of the Durak table
SUITS = {
    "S": ["...#...", "..###..", ".#####.", "#######", "#######", "...#...", "..###.."],
    "C": ["..###..", "..###..", "#######", "#######", "##.#.##", "...#...", "..###.."],
    "H": [".##.##.", "#######", "#######", "#######", ".#####.", "..###..", "...#..."],
    "D": ["...#...", "..###..", ".#####.", "#######", ".#####.", "..###..", "...#..."],
}


def suits():
    for name, rows in SUITS.items():
        ink = (200, 30, 58) if name in "HD" else (27, 27, 43)
        out = np.array([[(*ink, 255) if c == "#" else (0, 0, 0, 0) for c in row] for row in rows])
        Image.fromarray(np.kron(out, np.ones((12, 12, 1), int)).astype(np.uint8)).save(f"assets/cards/suit-{name}.png", optimize=True)


# ---- ships: 47 pixels a cell, the bow to the left; the turned ones have the bow up
CELL = 47
# rows of the sheet, and the round bridge of each ship: its columns are never taken out
SHIPS = [(4, 4, 46, None), (3, 54, 96, (57, 78)), (2, 104, 146, (50, 68)), (1, 154, 196, (24, 44))]


def ships():
    sheet = np.array(Image.open(SRC + "ships.png").convert("RGBA")).astype(int)
    sheet[..., 3] = np.where(sheet[..., 3] > 110, 255, 0)
    for length, top, bottom, keep in SHIPS:
        ship = sheet[top:bottom]
        columns = np.where(ship[..., 3].any(axis=0))[0]
        rows = np.where(ship[..., 3].any(axis=1))[0]
        ship = ship[rows[0]:rows[-1] + 1, columns[0]:columns[-1] + 1]
        names = list(range(ship.shape[1]))
        # the hull is a little longer than its cells: the columns that differ least from their neighbours go
        while ship.shape[1] > length * CELL - 5:
            cost = np.abs(ship[:, :-2] - ship[:, 2:]).sum(axis=(0, 2)) + np.abs(ship[:, 1:-1] - ship[:, :-2]).sum(axis=(0, 2))
            if keep:
                for i in range(len(cost)):
                    if keep[0] <= names[i + 1] <= keep[1]:
                        cost[i] = 10 ** 9
            x = int(np.argmin(cost)) + 1
            ship = np.delete(ship, x, axis=1)
            names.pop(x)
        out = np.zeros((CELL, length * CELL, 4), int)
        y, x = (CELL - ship.shape[0]) // 2, (length * CELL - ship.shape[1]) // 2
        out[y:y + ship.shape[0], x:x + ship.shape[1]] = ship
        # the gold line around the ship in hand
        body = out[..., 3] > 0
        grown = body.copy()
        for _ in range(2):
            wide = grown.copy()
            wide[1:] |= grown[:-1]; wide[:-1] |= grown[1:]; wide[:, 1:] |= grown[:, :-1]; wide[:, :-1] |= grown[:, 1:]
            grown = wide
        ring = np.zeros_like(out)
        ring[grown & ~body] = (255, 211, 77, 255)
        for kind, art in (("", out), ("-ring", ring)):
            save(art, f"assets/sea/ship-{length}{kind}-h.png")
            save(np.rot90(art, -1), f"assets/sea/ship-{length}{kind}-v.png")


card_backs()
suits()
ships()
