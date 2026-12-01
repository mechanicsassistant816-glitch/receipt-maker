"""Crop, deskew, and normalize a flatbed Lowe's scan -> lowes-lubbock-live/scan.png @ 576px."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent
TARGET_W = 576


def deskew_angle(gray: np.ndarray) -> float:
    """Pick rotation that maximizes horizontal ink-line variance."""
    h, w = gray.shape
    ink = (gray < 200).astype(np.float32)
    best_ang, best_var = 0.0, -1.0
    for ang in np.arange(-4.0, 4.01, 0.05):
        m = cv2.getRotationMatrix2D((w / 2, h / 2), float(ang), 1.0)
        rot = cv2.warpAffine(ink, m, (w, h), flags=cv2.INTER_LINEAR)
        var = float(np.var(rot.sum(axis=1)))
        if var > best_var:
            best_var, best_ang = var, float(ang)
    return best_ang


def paper_bbox(bgr: np.ndarray) -> tuple[int, int, int, int]:
    g = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    # Flatbed: paper is brighter than gray platen.
    norm = cv2.GaussianBlur(g, (5, 5), 0)
    _, bright = cv2.threshold(norm, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    bright = cv2.morphologyEx(
        bright, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8), iterations=2
    )
    cnts, _ = cv2.findContours(bright, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        h, w = bgr.shape[:2]
        return 0, 0, w, h
    x, y, w, h = cv2.boundingRect(max(cnts, key=cv2.contourArea))
    pad = 4
    H, W = bgr.shape[:2]
    return (
        max(0, x - pad),
        max(0, y - pad),
        min(W, x + w + pad),
        min(H, y + h + pad),
    )


def ink_tight_bbox(bgr: np.ndarray, pad: int = 8) -> tuple[int, int, int, int]:
    """Crop to printed ink so stray platen / margin does not stay in scan.png."""
    g = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    bg = cv2.medianBlur(g, 31)
    flat = cv2.divide(g, bg, scale=255)
    mask = (flat < 200).astype(np.uint8) * 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    ys, xs = np.where(mask > 0)
    if xs.size == 0:
        h, w = bgr.shape[:2]
        return 0, 0, w, h
    H, W = bgr.shape[:2]
    x0 = max(0, int(xs.min()) - pad)
    x1 = min(W, int(xs.max()) + pad + 1)
    y0 = max(0, int(ys.min()) - pad)
    y1 = min(H, int(ys.max()) + pad + 1)
    return x0, y0, x1, y1


def ingest(src: Path, out_dir: Path, rotate: int = 180) -> tuple[int, int, float]:
    out_dir.mkdir(parents=True, exist_ok=True)
    img = cv2.imread(str(src))
    if img is None:
        raise SystemExit(f"cannot read {src}")
    if rotate:
        img = cv2.rotate(img, cv2.ROTATE_180)

    # Prefer ink bounds (straightened flatbeds often span full scanner height).
    ix0, iy0, ix1, iy1 = ink_tight_bbox(img, pad=12)
    paper = img[iy0:iy1, ix0:ix1]
    h, w = paper.shape[:2]

    angle = deskew_angle(cv2.cvtColor(paper, cv2.COLOR_BGR2GRAY))
    m = cv2.getRotationMatrix2D((w / 2, h / 2), angle, 1.0)
    rot = cv2.warpAffine(
        paper, m, (w, h), flags=cv2.INTER_CUBIC, borderValue=(210, 210, 210)
    )

    ix0, iy0, ix1, iy1 = ink_tight_bbox(rot, pad=6)
    crop = rot[iy0:iy1, ix0:ix1]

    cv2.imwrite(str(out_dir / "original.png"), crop)
    out_h = int(round(crop.shape[0] * TARGET_W / crop.shape[1]))
    scan = cv2.resize(crop, (TARGET_W, out_h), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(out_dir / "scan.png"), scan)

    meta = {
        "source": str(src),
        "deskewDeg": round(angle, 2),
        "workingSize": [TARGET_W, out_h],
    }
    (out_dir / "_ingest-meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"deskew {angle:+.2f}° -> {out_dir / 'scan.png'} {TARGET_W}x{out_h}")
    return TARGET_W, out_h, angle


def main() -> None:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "incoming/receipt-20261130-164628.png"
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "lowes-lubbock-live"
    rot = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    ingest(src, out, rot)


if __name__ == "__main__":
    main()