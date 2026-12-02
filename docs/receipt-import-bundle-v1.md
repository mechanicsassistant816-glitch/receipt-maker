# ReceiptImportBundle v1

Versioned handoff from **Layout Cloner** (Abliterated) to **Receipt Maker** (local portable UI).

## Overview

A bundle packages everything needed to open an editable, printable receipt session in the **Imported** tab: measured template spec, field defaults, reference scan, extracted assets, layout poses, overlay alignment, and optional QA report from the clone pipeline.

## Top-level fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `bundleVersion` | `"1"` | yes | Schema version |
| `templateId` | string | yes | Stable id (UUID or slug); used in URLs and inbox path |
| `displayName` | string | yes | Human label in the Imported tab list |
| `category` | `"receipt"` | yes | v1 supports receipt only |
| `spec` | object | yes | Full [TEMPLATE-SPEC](../scans/walmart-supercenter-lubbock/TEMPLATE-SPEC.json) body (`specVersion`, `page`, `typography`, `blocks`, `variables`, `assets`, `qa`, …) |
| `initialData` | object | yes | Field values keyed like `spec.variables` (`items` arrays, strings, numbers) |
| `layout` | object | no | `LayoutMap`: block id → `{ x, y, scale, width?, height? }` |
| `scan` | object | yes | `{ mime: "image/png", base64: "..." }` — normalized working scan |
| `overlay` | object | no | `{ opacity, x, y, scale, rotate }` — preview overlay defaults |
| `assets` | array | no | `{ id, mime, base64, description? }` — extracted logos etc. |
| `qaReport` | object | no | `{ passed, inkDiffPercent?, knownDeviations?: string[] }` |

## `spec` alignment

The `spec` object matches the scan pipeline documented in [scans/README.md](../scans/README.md):

- `page.width` / `page.height` — pixel canvas matching `scan`
- `typography` — named style tokens (`fontFamily`, `fontSize`, `lineHeight`, `letterSpacing`, …)
- `blocks[]` — `id`, `role`, `bbox`, `styleToken`, `binding`, `content`
- `variables[]` — editor fields with `key`, `type`, `defaultValue`
- `qa.overlayAlignment` — recommended overlay nudge for difference-mode QA

## `initialData`

Map variable keys to values. For `type: "array"` variables (e.g. `items`), use the same shape the Imported editor expects (see `src/imported/bundleTypes.ts`).

## Import flow

1. Cloner validates bundle against [receipt-import-bundle-v1.schema.json](./receipt-import-bundle-v1.schema.json).
2. `POST http://127.0.0.1:3847/api/import-template` with JSON body (max ~8MB).
3. Receipt Maker persists under `%LOCALAPPDATA%/ReceiptMaker/inbox/<templateId>/`.
4. Browser opens `http://127.0.0.1:3847/?import=<templateId>`.

See [cloner-open-in-receipt-maker.md](./cloner-open-in-receipt-maker.md) for cloner UI JavaScript.

## Security

- Import API is localhost-only.
- Asset filenames are sanitized; path traversal rejected.
- CORS `Access-Control-Allow-Origin` is set from `RECEIPT_CLONER_ORIGIN` or the origin derived from `cloner.url` beside the portable exe.