"""Band detection using per-row background subtraction on the flattened 576 copy."""
import json
import os

import cv2
import numpy as np

BASE = os.path.dirname(os.path.abspath(__file__))
MEAS = os.path.join(BASE, "_measure")
f = cv2.imread(os.path.join(MEAS, "flat576.png"), cv2.IMREAD_GRAYSCALE).astype(np.float32)
h, w = f.shape

# local ink = darker than the row's own paper level
bg = np.median(f, axis=1)[:, None]
ink = f < (bg - 20)

rows = ink.sum(axis=1)
bands = []
run = None
for i, v in enumerate(rows):
    on = v >= 5
    if on and run is None:
        run = i
    elif not on and run is not None:
        bands.append((run, i - 1))
        run = None
if run is not None:
    bands.append((run, len(rows) - 1))
bands = [b for b in bands if b[1] - b[0] >= 5]
print("bands", len(bands))

prev = None
out = []
for i, (b0, b1) in enumerate(bands):
    ci = ink[b0 : b1 + 1].sum(axis=0)
    nz = np.where(ci > 0)[0]
    c = (b0 + b1) / 2
    pitch = None if prev is None else round(c - prev, 1)
    p = "-" if pitch is None else pitch
    print(f"{i:02d} y {b0:4d}-{b1:4d} h={b1 - b0 + 1:3d} x{nz[0]:4d}-{nz[-1]:4d} pitch {p}")
    out.append({"i": i, "y0": int(b0), "y1": int(b1), "x0": int(nz[0]), "x1": int(nz[-1]), "centre": round(c, 1), "pitch": pitch})
    prev = c

json.dump({"size": [w, h], "bands": out}, open(os.path.join(MEAS, "bands-local.json"), "w"), indent=1)
