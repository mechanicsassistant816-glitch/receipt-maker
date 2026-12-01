"""Downscale rendered pages for quick visual inspection."""
import os

import pymupdf

BASE = os.path.dirname(__file__)
OUT = os.path.join(BASE, "_measure", "preview")
os.makedirs(OUT, exist_ok=True)

doc = pymupdf.open(os.path.join(BASE, "_src", "psc-invoices.pdf"))
for i in [0, 7, 10, 23, 41, 57, 61, 62, 69, 72]:
    page = doc[i]
    pix = page.get_pixmap(dpi=80)
    pix.save(os.path.join(OUT, f"p{i:03d}.png"))
    print("p", i, pix.width, pix.height)
