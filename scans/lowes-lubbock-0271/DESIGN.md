# Lowe's Home Centers — Lubbock #0271

## Source

- **PDF:** `_src\kentucky-psc\PSC_2-58_Invoices_Part_2.pdf` (page 11, 0-based index 10)
- **Working scan:** `scan.png` at 576×791 px (80mm-class thermal width 576)
- **Layout reference:** thermal slip from Kentucky PSC exhibit (`Lowe's HOME CENTERS, LLC (KY store on scan)`)

## Lubbock seed (editable chrome)

Register layout matches chain-wide POS printing; only the merchant block below is Lubbock-specific until you replace `scan.png` with a Lubbock purchase image.

| Field | Seeded value |
|-------|----------------|
| Store # | 0271 |
| Street | 5022 WEST LOOP 289 |
| City/ST/ZIP | LUBBOCK, TX 79424 |
| Phone | 8067913000 |
| Tax | 8.25% (Lubbock combined) |

## Fonts

Pending overlay QA. Start with **Share Tech Mono** or thermal matrix substitute per `scans/walmart-supercenter-lubbock/DESIGN.md`.

## Overlay QA

```bash
node scans/lowes-lubbock-0271/_serve.mjs
```

Open http://127.0.0.1:8788/overlay.html — `template.html` matches the PSC scan text. In the React app choose **PSC reference (Murray KY)**; overlay uses `scans/lowe-s-home-centers/scan.png`.

## Next steps

1. Tune typography in the app with **Scan overlay** enabled (Lowe's tab).
2. Optional: replace `original.png` with a Lubbock Purchase History image and re-run `scans/_ingest_psc_ky.py`.
