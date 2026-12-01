"""Measure a receipt scan: paper bbox, text row bands, ink column span.

Usage: python _measure_receipt.py <image> <x0> <y0> <x1> <y1> [thresh]
Coordinates are the search window inside the source image.
"""
import json
import sys

import numpy as np
from PIL import Image

BASE = r"C:\reciept-maker\reciept\scans\lowe-s-home-centers\_measure\extract"
name = sys.argv[1]
x0, y0, x1, y1 = (int(v) for v in sys.argv[2:6])
thresh = int(sys.argv[6]) if len(sys.argv) > 6 else 128

im = Image.open(f"{BASE}\\{name}").convert("L")
a = np.asarray(im.crop((x0, y0, x1, y1)), dtype=np.uint8)

paper = a > 150
colfrac = paper.mean(axis=0)
rowfrac = paper.mean(axis=1)
cx = np.where(colfrac > 0.55)[0]
ry = np.where(rowfrac > 0.55)[0]
px0, px1 = int(cx[0]), int(cx[-1])
py0, py1 = int(ry[0]), int(ry[-1])
print("paper bbox in window", px0, py0, px1, py1, "size", px1 - px0, py1 - py0)

strip = a[py0 : py1 + 1, px0 : px1 + 1]
ink = strip < thresh
rowink = ink.sum(axis=1)

bands = []
run = None
for i, v in enumerate(rowink):
    on = v > 0
    if on and run is None:
        run = i
    elif not on and run is not None:
        bands.append((run, i - 1))
        run = None
if run is not None:
    bands.append((run, len(rowink) - 1))

bands = [b for b in bands if b[1] - b[0] >= 3]
print("ink bands:", len(bands))
prev = None
gaps = []
for i, (a0, a1) in enumerate(bands):
    centre = (a0 + a1) / 2
    pitch = "" if prev is None else f"pitch {centre - prev:.1f}"
    colink = ink[a0 : a1 + 1].sum(axis=0)
    nz = np.where(colink > 0)[0]
    print(
        f"{i:02d} y {a0:4d}-{a1:4d} h={a1 - a0 + 1:3d} x {nz[0]:4d}-{nz[-1]:4d} {pitch}"
    )
    if prev is not None:
        gaps.append(centre - prev)
    prev = centre

if gaps:
    print("median pitch", float(np.median(gaps)))

# ink column extent over whole receipt
colink = ink.sum(axis=0)
nz = np.where(colink > 0)[0]
print("ink x span", int(nz[0]), int(nz[-1]), "width", int(nz[-1] - nz[0] + 1))
json.dump(
    {
        "paper": [px0, py0, px1, py1],
        "bands": bands,
        "ink": [int(nz[0]), int(nz[-1])],
    },
    open(f"{BASE}\\measure-{name}.json", "w"),
    indent=1,
)
