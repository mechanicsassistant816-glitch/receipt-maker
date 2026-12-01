"""Tighter paper crop + horizontal slices + ink metrics."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "original.jpg"
SCAN = ROOT / "scan.png"
MEAS = ROOT / "_measure"
TARGET_W = 576


def paper_mask(rgb: np.ndarray) -> np.ndarray:
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = np.where(mx > 0, (mx - mn) / mx, 0)
    # Paper: bright, low saturation. Counter: brown, higher sat, darker.
    return (mx > 165) & (sat < 0.28) & (b > 140)


def largest_bbox(mask: np.ndarray) -> tuple[int, int, int, int]:
    # close small holes
    img = Image.fromarray((mask.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(7))
    img = img.filter(ImageFilter.MinFilter(5))
    m = np.asarray(img) > 128
    # keep only rows/cols with enough paper
    row = m.mean(axis=1)
    col = m.mean(axis=0)
    ys = np.where(row > 0.35)[0]
    xs = np.where(col > 0.35)[0]
    return int(xs[0]), int(ys[0]), int(xs[-1] + 1), int(ys[-1] + 1)


def estimate_skew(gray: np.ndarray) -> float:
    # Use ink row variance on a high-pass of the paper
    ink = gray < 120
    best_a, best_s = 0.0, -1.0
    for a in np.linspace(-3.5, 3.5, 71):
        rot = Image.fromarray((ink.astype(np.uint8) * 255)).rotate(
            a, resample=Image.Resampling.BILINEAR, fillcolor=0
        )
        arr = np.asarray(rot) > 128
        score = float(arr.mean(axis=1).var())
        if score > best_s:
            best_s, best_a = score, float(a)
    return best_a


def line_bands(gray: np.ndarray) -> list[dict]:
    # Adaptive: dark relative to local paper
    paper = gray > 170
    ink = (gray < 125) & (~paper | True)
    # stronger: pixels darker than 0.72 * local row median of bright pixels
    row_med = np.median(gray, axis=1)
    ink = gray < (row_med[:, None] * 0.78)
    ink = ink & (gray < 150)
    row = ink.mean(axis=1)
    # smooth
    k = np.ones(3) / 3
    row = np.convolve(row, k, mode="same")
    bands = []
    in_b = False
    start = 0
    thr = 0.018
    for y, v in enumerate(row):
        if v > thr and not in_b:
            in_b, start = True, y
        elif v <= thr and in_b:
            in_b = False
            y0, y1 = start, y
            if y1 - y0 < 4:
                continue
            xs = np.where(ink[y0:y1].any(axis=0))[0]
            if xs.size < 6:
                continue
            bands.append(
                {
                    "y0": int(y0),
                    "y1": int(y1),
                    "h": int(y1 - y0),
                    "x0": int(xs[0]),
                    "x1": int(xs[-1]),
                    "w": int(xs[-1] - xs[0] + 1),
                    "cx": int((xs[0] + xs[-1]) / 2),
                    "ink": round(float(ink[y0:y1].mean()), 4),
                }
            )
    return bands


def main() -> None:
    MEAS.mkdir(exist_ok=True)
    src = Image.open(SRC).convert("RGB")
    rgb = np.asarray(src).astype(np.float32)
    mask = paper_mask(rgb)
    Image.fromarray((mask.astype(np.uint8) * 255)).save(MEAS / "paper_mask.png")
    x0, y0, x1, y1 = largest_bbox(mask)
    print("paper bbox", x0, y0, x1, y1, "size", x1 - x0, y1 - y0)

    crop = src.crop((x0, y0, x1, y1))
    g = np.asarray(crop.convert("L"), dtype=np.float32)
    ang = estimate_skew(g)
    print("skew", ang)
    # rotate around center, then recrop paper
    rot = crop.rotate(-ang, resample=Image.Resampling.BICUBIC, expand=True, fillcolor=(255, 252, 246))
    rrgb = np.asarray(rot).astype(np.float32)
    mx, my, m1, m2 = largest_bbox(paper_mask(rrgb))
    # pad 4px
    pad = 3
    mx, my = max(0, mx - pad), max(0, my - pad)
    m1 = min(rot.size[0], m1 + pad)
    m2 = min(rot.size[1], m2 + pad)
    paper = rot.crop((mx, my, m1, m2))
    print("tight", paper.size)

    scale = TARGET_W / paper.size[0]
    scan = paper.resize((TARGET_W, int(round(paper.size[1] * scale))), Image.Resampling.LANCZOS)
    # wash remaining brown fringe
    a = np.asarray(scan).astype(np.float32)
    r, gch, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    mxv = np.maximum(np.maximum(r, gch), b)
    mnv = np.minimum(np.minimum(r, gch), b)
    sat = np.where(mxv > 0, (mxv - mnv) / mxv, 0)
    fringe = (sat > 0.22) & (mxv < 210)
    a[fringe] = (254, 253, 248)
    scan = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    scan.save(SCAN)
    scan.save(MEAS / "scan_tight.png")
    print("scan", scan.size)

    gs = np.asarray(scan.convert("L"), dtype=np.float32)
    bands = line_bands(gs)
    (ROOT / "_lines576.json").write_text(json.dumps(bands, indent=2), encoding="utf-8")
    print("bands", len(bands))
    for i, b in enumerate(bands):
        print(
            f"{i:02d} y={b['y0']:4d}-{b['y1']:4d} h={b['h']:3d} "
            f"x={b['x0']:3d}-{b['x1']:3d} w={b['w']:3d} cx={b['cx']:3d}"
        )
        box = (
            max(0, b["x0"] - 10),
            max(0, b["y0"] - 3),
            min(scan.size[0], b["x1"] + 10),
            min(scan.size[1], b["y1"] + 3),
        )
        scan.crop(box).save(MEAS / f"line_{i:02d}.png")

    # Also dump 80px-tall strips down the page for reading
    h = scan.size[1]
    for i, y in enumerate(range(0, h, 90)):
        scan.crop((0, y, scan.size[0], min(h, y + 110))).save(MEAS / f"strip_{i:02d}.png")

    # Debug: ink overlay
    ink = gs < 130
    dbg = scan.convert("RGB")
    d = ImageDraw.Draw(dbg)
    for b in bands:
        d.rectangle([b["x0"], b["y0"], b["x1"], b["y1"]], outline=(255, 0, 0))
    dbg.save(MEAS / "bands_debug.png")

    ImageOps.autocontrast(scan.convert("L")).save(MEAS / "scan_contrast.png")

    meta = {
        "paperBboxSource": [x0, y0, x1, y1],
        "deskewDeg": ang,
        "scanSize": list(scan.size),
        "bands": bands,
    }
    (ROOT / "_ingest-meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
