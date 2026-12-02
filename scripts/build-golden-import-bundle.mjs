/**
 * Build a ReceiptImportBundle v1 from scans/walmart-supercenter-lubbock
 * for local import / QA testing.
 *
 * Usage: node scripts/build-golden-import-bundle.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const scanDir = path.join(root, "scans", "walmart-supercenter-lubbock");
const spec = JSON.parse(
  fs.readFileSync(path.join(scanDir, "TEMPLATE-SPEC.json"), "utf8"),
);
const scanB64 = fs.readFileSync(path.join(scanDir, "scan.png")).toString("base64");
const wordmarkPath = path.join(scanDir, "assets", "walmart-wordmark.png");
const assets = [];
if (fs.existsSync(wordmarkPath)) {
  assets.push({
    id: "walmart-wordmark",
    mime: "image/png",
    base64: fs.readFileSync(wordmarkPath).toString("base64"),
    description: "Walmart wordmark",
  });
}

const initialData = {};
for (const v of spec.variables ?? []) {
  if (v.defaultValue !== undefined) initialData[v.key] = v.defaultValue;
}

const bundle = {
  bundleVersion: "1",
  templateId: "walmart-supercenter-lubbock-golden",
  displayName: spec.document?.name ?? "Walmart Supercenter (golden)",
  category: "receipt",
  spec,
  initialData,
  layout: {},
  scan: { mime: "image/png", base64: scanB64 },
  overlay: {
    opacity: 0.5,
    x: spec.qa?.overlayAlignment?.recommendedOffsetX ?? 0,
    y: spec.qa?.overlayAlignment?.recommendedOffsetY ?? 0,
    scale: (spec.qa?.overlayAlignment?.recommendedScale ?? 1) * 100,
    rotate: spec.qa?.overlayAlignment?.recommendedRotationDeg ?? 0,
  },
  assets,
  qaReport: {
    passed: true,
    inkDiffPercent: 0,
    knownDeviations: spec.qa?.knownDeviations ?? [],
  },
};

const outDir = path.join(root, "fixtures");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "golden-import-bundle.json");
fs.writeFileSync(outPath, JSON.stringify(bundle));
console.log("Wrote", outPath, `(${(fs.statSync(outPath).size / 1e6).toFixed(2)} MB)`);