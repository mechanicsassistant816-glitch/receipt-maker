/**
 * Offline golden path: bundle file → inbox persistence → session round-trip.
 * Usage: node scripts/build-golden-import-bundle.mjs && npx tsx scripts/test-golden-import.mjs
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  listImports,
  readSession,
  saveImportBundle,
} from "../print/importInbox.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundlePath = path.join(root, "fixtures", "golden-import-bundle.json");
const bundle = JSON.parse(readFileSync(bundlePath, "utf8"));
const saved = saveImportBundle(bundle);
const list = listImports();
const found = list.some((t) => t.templateId === saved.templateId);
const session = readSession(saved.templateId);
if (!found || !session) {
  console.error("Golden import failed", { found, session: !!session });
  process.exit(1);
}
console.log(
  JSON.stringify(
    {
      ok: true,
      templateId: saved.templateId,
      blocks: (session.spec).blocks?.length,
      variables: (session.spec).variables?.length,
    },
    null,
    2,
  ),
);