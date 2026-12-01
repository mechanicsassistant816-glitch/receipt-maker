"""Fetch Kentucky PSC receipt scans, normalize to scan.png, seed Lubbock store fields."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass

import cv2
import numpy as np
import pymupdf

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "_src", "kentucky-psc")

LOWS_PDF = os.path.join(SRC, "PSC_2-58_Invoices_Part_2.pdf")
HD_PDF = os.path.join(SRC, "PSC_3-9c_Part_11.pdf")


@dataclass
class Pick:
    pdf: str
    page: int
    label: str


def page_text(doc: pymupdf.Document, index: int) -> str:
    return doc[index].get_text().upper()


def score_lowes(text: str) -> int:
    score = 0
    if "LOWE" in text and "HOME CENT" in text:
        score += 10
    if "SALES#" in text or "SALES#" in text.replace(" ", ""):
        score += 5
    if "SUBTOTAL" in text:
        score += 2
    if "- SALE -" in text or " SALE " in text:
        score += 2
    if "INVOICE" in text and "TOTAL" in text:
        score += 1
    return score


def score_home_depot(text: str) -> int:
    score = 0
    if "HOME DEPOT" in text:
        score += 12
    if "SALES TAX" in text or "SUBTOTAL" in text:
        score += 3
    if "SELF CHECKOUT" in text:
        score += 2
    if "RETURN POLICY" in text or "DID WE NAIL" in text:
        score += 2
    return score


def best_page(pdf_path: str, scorer) -> int:
    doc = pymupdf.open(pdf_path)
    best_i, best_s = 0, -1
    for i in range(doc.page_count):
        s = scorer(page_text(doc, i))
        if s > best_s:
            best_s, best_i = s, i
    doc.close()
    if best_s <= 0:
        raise RuntimeError(f"No matching pages in {pdf_path}")
    return best_i


def pixmap_to_bgr(pix: pymupdf.Pixmap) -> np.ndarray:
    if pix.n > 4:
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
    if pix.n == 4:
        return cv2.cvtColor(arr, cv2.COLOR_RGBA2BGR)
    return cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)


def stack_receipt_bitmaps(doc: pymupdf.Document, page: pymupdf.Page) -> np.ndarray | None:
    """Some PSC pages split one thermal slip into two embedded JPEG strips."""
    infos = page.get_image_info(xrefs=True)
    strips: list[tuple[float, np.ndarray]] = []
    for info in infos:
        xref = info.get("xref")
        if not xref:
            continue
        pix = pymupdf.Pixmap(doc, xref)
        if pix.width < 200 or pix.height < 400:
            continue
        if pix.height < pix.width * 0.8:
            continue
        bbox = info.get("bbox") or (0, 0, 0, 0)
        strips.append((float(bbox[1]), pixmap_to_bgr(pix)))
    if len(strips) < 2:
        return None
    strips.sort(key=lambda t: t[0])
    top = strips[0][1]
    bottom = strips[1][1]
    if abs(top.shape[1] - bottom.shape[1]) > 40:
        return None
    width = min(top.shape[1], bottom.shape[1])
    top = top[:, :width]
    bottom = bottom[:, :width]
    return np.vstack([top, bottom])


def crop_filing_page_receipt(img: np.ndarray) -> np.ndarray:
    """Receipt sits on the left side of utility exhibit pages."""
    h, w = img.shape[:2]
    left = img[:, : int(w * 0.62)]
    gray = cv2.cvtColor(left, cv2.COLOR_BGR2GRAY)
    row_ink = (gray < 175).mean(axis=1)
    idx = np.where(row_ink > 0.008)[0]
    if len(idx) < 10:
        return left
    y0 = max(0, int(idx[0]) - 12)
    y1 = min(h, int(idx[-1]) + 8)
    # Drop PSC exhibit caption/footer below the thermal slip.
    tail = gray[y0:y1, :]
    for row in range(tail.shape[0] - 40, 40, -1):
        line = tail[row : row + 3, :]
        if (line < 175).mean() > 0.04 and tail.shape[0] - row < 220:
            y1 = y0 + row
            break
    slice_g = gray[y0:y1, :]
    col_ink = (slice_g < 175).mean(axis=0)
    cidx = np.where(col_ink > 0.008)[0]
    if len(cidx) > 0:
        x0 = max(0, int(cidx[0]) - 10)
        x1 = min(left.shape[1], int(cidx[-1]) + 10)
        return left[y0:y1, x0:x1]
    return left[y0:y1, :]


def raster_page(pdf_path: str, page_index: int, *, mode: str = "auto") -> np.ndarray:
    doc = pymupdf.open(pdf_path)
    page = doc[page_index]

    if mode == "page":
        arr = pixmap_to_bgr(page.get_pixmap(dpi=300))
        doc.close()
        return crop_filing_page_receipt(arr)

    if mode in ("auto", "stack"):
        stacked = stack_receipt_bitmaps(doc, page)
        if stacked is not None:
            doc.close()
            return stacked
        if mode in ("stack", "page"):
            arr = pixmap_to_bgr(page.get_pixmap(dpi=300))
            doc.close()
            return crop_filing_page_receipt(arr)

    if mode in ("auto", "embed"):
        best: tuple[int, int, np.ndarray] | None = None
        for xref, *_ in page.get_images(full=True):
            pix = pymupdf.Pixmap(doc, xref)
            area = pix.width * pix.height
            if pix.width < 200 or pix.height < 400:
                continue
            bgr = pixmap_to_bgr(pix)
            if best is None or area > best[0]:
                best = (area, xref, bgr)
        if best is not None and mode != "page":
            doc.close()
            return best[2]

    pix = page.get_pixmap(dpi=300)
    arr = pixmap_to_bgr(pix)
    doc.close()
    if mode in ("page", "auto") and "HOME DEPOT" in page.get_text().upper():
        return crop_filing_page_receipt(arr)
    return arr


def crop_receipt_strip(img: np.ndarray) -> np.ndarray:
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    h, w = gray.shape
  # Receipt paper is mid-gray/white; PSC scans sit on a lighter sheet.
    mask = ((gray > 55) & (gray < 245)).astype(np.uint8) * 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((31, 31), np.uint8))
    cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        return img
    x, y, cw, ch = cv2.boundingRect(max(cnts, key=cv2.contourArea))
    aspect = ch / max(cw, 1)
    if aspect < 0.35 or aspect > 6.0:
        col = (gray > 140).mean(axis=0)
        row = (gray > 140).mean(axis=1)

        def edges(profile: np.ndarray, thresh: float = 0.52) -> tuple[int, int]:
            idx = np.where(profile > thresh)[0]
            if len(idx) == 0:
                return 0, len(profile) - 1
            return int(idx[0]), int(idx[-1])

        cx0, cx1 = edges(col)
        ry0, ry1 = edges(row)
        pad = 4
        x = max(0, cx0 - pad)
        y = max(0, ry0 - pad)
        cw = min(w, cx1 + pad) - x
        ch = min(h, ry1 + pad) - y
    return img[y : y + ch, x : x + cw]


def deskew_small(img: np.ndarray, angle: float) -> np.ndarray:
    h, w = img.shape[:2]
    m = cv2.getRotationMatrix2D((w / 2, h / 2), angle, 1.0)
    return cv2.warpAffine(
        img, m, (w, h), flags=cv2.INTER_CUBIC, borderValue=(205, 205, 205)
    )


def already_thermal_strip(img: np.ndarray) -> bool:
    h, w = img.shape[:2]
    if h < 200 or w < 120:
        return False
    ratio = w / h
    return 0.18 <= ratio <= 0.62


def to_working_copy(
    img: np.ndarray, target_w: int = 576, *, deskew: bool = True
) -> tuple[np.ndarray, np.ndarray]:
    crop = img if already_thermal_strip(img) else crop_receipt_strip(img)
    if deskew and not already_thermal_strip(crop):
        crop = deskew_small(crop, -0.9)
        crop = crop_receipt_strip(crop)
    out_h = max(1, round(crop.shape[0] * target_w / crop.shape[1]))
    scan = cv2.resize(crop, (target_w, out_h), interpolation=cv2.INTER_AREA)
    return crop, scan


def write_bundle(
    dest: str,
    *,
    source_note: str,
    pdf: str,
    page: int,
    merchant_defaults: dict,
    tax_rate: float,
    seed_from: str,
    raster_mode: str = "auto",
    deskew: bool = True,
) -> None:
    os.makedirs(dest, exist_ok=True)
    os.makedirs(os.path.join(dest, "assets"), exist_ok=True)

    raw = raster_page(pdf, page, mode=raster_mode)
    original, scan = to_working_copy(raw, deskew=deskew)
    cv2.imwrite(os.path.join(dest, "original.png"), original)
    cv2.imwrite(os.path.join(dest, "scan.png"), scan)

    meta = {
        "source": source_note,
        "pdf": os.path.relpath(pdf, ROOT),
        "pageIndex": page,
        "workingSize": [int(scan.shape[1]), int(scan.shape[0])],
        "deskewDeg": -0.9,
        "merchantDefaultsLubbock": merchant_defaults,
        "layoutReferenceFrom": seed_from,
    }
    with open(os.path.join(dest, "_ingest-meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    spec = {
        "specVersion": "1.0.0",
        "document": {
            "id": os.path.basename(dest),
            "name": merchant_defaults.get("templateName", os.path.basename(dest)),
            "description": source_note,
            "category": "receipt",
            "sourceScan": {
                "path": f"scans/{os.path.basename(dest)}/scan.png",
                "width": int(scan.shape[1]),
                "height": int(scan.shape[0]),
                "dpi": 300,
                "notes": f"Kentucky PSC public filing page {page + 1}; header seeded for Lubbock TX.",
            },
        },
        "page": {
            "width": int(scan.shape[1]),
            "height": int(scan.shape[0]),
            "unit": "px",
            "backgroundColor": "#fefefe",
            "margins": {"top": 48, "right": 48, "bottom": 48, "left": 48},
            "columns": 42,
            "gridGutter": 0,
        },
        "typography": {
            "bodyMono": {
                "fontFamily": "Share Tech Mono",
                "fallback": "Courier New, ui-monospace, monospace",
                "fontSize": "22px",
                "fontWeight": "400",
                "lineHeight": "26px",
                "letterSpacing": "0px",
                "color": "#000000",
                "confidence": "medium",
            }
        },
        "colors": {"inkPrimary": "#000000", "paper": "#fefefe", "paperTint": "#fffdf6"},
        "variables": [
            {
                "key": k,
                "label": k,
                "type": "string",
                "defaultValue": v,
                "required": True,
            }
            for k, v in merchant_defaults.items()
            if k not in ("templateName", "taxRate")
        ]
        + [
            {
                "key": "taxRate",
                "label": "Sales tax %",
                "type": "number",
                "defaultValue": tax_rate,
                "required": True,
            }
        ],
        "blocks": [],
    }
    with open(os.path.join(dest, "TEMPLATE-SPEC.json"), "w", encoding="utf-8") as f:
        json.dump(spec, f, indent=2)

    design = f"""# {merchant_defaults.get("templateName", dest)}

