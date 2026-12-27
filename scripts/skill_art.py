"""The ice about the feet of a raider who is frozen fast (the skill of the Frost knight): assets/camp/skill-ice.png.
A pixel of it is a pixel of the grid. Splinters of ice stand up from the road on either side of him, lit from the upper left."""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "assets/camp/skill-ice.png"
W, H = 30, 14
INK = {"o": (38, 70, 112), "d": (74, 128, 178), "m": (126, 184, 220), "l": (190, 230, 246), "w": (244, 252, 255)}
# left edge of its foot, width of its foot, height, how far the tip leans
SPLINTERS = [(7, 5, 8, -1), (17, 6, 9, 2), (1, 5, 6, -2), (23, 5, 6, 2), (12, 6, 5, 0), (4, 5, 11, -3), (20, 5, 12, 3)]

im = Image.new("RGBA", (W, H))
px = im.load()
for x0, w, h, lean in SPLINTERS:
    for up in range(h):
        k = up / (h - 1)
        half = (w / 2) * (1 - k) + .3
        mid = x0 + w / 2 + lean * k
        a, b = round(mid - half), round(mid + half)
        for x in range(a, max(a + 1, b)):
            if not 0 <= x < W:
                continue
            u = (x + .5 - mid) / max(half, .5)
            c = "o" if x == b - 1 and b - a > 1 else "w" if x == a and k > .55 else "l" if u < -.2 else "m" if u < .35 else "d"
            px[x, H - 1 - up] = INK[c] + (255,)
im.save(OUT)
