"""Fits the AI-made dusk backdrop (assets/source/camp-backdrop-ai.png, 1280 x 720) to the camp scene grid and writes
assets/images/camp-night.png (384 x 204 = 64 x 34 cells at six pixels a cell, chunky 2 x 2 pixels).
The three bands (sky, stone bank, water) are resampled separately so the ground line lands on row 144 and the water starts on 162."""
from PIL import Image

SRC_GROUND, SRC_BANK_END = 398, 486
W, H, GROUND, WATER = 384, 204, 144, 162
src = Image.open("assets/source/camp-backdrop-ai.png").convert("RGB")
out = Image.new("RGB", (W, H))
sky = src.crop((0, 0, 1280, SRC_GROUND)).resize((W, GROUND), Image.LANCZOS)
bank = src.crop((0, SRC_GROUND, 1280, SRC_BANK_END)).resize((W, WATER - GROUND), Image.LANCZOS)
water_rows = round((H - WATER) / 0.3)
water = src.crop((0, SRC_BANK_END, 1280, SRC_BANK_END + water_rows)).resize((W, H - WATER), Image.LANCZOS)
out.paste(sky, (0, 0)); out.paste(bank, (0, GROUND)); out.paste(water, (0, WATER))
chunky = out.resize((W // 2, H // 2), Image.BOX).resize((W, H), Image.NEAREST)
chunky.save("assets/images/camp-night.png", optimize=True)

# ---- the sky layer: the clouds of the backdrop as a seamless strip the scene scrolls sideways over it --------------------------
import numpy as np
SKY_H, FADE, XF = 112, 28, 64
base = np.asarray(chunky.convert("RGB")).astype(float)[:SKY_H]
tile_w = W - XF
tile = base[:, :tile_w].copy()
for x in range(XF):  # cross-fade the end of the picture into its start so the loop has no seam
    t = x / XF
    tile[:, x] = t * base[:, x] + (1 - t) * base[:, x + tile_w]
alpha = np.full((SKY_H, tile_w), 255.0)
for y in range(SKY_H - FADE, SKY_H):
    alpha[y] = 255.0 * (SKY_H - 1 - y) / FADE
rgba = np.dstack([tile, alpha]).astype("uint8")
Image.fromarray(rgba, "RGBA").save("assets/images/camp-sky.png", optimize=True)
print("sky tile", tile_w, SKY_H)
