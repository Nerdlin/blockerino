"""yard-art.py: the makers behind the stalls, the pennants over them, the small things of the yard, and the fence behind it all, a pixel to
a pixel of the grid. Sources: scripts/art/siege/yard (SpriteCook, 2026-12-28); fence-stakes.png and the stall-*.png there are the pictures
the camp had before. Writes assets/camp."""
from PIL import Image
SRC, OUT = "scripts/art/siege/yard/", "assets/camp/"
load = lambda f: Image.open(SRC + f).convert("RGBA")
TOOLS = ("hammer", "bow", "scythe")
hard = lambda im: (im.putalpha(im.getchannel("A").point(lambda a: 255 if a > 127 else 0)), im)[1]

def makers():
    sheet = hard(load("makers.png"))
    boxes = [((8, 7, 27, 32), (6, 40, 27, 68)), ((38, 7, 59, 32), (38, 43, 59, 68)), ((70, 7, 91, 32), (70, 43, 92, 68))]
    for name, pair in zip(TOOLS, boxes):
        out = Image.new("RGBA", (64, 32))
        for n, box in enumerate(pair):
            man = sheet.crop(box); px = man.load()
            # the plank of a counter that is not ours: brown rows that stick out of him to either side
            if n == 0 or name == "hammer":
                for y in range(12, 25 if n == 0 else 28):
                    if y + 2 >= man.height: break
                    # as wide as he is above and below it, and not a pixel more
                    near = [x for d in (-4, -3, 3, 4) if 0 <= y + d < man.height for x in range(man.width) if px[x, y + d][3]]
                    solid = [x for x in range(man.width) if px[x, y][3]]
                    if solid and max(solid) - min(solid) > 13:
                        for x in solid:
                            if x < min(near) or x > max(near) - 1: px[x, y] = (0, 0, 0, 0)
            foot = man.getbbox(); man = man.crop((0, 0, man.width, foot[3]))
            out.paste(man, (n * 32 + 16 - (11 if man.width < 22 else 11), 32 - man.height), man)
        # what the counter hides is not drawn; where he stands behind it is in components/camp/Makers.tsx
        out.crop((0, 0, 64, 21)).save(OUT + f"maker-{name}.png")

def pennants():
    sheet = hard(load("pennants.png"))
    for name, x in zip(TOOLS, (3, 34, 65)):
        one = sheet.crop((x, 12, x + 28, 42)); one = one.crop(one.getbbox())
        # the bracket stands on a pole of its own, so that the cloth hangs over the roof
        out = Image.new("RGBA", (one.width, 84)); out.paste(one, (0, 0)); post = [one.getpixel((x, 11)) for x in range(3)]
        for y in range(13, 84):
            for x in range(3): out.putpixel((x, y), post[x] if post[x][3] else (58, 36, 32, 255))
        out.save(OUT + f"pennant-{name}.png")

