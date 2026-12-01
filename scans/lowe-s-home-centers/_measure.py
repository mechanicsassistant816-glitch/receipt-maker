"""Measure line bands + ink extents with a locally-normalised ink mask."""
import json
import os

import cv2
import numpy as np

BASE = os.path.dirname(__file__)
img = cv2.imread(os.path.join(BASE, "scan.png"), cv2.IMREAD_GRAYSCALE)
h, w = img.shape
print("scan", w, "x", h)

# Flatten the lighting gradient so the paper is uniform white.
bg = cv2.medianBlur(img, 51)
flat = cv2.divide(img, bg, scale=255)
flat = cv2.normalize(flat, None, 0, 255, cv2.NORM_MINMAX)
cv2.imwrite(os.path.join(BASE, "_measure", "flat.png"), flat)

ink = (flat < 150).astype(np.uint8)
# Ignore a 2px rim where the crop edge bleeds.
ink[:2, :] = 0
ink[-2:, :] = 0
ink[:, :2] = 0
ink[:, -2:] = 0

rowink = ink.sum(axis=1)
bands = []
run = None
for i, v in enumerate(rowink):
    on = v > 2
    if on and run is None:
        run = i
    elif not on and run is not None:
        bands.append((run, i - 1))
        run = None
if run is not None:
    bands.append((run, h - 1))

rows = []
prev = None
for i, (b0, b1) in enumerate(bands):
    colink = ink[b0 : b1 + 1].sum(axis=0)
    nz = np.where(colink > 0)[0]
    centre = (b0 + b1) / 2
    pitch = round(float(centre - prev), 1) if prev is not None else None
    print(
        f"{i:02d} y {b0:3d}-{b1:3d} h={b1 - b0 + 1:2d} x {nz[0]:3d}-{nz[-1]:3d} pitch {pitch}"
    )
    rows.append(
        {"i": i, "y0": int(b0), "y1": int(b1), "x0": int(nz[0]), "x1": int(nz[-1]), "pitch": pitch}
    )
    prev = centre

colink = ink.sum(axis=0)
nz = np.where(colink > 0)[0]
print("global ink x", int(nz[0]), int(nz[-1]))
json.dump(rows, open(os.path.join(BASE, "_lines576.json"), "w"), indent=1)
