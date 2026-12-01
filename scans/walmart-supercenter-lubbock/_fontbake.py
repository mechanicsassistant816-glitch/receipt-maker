"""Score candidate fonts against scan ink and build a scan-traced matrix TTF."""
from __future__ import annotations

import tarfile
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = Path(r"C:\reciept-maker\reciept\scans\walmart-supercenter-lubbock")
TRY = ROOT / "_fonttry"
MEAS = ROOT / "_measure"
ASSETS = ROOT / "assets" / "fonts"
MEAS.mkdir(exist_ok=True)

PITCH = 12.135
CELL_W, CELL_H, DESC = 12, 22, 4
CANON_H = CELL_H + DESC  # 26
INK = 148

# Known 37-col (or shorter) lines on the 576 working copy
LINES = [
    # y0, y1, x0, text
    (68, 89, 50, "Give us feedback @ survey.walmart.com"),
    (95, 110, 50, "Thank you! ID #:7WSY1Q1HK3NM"),
    (188, 206, 220, "WM Supercenter"),
    (214, 237, 178, "806-698-6394 Mgr. TBD"),
    (240, 258, 233, "6315 82ND ST"),
    (267, 285, 209, "LUBBOCK TX 79424"),
    (298, 319, 73, "ST# 04299 OP# 009008 TE# 08 TR# 01687"),
    (353, 372, 221, "# ITEMS SOLD 3"),
    (385, 403, 135, "TC# 1878 8360 8795 0958 3498"),
    (552, 572, 48, "NRD GUM CLUS 079200049050      1.98 X"),
    (577, 597, 47, "NK MINI 2PK  810162292530      4.96 X"),
    (634, 652, 231, "SUBTOTAL"),
    (661, 679, 231, "TAX1  8.2500 %"),
    (686, 703, 231, "TOTAL"),
    (712, 731, 230, "DEBIT TEND"),
    (739, 757, 231, "CHANGE DUE"),
    (771, 792, 48, "EFT DEBIT  PAY FROM PRIMARY"),
    (797, 819, 48, "10.20 TOTAL PURCHASE"),
    (822, 844, 47, "US DEBIT- 6307 I 2"),
    (849, 870, 47, "REF # ULEI36627608"),
    (873, 896, 47, "NETWORK ID. 0005 APPL CODE 24RPA0"),
    (900, 921, 46, "AID A0000000042203"),
    (927, 947, 47, "TERMINAL # 27105908"),
    (953, 977, 46, "*No Signature Required"),
    (1135, 1157, 150, "Scan to start a trial"),
    (1186, 1210, 86, "Low prices You Can Trust. Every Day."),
]


def load_gray() -> np.ndarray:
    return np.asarray(Image.open(ROOT / "scan.png").convert("L"), dtype=np.float32)


def parse_bdf(path: Path) -> dict[str, np.ndarray]:
    glyphs: dict[str, np.ndarray] = {}
    encoding = None
    rows: list[str] = []
    in_bitmap = False
    bbx = (12, 24, 0, 0)
    for raw in path.read_text(encoding="latin-1").splitlines():
        line = raw.strip()
        if line.startswith("BBX "):
            p = line.split()
            bbx = (int(p[1]), int(p[2]), int(p[3]), int(p[4]))
        elif line.startswith("ENCODING "):
            encoding = int(line.split()[1])
        elif line == "BITMAP":
            in_bitmap = True
            rows = []
        elif line == "ENDCHAR":
            if encoding and 32 <= encoding < 127 and rows:
                w, h = bbx[0], len(rows)
                bits = np.zeros((h, max(w, 1)), dtype=np.uint8)
                for y, hexrow in enumerate(rows):
                    val = int(hexrow, 16)
                    nbits = len(hexrow) * 4
                    for x in range(min(w, nbits)):
                        if val & (1 << (nbits - 1 - x)):
                            bits[y, x] = 1
                glyphs[chr(encoding)] = bits
            encoding = None
            in_bitmap = False
        elif in_bitmap:
            rows.append(line)
    return glyphs


