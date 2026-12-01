"""Split receipt rows at local minima between detected line peaks."""
import json
import os

import cv2
import numpy as np
from scipy.signal import find_peaks

BASE = os.path.dirname(os.path.abspath(__file__))
MEAS = os.path.join(BASE, "_measure")
f = cv2.imread(os.path.join(MEAS, "c041-flat.png"), cv2.IMREAD_GRAYSCALE).astype(np.float32)
H, W = f.shape

x_lo, x_hi = int(W * 0.03), int(W * 0.98)
g = f[:, x_lo:x_hi]
ink = (g < 150).astype(np.float32)
prof = ink.sum(axis=1)
prof = cv2.GaussianBlur(prof.reshape(-1, 1), (1, 9), 0).ravel()

peaks, _ = find_peaks(prof, height=prof.max() * 0.12, distance=40)
print("peaks", len(peaks), "max", int(prof.max()))

bounds = [0]
for a, b in zip(peaks[:-1], peaks[1:]):
    seg = prof[a:b]
    bounds.append(a + int(np.argmin(seg)))
bounds.append(len(prof))

lines = []
for a, b in zip(bounds[:-1], bounds[1:]):
    if b - a < 12:
        continue
    band = ink[a:b]
    ci = band.sum(axis=0)
    nz = np.where(ci > 1)[0]
    if len(nz) == 0:
        continue
    rows_on = np.where(band.sum(axis=1) > 1)[0]
    if len(rows_on) == 0:
        continue
    y0 = a + int(rows_on[0])
    y1 = a + int(rows_on[-1])
    if y1 - y0 < 8:
        continue
    lines.append((y0, y1, int(nz[0] + x_lo), int(nz[-1] + x_lo)))

print("lines", len(lines))
out = []
prev = None
for i, (y0, y1, x0, x1) in enumerate(lines):
    c = (y0 + y1) / 2
    pitch = None if prev is None else round(c - prev, 1)
    print(f"{i:02d} y {y0:4d}-{y1:4d} h={y1 - y0 + 1:3d} x {x0:4d}-{x1:4d} pitch {pitch if pitch is not None else '-'}")
    out.append({"i": i, "y0": int(y0), "y1": int(y1), "x0": int(x0), "x1": int(x1), "centre": round(float(c), 1), "pitch": pitch})
    prev = c

json.dump({"full": [W, H], "lines": out}, open(os.path.join(MEAS, "lines-split.json"), "w"), indent=1)
