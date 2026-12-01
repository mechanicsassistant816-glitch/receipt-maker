"""Find deskew angle by maximising row-projection variance on the paper crop."""
import os

import cv2
import numpy as np

BASE = os.path.dirname(__file__)
SRC = os.path.join(BASE, "_measure", "extract", "scan-041.png")
img = cv2.imread(SRC)
g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

# Paper-only crop, generously padded
paper = g[28:2380, 250:1770]
bg = cv2.medianBlur(paper, 61)
flat = cv2.divide(paper, bg, scale=255)
ink = (flat < 150).astype(np.float32)

h, w = ink.shape
scores = []
for ang in np.arange(-6, 6.01, 0.1):
    M = cv2.getRotationMatrix2D((w / 2, h / 2), ang, 1.0)
    rot = cv2.warpAffine(ink, M, (w, h), flags=cv2.INTER_LINEAR)
    prof = rot.sum(axis=1)
    scores.append((float(ang), float(np.var(prof))))
scores.sort(key=lambda s: -s[1])
for ang, sc in scores[:8]:
    print(f"angle {ang:+.1f}  var {sc:,.0f}")
