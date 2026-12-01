"""Per-line band extents with a proper peak walker, plus char-pitch estimate."""
import json
import os

import cv2
import numpy as np
from scipy.signal import find_peaks

BASE = os.path.dirname(os.path.abspath(__file__))
MEAS = os.path.join(BASE, "_measure")
f = cv2.imread(os.path.join(MEAS, "c041-flat.png"), cv2.IMREAD_GRAYSCALE).astype(np.float32)
H, W = f.shape

# Trim the paper-edge halo: crop 2% each side before profiling.
x_lo, x_hi = int(W * 0.04), int(W * 0.97)
y_lo, y_hi = int(H * 0.005), int(H * 0.995)
g = f[y_lo:y_hi, x_lo:x_hi]
gh, gw = g.shape

ink = (g < 165).astype(np.float32)
prof = cv2.GaussianBlur(ink.sum(axis=1).reshape(-1, 1), (1, 7), 0).ravel()
prof /= max(1.0, prof.max())

peaks, _ = find_peaks(prof, height=0.06, distance=30, prominence=0.03)
print("peaks", len(peaks))

lines = []
for p in peaks:
    lo = p
    while lo > 0 and prof[lo - 1] > 0.02:
        lo -= 1
    hi = p
    while hi < len(prof) - 1 and prof[hi + 1] > 0.02:
        hi += 1
    if hi - lo < 8:
        continue
    band = ink[lo : hi + 1]
    ci = band.sum(axis=0)
    nz = np.where(ci > 0.9)[0]
    if len(nz) == 0:
        continue
    lines.append((lo + y_lo, hi + y_lo, int(nz[0] + x_lo), int(nz[-1] + x_lo)))

print("lines", len(lines))
prev = None
out = []
for i, (y0, y1, x0, x1) in enumerate(lines):
    c = (y0 + y1) / 2
    pitch = None if prev is None else round(c - prev, 1)
    print(f"{i:02d} y {y0:4d}-{y1:4d} h={y1 - y0 + 1:3d} x {x0:4d}-{x1:4d} pitch {pitch if pitch is not None else '-'}")
    out.append({"i": i, "y0": y0, "y1": y1, "x0": x0, "x1": x1, "centre": round(c, 1), "pitch": pitch})
    prev = c

json.dump(
    {"crop": [x_lo, y_lo, x_hi, y_hi], "full": [W, H], "lines": out},
    open(os.path.join(MEAS, "lines-hires.json"), "w"),
    indent=1,
)
