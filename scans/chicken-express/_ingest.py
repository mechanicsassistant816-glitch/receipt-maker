"""Ingest Chicken Express photo: deskew, crop to paper, write scan.png, measure bands."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "original.jpg"
ORIGINAL_PNG = ROOT / "original.png"
SCAN = ROOT / "scan.png"
META = ROOT / "_ingest-meta.json"
MEAS = ROOT / "_measure"
TARGET_W = 576


def deskew_angle(gray: np.ndarray) -> float:
    """Estimate rotation from paper-edge / text-line projection."""
    h, w = gray.shape
    # Bright paper vs brown counter
    paper = gray > 150
    # Focus on middle 70% to avoid torn edges
    y0, y1 = int(h * 0.08), int(h * 0.92)
    x0, x1 = int(w * 0.08), int(w * 0.92)
    crop = paper[y0:y1, x0:x1]
    best_ang = 0.0
    best_score = -1.0
    for ang in np.linspace(-4.0, 4.0, 81):
        rot = Image.fromarray((crop.astype(np.uint8) * 255)).rotate(
            ang, resample=Image.Resampling.BILINEAR, fillcolor=0
        )
        arr = np.asarray(rot) > 128
        row = arr.mean(axis=1)
        # Strong horizontal edges = high variance of row means
        score = float(row.var())
        if score > best_score:
            best_score = score
            best_ang = float(ang)
    return best_ang


def paper_bbox(gray: np.ndarray) -> tuple[int, int, int, int]:
    paper = gray > 145
    # Morph-ish close via max filter
    from PIL import ImageFilter as F

    mask = Image.fromarray((paper.astype(np.uint8) * 255)).filter(F.MaxFilter(5))
    m = np.asarray(mask) > 128
    ys, xs = np.where(m)
    pad = 2
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(gray.shape[1], int(xs.max()) + 1 + pad)
    y1 = min(gray.shape[0], int(ys.max()) + 1 + pad)
    return x0, y0, x1, y1


def ink_bands(gray: np.ndarray, thresh: int = 140) -> list[dict]:
    ink = gray < thresh
    row = ink.mean(axis=1)
    bands = []
    in_band = False
    start = 0
    for y, v in enumerate(row):
        if v > 0.012 and not in_band:
            in_band = True
            start = y
        elif v <= 0.012 and in_band:
            in_band = False
            y0, y1 = start, y
            if y1 - y0 < 3:
                continue
            xs = np.where(ink[y0:y1].any(axis=0))[0]
            if xs.size < 4:
                continue
            bands.append(
                {
                    "y0": int(y0),
                    "y1": int(y1),
                    "h": int(y1 - y0),
                    "x0": int(xs[0]),
                    "x1": int(xs[-1]),
                    "w": int(xs[-1] - xs[0] + 1),
                    "ink": round(float(ink[y0:y1].mean()), 4),
                }
            )
    if in_band:
        y0, y1 = start, len(row)
        xs = np.where(ink[y0:y1].any(axis=0))[0]
        if xs.size >= 4 and y1 - y0 >= 3:
            bands.append(
                {
                    "y0": int(y0),
                    "y1": int(y1),
                    "h": int(y1 - y0),
                    "x0": int(xs[0]),
                    "x1": int(xs[-1]),
                    "w": int(xs[-1] - xs[0] + 1),
                    "ink": round(float(ink[y0:y1].mean()), 4),
                }
            )
    return bands


def main() -> None:
    MEAS.mkdir(exist_ok=True)
    src = Image.open(SRC).convert("RGB")
    src.save(ORIGINAL_PNG)
    print(f"original {src.size}")

    gray0 = np.asarray(ImageOps.autocontrast(src.convert("L")), dtype=np.float32)
    ang = deskew_angle(gray0)
    print(f"deskew {ang:.3f} deg")

    deskewed = src.rotate(-ang, resample=Image.Resampling.BICUBIC, expand=True, fillcolor=(92, 70, 48))
    g = np.asarray(deskewed.convert("L"), dtype=np.float32)
    x0, y0, x1, y1 = paper_bbox(g)
    crop = deskewed.crop((x0, y0, x1, y1))
    print(f"crop box {x0},{y0},{x1},{y1} size={crop.size}")

    # Scale to 576-wide thermal working copy
    scale = TARGET_W / crop.size[0]
    out_h = int(round(crop.size[1] * scale))
    scan = crop.resize((TARGET_W, out_h), Image.Resampling.LANCZOS)
    # Flatten leftover brown fringe toward paper white
    arr = np.asarray(scan).astype(np.float32)
    # pixels that are still brown-ish (R-B small, not near-white)
    r, gch, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    brown = (r < 210) & (gch < 180) & (b < 150) & (r > gch) & (gch > b)
    # only replace fringe near borders
    h, w = brown.shape
    border = np.zeros_like(brown)
    m = 18
    border[:m, :] = True
    border[-m:, :] = True
    border[:, :m] = True
    border[:, -m:] = True
    mask = brown & border
    arr[mask] = (254, 254, 252)
    scan = Image.fromarray(arr.astype(np.uint8))
    scan.save(SCAN)
    print(f"scan {scan.size}")

    gs = np.asarray(scan.convert("L"), dtype=np.float32)
    bands = ink_bands(gs)
    (ROOT / "_lines576.json").write_text(json.dumps(bands, indent=2), encoding="utf-8")
    print(f"bands {len(bands)}")
    for i, b in enumerate(bands):
        print(
            f"{i:02d} y={b['y0']:4d}-{b['y1']:4d} h={b['h']:3d} "
            f"x={b['x0']:3d}-{b['x1']:3d} w={b['w']:3d} ink={b['ink']:.3f}"
        )

    # Export band crops for visual transcription
    for i, b in enumerate(bands):
        pad = 4
        box = (
            max(0, b["x0"] - 8),
            max(0, b["y0"] - pad),
            min(scan.size[0], b["x1"] + 8),
            min(scan.size[1], b["y1"] + pad),
        )
        scan.crop(box).save(MEAS / f"band_{i:02d}.png")

    # Full contrast working copy for reading
    ImageOps.autocontrast(scan.convert("L")).save(MEAS / "scan_contrast.png")

    meta = {
        "source": str(SRC),
        "originalSize": list(src.size),
        "deskewDeg": ang,
        "cropBox": [x0, y0, x1, y1],
        "scanSize": list(scan.size),
        "bandCount": len(bands),
        "bands": bands,
    }
    META.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print("wrote", SCAN, META)


if __name__ == "__main__":
    main()
