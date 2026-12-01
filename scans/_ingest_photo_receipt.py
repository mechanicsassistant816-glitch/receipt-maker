"""Crop a phone photo of a thermal receipt to scan.png @ 576px width."""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

TARGET_W = 576


def receipt_bbox(img: Image.Image) -> tuple[int, int, int, int]:
    gray = np.array(img.convert("L"), dtype=np.float32)
    h, w = gray.shape
    # paper is brighter than concrete
    mask = gray > 165
    col_frac = mask.mean(axis=0)
    row_frac = mask.mean(axis=1)
    xs = np.where(col_frac > 0.25)[0]
    ys = np.where(row_frac > 0.18)[0]
    if xs.size == 0 or ys.size == 0:
        return (0, 0, w, h)
    x0, x1 = int(xs[0]), int(xs[-1])
    y0, y1 = int(ys[0]), int(ys[-1])
    pad = 4
    return (
        max(0, x0 - pad),
        max(0, y0 - pad),
        min(w, x1 + pad),
        min(h, y1 + pad),
    )


def ingest(src: Path, out_dir: Path, header_rows: int = 200) -> tuple[int, int]:
    out_dir.mkdir(parents=True, exist_ok=True)
    assets = out_dir / "assets"
    assets.mkdir(exist_ok=True)
    im = Image.open(src).convert("RGB")
    box = receipt_bbox(im)
    crop = im.crop(box)
    cw = TARGET_W
    ch = int(crop.height * cw / crop.width)
    scan = crop.resize((cw, ch), Image.Resampling.LANCZOS)
    scan = scan.filter(ImageFilter.UnsharpMask(radius=0.6, percent=80, threshold=2))
    scan.save(out_dir / "original.png")
    scan.save(out_dir / "scan.png")
    # header band: logo + rewards block (tune per chain)
    band = min(header_rows, ch // 4, ch - 1)
    scan.crop((0, 0, cw, band)).save(assets / "header-band.png")
    scan.crop((0, 0, int(cw * 0.92), min(120, band))).save(assets / "logo-band.png")
    return cw, ch


def main() -> None:
    if len(sys.argv) < 3:
        print("usage: python _ingest_photo_receipt.py <src.jpg> <out-dir> [header_rows]")
        sys.exit(1)
    src = Path(sys.argv[1])
    out = Path(sys.argv[2])
    header = int(sys.argv[3]) if len(sys.argv) > 3 else 200
    w, h = ingest(src, out, header)
    print(f"ok {w}x{h} -> {out}")


if __name__ == "__main__":
    main()