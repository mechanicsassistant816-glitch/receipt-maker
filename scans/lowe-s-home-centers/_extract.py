"""Extract each page's embedded scan image to _measure/extract-N.png."""
import os

import pymupdf

BASE = os.path.dirname(__file__)
OUT = os.path.join(BASE, "_measure", "extract")
os.makedirs(OUT, exist_ok=True)

doc = pymupdf.open(os.path.join(BASE, "_src", "psc-invoices.pdf"))
for i in [0, 7, 10, 23, 41, 57, 62, 69, 72]:
    page = doc[i]
    for xref, *_ in page.get_images(full=True):
        pix = pymupdf.Pixmap(doc, xref)
        if pix.n > 4:
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        path = os.path.join(OUT, f"scan-{i:03d}.png")
        pix.save(path)
        print("wrote", path, pix.width, pix.height)
