import json, base64
from pathlib import Path
from PIL import Image
import numpy as np

root = Path(r"C:\reciept-maker\reciept\scans\walmart-supercenter-lubbock")
src = Path(r"C:\Users\frehu\.cursor\browser-logs\cdp-response-Page.captureScreenshot-2026-09-06T01-22-44-504Z.json")
d = json.loads(src.read_text(encoding="utf-8"))
b = d.get("data") or d.get("result", {}).get("data")
p = root / "_measure" / "template-1x.png"
p.write_bytes(base64.b64decode(b))
tpl = Image.open(p).convert("L")
scan = Image.open(root / "scan.png").convert("L")
print("tpl", tpl.size, "scan", scan.size)
if tpl.size != (576, 1333):
    print("unexpected size")
    if tpl.size[0] > 0:
        tpl = tpl.resize((576, 1333), Image.Resampling.BILINEAR)

T = np.asarray(tpl, dtype=np.float32)
S = np.asarray(scan, dtype=np.float32)

def ink(a):
    return np.clip(190 - a, 0, 255)

Ti, Si = ink(T), ink(S)
print("global ink-mad", float(np.mean(np.abs(Ti - Si))))

regions = {
    "survey": (60, 120, 40, 520),
    "logo": (120, 190, 140, 420),
    "store": (185, 295, 160, 450),
    "ids": (295, 325, 60, 540),
    "soldtc": (348, 410, 120, 490),
    "barcode": (414, 525, 170, 420),
    "items": (525, 600, 40, 520),
    "totals": (630, 765, 200, 430),
    "eft": (770, 960, 40, 460),
    "stamp1": (978, 1015, 40, 520),
    "qr": (1030, 1140, 100, 220),
    "promo": (1030, 1135, 220, 450),
    "prompt": (1130, 1170, 140, 430),
    "tag": (1180, 1215, 70, 540),
    "stamp2": (1210, 1245, 70, 540),
}

def best_shift(y0, y1, x0, x1, maxs=8):
    a = Ti[y0:y1, x0:x1]
    b = Si[y0:y1, x0:x1]
    H, W = a.shape
    best = None
    un = float(np.mean(np.abs(a - b)))
    for dy in range(-maxs, maxs + 1):
        for dx in range(-maxs, maxs + 1):
            aa = a[max(0, dy) : H + min(0, dy), max(0, dx) : W + min(0, dx)]
            bb = b[max(0, -dy) : H - max(0, dy), max(0, -dx) : W - max(0, dx)]
            if aa.size < 50 or aa.shape != bb.shape:
                continue
            err = float(np.mean(np.abs(aa - bb)))
            if best is None or err < best[0]:
                best = (err, dy, dx)
    return {"un": round(un, 2), "best": round(best[0], 2), "dy": best[1], "dx": best[2]}

for name, box in regions.items():
    print(f"{name:8s}", best_shift(*box))

Image.fromarray(np.clip(np.abs(Ti - Si), 0, 255).astype(np.uint8)).save(root / "_measure" / "ink-diff-1x.png")
tpl.save(root / "_measure" / "template-1x.png")
print("saved")