def render_bitmap_font(text: str, glyphs: dict[str, np.ndarray], box_w: int, box_h: int) -> np.ndarray:
    canvas = np.full((box_h, box_w), 255, dtype=np.uint8)
    n = max(1, len(text))
    # scale each glyph to cell that tiles box_w
    cell = box_w / n
    sample = next(iter(glyphs.values()))
    gh, gw = sample.shape
    scale = min(box_h / gh, cell / max(gw, 1))
    tw, th = max(1, int(round(gw * scale))), max(1, int(round(gh * scale)))
    for i, ch in enumerate(text):
        g = glyphs.get(ch)
        if g is None:
            continue
        im = Image.fromarray((1 - g) * 255).resize((tw, th), Image.Resampling.NEAREST)
        arr = np.asarray(im)
        x = int(round(i * cell + (cell - tw) / 2))
        y = max(0, (box_h - th) // 2)
        x1, y1 = min(box_w, x + tw), min(box_h, y + th)
        canvas[y:y1, x:x1] = arr[: y1 - y, : x1 - x]
    return canvas


def render_ttf(text: str, font_path: Path, size: int, box_w: int, box_h: int) -> np.ndarray:
    font = ImageFont.truetype(str(font_path), size=size)
    # per-char placement so we can apply tracking to hit box_w
    probe = Image.new("L", (4, 4), 255)
    d = ImageDraw.Draw(probe)
    raw_w = d.textlength(text, font=font)
    n = max(1, len(text) - 1)
    extra = (box_w - raw_w) / n if n else 0
    img = Image.new("L", (box_w, box_h), 255)
    dr = ImageDraw.Draw(img)
    x = 0.0
    # vertical: sit similar to scan (small top bearing)
    bbox = font.getbbox("H")
    glyph_h = (bbox[3] - bbox[1]) if bbox else size
    y = max(0, int((box_h - glyph_h) / 2 - (bbox[1] if bbox else 0)))
    for i, ch in enumerate(text):
        dr.text((x, y), ch, font=font, fill=0)
        x += d.textlength(ch, font=font) + extra
    return np.asarray(img)


def ink_mad(a: np.ndarray, b: np.ndarray) -> float:
    ia = np.clip(200 - a.astype(np.float32), 0, 255)
    ib = np.clip(200 - b.astype(np.float32), 0, 255)
    return float(np.mean(np.abs(ia - ib)))


def score_render(name: str, render, scan: np.ndarray) -> float:
    scores = []
    for y0, y1, x0, text in LINES[:8]:
        box_h = y1 - y0 + 1
        box_w = int(round(len(text) * PITCH))
        crop = scan[y0 : y1 + 1, x0 : x0 + box_w]
        if crop.shape[1] < 8:
            continue
        try:
            rend = render(text, crop.shape[1], crop.shape[0])
        except Exception:
            continue
        if rend.shape != crop.shape:
            rend = np.asarray(Image.fromarray(rend).resize(crop.shape[::-1], Image.Resampling.NEAREST))
        scores.append(ink_mad(rend, crop))
    return float(np.mean(scores)) if scores else 999.0


def _align_to(ref: np.ndarray, sample: np.ndarray) -> np.ndarray:
    best = sample
    best_err = float(np.mean(np.abs(sample.astype(np.float32) - ref)))
    pad = np.pad(sample.astype(np.float32), 2, mode="edge")
    rh, rw = ref.shape
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            sl = pad[2 + dy : 2 + dy + rh, 2 + dx : 2 + dx + rw]
            if sl.shape != ref.shape:
                continue
            err = float(np.mean(np.abs(sl - ref)))
            if err < best_err:
                best_err = err
                best = sl
    return best


def extract_scan_glyphs(scan576: np.ndarray) -> dict[str, np.ndarray]:
    hires_path = ROOT / "scan-hires.png"
    if hires_path.exists():
        src = np.asarray(Image.open(hires_path).convert("L"), dtype=np.float32)
        scale = src.shape[1] / scan576.shape[1]
    else:
        src = scan576
        scale = 1.0
    pitch = PITCH * scale
    buckets: dict[str, list[np.ndarray]] = defaultdict(list)
    for y0, y1, x0, text in LINES:
        if (y1 - y0 + 1) < 18:
            continue
        sy0 = int(round(y0 * scale))
        sy1 = int(round((y1 + 1) * scale))
        sx0 = x0 * scale
        for i, ch in enumerate(text):
            if ch == " ":
                continue
            xa = sx0 + i * pitch
            xb = xa + pitch
            sl = src[sy0:sy1, int(round(xa)) : int(round(xb))]
            if sl.size == 0 or sl.shape[1] < 6 or sl.shape[0] < 10:
                continue
            cell = np.asarray(
                Image.fromarray(sl.astype(np.uint8)).resize((CELL_W, CELL_H), Image.Resampling.BOX)
            )
            buckets[ch].append(cell.astype(np.float32))
    glyphs = {}
    for ch, samples in buckets.items():
        ref = samples[0]
        aligned = [ref] + [_align_to(ref, s) for s in samples[1:]]
        med = np.median(np.stack(aligned, 0), 0)
        canvas = np.full((CANON_H, CELL_W), 255, dtype=np.float32)
        canvas[:CELL_H] = med
        glyphs[ch] = canvas
    glyphs.setdefault(" ", np.full((CANON_H, CELL_W), 255, dtype=np.float32))
    return glyphs


def fill_missing_from_bdf(glyphs: dict[str, np.ndarray], bdf_glyphs: dict[str, np.ndarray]) -> None:
    for code in range(33, 127):
        ch = chr(code)
        if ch in glyphs:
            continue
        src = bdf_glyphs.get(ch)
        if src is None:
            continue
        im = Image.fromarray((1 - src) * 255).resize((CELL_W, CELL_H), Image.Resampling.NEAREST)
        canvas = np.full((CANON_H, CELL_W), 255, dtype=np.float32)
        canvas[:CELL_H] = np.asarray(im)
        glyphs[ch] = canvas


def threshold_glyph(gray: np.ndarray, cut: float = INK) -> np.ndarray:
    return (gray < cut).astype(np.uint8)


def build_ttf(glyphs_gray: dict[str, np.ndarray], out: Path) -> None:
    px = 48
    upem = CELL_H * px  # 1056 — font-size 22px paints 1 bitmap row per CSS px
    # 37 cols * 12.189px = 451px, so no letter-spacing (fractional tracking smears pixels)
    advance = round(upem * (451 / 37) / 22)
    fb = FontBuilder(upem, isTTF=True)
    fb.setupGlyphOrder([".notdef", "space"] + [f"uni{ord(ch):04X}" for ch in sorted(glyphs_gray) if ch != " "])
    cmap = {32: "space"}
    for ch in glyphs_gray:
        if ch != " ":
            cmap[ord(ch)] = f"uni{ord(ch):04X}"
    fb.setupCharacterMap(cmap)

    def pixel_glyph(bits: np.ndarray):
        pen = TTGlyphPen(None)
        h, w = bits.shape
        for y in range(h):
            for x in range(w):
                if not bits[y, x]:
                    continue
                # baseline at row CELL_H (bottom of caps); rows below are descenders
                top = (CELL_H - y) * px
                x0 = x * px
                y0 = top - px
                pen.moveTo((x0, y0))
                pen.lineTo((x0 + px, y0))
                pen.lineTo((x0 + px, y0 + px))
                pen.lineTo((x0, y0 + px))
                pen.closePath()
        return pen.glyph()

    empty = np.zeros((CANON_H, CELL_W), dtype=np.uint8)
    glyf = {".notdef": pixel_glyph(empty), "space": pixel_glyph(empty)}
    metrics = {".notdef": (advance, 0), "space": (advance, 0)}
    for ch, gray in glyphs_gray.items():
        name = "space" if ch == " " else f"uni{ord(ch):04X}"
        bits = threshold_glyph(gray)
        glyf[name] = pixel_glyph(bits)
        metrics[name] = (advance, 0)

    fb.setupGlyf(glyf)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=upem, descent=-DESC * px)
    fb.setupOS2(
        sTypoAscender=upem,
        sTypoDescender=-DESC * px,
        sTypoLineGap=0,
        usWinAscent=upem,
        usWinDescent=DESC * px,
        sxHeight=int(upem * 0.7),
        sCapHeight=upem,
    )
    fb.setupPost()
    fb.setupNameTable(
        {
            "familyName": "Receipt Matrix",
            "styleName": "Regular",
            "uniqueFontIdentifier": "Receipt Matrix scan-traced",
            "fullName": "Receipt Matrix Regular",
            "psName": "ReceiptMatrix-Regular",
            "version": "Version 1.000",
        }
    )
    fb.save(str(out))


