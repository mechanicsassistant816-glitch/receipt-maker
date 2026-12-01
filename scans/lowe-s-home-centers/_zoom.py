"""Zoom crops of key regions on the flattened hi-res Lowe's receipt."""
import os

import cv2

BASE = os.path.dirname(os.path.abspath(__file__))
MEAS = os.path.join(BASE, "_measure")
f = cv2.imread(os.path.join(MEAS, "c041-flat.png"), cv2.IMREAD_GRAYSCALE)
H, W = f.shape
print(W, H)

regions = {
    "z-top": (0, 0, W, 900),
    "z-sale": (0, 780, W, 1250),
    "z-meta": (0, 1150, W, 1650),
    "z-items": (0, 1600, W, 2600),
    "z-tax": (0, 2550, W, 3100),
    "z-card": (0, 3050, W, 3900),
    "z-foot1": (0, 3850, W, 4900),
    "z-foot2": (0, 4850, W, 5900),
    "z-foot3": (0, 5850, W, 6900),
    "z-foot4": (0, 6850, W, 8000),
}
for name, (x0, y0, x1, y1) in regions.items():
    y1 = min(y1, H)
    crop = f[y0:y1, x0:x1]
    scale = 900 / crop.shape[1]
    out = cv2.resize(crop, (900, int(crop.shape[0] * scale)), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(MEAS, name + ".png"), out)
    print(name, out.shape)
