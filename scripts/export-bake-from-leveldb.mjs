/**
 * Pull receipt-maker:lowes-v6-lubbock-live from Cursor Simple Browser storage
 * into src/lubbock-live-baked.json (layout + lineAdjust included when present).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "src/lubbock-live-baked.json");
const ldb =
  process.env.CURSOR_BROWSER_LEVELDB ??
  path.join(
    process.env.APPDATA ?? "",
    "Cursor/Partitions/cursor-browser/Local Storage/leveldb",
  );

const key = "receipt-maker:lowes-v6-lubbock-live";
let best = null;

for (const f of fs.readdirSync(ldb)) {
  if (!/\.(ldb|log)$/.test(f)) continue;
  const s = fs.readFileSync(path.join(ldb, f)).toString("latin1");
  let from = 0;
  while (true) {
    const k = s.indexOf(key, from);
    if (k < 0) break;
    const j = s.indexOf("{", k);
    if (j >= 0 && j - k < 120) {
      let depth = 0;
      let end = -1;
      for (let n = j; n < Math.min(s.length, j + 5_000_000); n++) {
        if (s[n] === "{") depth++;
        else if (s[n] === "}") {
          depth--;
          if (!depth) {
            end = n + 1;
            break;
          }
        }
      }
      if (end > j) {
        const raw = s.slice(j, end);
        try {
          const o = JSON.parse(raw);
          if (!best || raw.length > best.len) best = { o, len: raw.length, file: f };
        } catch {
          /* skip */
        }
      }
    }
    from = k + 1;
  }
}

if (!best) {
  console.error("No", key, "in", ldb);
  process.exit(1);
}

const version = Number(fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")).version ?? 0 : 0) + 1;
const payload = {
  version,
  capturedAt: new Date().toISOString(),
  source: best.file,
  lowes: best.o,
};

fs.writeFileSync(out, JSON.stringify(payload, null, 2));
console.log("Wrote", out, "bytes", best.len);
console.log(
  "layout",
  Object.keys(best.o.layout ?? {}).length,
  "lineAdjust",
  Object.keys(best.o.lineAdjust ?? {}).length,
);