"""Draw a labelled coordinate grid over a page scan to read bounds visually."""
import sys

from PIL import Image, ImageDraw

BASE = r"C:\reciept-maker\reciept\scans\lowe-s-home-centers\_measure"
name = sys.argv[1]
step = int(sys.argv[2]) if len(sys.argv) > 2 else 100
out = sys.argv[3] if len(sys.argv) > 3 else "grid.png"

im = Image.open(f"{BASE}\\extract\\{name}").convert("RGB")
d = ImageDraw.Draw(im)
w, h = im.size
for x in range(0, w, step):
    d.line([(x, 0), (x, h)], fill=(255, 0, 0), width=2)
    d.text((x + 4, 4), str(x), fill=(255, 0, 0))
for y in range(0, h, step):
    d.line([(0, y), (w, y)], fill=(0, 120, 255), width=2)
    d.text((4, y + 2), str(y), fill=(0, 120, 255))
im.thumbnail((1400, 1600))
im.save(f"{BASE}\\{out}")
print("wrote", out, im.size, "orig", w, h)
