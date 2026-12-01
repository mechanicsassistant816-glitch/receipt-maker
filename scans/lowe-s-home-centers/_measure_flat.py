"""Measure the Lowe's receipt at working scale with illumination flattening.

Emits band table (y0/y1/x0/x1/pitch) plus per-line ink profile used to
derive column count and baselines for TEMPLATE-SPEC.json.
"""
import json
import os

import cv2
import numpy as np

BASE = os.path.dirname(os.path.abspath(__file__))
MEAS = os.path.join(BASE, "_measure")

path = os.path.join(MEAS, "c041-flat.png")
src = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
if src is None:
    from PIL import Image
    import numpy as np

    src = np.array(Image.open(path).convert("L"))
H, W = src.shape
print("hi-res flat", W, H)

# Downscale to the 576-px working width used by the other templates.
TARGET_W = 576
out_h = round(H * TARGET_W / W)
scan = cv2.resize(src, (TARGET_W, out_h), interpolation=cv2.INTER_AREA)
cv2.imwrite(os.path.join(MEAS, "flat576.png"), scan)
print("flat576", scan.shape)

ink = scan < 150
rows = ink.sum(axis=1)

bands = []
run = None
for i, v in enumerate(rows):
    on = v >= 3
    if on and run is None:
        run = i
    elif not on and run is not None:
        bands.append((run, i - 1))
        run = None
if run is not None:
    bands.append((run, len(rows) - 1))

# merge bands separated by < 4 px (thermal glyph gaps)
merged = []
for b in bands:
    if merged and b[0] - merged[-1][1] <= 4:
        merged[-1] = (merged[-1][0], b[1])
    else:
        merged.append(list(b) if False else (b[0], b[1]))
bands = [b for b in merged if b[1] - b[0] >= 4]
print("bands", len(bands))

rows_out = []
prev_c = None
for i, (b0, b1) in enumerate(bands):
    ci = ink[b0 : b1 + 1].sum(axis=0)
    nz = np.where(ci > 0)[0]
    c = (b0 + b1) / 2
    pitch = None if prev_c is None else round(c - prev_c, 1)
    print(
        f"{i:02d} y {b0:4d}-{b1:4d} h={b1 - b0 + 1:3d} x {nz[0]:4d}-{nz[-1]:4d} pitch {pitch if pitch is not None else '-'}"
    )
    rows_out.append(
        {
            "i": i,
            "y0": int(b0),
            "y1": int(b1),
            "h": int(b1 - b0 + 1),
            "x0": int(nz[0]),
            "x1": int(nz[-1]),
            "centre": round(c, 1),
            "pitch": pitch,
        }
    )
    prev_c = c

colink = ink.sum(axis=0)
nz = np.where(colink > 0)[0]
print("ink span", int(nz[0]), int(nz[-1]))

# Estimate line pitch from the item block: median of small pitches
small = [r["pitch"] for r in rows_out if r["pitch"] and r["pitch"] < 40]
print("median small pitch", float(np.median(small)) if small else None)
# Estimate cap height from frequent band heights
hs = [r["h"] for r in rows_out if 8 <= r["h"] <= 30]
print("median glyph band h", float(np.median(hs)) if hs else None)

json.dump(
    {"size": [TARGET_W, out_h], "bands": rows_out, "ink": [int(nz[0]), int(nz[-1])]},
    open(os.path.join(MEAS, "flat576-bands.json"), "w"),
    indent=1,
)
