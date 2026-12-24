# OLD ART: do not run, it writes over the pictures now made by scripts/folk_sheets.py (only squire() is still in use).
# The soldiers of a squad, made of sheets the game already has: the archer takes off his green hood for a steel cap and the
# purple of the banner, the spearman becomes a squire with a light round shield.   python scripts/troops-art.py
from PIL import Image
hexc = lambda h: (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)
ramp = lambda s: [hexc(c) for c in s.split()]
CLOTH = ramp("#26133a #45236a #6b3a9c #935bc8 #c59af0")
STEEL = ramp("#2a3042 #4a566c #76839a #a9b6c8 #e2ebf2")
GOLD = ramp("#a3611c #e2a02a #ffd45a #fff3b0")
# the greens of the hood and the tunic by their lightness, dark to light; None for anything that is not cloth
def green_of(c):
    r, g, b = c[:3]
    if g < r + 6 or g < b + 4 or max(c[:3]) < 20: return None
    light = .3 * r + .6 * g + .1 * b
    return 0 if light < 42 else 1 if light < 62 else 2 if light < 96 else 3 if light < 130 else 4

def archer(source, out):
    im = Image.open(source).convert("RGBA"); p = im.load(); n = im.width // 60
    for f in range(n):
        ox = f * 60
        # the top of the hood in this frame; the cap ends where the shoulders begin
        green = [(x, y) for y in range(60) for x in range(60) if p[ox + x, y][3] and green_of(p[ox + x, y]) is not None]
        top = min(y for _, y in green); brim = top + 15
        head = [x for x, y in green if y < top + 12]; left, right = min(head), max(head)
        for x, y in green:
            tone = green_of(p[ox + x, y])
            if y < brim and left <= x <= right: p[ox + x, y] = GOLD[1 if x < right - 3 else 2] if y == brim - 1 else STEEL[tone]
            else: p[ox + x, y] = CLOTH[tone]
        # a plume of the squad on the cap
        mid = (left + right) // 2 - 1
        for dx, dy, c in ((0, 0, 3), (-1, 0, 2), (-1, -1, 3), (-2, -1, 2), (-3, -1, 1), (-3, 0, 1), (-4, 0, 1), (0, -1, 4), (1, 0, 4)):
            x, y = mid + dx, top - 1 + dy
            if 0 <= y: p[ox + x, y] = CLOTH[c]
    im.save(out, optimize=True)

BLUES = {(29, 34, 58): 0, (43, 56, 98): 1, (57, 79, 127): 2, (69, 107, 167): 3, (85, 131, 195): 4}
def squire():
    im = Image.open("assets/camp/front-spear.png").convert("RGBA"); p = im.load()
    for f in range(8):
        ox = f * 56
        body = []
        for y in range(56):
            for x in range(56):
                c = p[ox + x, y]
                if c[3] and c[:3] in BLUES: body.append((x, y)); p[ox + x, y] = CLOTH[BLUES[c[:3]]]
        # a light round shield on the near arm
        cx = round(sum(x for x, _ in body) / len(body)) - 4; cy = round(sum(y for _, y in body) / len(body)) + 1
        for y in range(-7, 8):
            for x in range(-6, 7):
                r = (x / 6.2) ** 2 + (y / 7.2) ** 2
                if r > 1: continue
                c = (4, 3, 6, 255) if r > .82 else GOLD[2 if x + y < 0 else 0] if r > .56 else GOLD[2] if abs(x) + abs(y) < 2 else CLOTH[3 if x + y < -2 else 2 if x + y < 4 else 1]
                p[ox + cx + x, cy + y] = c
    im.save("assets/camp/front-squire.png", optimize=True)

if __name__ == "__main__":
    archer("assets/camp/folk/classic-archer.png", "assets/camp/squad-archer.png")
    archer("assets/kingdom/archer-idle.png", "assets/camp/squad-archer-idle.png")
    archer("assets/kingdom/archer-attack.png", "assets/camp/squad-archer-attack.png")
    squire()
