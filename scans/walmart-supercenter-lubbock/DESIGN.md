# Walmart Supercenter Lubbock — design notes

Measured from `Scan_20260905_103056.jpg` (1212×2812 source → deskew −0.06° → 1216×2814 crop → 576×1333 working `scan.png`). Re-measured on the 576 working copy (ink threshold 145).

## Document

80mm-class thermal customer receipt. Printable column is **37 monospaced characters** at **12.135 px/char** (survey / ST# ink span 449px).

Paper is near-white (`#fefefe`). Ink is solid black. Top edge of the source includes the serrated tear.

This print has **two horizontal axes**:

| Axis | Center / origin | Used by |
|------|-----------------|---------|
| Content (items) | pad-left 47, mid 272.5 | Survey, items, EFT, first stamp, QR group |
| Store | mid 304.5 (`margin-left: 32px` on a 451px box) | Store block, `# ITEMS SOLD`, `TC#`, tagline, footer stamp |
| ST# | x=73 (`margin-left: 26px`) | `ST# … TR#` only — same 37-col width, paper slip / different left margin |

## Type

| Role | Face | Size / leading | Notes |
|------|------|----------------|-------|
| Body, IDs, items, totals, EFT | Share Tech Mono | 22px / 26.5px | Clean open substitute; 37 cols tracked to 451px |
| Tagline | Share Tech Mono | 22px / 26.5px | Same face |
| Walmart+ promo | Arial ExtraBold | 22px / 26px | “Get Free Delivery” measures 209px, matching scan ink |
| Wordmark | Scan crop | 257×57 at x=149, y=128 | Raster from this scan (no spark) |

The printer face is ESC/POS Font A (12×24 bitmap). A scan-traced pixel font was tried and dropped — it copied worn thermal dropouts and looked like a dry print head. Share Tech Mono is the clean open substitute (best desktop score vs this scan). Tracking fills 37 columns to 451px:

`letterSpacing = (451 − 37 × glyphWidth) / 36`

## Geometry (576×1333 working px)

Ink clusters (y0–y1, x0–x1):

- Survey L1: 68–89, 50–498 — `Give us feedback @ survey.walmart.com`
- Survey L2: 95–110, 50–389 — `Thank you! ID #:7WSY1Q1HK3NM` (28 chars; **Q** and **NM** from hires zoom)
- Wordmark: 128–184, 149–405, 257×57
- Store (centered on mid 304.5): 188 / 214 / 240 / 267
- ST#: 298–319, **73–521** (not the survey left edge)
- `# ITEMS SOLD 3`: 353–372, mid 304.5
- TC#: 385–403, 135–474
- Barcode bars: **415–524, 178–406, 228×110** — own band; first item ink starts ~525
- Items: 527 / 552 / 577, x=47–497
- Totals labels only, all start x=231 (15-col indent). **No amounts** on this scan.
- EFT: 771+; `EFT DEBIT  PAY FROM PRIMARY` (2 spaces); `10.20 TOTAL PURCHASE` (no indent)
- First stamp: 982–1009, 46–496 — `padLine(date, time, 37)` on the items axis
- QR: 1037–1131, 109–203, ~95×95; promo text 228–437
- Prompt: 1135–1157, mid ~274 (content-centered)
- Tagline: 1186, 86–517, mid 301.5 (store axis)
- Footer stamp: 1214–1238, 79–526 — same clock `21:40:10`, store axis

## Assets

- `assets/walmart-wordmark.png` — crop from this scan, logotype only
- `assets/fonts/ShareTechMono-Regular.ttf`, IBM Plex Mono Regular/Bold
- Barcode: dynamic Code39 of the Walmart base-43 TC payload, forced to 228×110 at x=178
- QR: dynamic SVG for `https://www.walmart.com/plus`

## Data vs chrome

Hardcoded chrome: survey URL, `Thank you! ID #:`, `ST# / OP# / TE# / TR#`, `# ITEMS SOLD`, `TC#`, totals labels, EFT labels, `*No Signature Required`, Walmart+ copy, tagline.

Dynamic: survey id, store fields, identifiers, TC, items, tax rate, card / REF / network / APPL / AID / terminal, date, time, QR URL.

`DATA.printTotalsAmounts` defaults to `false` so the overlay matches this scan. Set `true` to print computed 9.42 / 0.78 / 10.20.

## Overlay QA (2026-09-05, re-analysis)

Earlier “glyph fringe only / no layout jump” notes were wrong. Same-clip template-vs-scan ink compare after the retune:

| Region | Result |
|--------|--------|
| Wordmark | Match (ink-mad 1.67, shift 0) |
| Block tops | Survey 68, logo 128, store 189, ST# 299, barcode 415.5 / x=178, items 527.5, totals 634.5, EFT 772 |
| Totals | Labels only; amounts removed (they are unprinted on this scan) |
| First stamp | `08/20/26` left / `21:40:10` right, full 37-col |
| Barcode vs item 1 | Gap > 0; bars end ~524, `DR PEPPER` at 527 |
| Remaining difference | Share Tech vs POS matrix (hollow outlines on ST# / items / EFT); generated Code39 / QR modules will not cancel the printed symbols; promo face is Arial not the Walmart sans |

Serve only from `node scans/walmart-supercenter-lubbock/_serve.mjs` → `http://127.0.0.1:8787/overlay.html`.

## Assumptions

- Item 1 UPC `078000082400` is from the prior crop of this ticket (barcode sits above that line).
- Network line is `NETWORK ID. 0005 APPL CODE 24RPA0` (single spaces; width 402px = 33 chars).
