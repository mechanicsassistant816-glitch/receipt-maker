from pathlib import Path
from PIL import Image, ImageOps, ImageFilter, ImageEnhance
import numpy as np
import json

root = Path(r"C:\reciept-maker\reciept\scans\walmart-supercenter-lubbock")
meas = root / "_measure"
meas.mkdir(exist_ok=True)

scan = Image.open(root / "scan.png").convert("RGB")
g = np.asarray(scan.convert("L"), dtype=np.float32)
h, w = g.shape
print(f"scan {w}x{h} paper_mean={g.mean():.1f}")

# --- column pitch from survey line 1 (37 chars, y 68-89, x 50-498) ---
y0, y1, x0, x1 = 68, 89, 50, 498
band = g[y0 : y1 + 1, x0 : x1 + 1]
col_ink = (band < 145).mean(axis=0)
# find runs of ink vs gap to estimate cells
ink_cols = np.where(col_ink > 0.08)[0]
print(f"survey1 ink x={x0 + int(ink_cols[0])}-{x0 + int(ink_cols[-1])} span={ink_cols[-1] - ink_cols[0] + 1}")
print(f"survey1 span/37={(ink_cols[-1] - ink_cols[0] + 1) / 37:.4f} span/36={(ink_cols[-1] - ink_cols[0] + 1) / 36:.4f}")

# ST# line
y0, y1 = 298, 319
band = g[y0 : y1 + 1]
ink = band < 145
xs = np.where(ink.any(axis=0))[0]
print(f"ST# ink x={int(xs[0])}-{int(xs[-1])} w={int(xs[-1] - xs[0] + 1)} pitch37={(xs[-1] - xs[0] + 1) / 37:.4f}")

# items 2
y0, y1 = 552, 572
band = g[y0 : y1 + 1]
xs = np.where((band < 145).any(axis=0))[0]
print(f"item2 ink x={int(xs[0])}-{int(xs[-1])} w={int(xs[-1] - xs[0] + 1)} pitch37={(xs[-1] - xs[0] + 1) / 37:.4f}")

# totals labels
for name, y0, y1 in [
    ("SUBTOTAL", 634, 652),
    ("TAX1", 661, 679),
    ("TOTAL", 686, 703),
    ("DEBIT", 712, 731),
    ("CHANGE", 739, 757),
]:
    band = g[y0 : y1 + 1]
    xs = np.where((band < 145).any(axis=0))[0]
    print(f"{name:8s} x={int(xs[0]):3d}-{int(xs[-1]):3d} w={int(xs[-1] - xs[0] + 1):3d}")

# EFT lines
for name, y0, y1 in [
    ("EFT", 771, 792),
    ("PURCH", 797, 819),
    ("USDEB", 822, 844),
    ("REF", 849, 870),
    ("NET", 873, 896),
    ("AID", 900, 921),
    ("TERM", 927, 947),
    ("NOSIG", 953, 977),
    ("STAMP", 982, 1009),
]:
    band = g[y0 : y1 + 1]
    xs = np.where((band < 145).any(axis=0))[0]
    if xs.size:
        print(f"{name:8s} x={int(xs[0]):3d}-{int(xs[-1]):3d} w={int(xs[-1] - xs[0] + 1):3d}")

# barcode-only: rows that are mostly vertical bars (high ink count, mid page)
print("\n--- barcode density by y ---")
best = []
for y in range(410, 550):
    row = g[y]
    ink = row < 140
    xs = np.where(ink)[0]
    if xs.size < 20:
        continue
    # mid-band ink (exclude left name / right price)
    mid = ink[120:470]
    frac = mid.mean()
    best.append((y, int(xs.min()), int(xs.max()), int(xs.size), frac))

# group high-density bar rows
bar_rows = [r for r in best if r[4] > 0.18]
if bar_rows:
    y0 = bar_rows[0][0]
    y1 = bar_rows[-1][0]
    x0 = min(r[1] for r in bar_rows)
    x1 = max(r[2] for r in bar_rows)
    print(f"barcode bars y={y0}-{y1} h={y1 - y0 + 1} x={x0}-{x1} w={x1 - x0 + 1} n={len(bar_rows)}")
    scan.crop((x0 - 4, y0 - 4, x1 + 5, y1 + 5)).save(meas / "barcode-only.png")

