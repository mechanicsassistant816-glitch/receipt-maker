# Home Depot Lubbock #0505 — live scan 2026-11-30

- **Source:** flatbed scan `scans/incoming/receipt-20261130-172206.png` (Sour Patch Kids / cash, +180°).
- **scan.png:** 576×743
- **assets/header-band.png:** logo + “How doers get more done” cut from scan (165px tall).
- **App:** Home Depot → Receipt style **Lubbock (your scan)** → **Reset layout** → **Load sample** → overlay.

Pixel QA: open `overlay.html` at 576px (difference blend).

**React overlay** (`align-lubbock-quick.mjs hd`): score ~46.5 — `9.7px` / `lh 1.16` / pad `9×8` / tracking `-0.021em` / header-band `margin-bottom 2px` → `src/scanCalibrate.ts`.