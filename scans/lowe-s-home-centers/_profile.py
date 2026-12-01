"""Report column/row brightness profiles so paper edges can be found by hand."""
import sys

import numpy as np
from PIL import Image

BASE = r"C:\reciept-maker\reciept\scans\lowe-s-home-centers\_measure\extract"
name = sys.argv[1]
x0, y0, x1, y1 = (int(v) for v in sys.argv[2:6])

im = Image.open(f"{BASE}\\{name}").convert("L")
a = np.asarray(im.crop((x0, y0, x1, y1)), dtype=np.float32)
colmean = a.mean(axis=0)
rowmean = a.mean(axis=1)
print("WINDOW", x0, y0, x1, y1, "shape", a.shape)
print("col mean by 10px bucket:")
for i in range(0, a.shape[1], 10):
    print(f"  x={x0 + i:5d} {colmean[i:i + 10].mean():6.1f}")
