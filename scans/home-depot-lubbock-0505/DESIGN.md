# The Home Depot — Lubbock #0505 (West Loop)

## Source

- **PDF:** `_src\kentucky-psc\PSC_3-9c_Part_11.pdf` (page 123, 0-based index 122)
- **Working scan:** `scan.png` at 576×2262 px (80mm-class thermal width 576)
- **Layout reference:** thermal slip from Kentucky PSC exhibit (`THE HOME DEPOT (KY store on scan)`)

## Lubbock seed (editable chrome)

Register layout matches chain-wide POS printing; only the merchant block below is Lubbock-specific until you replace `scan.png` with a Lubbock purchase image.

| Field | Seeded value |
|-------|----------------|
| Store # | 0505 |
| Street | 5801 W LOOP 289 |
| City/ST/ZIP | LUBBOCK, TX 79414 |
| Phone | 8067881484 |
| Tax | 8.25% (Lubbock combined) |

## Fonts

Pending overlay QA. Start with **Share Tech Mono** or thermal matrix substitute per `scans/walmart-supercenter-lubbock/DESIGN.md`.

## Overlay QA

```bash
node scans/home-depot-lubbock-0505/_serve.mjs
```

Open http://127.0.0.1:8789/overlay.html — long slip (~2262 px); scroll to compare survey footer.

## Next steps

1. Use the **Home Depot** tab in the app with scan overlay for layout tuning.
2. Switch preset to **#6827** in the editor for East Lubbock addressing (same layout ref in `scans/home-depot-lubbock-6827/`).
