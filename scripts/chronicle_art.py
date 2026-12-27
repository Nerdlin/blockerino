"""The pictures of the chronicle, cut out of the sheets of the game and enlarged four times pixel by pixel.
A phone smooths a small picture when it draws it large; what is large already stays sharp. Run it after grid_art.py.
    python scripts/chronicle_art.py -> assets/camp/chronicle.png, constants/ChronicleArt.ts"""
import re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
UP = 4
# name: sheet, box in its first frame (x, y, w, h); without a box the whole first frame
CUTS = {
    "raider": ("greed-walk", (6, 8, 18, 24)), "mask": ("mask-walk", (6, 7, 19, 25)), "flyer": ("flyer", (7, 6, 31, 41)), "brute": ("brute", (9, 17, 46, 47)), "hunter": ("hunter", (8, 26, 49, 38)),
    "colossus": ("colossus-stand", (15, 21, 98, 105)),
    "fire": ("rune-shard", (1, 2, 16, 22), 0), "ice": ("rune-shard", (1, 2, 16, 22), 1), "bolt": ("rune-shard", (1, 2, 16, 22), 2), "gold": ("rune-shard", (1, 2, 16, 22), 3),
    "watch": ("hermit-watch", (8, 7, 15, 25)), "guard": ("hermit-guard", (9, 4, 14, 28)), "baker": ("hermit-baker", (11, 8, 10, 24)), "groom": ("hermit-groom", (10, 7, 12, 25)),
    "altar": ("altar", None), "crypt": ("crypt", None), "monolith": ("monolith", None), "healer": ("healer-tent", None), "dock": ("dock", (7, 32, 114, 87)),
}
tables = (ROOT / "constants/GridFolk.ts").read_text("utf8") + (ROOT / "constants/GridArt.ts").read_text("utf8")

def sheet(name):
    m = re.search(rf'"?{re.escape(name)}"?: \{{ src: require\("\.\./(assets/[^"]+)"\)([^}}]*)\}}', tables)
    size = {k: int(v) for k, v in re.findall(r"(w|h): (\d+)", m.group(2))}
    return Image.open(ROOT / m.group(1)).convert("RGBA"), size["w"], size["h"]

pieces = {}
for name, (src, box, *frame) in CUTS.items():
    image, w, h = sheet(src)
    x, y, bw, bh = box or (0, 0, w, h)
    left = (frame[0] if frame else 0) * w + x
    pieces[name] = image.crop((left, y, left + bw, y + bh))
# rows of pieces, the tall ones first, a clear pixel between them
WIDE, at, x, y, row = 256, {}, 0, 0, 0
for name, piece in sorted(pieces.items(), key=lambda it: -it[1].height):
    if x + piece.width > WIDE:
        x, y, row = 0, y + row + 1, 0
    at[name], x, row = (x, y, *piece.size), x + piece.width + 1, max(row, piece.height)
atlas = Image.new("RGBA", (WIDE, y + row))
for name, piece in pieces.items():
    atlas.paste(piece, at[name][:2])
atlas.resize((atlas.width * UP, atlas.height * UP), Image.NEAREST).save(ROOT / "assets/camp/chronicle.png", optimize=True)
lines = "".join(f"\t{name}: [{', '.join(map(str, at[name]))}],\n" for name in CUTS)
(ROOT / "constants/ChronicleArt.ts").write_text(
    "// Written by scripts/chronicle_art.py: the pictures of the chronicle on one sheet, and where each of them is, in pixels of the game.\n"
    f'export const CHRONICLE_SHEET = {{ src: require("../assets/camp/chronicle.png"), w: {atlas.width}, h: {atlas.height} }};\n'
    f"export const CHRONICLE_CUTS = {{\n{lines}}} as const;\n", "utf8", newline="\n")
print(atlas.size, (ROOT / "assets/camp/chronicle.png").stat().st_size)