def save_sheet(glyphs_gray: dict[str, np.ndarray], path: Path) -> None:
    chars = "".join(sorted(glyphs_gray, key=lambda c: (not c.isalnum(), c)))
    cols = 16
    rows = (len(chars) + cols - 1) // cols
    sheet = Image.new("L", (cols * (CELL_W + 2) + 2, rows * (CANON_H + 2) + 2), 240)
    for i, ch in enumerate(chars):
        r, c = divmod(i, cols)
        g = threshold_glyph(glyphs_gray[ch])
        im = Image.fromarray((1 - g) * 255)
        sheet.paste(im, (2 + c * (CELL_W + 2), 2 + r * (CANON_H + 2)))
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.Resampling.NEAREST).save(path)


def overlay_line(scan: np.ndarray, y0: int, y1: int, x0: int, text: str, glyphs: dict[str, np.ndarray], path: Path) -> None:
    box_w = int(round(len(text) * PITCH))
    crop = scan[y0 : y1 + 1, x0 : x0 + box_w]
    rend = np.full(crop.shape, 255, dtype=np.uint8)
    for i, ch in enumerate(text):
        g = glyphs.get(ch)
        if g is None:
            continue
        bits = threshold_glyph(g[:CELL_H])
        im = Image.fromarray((1 - bits) * 255).resize(
            (max(1, int(round(PITCH))), crop.shape[0]), Image.Resampling.NEAREST
        )
        x = int(round(i * PITCH))
        sl = np.asarray(im)
        x1 = min(rend.shape[1], x + sl.shape[1])
        y1b = min(rend.shape[0], sl.shape[0])
        rend[:y1b, x:x1] = np.minimum(rend[:y1b, x:x1], sl[:y1b, : x1 - x])
    # difference-style: scan ink red-ish via stacking
    s = crop.astype(np.uint8)
    vis = np.stack([s, rend, np.minimum(s, rend)], axis=-1)
    Image.fromarray(vis).resize((vis.shape[1] * 2, vis.shape[0] * 2), Image.Resampling.NEAREST).save(path)


