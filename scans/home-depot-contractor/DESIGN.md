# Home Depot contractor / survey receipt

Layout source: user photo (store 6574, self checkout, Mastercard, return policy + survey).

- **Scan:** `scan.png` (576×1759)
- **Header (raster):** `assets/header-band.png` — rows 0–132 cut from scan (logo + slogan)
- **Logo-only crop:** `assets/logo-cut.png`
- **Overlay QA:** `node _serve.mjs` → http://127.0.0.1:8790/overlay.html (difference blend)
- **App:** `src/assets/hd-header-band-contractor.png` when Contractor + scan header enabled