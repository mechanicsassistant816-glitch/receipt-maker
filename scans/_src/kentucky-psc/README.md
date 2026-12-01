# Kentucky PSC public exhibits (receipt layout references)

Downloaded for scan-to-template ingest. Re-run:

```bash
python scans/_ingest_psc_ky.py
```

| File | Case | Contents |
|------|------|----------|
| `PSC_2-58_Invoices_Part_2.pdf` | 2025-00354 | Lowe's thermal scans (ingest uses page index 10) |
| `PSC_3-9c_Part_11.pdf` | 2022-00432 | Home Depot thermal scan (ingest uses page index 122) |

Merchant headers on the scans are **Kentucky**; `TEMPLATE-SPEC.json` in each `*-lubbock-*` folder seeds **Lubbock, TX** store fields.