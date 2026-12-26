# The builders' scaffold of the Siege, one pixel of art to one pixel of the grid (an eighth of a cell). A column of it is two
# cells wide and stands on the ground: a lattice of light timber from top to bottom, and the same column with its boards nailed on.
# components/camp/Raise.tsx cuts both to the height it needs from below. The second half measures the outline of every building,
# so that the scaffold follows it: run it again after a building is redrawn.   python scripts/raise-art.py
import json, re
from PIL import Image
OUT, TS = "assets/kingdom/raise.png", "constants/RaiseArt.ts"
TONES = dict(d="#33211a", o="#553828", s="#66483a", m="#7b5b42", l="#977454", h="#b59366", r="#ac9878")
tone = {k: tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) + (255,) for k, v in TONES.items()}

LATTICE = ["""
hllllhlllllllhll
lloodooooooodooo
lo............mo
lor..........mo.
lo..........mo..
lo.........mo...
lo........lo....
ro.......mo.....
lor.....mo......
ls.....mo.......
lo....lo........
lo...mo.........
lo..mo..........
lorho...........
lomo............
lso.............""", """
hllllllhllllllll
llooooodooooooho
lomo............
lo.mo..........r
lo..mo..........
lo...lo.........
ro....mo........
lo.....mo.......
lor.....mo......
ls.......lo.....
lo........mo....
lo.........mo...
lo..........mo.r
lo...........lro
lo............mo
lso............m""", """
hlllhllllllhllll
lloodoooooodoooo
lo.....lo.......
lo.....lo.....mo
lor....lo....mo.
lo.....lo...mo..
lo.....ls..mo...
ro.....lo.mo....
lo.....rhro.....
ls....mrro......
lo...molo.......
lor.mo.lo.......
lo.mo..lo.......
lomo...ro.......
loo....ls.......
lso....lo.......""", """
hllllllllhllllll
llooodoooodooooo
lo..............
lo.hlllllhlllh..
lor.osmmmsmmmso.
lo..dooodooooo..
lomo............
ro.mo...........
lo..mo..........
ls...lo.........
lo....mo........
lor....mo.......
lo......mo......
lo.......lo.....
lo........mo....
lso........mo..."""]
BOARDS = ["""
hllllhlllllllhll
llddddddddddoddd
lohlllmllllhllml
losmmmmmmsmmmmmm
lommmsmmmmmmmsmm
loooooooodoooooo
lollmlllmdllmlll
lommmmmsmdmmmmmm
lomsmmmmmdmmmsmm
looodooooooooooo
lolllllmlllllmhd
lommsmmmmmmmsmmd
lommmmmmsmmmmmmo
loooooooooooodoo
lolmllllmllllmll
losmmmmsmmmmmmms""", """
hllllllhllllllll
lldddoddddddddod
lollmllllmdlllhl
lommmmmsmmdmmmmm
lomsmmmmmmdmmsmm
loooodoooooooooo
lohllllmllllmlll
lommmmmmmmsmmmmm
losmmsmmmmmmmmso
loooooooooodoooo
lolmdlllmlllllml
lommdmmmmmmsmmmm
lommdmsmmmmmmmmm
looooooodooooooo
lollllmlllhlmlll
lommsmmmmmmmmmsm""", """
hlllhllllllhllll
llddddddodddddoo
lollllmllllllmdl
lomsmmmmmmsmmmdm
lommmmmsmmmmmmdm
looooodooooooooo
lolmllllhllmllll
lommmmsmmmmmmmms
lommsmmmmmsmmmmm
loooooooooooodoo
lodllmllllllmlll
lodmmmmmsmmmmmsm
losmmsmmmmmmmmmm
loooodoooooooooo
lolllllmlllmlllh
lommmmmmmsmmmmmm"""]
POST = "hlllrllllsllrllo"      # the last pole of a storey: its light side, its dark side is one tone lower
CAPS = ["""
rl..............
hl..............
lo..............
lo............hl
ro..hllllhlllllo
lohlloooodoooo..
lloo............
lo..............""", """
................
rl..............
lo..............
lo..............
lo......hlllllhl
ro......soooodo.
lo..............
lo.............."""]
SIDE, CAP = 16, 8
STOREYS = 12
ORDER = [[0, 2, 1, 3, 0, 1, 2, 0, 3, 1, 0, 2], [1, 0, 3, 2, 1, 0, 1, 3, 0, 2, 1, 0]]
NAILED = [[0, 1, 2, 0, 2, 1, 0, 1, 2, 1, 0, 2], [2, 0, 1, 1, 0, 2, 1, 2, 0, 0, 2, 1]]

