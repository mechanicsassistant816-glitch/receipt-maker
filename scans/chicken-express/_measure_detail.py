"""Upscale key bands, extract logo, measure pitch, trim bottom."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
SCAN = ROOT / "scan.png"
MEAS = ROOT / "_measure"
ASSETS = ROOT / "assets"


def ink_span(gray: np.ndarray, y0: int, y1: int, thr: int = 130) -> tuple[int, int]:
    band = gray[y0:y1]
    xs = np.where((band < thr).any(axis=0))[0]
    return int(xs[0]), int(xs[-1])


def runs(row: np.ndarray, thr: float = 0.15) -> list[tuple[int, int]]:
    ink = row > thr
    out = []
    on = False
    s = 0
    for i, v in enumerate(ink):
        if v and not on:
            on, s = True, i
        elif not v and on:
            on = False
            out.append((s, i - 1))
    if on:
        out.append((s, len(ink) - 1))
    return out


def main() -> None:
    MEAS.mkdir(exist_ok=True)
    ASSETS.mkdir(exist_ok=True)
    scan = Image.open(SCAN).convert("RGB")
    g = np.asarray(scan.convert("L"), dtype=np.float32)
    h, w = g.shape
    print("scan", w, h)

    regions = {
        "logo": (90, 215, 80, 480),
        "store": (210, 330, 20, 560),
        "stars": (320, 370, 20, 560),
        "register": (390, 470, 20, 560),
        "paid": (470, 510, 80, 500),
        "here": (505, 545, 0, 575),
        "seat": (575, 620, 80, 500),
        "combo1": (600, 750, 0, 500),
        "dash1": (730, 770, 0, 575),
        "counter": (760, 830, 0, 575),
        "combo2": (820, 920, 0, 575),
        "total": (900, 980, 0, 575),
        "bottom": (960, 1012, 0, 575),
    }

    report = {}
    for name, (y0, y1, x0, x1) in regions.items():
        y0, y1 = max(0, y0), min(h, y1)
        x0, x1 = max(0, x0), min(w, x1)
        crop = scan.crop((x0, y0, x1, y1))
        crop.save(MEAS / f"reg_{name}.png")
        big = crop.resize((crop.size[0] * 3, crop.size[1] * 3), Image.Resampling.NEAREST)
        ImageOps.autocontrast(big.convert("L")).save(MEAS / f"reg_{name}_x3.png")
        xs0, xs1 = ink_span(g, y0, y1)
        report[name] = {"box": [x0, y0, x1, y1], "ink": [xs0, xs1, xs1 - xs0 + 1]}
        print(f"{name:10s} ink x={xs0:3d}-{xs1:3d} w={xs1 - xs0 + 1:3d}")

    # Trim bottom: last strong text row
    row_ink = (g < 125).mean(axis=1)
    last = 0
    for y in range(h - 1, 200, -1):
        if row_ink[y] > 0.03:
            last = y
            break
    print("last ink row", last)
    # keep a little paper
    trim_h = min(h, last + 28)
    # don't trim if last is the leftover counter (wide brown)
    # check if bottom 80px is mostly paper-white
    bottom = g[trim_h - 40 : trim_h]
    print("bottom mean", float(bottom.mean()))

    if trim_h < h - 10:
        trimmed = scan.crop((0, 0, w, trim_h))
        trimmed.save(SCAN)
        print("trimmed scan to", trimmed.size)
        scan = trimmed
        g = np.asarray(scan.convert("L"), dtype=np.float32)

    # Logo isolate: crop measured logo, threshold
    lx0, ly0, lx1, ly1 = 90, 95, 460, 220
    logo = scan.crop((lx0, ly0, lx1, ly1))
    lg = np.asarray(logo.convert("L"))
    # ink = dark
    alpha = np.where(lg < 140, 255, 0).astype(np.uint8)
    # tighten bbox
    ys, xs = np.where(alpha > 0)
    if xs.size:
        pad = 4
        bx0, by0 = max(0, xs.min() - pad), max(0, ys.min() - pad)
        bx1, by1 = min(logo.size[0], xs.max() + 1 + pad), min(logo.size[1], ys.max() + 1 + pad)
        rgb = np.zeros((by1 - by0, bx1 - bx0, 4), dtype=np.uint8)
        rgb[:, :, 0:3] = 0
        rgb[:, :, 3] = alpha[by0:by1, bx0:bx1]
        Image.fromarray(rgb, "RGBA").save(ASSETS / "logo.png")
        print("logo", rgb.shape[1], rgb.shape[0])

    # Character pitch from REGISTER line (y 404-456)
    y0, y1 = 404, 456
    band = (g[y0:y1] < 130).mean(axis=0)
    r = runs(band, 0.12)
    print("register-ish runs", len(r), "first5", r[:5], "last5", r[-5:])

    # HERE line y 515-537
    y0, y1 = 515, 537
    band = (g[y0:y1] < 130).mean(axis=0)
    r = runs(band, 0.10)
    print("HERE runs", len(r))
    print(r)

    # stars y 334-354
    y0, y1 = 334, 354
    band = (g[y0:y1] < 130).mean(axis=0)
    r = runs(band, 0.12)
    print("stars runs", len(r), "span", r[0][0] if r else None, r[-1][1] if r else None)

    # dash around 740
    for y0, y1, label in [(740, 762, "dashA"), (697, 738, "dashB")]:
        band = (g[y0:y1] < 130).mean(axis=0)
        r = runs(band, 0.10)
        print(label, "runs", len(r), "span", (r[0][0], r[-1][1]) if r else None)

    (MEAS / "detail.json").write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
