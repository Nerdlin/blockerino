"""The half-timbered hall (assets/camp/keep-3.png): the storey under its balcony was painted in the same pale mossy stone as
the wall of the camp behind it, so the hall seemed to hang in the air with the wall showing through. Paints it in the dark
stone of the rest of the house, in the shadow of the balcony. Safe to run twice: stone that is dark already stays as it is."""
from pathlib import Path
from PIL import Image

FILE = Path(__file__).resolve().parent.parent / "assets/camp/keep-3.png"
LEFT, RIGHT, TOP, FOOT = 5, 56, 63, 86        # the wall under the balcony, and the row of its dark outline
# the stone of the right half of the house, dark to light
STONE = [(17, 21, 24), (30, 37, 40), (44, 54, 56), (58, 70, 71), (76, 89, 88)]


def light(c): return .3 * c[0] + .59 * c[1] + .11 * c[2]


def main():
    im = Image.open(FILE).convert("RGBA")
    px = im.load()
    done = 0
    for y in range(TOP, FOOT):
        for x in range(LEFT, RIGHT):
            r, g, b, a = px[x, y]
            wood = r > g + 12 and r > b + 18
            if a < 128 or wood or max(r, g, b) < 20 or (r, g, b) in STONE:
                continue
            moss = g > r + 14 and g > b + 14
            shade = 1.35 if y < TOP + 5 else .7 if y < TOP + 9 else .15        # the balcony throws its shadow down the wall
            step = max(0, min(4, round(light((r, g, b)) / 44 - shade)))
            if moss and y > FOOT - 10:
                new = ((26, 42, 26), (36, 56, 30), (46, 72, 36))[min(2, step)]              # the grass at the foot stays green, in the shade
            else:
                new = STONE[step]
            px[x, y] = (*new, a)
            done += 1
    im.save(FILE)
    print("hall-porch:", done, "pixels")


if __name__ == "__main__":
    main()
