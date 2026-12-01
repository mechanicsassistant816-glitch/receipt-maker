from pathlib import Path
from PIL import Image
import numpy as np
import shutil

root = Path(r"C:\reciept-maker\reciept\scans\walmart-supercenter-lubbock")
meas = root / "_measure"
g = np.asarray(Image.open(root / "scan.png").convert("L"), dtype=np.float32)
scan = Image.open(root / "scan.png").convert("RGB")

# barcode only
scan.crop((174, 411, 410, 526)).save(meas / "barcode-only.png")
print("barcode crop 178-406 x 415-524")

# QR vs text: column ink in y=1037-1127
band = g[1037:1128, 90:450]
cfrac = (band < 140).mean(axis=0)
# find first gap after dense start
dense = cfrac > 0.35
# print runs
runs = []
on = False
a = 0
for i, d in enumerate(dense):
    if d and not on:
        on = True
        a = i
    elif not d and on:
        on = False
        runs.append((90 + a, 90 + i - 1, i - a))
if on:
    runs.append((90 + a, 90 + len(dense) - 1, len(dense) - a))
print("QR-row dense runs", runs)

# finer: any ink
inkc = (band < 150).mean(axis=0) > 0.04
runs = []
on = False
a = 0
for i, d in enumerate(inkc):
    if d and not on:
        on = True
        a = i
    elif not d and on:
        on = False
        runs.append((90 + a, 90 + i - 1, i - a))
if on:
    runs.append((90 + a, 90 + len(inkc) - 1, len(inkc) - a))
print("QR-row any-ink runs", runs)

# rows 1128-1186
print("\nrows 1128-1186")
for y in range(1128, 1186):
    xs = np.where(g[y] < 145)[0]
    if xs.size >= 8:
        print(f"  y={y} x={int(xs[0])}-{int(xs[-1])} n={int(xs.size)}")

# copy scan wordmark into assets
src = meas / "wordmark-raw.png"
dst = root / "assets" / "walmart-wordmark.png"
shutil.copyfile(src, dst)
print("copied wordmark", dst, src.stat().st_size)
