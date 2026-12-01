"""Tight, high-zoom crops for reading exact text."""
import os

import cv2

BASE = os.path.dirname(os.path.abspath(__file__))
MEAS = os.path.join(BASE, "_measure")
f = cv2.imread(os.path.join(MEAS, "c041-flat.png"), cv2.IMREAD_GRAYSCALE)
H, W = f.shape

def save(name, y0, y1, x0=0, x1=None, width=1100):
    x1 = W if x1 is None else x1
    crop = f[y0:min(y1, H), x0:x1]
    if crop.size == 0:
        return
    out = cv2.resize(crop, (width, int(crop.shape[0] * width / crop.shape[1])), interpolation=cv2.INTER_CUBIC)
    cv2.imwrite(os.path.join(MEAS, name + ".png"), out)

save("r-head", 0, 460)
save("r-sale", 460, 1210)
save("r-items1", 1200, 1750)
save("r-items2", 1750, 2300)
save("r-tax", 2300, 3300)
save("r-card1", 3300, 3800)
save("r-card2", 3780, 4560)
save("r-bot1", 4540, 5300)
save("r-bot2", 5290, 6060)
save("r-bot3", 6050, 6820)
save("r-bot4", 6810, 7580)
save("r-bot5", 7570, 8000)
print("ok")