# first item isolated: look at y 520-548
print("\n--- rows 510-560 ---")
for y in range(510, 560):
    xs = np.where(g[y] < 145)[0]
    if xs.size >= 8:
        print(f"  y={y} x={int(xs[0])}-{int(xs[-1])} n={int(xs.size)}")

# QR: find square-ish dark block
print("\n--- QR ---")
qr = g[1031:1159, 80:450]
ink = qr < 140
# column ink
cfrac = ink.mean(axis=0)
rfrac = ink.mean(axis=1)
# left edge of dense QR
cs = np.where(cfrac > 0.25)[0]
rs = np.where(rfrac > 0.25)[0]
if cs.size and rs.size:
    print(
        f"QR dense x={80 + int(cs[0])}-{80 + int(cs[-1])} w={int(cs[-1] - cs[0] + 1)} "
        f"y={1031 + int(rs[0])}-{1031 + int(rs[-1])} h={int(rs[-1] - rs[0] + 1)}"
    )
    qx0, qx1 = 80 + int(cs[0]), 80 + int(cs[-1])
    qy0, qy1 = 1031 + int(rs[0]), 1031 + int(rs[-1])
    scan.crop((qx0 - 2, qy0 - 2, qx1 + 3, qy1 + 3)).save(meas / "qr-only.png")

# store / sold / tc centers
print("\n--- centered blocks ---")
for name, y0, y1 in [
    ("logo", 128, 184),
    ("store", 188, 206),
    ("phone", 214, 237),
    ("addr1", 240, 258),
    ("city", 267, 285),
    ("sold", 353, 372),
    ("tc", 385, 403),
    ("tag", 1186, 1210),
    ("fstamp", 1214, 1238),
]:
    band = g[y0 : y1 + 1]
    xs = np.where((band < 145).any(axis=0))[0]
    if xs.size:
        x0, x1 = int(xs[0]), int(xs[-1])
        print(f"{name:8s} x={x0:3d}-{x1:3d} w={x1 - x0 + 1:3d} mid={(x0 + x1) / 2:.1f}")

# survey line 2
band = g[95:111]
xs = np.where((band < 145).any(axis=0))[0]
print(f"survey2  x={int(xs[0])}-{int(xs[-1])} w={int(xs[-1] - xs[0] + 1)}")

# zoom survey ID from working copy and hires
id_crop = scan.crop((200, 90, 420, 116)).resize((880, 104), Image.Resampling.NEAREST)
id_crop.save(meas / "survey-id-zoom.png")

hires_path = root / "scan-hires.png"
if hires_path.exists():
    hi = Image.open(hires_path).convert("RGB")
    # scale 1216/576
    sx = 1216 / 576
    box = (int(200 * sx), int(90 * sx), int(420 * sx), int(116 * sx))
    hi.crop(box).resize((880, 104), Image.Resampling.NEAREST).save(meas / "survey-id-hires-zoom.png")
    print("hires survey id saved", box)

# extract wordmark: logo bbox 149,128,405,184
logo = scan.crop((149, 128, 406, 185))
arr = np.asarray(logo.convert("L"))
# alpha from darkness
alpha = np.clip((170 - arr.astype(np.float32)) * (255 / 120), 0, 255).astype(np.uint8)
rgba = np.dstack([np.zeros_like(arr), np.zeros_like(arr), np.zeros_like(arr), alpha])
Image.fromarray(rgba, "RGBA").save(meas / "wordmark-try.png")
logo.save(meas / "wordmark-raw.png")
print("wordmark saved", logo.size)

# first stamp vs content
band = g[982:1010]
xs = np.where((band < 145).any(axis=0))[0]
print(f"stamp1   x={int(xs[0])}-{int(xs[-1])} w={int(xs[-1] - xs[0] + 1)}")
band = g[1214:1238]
xs = np.where((band < 145).any(axis=0))[0]
if xs.size:
    print(f"stamp2   x={int(xs[0])}-{int(xs[-1])} w={int(xs[-1] - xs[0] + 1)}")
