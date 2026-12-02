# Abliterated: Layout Cloner → ReceiptImportBundle adapter

Run on **Abliterated** where Layout Cloner and the LLM already live.

## Deliverables

1. **Public URL** — reverse proxy (Caddy/nginx) to the cloner UI; first line of Windows `cloner.url` beside `ReceiptMaker.exe` must match this URL.
2. **Export adapter** — map cloner internal JSON to `ReceiptImportBundle` v1 ([schema](./receipt-import-bundle-v1.schema.json)).
3. **QA gate** — headless render + pixel diff vs normalized scan; set `qaReport.passed` and `inkDiffPercent` before export (mirror `scripts/qa-pixel-diff.mjs`).

## Adapter mapping checklist

| Cloner output | Bundle field |
|---------------|--------------|
| Job id / slug | `templateId` |
| Human title | `displayName` |
| Measured spec | `spec` (TEMPLATE-SPEC shape) |
| OCR / LLM fields | `initialData` |
| Block nudges | `layout` |
| Working scan bytes | `scan.base64` |
| Logo crops | `assets[]` |
| Overlay tuning | `overlay` + `spec.qa.overlayAlignment` |
| Diff metrics | `qaReport` |

## Validate before POST

```bash
# Example: validate with ajv-cli on Abliterated
ajv validate -s receipt-import-bundle-v1.schema.json -d out/bundle.json
```

## Pipeline stages (server-side)

1. Ingest — deskew/crop (`scans/_ingest_photo_receipt.py` patterns).
2. Measure — bands, `bbox`, columns → `spec.page` + `spec.blocks`.
3. Typography — token candidates + `scaleX` / `letter-spacing`.
4. Assets — PNG extraction → `assets[]`.
5. LLM — fill `variables`, `initialData`, block `content` templates (after CV anchors).
6. Render loop — tune until `inkDiffPercent` ≤ threshold (mask barcode/QR regions if needed).

## UI

- Job progress + difference overlay preview.
- **Open in Receipt Maker** — call `openInReceiptMaker(bundle)` from [cloner-open-in-receipt-maker.md](./cloner-open-in-receipt-maker.md); disabled until QA passes.