import json, base64
from pathlib import Path
from PIL import Image
import numpy as np

root = Path(r"C:\reciept-maker\reciept\scans\walmart-supercenter-lubbock")
src = Path(r"C:\Users\frehu\.cursor\browser-logs\cdp-response-Page.captureScreenshot-2026-09-06T01-22-19-825Z.json")
d = json.loads(src.read_text(encoding="utf-8"))
b = d.get("data") or d.get("result", {}).get("data")
p = root / "_measure" / "scan-only-cap.png"
p.write_bytes(base64.b64decode(b))
cap = Image.open(p).convert("L")
scan = Image.open(root / "scan.png").convert("L")
print("cap", cap.size, "scan", scan.size)
if cap.size != scan.size:
    cap = cap.resize(scan.size, Image.Resampling.NEAREST)
    print("resized", cap.size)
C = np.asarray(cap, dtype=np.float32)
S = np.asarray(scan, dtype=np.float32)
print("mad", float(np.mean(np.abs(C - S))))
# best shift
best = None
for dy in range(-4, 5):
    for dx in range(-8, 9):
        if dy == 0 and dx == 0:
            err = np.mean(np.abs(C - S))
        else:
            c = np.roll(np.roll(C, dy, 0), dx, 1)
            err = np.mean(np.abs(c - S))
        if best is None or err < best[0]:
            best = (err, dy, dx)
print("best roll", best)
# also check a text band
bandC = C[68:110, 40:520]
bandS = S[68:110, 40:520]
print("survey band mad", float(np.mean(np.abs(bandC - bandS))))
