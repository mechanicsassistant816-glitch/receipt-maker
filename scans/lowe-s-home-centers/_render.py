"""Render PDF pages containing Lowe's thermal receipts to PNG at high DPI."""
import os
import sys

import pymupdf

SRC = os.path.join(os.path.dirname(__file__), "_src", "psc-invoices.pdf")
OUT = os.path.join(os.path.dirname(__file__), "_measure")
os.makedirs(OUT, exist_ok=True)

doc = pymupdf.open(SRC)
print("pages:", doc.page_count)

hits = []
for i, page in enumerate(doc):
    text = page.get_text().upper()
    if "SALES#" in text or "TOTAL TAX" in text or "HOME CENTERS" in text:
        hits.append(i)
print("hit pages:", hits)

for i in hits:
    page = doc[i]
    pix = page.get_pixmap(dpi=300)
    path = os.path.join(OUT, f"page-{i:03d}.png")
    pix.save(path)
    print("wrote", path, pix.width, pix.height)