## Source

- **PDF:** `{os.path.relpath(pdf, ROOT)}` (page {page + 1}, 0-based index {page})
- **Working scan:** `scan.png` at {scan.shape[1]}×{scan.shape[0]} px (80mm-class thermal width 576)
- **Layout reference:** thermal slip from Kentucky PSC exhibit (`{seed_from}`)

## Lubbock seed (editable chrome)

Register layout matches chain-wide POS printing; only the merchant block below is Lubbock-specific until you replace `scan.png` with a Lubbock purchase image.

| Field | Seeded value |
|-------|----------------|
| Store # | {merchant_defaults.get("storeNumber", "")} |
| Street | {merchant_defaults.get("address1", "")} |
| City/ST/ZIP | {merchant_defaults.get("address2", "")} |
| Phone | {merchant_defaults.get("phone", "")} |
| Tax | {tax_rate}% (Lubbock combined) |

## Fonts

Pending overlay QA. Start with **Share Tech Mono** or thermal matrix substitute per `scans/walmart-supercenter-lubbock/DESIGN.md`.

## Next steps

1. Open `scans/_overlay/index.html` and load this `scan.png` once `template.html` exists.
2. Optional: drop a MyLowe's / Home Depot Purchase History receipt as `original.png` and re-run ingest.
"""
    with open(os.path.join(dest, "DESIGN.md"), "w", encoding="utf-8") as f:
        f.write(design)

    print(f"Wrote {dest} — {scan.shape[1]}x{scan.shape[0]} from {os.path.basename(pdf)} p{page}")


def main() -> None:
    if not os.path.isfile(LOWS_PDF):
        raise SystemExit(f"Missing {LOWS_PDF}")
    if not os.path.isfile(HD_PDF):
        raise SystemExit(f"Missing {HD_PDF}")

    lowes_page = best_page(LOWS_PDF, score_lowes)
    hd_page = best_page(HD_PDF, score_home_depot)
    print("Lowe's page index:", lowes_page)
    print("Home Depot page index:", hd_page)

    write_bundle(
        os.path.join(ROOT, "lowes-lubbock-0271"),
        source_note="Kentucky PSC Case 2025-00354 exhibit PSC 2-58 Invoices Part 2 (public filing).",
        pdf=LOWS_PDF,
        page=lowes_page,
        seed_from="Lowe's HOME CENTERS, LLC (KY store on scan)",
        tax_rate=8.25,
        merchant_defaults={
            "templateName": "Lowe's Home Centers — Lubbock #0271",
            "storeName": "LOWE'S HOME CENTERS, LLC",
            "storeNumber": "0271",
            "address1": "5022 WEST LOOP 289",
            "address2": "LUBBOCK, TX 79424",
            "phone": "8067913000",
            "saleHeading": "- SALE -",
        },
    )

    write_bundle(
        os.path.join(ROOT, "home-depot-lubbock-0505"),
        source_note="Kentucky PSC Case 2022-00432 exhibit PSC 3-9(c) Part 11 (public filing).",
        pdf=HD_PDF,
        page=hd_page,
        seed_from="THE HOME DEPOT (KY store on scan)",
        tax_rate=8.25,
        raster_mode="page",
        deskew=False,
        merchant_defaults={
            "templateName": "The Home Depot — Lubbock #0505 (West Loop)",
            "storeName": "THE HOME DEPOT",
            "storeNumber": "0505",
            "address1": "5801 W LOOP 289",
            "address2": "LUBBOCK, TX 79414",
            "phone": "8067881484",
        },
    )

    write_bundle(
        os.path.join(ROOT, "home-depot-lubbock-6827"),
        source_note="Same layout reference as West Loop; merchant block seeded for East Lubbock #6827.",
        pdf=HD_PDF,
        page=hd_page,
        seed_from="THE HOME DEPOT (KY store on scan)",
        tax_rate=8.25,
        raster_mode="page",
        deskew=False,
        merchant_defaults={
            "templateName": "The Home Depot — Lubbock #6827 (East)",
            "storeName": "THE HOME DEPOT",
            "storeNumber": "6827",
            "address1": "2615 50TH STREET",
            "address2": "LUBBOCK, TX 79413",
            "phone": "8067914102",
        },
    )


if __name__ == "__main__":
    main()