def runs():
    """The makers run for shelter: eight frames over the approved run of the villager, one row."""
    for name in TOOLS:
        sheet = load(f"run-{name}.png"); k = sheet.width // 128
        sheet = hard(sheet.resize((128, sheet.height // k), 0)) if k > 1 else hard(sheet)
        out = Image.new("RGBA", (256, 32)); tall = sheet.height // 2
        for n in range(8):
            cell = sheet.crop((n % 4 * 32, n // 4 * tall, n % 4 * 32 + 32, n // 4 * tall + tall)); box = cell.getbbox()
            out.paste(cell.crop((0, box[1], 32, box[3])), (n * 32, 32 - (box[3] - box[1])))
        out.save(OUT + f"maker-run-{name}.png")

def props():
    sheet = hard(load("props.png")); cols = [any(sheet.getpixel((x, y))[3] for y in range(sheet.height)) for x in range(sheet.width)]
    runs, start = [], None
    for x, on in enumerate(cols + [False]):
        if on and start is None: start = x
        if not on and start is not None:
            if runs and start - runs[-1][1] < 4: runs[-1][1] = x
            else: runs.append([start, x])
            start = None
    print("props", runs)
    for name, (a, b) in zip(("bench", "crates", "barrels", "block", "arrows", "cart"), runs):
        one = sheet.crop((a, 0, b, sheet.height)); one = one.crop(one.getbbox()); one.save(OUT + f"yard-{name}.png"); print(name, one.size)

def fence():
    """The stakes behind the yard: deeper in the shade, softened by the air, no two alike in height. The wall of stones only gets the air."""
    old = load("fence-stakes.png"); w, h = old.size; out = Image.new("RGBA", (w, h)); px, to = old.load(), out.load()
    # a stake is 7 wide, every 11 pixels: it moves down as a whole, the rails stay
    lower = [0, 3, 1, 5, 2, 0, 4, 2, 7, 1, 3, 0, 2, 6, 1, 4, 0, 3, 2, 12, 1, 4, 2, 0, 5, 1]
    top = lambda x: next((y for y in range(h) if px[x, y][3]), h)
    dim = (76, 72, 74)
    for x in range(w):
        stake = top(x) < 9; n = (x + 2) // 11; down = lower[n * 7 % len(lower)] if stake else 0
        first = top(x)
        for y in range(h):
            p = px[x, y - down] if stake and y - down >= 0 else px[x, y] if not stake else (0, 0, 0, 0)
            if stake and y < first + down: continue
            if not p[3]: continue
            keep = .5 if y - first - down < 2 and stake else .4 - .12 * y / h
            to[x, y] = tuple(round(dim[i] + (p[i] - dim[i]) * keep) for i in range(3)) + (255,)
    # few colours again
    a = out.getchannel("A"); flat = out.convert("RGB").quantize(12, dither=0).convert("RGB"); flat.putalpha(a); flat.save(OUT + "fence.png")
    stone = load("fence-stone.png"); a = stone.getchannel("A"); air = Image.new("RGB", stone.size, (84, 86, 96)); grey = Image.blend(stone.convert("RGB"), air, .42); grey.putalpha(a); grey.save(OUT + "fence-stone.png")

def stalls():
    """What hangs on a rack is lit and has a pale edge towards the light, and the rack behind it is darker, so that it can be counted at a gallop."""
    for name in TOOLS:
        sheet = load(f"stall-{name}.png"); n = sheet.width // 56; none = sheet.crop(((n - 1) * 56, 0, n * 56, 54)); out = Image.new("RGBA", sheet.size)
        for f in range(n):
            pic = sheet.crop((f * 56, 0, f * 56 + 56, 54)); on = {(x, y) for x in range(56) for y in range(54) if 10 <= x <= 43 and y < 49 and pic.getpixel((x, y))[3] and (not none.getpixel((x, y))[3] or sum(abs(u - v) for u, v in zip(pic.getpixel((x, y)), none.getpixel((x, y)))) > 45)}
            res = none.copy()
            for x in range(56):
                for y in range(54):
                    p, down = pic.getpixel((x, y)), 8 if name == "scythe" else 0  # the blades hang low: her face is over them
                    if y + down > 52: continue
                    if (x, y) in on:
                        r, g, b, _ = p; lum = (r * 3 + g * 5 + b * 2) / 10
                        steel = abs(r - b) < 45 and lum > 60
                        gain = 1.0 if lum < 48 else 1.75
                        base = (r * gain + (34 if steel else 26), g * gain + (38 if steel else 20), b * gain + (44 if steel else 4)) if lum >= 48 else (r, g, b)
                        res.putpixel((x, y + down), tuple(min(250, round(v)) for v in base) + (255,))
            out.paste(res, (f * 56, 0))
        out.save(OUT + f"stall-{name}.png")

if __name__ == "__main__":
    makers(); runs(); pennants(); props(); fence(); stalls()
