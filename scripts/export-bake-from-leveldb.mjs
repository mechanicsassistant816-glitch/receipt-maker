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

const LOWES_KEY = "receipt-maker:lowes-v6-lubbock-live";
const OVERLAY_KEY = "receipt-maker:overlay-lowes-lubbock-v4";

function bestJsonForKey(ldbDir, storageKey) {
  let best = null;
  for (const f of fs.readdirSync(ldbDir)) {
    if (!/\.(ldb|log)$/.test(f)) continue;
    const s = fs.readFileSync(path.join(ldbDir, f)).toString("latin1");
    let from = 0;
    while (true) {
      const k = s.indexOf(storageKey, from);
      if (k < 0) break;
      const j = s.indexOf("{", k);
      if (j >= 0 && j - k < 160) {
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
  return best;
}

const best = bestJsonForKey(ldb, LOWES_KEY);
const overlayBest = bestJsonForKey(ldb, OVERLAY_KEY);

if (!best) {
  console.error("No", LOWES_KEY, "in", ldb);
  process.exit(1);
}

const version = Number(fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")).version ?? 0 : 0) + 1;
const payload = {
  version,
  capturedAt: new Date().toISOString(),
  source: best.file,
  lowes: best.o,
  overlay: overlayBest?.o,
};

fs.writeFileSync(out, JSON.stringify(payload, null, 2));
console.log("Wrote", out, "bytes", best.len);
console.log(
  "layout",
  Object.keys(best.o.layout ?? {}).length,
  "lineAdjust",
  Object.keys(best.o.lineAdjust ?? {}).length,
);