"""Locate the receipt strip inside a scan by ink density, then crop full-res."""
import sys

import numpy as np
from PIL import Image

BASE = r"C:\reciept-maker\reciept\scans\lowe-s-home-centers\_measure\extract"
name = sys.argv[1]
x0, y0, x1, y1 = (int(v) for v in sys.argv[2:6])

im = Image.open(f"{BASE}\\{name}").convert("L")
a = np.asarray(im.crop((x0, y0, x1, y1)), dtype=np.float32)
# receipt paper is brighter than the background; ink is dark
col = (a > 140).mean(axis=0)  # fraction of paper-ish pixels per column
row = (a > 140).mean(axis=1)

def edges(profile, thresh=0.55):
    idx = np.where(profile > thresh)[0]
    return (int(idx[0]), int(idx[-1])) if len(idx) else (0, 0)

cx0, cx1 = edges(col)
ry0, ry1 = edges(row)
print("col edges", cx0, cx1, "row edges", ry0, ry1)
print(
    "abs receipt bbox",
    x0 + cx0,
    y0 + ry0,
    x0 + cx1,
    y0 + ry1,
    "size",
    cx1 - cx0,
    ry1 - ry0,
)
