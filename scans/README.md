# Scans Drop Folder & Template Pipeline

This directory is the workspace for transforming physical document scans, photos, and PDFs into pixel-perfect, editable HTML/CSS/React templates using the `scan-to-template` skill.

---

## Directory Structure

Each document template lives in its own subdirectory under `scans/`:

```
scans/
├── _overlay/                   # Standalone visual diff & overlay tool
│   └── index.html              # Open in any browser for zero-dependency QA
├── README.md                   # This guide
└── <template-name>/            # e.g., scans/walmart-receipt, scans/apex-invoice
    ├── original.png            # Untouched original scan/photo
    ├── scan.png                # Normalized, cropped, deskewed working reference (300 DPI)
    ├── TEMPLATE-SPEC.json      # Formal measured tokens, blocks, and variable bindings
    ├── DESIGN.md               # Font identification notes, substitutions, color palette
    ├── assets/                 # Extracted logos, stamps, marks (transparent PNG/SVG)
    │   ├── logo.png
    │   └── stamp.png
    ├── template.html           # Standalone editable HTML/CSS template
    └── template.css
```

---

## How to Trigger the Workflow

1. **Create a folder** under `scans/` for your document:
   ```bash
   mkdir scans/my-document
   ```
2. **Drop your image or PDF**:
   Save it as `scans/my-document/original.png` (or `.jpg` / `.pdf`).
3. **Ask Cursor in chat**:
   > *"Run scan-to-template on `scans/my-document`"*
4. **What Cursor does automatically**:
   - Analyzes and measures `scan.png`.
   - Generates `TEMPLATE-SPEC.json` with typography tokens and geometry.
   - Extracts image assets into `assets/`.
   - Implements the editable template in HTML/CSS or React.
   - Performs onion-skin overlay QA and tunes font metrics until difference mode zeroing is achieved.

---

## React app overlay mapping

| Tab | Receipt style (editor) | `scan.png` folder |
|-----|------------------------|-------------------|
| Lowe's | Lubbock (your scan) | `lowes-lubbock-live/` |
| Lowe's | PSC reference (Murray KY) | `lowe-s-home-centers/` |
| Home Depot | Lubbock (your scan) | `home-depot-lubbock-live/` |
| Home Depot | Retail (Pro Xtra reference) | `home-depot-reference/` |
| Home Depot | Contractor (card / survey) | `home-depot-contractor/` |

Each style keeps its own field values, layout poses, and overlay calibration in `localStorage`.

---

## Layout Cloner → Imported tab

Cloned receipts use **ReceiptImportBundle v1** (see [docs/receipt-import-bundle-v1.md](../docs/receipt-import-bundle-v1.md)). After import, open Receipt Maker **Imported** tab or `/?import=<templateId>`.

Local test:

```bash
npm run bundle:golden
npx tsx scripts/test-golden-import.mjs
```

With dev server: `npm run qa:import-golden`

---

## Standalone Overlay QA Tool

Open `scans/_overlay/index.html` in any web browser to perform visual diffing without running the main development server:

- **Load Scan**: Drag and drop `scan.png` or select the file.
- **Load Template**: Select your `template.html` or paste HTML code.
- **Overlay Modes**: Switch between **Difference** (black = exact match), **Multiply**, and **Normal**.
- **Interactive Calibration**: Adjust opacity, scale, rotation, and X/Y position with keyboard shortcuts (`Spacebar` to toggle, arrow keys to nudge).
- **Export Calibration**: Copy alignment offsets directly into your `TEMPLATE-SPEC.json`.