def rows(p, x, y, text):
    for j, row in enumerate(text.strip("\n").split("\n")):
        assert len(row) == 16, (len(row), row)
        for i, c in enumerate(row):
            if c != ".": p[x + i, y + j] = tone[c]

def sheet():
    """four columns with an empty pixel or two between them, the last pole; under them the caps"""
    gap, foot = SIDE + 2, STOREYS * SIDE
    im = Image.new("RGBA", (gap * 4 + 2, foot + 2 + CAP)); p = im.load()
    for v in (0, 1):
        for s in range(STOREYS):
            rows(p, v * gap, s * SIDE, LATTICE[ORDER[v][s]])
            rows(p, (2 + v) * gap, s * SIDE, BOARDS[NAILED[v][s]])
        rows(p, v * gap, foot + 2, CAPS[v])
    low = dict(h="m", l="o", r="s", o="d", s="o"); post = gap * 4
    for y in range(foot):
        c = POST[y % SIDE]; p[post, y] = tone[c]; p[post + 1, y] = tone[low[c]]
    for y in range(1, CAP): p[post, foot + 2 + y] = tone["r" if y in (1, 5) else "l"]; p[post + 1, foot + 2 + y] = tone["o"]
    return im

SLICES = 16
def outline(im):
    """how high the building stands in each sixteenth of its width, 0..1; a flag pole does not count"""
    a = im.convert("RGBA").getchannel("A"); w, h = a.size; px = a.load(); out = []
    for s in range(SLICES):
        x0, x1 = s * w // SLICES, max(s * w // SLICES + 1, (s + 1) * w // SLICES)
        least = max(1, min(3, (x1 - x0) // 2))
        top = next((y for y in range(h) if sum(px[x, y] > 90 for x in range(x0, x1)) >= least), h)
        out.append(round((h - top) / h, 2))
    return out

if __name__ == "__main__":
    sheet().save(OUT, optimize=True)
    shapes = {}
    for n in range(1, 7): shapes["keep-%d" % n] = outline(Image.open("assets/camp/keep-%d.png" % n))
    for d in ("mill", "forge", "range"):
        for n in (1, 2, 3): shapes["%s-%d" % (d, n)] = outline(Image.open("assets/camp/%s-%d.png" % (d, n)))
    spots = open("constants/SpotArt.ts", encoding="utf8").read(); art = Image.open("assets/camp/spots.png")
    for name in ("house", "farmhouse", "waterwheel"):
        x, y, w, h = map(int, re.search(r"\t%s: \[(\d+), (\d+), (\d+), (\d+)" % name, spots).groups())
        shapes[name] = outline(art.crop((x, y, x + w, y + h)))
    lines = "\n".join('\t"%s": %s,' % (k, json.dumps(v)) for k, v in shapes.items())
    open(TS, "w", newline="\n", encoding="utf8").write("// Made by scripts/raise-art.py: do not edit by hand.\n\n"
        "/** assets/kingdom/raise.png: two columns of lattice, the same two boarded up, the last pole; under them what stands out above the top. */\n"
        "export const RAISE_SHEET = [%d, %d] as const, STOREYS = %d;\n/** One storey of a column is square, the piece over the top is lower; `RAISE_GAP` leads from one column of the sheet to the next. */\nexport const RAISE_SIDE = %d, RAISE_CAP = %d, RAISE_GAP = %d;\n"
        "/** How high each building stands in every sixteenth of its width, as a share of its height. */\nexport const OUTLINES = {\n%s\n} as const satisfies Record<string, readonly number[]>;\nexport type Outline = keyof typeof OUTLINES;\n" % (*sheet().size, STOREYS, SIDE, CAP, SIDE + 2, lines))
    print(shapes)
