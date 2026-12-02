# Open in Receipt Maker (Layout Cloner UI)

After a clone job passes QA on Abliterated, enable this button in the cloner UI.

## Client script

```javascript
async function openInReceiptMaker(bundle) {
  const port = 3847; // Receipt Maker tries 3847–3877
  const base = `http://127.0.0.1:${port}`;
  const res = await fetch(`${base}/api/import-template`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bundle),
  });
  const body = await res.json();
  if (!body.ok) {
    alert(body.message ?? "Import failed. Is Receipt Maker running?");
    return;
  }
  window.open(`${base}${body.openUrl ?? `/?import=${encodeURIComponent(body.templateId)}`}`);
}
```

## Prerequisites

- User has started **Receipt Maker** portable exe (local HTTP server).
- Bundle conforms to [receipt-import-bundle-v1.md](./receipt-import-bundle-v1.md).
- `qaReport.passed === true` before enabling the button (optional override with warning).

## CORS

Receipt Maker allows `POST` from the origin configured in `cloner.url` / `RECEIPT_CLONER_ORIGIN` (see portable `release/cloner.url.example`).