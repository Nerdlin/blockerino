# The legends of the camp hero (hero_legend_<name> in constants/CampPeople.ts) from the monarch on his horse (assets/kingdom/monarch-walk.png),
# recoloured: silver is the art as drawn, the others take a palette. Frames stay a strip of eight.
import os, re
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
src = open(os.path.join(HERE, "bake-camp-buildings.py"), encoding="utf-8").read().split("for building in SIZES:")[0]
ns = {"__file__": os.path.join(HERE, "bake-camp-buildings.py")}
exec(compile(src, "buildings", "exec"), ns)
tint = ns["tint"]

LEGENDS = {"silver": None, "fire": (14, 1.3, 1.05, 0.35), "frost": (200, 1.0, 1.15, 0.35), "toxic": (100, 1.25, 0.95, 0.32), "void": (275, 1.1, 0.8, 0.3), "sun": (48, 1.35, 1.2, 0.36)}
src_img = Image.open(os.path.join(ROOT, "assets", "kingdom", "monarch-walk.png")).convert("RGBA")
run_img = Image.open(os.path.join(ROOT, "assets", "kingdom", "monarch-run.png")).convert("RGBA")  # ten frames of the gallop
for name, params in LEGENDS.items():
    for img0, suffix in ((src_img, ""), (run_img, "_run")):
        img = img0 if params is None else tint(img0, *params)
        img.save(os.path.join(ROOT, "assets", "camp", f"people-hero_legend_{name}{suffix}.png"))
# the sheets are now 76 px frames at 11 px to a scene cell
p = os.path.join(ROOT, "constants", "CampPeople.ts")
text = open(p, encoding="utf-8").read()
text = re.sub(r'(hero_legend_\w+: \{ src: require\("[^"]+"\), frames: 8, )w: 92, h: 92, ppc: 12', r"\1w: 76, h: 76, ppc: 11", text)
open(p, "w", encoding="utf-8").write(text)
print("legends", len(LEGENDS), src_img.size)
