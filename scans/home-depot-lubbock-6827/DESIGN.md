# The Home Depot — Lubbock #6827 (East)

## Source

- **PDF:** `_src\kentucky-psc\PSC_3-9c_Part_11.pdf` (page 123, 0-based index 122)
- **Working scan:** `scan.png` at 576×2262 px (80mm-class thermal width 576)
- **Layout reference:** thermal slip from Kentucky PSC exhibit (`THE HOME DEPOT (KY store on scan)`)

## Lubbock seed (editable chrome)

Register layout matches chain-wide POS printing; only the merchant block below is Lubbock-specific until you replace `scan.png` with a Lubbock purchase image.

| Field | Seeded value |
|-------|----------------|
| Store # | 6827 |
| Street | 2615 50TH STREET |
| City/ST/ZIP | LUBBOCK, TX 79413 |
| Phone | 8067914102 |
| Tax | 8.25% (Lubbock combined) |

## Fonts

Pending overlay QA. Start with **Share Tech Mono** or thermal matrix substitute per `scans/walmart-supercenter-lubbock/DESIGN.md`.

## Next steps

1. Open `scans/_overlay/index.html` and load this `scan.png` once `template.html` exists.
2. Optional: drop a MyLowe's / Home Depot Purchase History receipt as `original.png` and re-run ingest.
