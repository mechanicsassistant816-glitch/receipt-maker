"""RGB diff: scan.png vs reference. Run render first via overlay in browser or Playwright."""
from __future__ import annotations

import sys
from pathlib import Path

try:
    from PIL import Image, ImageChops
except ImportError:
    print("pip install pillow")
    raise

ROOT = Path(__file__).resolve().parent
SCAN = ROOT / "scan.png"
RENDER = ROOT / "render.png"
OUT = ROOT / "diff.png"


def main() -> int:
    if not SCAN.exists():
        print("missing scan.png")
        return 1
    if not RENDER.exists():
        print("missing render.png — export 576×1759 PNG from template (no overlay)")
        return 1
    scan = Image.open(SCAN).convert("RGB")
    render = Image.open(RENDER).convert("RGB")
    if scan.size != render.size:
        render = render.resize(scan.size, Image.Resampling.LANCZOS)
    diff = ImageChops.difference(scan, render)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    diff.save(OUT)
    hist = diff.histogram()
    # sum per channel max bucket
    pixels = scan.size[0] * scan.size[1]
    mean = sum(i * (hist[i] + hist[i + 256] + hist[i + 512]) for i in range(256)) / (pixels * 3)
    print(f"diff saved: {OUT}")
    print(f"mean channel delta (0=perfect): {mean:.2f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())