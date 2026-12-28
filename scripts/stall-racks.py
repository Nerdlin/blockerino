# The racks of the three stalls hold four tools: the tools of the drawn sheets (two on it, one, none) are lifted off and hung closer together.
# Run once over the sheets of three pictures; the new ones have five: four tools, three, two, one, none.
from PIL import Image
W, H = 56, 54
def lift(a, b, foot):
    """what is on `a` and not on `b`"""
    out = Image.new("RGBA", (W, H))
    for y in range(H):
        for x in range(W):
            p = a.getpixel((x, y))
            if p != b.getpixel((x, y)) and p[3] and y < foot:
                out.putpixel((x, y), p)
    return out
# for each stall: which of its two tools hangs at each of the four places, and how far it is moved
PLACES = {"bow": [(1, -16), (1, -11), (1, -5), (1, 0)], "hammer": [(0, -3), (1, -7), (0, 11), (1, 7)], "scythe": [(0, -3), (0, 3), (0, 9), (1, 0)]}
for name, places in PLACES.items():
    path = f"assets/camp/stall-{name}.png"
    sheet = Image.open(path).convert("RGBA")
    if sheet.width != 3 * W:
        continue
    two, one, none = (sheet.crop((i * W, 0, (i + 1) * W, H)) for i in range(3))
    foot = 48 if name == "bow" else H  # one pixel of the shadow under the bows stays where it is
    first, second = lift(two, one, foot), lift(one, none, foot)
    if name == "scythe":  # there the first one stays the longest
        first, second = second, first
    out = Image.new("RGBA", (5 * W, H))
    for left in range(5):
        frame = none.copy()
        for tool, dx in places[:left]:
            hung = Image.new("RGBA", (W, H))
            hung.paste((first, second)[tool], (dx, 0))
            # what leans on the post stands before the tools
            hung.paste((0, 0, 0, 0), (31, 36, W, H)) if name == "hammer" else None
            frame.alpha_composite(hung)
        out.paste(frame, ((4 - left) * W, 0))
    out.save(path)
