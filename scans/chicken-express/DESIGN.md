# Chicken Express League City — design notes

Measured from the public where-e.com photo of the League City ticket (`original.jpg` 382×680 → paper crop 283×497 → deskew +0.10° → 576×960 working `scan.png`).

## Document

80mm-class restaurant **kitchen / guest ticket** (Aloha-style), not a grocery POS slip. Printable column is **40 monospaced characters**. Paper is warm gray-white (`#f7f6f2`). Ink is black thermal.

This print has one content axis: header centered, items left, TOTAL right.

## Type

| Role | Face | Size / leading | Notes |
|------|------|----------------|-------|
| Logo lockup | Scan raster | 325×114 at y=102 | Serif “Chicken”, chicken head, “EXPRESS” with rules |
| Store, meta, items, TOTAL | Share Tech Mono | 22px / 24px | Clean open substitute for ESC/POS Font A |
| Star / dash rules | Same mono | 22px / 24px | `*` × 40 and `-` × 40 |

The printer face is a worn 12×24-class matrix. Share Tech Mono is the same open substitute used on the Walmart tab.

Tracking fills 40 columns across the ~508px register ink span:

`letterSpacing = (508 − 40 × glyphWidth) / 39`

## Geometry (576×960 working px)

- Logo: 102–216, mid ~252, 325×114
- `** CHICKEN EXPRESS **`: 209–232, centered
- `1806 E Main St.`: 236–260
- `League City, TX 77573`: 262–289 (last ZIP digit clipped on the photo)
- `PH: 281-316-2804`: 290–314
- Asterisk rule: 334–354, x=35–535
- `REGISTER #1` left / `1/29/2019` right: 404–430
- `Ordr#163` left / `4:26 PM` right: 430–456
- `*** PAID ***`: 475–497, centered
- `++++ HERE ++++`: 515–537, centered
- `*** Seat 1 ***`: 585–607, centered
- `<3pc>CHICK COMB` + modifiers: 609–738
- Dash + `(2)   LRG COUNTER`: 740–762
- Dash + `<4> TENDER COMBO` + modifiers: 776–850
- `TOTAL: $17.37`: ~860–888, right

## Chrome vs data

Hardcoded chrome: `** … **` around the store name, `PH:` prefix, asterisk rule, `REGISTER #`, `Ordr#`, `*** PAID ***`, HERE ornaments, `*** Seat … ***`, dashed rules, `TOTAL:` label.

Dynamic: store name, street, city line, phone, register, order number, date, time, seat, item qty/name/modifiers, total amount.

No line prices or tax on this ticket.

## Assets

- `assets/logo.png` — thresholded lockup from this ticket (transparent)
- `assets/logo-paper.png` — same crop on paper
- `assets/fonts/ShareTechMono-Regular.ttf`
- No barcode / QR on this print

## Overlay QA

Source is a small phone photo. Difference mode will never go fully black: grain, hollow thermal glyphs, and the upscale remain. Pass the silhouette / flicker test (logo, store block, REGISTER/Ordr pair, item stack, TOTAL).

Serve `overlay.html` next to `scan.png` and `template.html`.
