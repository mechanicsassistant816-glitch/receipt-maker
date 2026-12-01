"""Measure the 576-wide working scan: paper bbox, ink bands, per-band x span."""
import json
import os

import numpy as np
from PIL import Image

BASE = os.path.dirname(__file__)
im = Image.open(os.path.join(BASE, "scan.png")).convert("L")
a = np.asarray(im, dtype=np.uint8)
H, W = a.shape
print("size", W, H)

paper = a > 120
colfrac = paper.mean(axis=0)
rowfrac = paper.mean(axis=1)
cx = np.where(colfrac > 0.5)[0]
ry = np.where(rowfrac > 0.5)[0]
px0, px1 = int(cx[0]), int(cx[-1])
py0, py1 = int(ry[0]), int(ry[-1])
print("paper", px0, py0, px1, py1, "wh", px1 - px0 + 1, py1 - py0 + 1)

ink = a < 110
rowink = ink.sum(axis=1)
bands = []
run = None
for i, v in enumerate(rowink):
    on = v >= 2
    if on and run is None:
        run = i
    elif not on and run is not None:
        bands.append((run, i - 1))
        run = None
if run is not None:
    bands.append((run, len(rowink) - 1))
bands = [b for b in bands if b[1] - b[0] >= 2]
print("bands", len(bands))
out = []
prev = None
for i, (b0, b1) in enumerate(bands):
    colink = ink[b0 : b1 + 1].sum(axis=0)
    nz = np.where(colink > 0)[0]
    c = (b0 + b1) / 2
    pitch = None if prev is None else round(c - prev, 1)
    print(
        f"{i:02d} y {b0:4d}-{b1:4d} h={b1 - b0 + 1:3d} x {nz[0]:4d}-{nz[-1]:4d} pitch {pitch if pitch is not None else '-'}"
    )
    out.append(
        {
            "i": i,
            "y0": b0,
            "y1": b1,
            "h": b1 - b0 + 1,
            "x0": int(nz[0]),
            "x1": int(nz[-1]),
            "pitch": pitch,
        }
    )
    prev = c

json.dump(
    {"size": [W, H], "paper": [px0, py0, px1, py1], "bands": out},
    open(os.path.join(BASE, "_bands.json"), "w"),
    indent=1,
)
print("ink x span", int(np.where(ink.sum(axis=0) > 0)[0][0]), int(np.where(ink.sum(axis=0) > 0)[0][-1]))
