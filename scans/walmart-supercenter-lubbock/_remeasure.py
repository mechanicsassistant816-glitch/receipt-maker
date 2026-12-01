from pathlib import Path
from PIL import Image
import numpy as np
import json

root = Path(r"C:\reciept-maker\reciept\scans\walmart-supercenter-lubbock")
meas = root / "_measure"
meas.mkdir(exist_ok=True)
scan = Image.open(root / "scan.png").convert("RGB")
g = np.asarray(scan.convert("L"), dtype=np.float32)
h, w = g.shape
print("scan", w, h)

ink = g < 150
rows = []
for y in range(h):
    xs = np.where(ink[y])[0]
    if xs.size >= 3:
        rows.append((y, int(xs.min()), int(xs.max()), int(xs.size)))

lines = []
if rows:
    cur = [rows[0]]
    for r in rows[1:]:
        if r[0] - cur[-1][0] <= 2:
            cur.append(r)
        else:
            if len(cur) >= 3:
                lines.append(cur)
            cur = [r]
    if len(cur) >= 3:
        lines.append(cur)

out = []
for i, c in enumerate(lines):
    y0, y1 = c[0][0], c[-1][0]
    x0 = min(r[1] for r in c)
    x1 = max(r[2] for r in c)
    peak = max(c, key=lambda r: r[3])
    rec = {
        "i": i,
        "y0": y0,
        "y1": y1,
        "yc": peak[0],
        "h": y1 - y0 + 1,
        "x0": x0,
        "x1": x1,
        "w": x1 - x0 + 1,
    }
    if rec["h"] < 5 or rec["w"] < 20:
        continue
    out.append(rec)
    pad = 6
    scan.crop(
        (max(0, x0 - pad), max(0, y0 - 4), min(w, x1 + pad), min(h, y1 + 4))
    ).save(meas / f"r{i:02d}-y{y0}.png")
    print(
        f"{i:02d} y={y0:4d}-{y1:4d} h={rec['h']:3d} x={x0:4d}-{x1:4d} w={rec['w']:4d}"
    )

# named slices
for name, box in {
    "hdr": (0, 0, w, 220),
    "store": (0, 180, w, 340),
    "ids-tc": (0, 330, w, 430),
    "barcode": (0, 400, w, 540),
    "items": (0, 510, w, 640),
    "totals": (0, 620, w, 780),
    "eft": (0, 760, w, 1020),
    "qr": (0, 1000, w, 1220),
    "foot": (0, 1160, w, 1333),
}.items():
    scan.crop(box).save(meas / f"reg-{name}.png")

(root / "_lines576.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
print("lines", len(out))
