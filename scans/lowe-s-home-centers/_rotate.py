"""Rotate an extracted scan and dump a small preview to find receipt bounds."""
import sys

from PIL import Image

BASE = r"C:\reciept-maker\reciept\scans\lowe-s-home-centers\_measure\extract"
name = sys.argv[1]
rot = int(sys.argv[2])
im = Image.open(f"{BASE}\\{name}").convert("L")
im = im.rotate(rot, expand=True)
out = f"{BASE}\\rot-{rot}-{name}"
im.save(out)
print("wrote", out, im.size)
