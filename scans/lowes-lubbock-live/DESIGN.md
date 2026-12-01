# Lowe's Lubbock #0271 — live scan 2026-11-30

- **Source:** in-store photo (Gatorade / MT Dew, cash).
- **scan.png:** 576×2007
- **Pixel template:** `template.html` — 576px, built-in multiply overlay calibrator, auto totals, `MEASUREMENT.md`.
- **Photo source:** `original-photo.jpg` (upload via calibrator if deskewed `scan.png` is tighter).
- **Type:** **IBM Plex Mono** (`@fontsource/ibm-plex-mono`) on Lubbock scan overlay — closer to Epson ESC/P Font A than Share Tech Mono.
- **Survey block:** full 40-column asterisk frame (top rule, `*····* side borders per line, bottom rule).
- **App header:** `src/assets/lw-logo-house.png` + generated MyLowe’s QR (`qrcode.react`).
- **Source scan:** `scans/incoming/receipt-20261130-164628.png` (straightened) → `scan.png` **576×1938**, deskew ~−0.45°.
- **Survey frame:** **42** columns (`LW_FEEDBACK_COLS`), blank `*····*` rows, legal copy per slip foot.
- **App:** Lowe’s tab → **Lubbock (your scan)** → **Load sample** → enable scan overlay.

Pixel QA: `overlay.html` @ 576×2007.