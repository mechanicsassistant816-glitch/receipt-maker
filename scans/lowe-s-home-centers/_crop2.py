"""Crop + upscale a region from a rotated scan for inspection."""
import sys

from PIL import Image

BASE = r"C:\reciept-maker\reciept\scans\lowe-s-home-centers\_measure\extract"
name = sys.argv[1]
x0, y0, x1, y1 = (int(v) for v in sys.argv[2:6])
scale = float(sys.argv[6]) if len(sys.argv) > 6 else 1.0
out = sys.argv[7] if len(sys.argv) > 7 else "crop.png"

im = Image.open(f"{BASE}\\{name}").convert("L")
crop = im.crop((x0, y0, x1, y1))
if scale != 1.0:
    crop = crop.resize(
        (int(crop.width * scale), int(crop.height * scale)), Image.LANCZOS
    )
crop.save(f"{BASE}\\{out}")
print("wrote", out, crop.size)