def main() -> None:
    scan = load_gray()
    results: list[tuple[float, str]] = []

    # local TTFs
    local = [
        ROOT / "assets" / "fonts" / "ShareTechMono-Regular.ttf",
        ROOT / "assets" / "fonts" / "IBMPlexMono-Regular.ttf",
    ]
    downloaded = list(TRY.glob("*.ttf"))
    for path in local + downloaded:
        if not path.exists():
            continue
        for size in (20, 21, 22, 23):
            def make(p=path, s=size):
                return lambda text, w, h: render_ttf(text, p, s, w, h)

            sc = score_render(f"{path.name}@{size}", make(), scan)
            results.append((sc, f"{path.name} @{size}px"))
            print(f"{sc:6.2f}  {path.name} @{size}px")

    bdf = TRY / "thermal-sans-mono" / "thermal-sans-mono-24" / "thermal-sans-mono-24.bdf"
    if bdf.exists():
        bdf_glyphs = parse_bdf(bdf)
        print("bdf glyphs", len(bdf_glyphs))
        sc = score_render("thermal-sans-24", lambda t, w, h: render_bitmap_font(t, bdf_glyphs, w, h), scan)
        results.append((sc, "thermal-sans-mono-24"))
        print(f"{sc:6.2f}  thermal-sans-mono-24")

    print("\n--- extracting scan glyphs ---")
    traced = extract_scan_glyphs(scan)
    if bdf.exists():
        fill_missing_from_bdf(traced, parse_bdf(bdf))
    print("unique chars", len(traced), "".join(sorted(traced)))
    save_sheet(traced, MEAS / "glyph-sheet.png")
    overlay_line(scan, 298, 319, 73, "ST# 04299 OP# 009008 TE# 08 TR# 01687", traced, MEAS / "font-st.png")
    overlay_line(scan, 68, 89, 50, "Give us feedback @ survey.walmart.com", traced, MEAS / "font-survey.png")
    overlay_line(scan, 552, 572, 48, "NRD GUM CLUS 079200049050      1.98 X", traced, MEAS / "font-item.png")

    def render_traced(text, w, h, g=traced):
        canvas = np.full((h, w), 255, dtype=np.uint8)
        for i, ch in enumerate(text):
            glyph = g.get(ch)
            if glyph is None:
                continue
            bits = threshold_glyph(glyph[:CELL_H])
            im = Image.fromarray((1 - bits) * 255).resize(
                (max(1, int(round(PITCH))), h), Image.Resampling.NEAREST
            )
            x = int(round(i * (w / max(1, len(text)))))
            sl = np.asarray(im)
            x1 = min(w, x + sl.shape[1])
            canvas[: min(h, sl.shape[0]), x:x1] = np.minimum(
                canvas[: min(h, sl.shape[0]), x:x1], sl[: min(h, sl.shape[0]), : x1 - x]
            )
        return canvas

    sc = score_render("scan-traced", render_traced, scan)
    results.append((sc, "SCAN-TRACED"))
    print(f"{sc:6.2f}  SCAN-TRACED")

    out = ASSETS / "ReceiptMatrix-Regular.ttf"
    build_ttf(traced, out)
    print("wrote", out, out.stat().st_size)

    results.sort()
    print("\n=== best ===")
    for sc, name in results[:12]:
        print(f"{sc:6.2f}  {name}")


if __name__ == "__main__":
    main()
