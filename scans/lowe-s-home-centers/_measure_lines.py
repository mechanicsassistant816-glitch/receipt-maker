"""Line detection by peak finding on the row ink profile of the flattened scan."""
import json
import os

import cv2
import numpy as np
from scipy.signal import find_peaks

BASE = os.path.dirname(os.path.abspath(__file__))
MEAS = os.path.join(BASE, "_measure")
f = cv2.imread(os.path.join(MEAS, "flat576.png"), cv2.IMREAD_GRAYSCALE).astype(np.float32)
h, w = f.shape

ink = (f < 170).astype(np.float32)
prof = cv2.GaussianBlur(ink.sum(axis=1).reshape(-1, 1), (1, 9), 0).ravel()
prof = prof / prof.max()
print("profile max", prof.max())

peaks, props = find_peaks(prof, height=0.10, distance=18, prominence=0.04)
print("peaks", len(peaks))

rows = []
prev = None
for i, p in enumerate(peaks):
    # extend to the band extent around the peak
    lo = p
    while lo > 0 and prof[lo - 1] > 0.03:
        lo -= 1
    hi = p
    while hi < len(prof) - 1 and prof[hi + 1] > 0.03:
        hi += 1
    band = ink[lo : hi + 1]
    ci = band.sum(axis=0)
    nz = np.where(ci > 0.5)[0]
    pitch = None if prev is None else round(p - prev, 1)
    pl = "-" if pitch is None else pitch
    print(f"{i:02d} y {lo:4d}-{hi:4d} h={hi - lo + 1:3d} x{nz[0]:4d}-{nz[-1]:4d} pitch {pl}")
    rows.append(
        {
            "i": i,
            "y0": int(lo),
            "y1": int(hi),
            "h": int(hi - lo + 1),
            "x0": int(nz[0]),
            "x1": int(nz[-1]),
            "centre": int(p),
            "pitch": pitch,
        }
    )
    prev = p

json.dump({"size": [w, h], "rows": rows}, open(os.path.join(MEAS, "rows-peaks.json"), "w"), indent=1)
