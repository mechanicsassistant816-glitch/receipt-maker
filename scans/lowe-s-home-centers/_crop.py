"""Crop strips from a rendered page for close inspection."""
import sys

from PIL import Image

BASE = r"C:\reciept-maker\reciept\scans\lowe-s-home-centers\_measure"
page = sys.argv[1]
x0, y0, x1, y1 = (int(v) for v in sys.argv[2:6])
out = sys.argv[6]

im = Image.open(f"{BASE}\\{page}")
print("page size", im.size)
crop = im.crop((x0, y0, x1, y1))
crop.save(f"{BASE}\\{out}")
print("wrote", out, crop.size)
