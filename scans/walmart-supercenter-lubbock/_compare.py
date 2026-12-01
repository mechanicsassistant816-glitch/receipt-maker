import json
import base64
from pathlib import Path
from PIL import Image
import numpy as np

root = Path(r"C:\reciept-maker\reciept\scans\walmart-supercenter-lubbock")
src = Path(r"C:\Users\frehu\.cursor\browser-logs\cdp-response-Page.captureScreenshot-2026-09-06T01-21-58-907Z.json")
d = json.loads(src.read_text(encoding="utf-8"))
b = d.get("data") or d.get("result", {}).get("data")
raw = base64.b64decode(b)
tpl_path = root / "_measure" / "template-only.png"
tpl_path.write_bytes(raw)
tpl = Image.open(tpl_path).convert("L")
scan = Image.open(root / "scan.png").convert("L")
print("tpl", tpl.size, "scan", scan.size)
if tpl.size != scan.size:
    tpl = tpl.resize(scan.size, Image.Resampling.BILINEAR)
    print("resized tpl", tpl.size)

T = np.asarray(tpl, dtype=np.float32)
S = np.asarray(scan, dtype=np.float32)

# difference energy (both inverted so ink is high)
def ink(a):
    return np.clip(200 - a, 0, 255)

Ti, Si = ink(T), ink(S)

regions = {
    "survey": (60, 120, 40, 520),
    "logo": (120, 190, 140, 420),
    "store": (185, 295, 160, 450),
    "ids": (295, 325, 60, 540),
    "soldtc": (348, 410, 120, 490),
    "barcode": (414, 525, 170, 420),
    "items": (525, 600, 40, 520),
    "totals": (630, 765, 200, 430),
    "eft": (770, 980, 40, 520),
    "stamp1": (978, 1015, 40, 520),
    "qr": (1030, 1140, 100, 220),
    "promo": (1030, 1140, 220, 450),
    "prompt": (1130, 1170, 140, 430),
    "tag": (1180, 1215, 70, 540),
    "stamp2": (1210, 1245, 70, 540),
}


def best_shift(y0, y1, x0, x1, maxs=6):
    a = Ti[y0:y1, x0:x1]
    b = Si[y0:y1, x0:x1]
    if a.size == 0:
        return None
    # pad b
    pad = maxs
    bp = np.pad(b, pad)
    best = None
    for dy in range(-maxs, maxs + 1):
        for dx in range(-maxs, maxs + 1):
            yy = pad + dy
            xx = pad + dx
            c = bp[yy : yy + a.shape[0], xx : xx + a.shape[1]]
            if c.shape != a.shape:
                continue
            # mean abs diff of ink maps
            err = np.mean(np.abs(a - c))
            if best is None or err < best[0]:
                best = (err, dy, dx)
    # unshifted err
    un = np.mean(np.abs(a - b))
    return {"un": round(un, 2), "best": round(best[0], 2), "dy": best[1], "dx": best[2]}

for name, box in regions.items():
    print(f"{name:8s}", best_shift(*box))

# global bright leftover if we difference thresholded ink
diff = np.abs(Ti - Si)
print("global ink-mad", round(float(diff.mean()), 2))
Image.fromarray(np.clip(diff * 1.2, 0, 255).astype(np.uint8)).save(root / "_measure" / "ink-diff.png")
