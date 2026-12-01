"""Ingest the Lowe's receipt scan: crop paper, deskew -0.9 deg, emit working copy."""
import json
import os

import cv2
import numpy as np

BASE = os.path.dirname(__file__)
SRC = os.path.join(BASE, "_measure", "extract", "scan-041.png")

img = cv2.imread(SRC)
X0, Y0, X1, Y1 = 250, 28, 1770, 2380
paper = img[Y0:Y1, X0:X1]
h, w = paper.shape[:2]

ANGLE = -0.9
M = cv2.getRotationMatrix2D((w / 2, h / 2), ANGLE, 1.0)
rot = cv2.warpAffine(
    paper, M, (w, h), flags=cv2.INTER_CUBIC, borderValue=(205, 205, 205)
)

# tighten to paper again after rotation
g = cv2.cvtColor(rot, cv2.COLOR_BGR2GRAY).astype(np.float32)
mask = ((g > 55) & (g < 240)).astype(np.uint8) * 255
mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((41, 41), np.uint8))
cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
px, py, pw, ph = cv2.boundingRect(max(cnts, key=cv2.contourArea))
crop = rot[py : py + ph, px : px + pw]
print("paper", crop.shape)

cv2.imwrite(os.path.join(BASE, "original.png"), crop)
target_w = 576
out_h = round(crop.shape[0] * target_w / crop.shape[1])
scan = cv2.resize(crop, (target_w, out_h), interpolation=cv2.INTER_AREA)
cv2.imwrite(os.path.join(BASE, "scan.png"), scan)
print("scan", scan.shape)

json.dump(
    {
        "source": "scan-041.png = page 41 of PSC_2-58_-_Invoices_Part_2.pdf"
        " (Kentucky PSC public filing)",
        "paperBBoxInSource": [X0, Y0, X1, Y1],
        "deskewDeg": ANGLE,
        "workingSize": [target_w, out_h],
    },
    open(os.path.join(BASE, "_ingest-meta.json"), "w"),
    indent=1,
)
