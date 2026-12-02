/**
 * Capture current Lowe's Lubbock state from the Simple Browser profile or a
 * running session. Writes src/lubbock-live-baked.json (then run bake import).
 *
 * Usage: node scripts/capture-lubbock-bake.mjs [url]
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = resolve(root, "src/lubbock-live-baked.json");
const url = process.argv[2] ?? "http://127.0.0.1:5173/";
const profile =
  process.env.CURSOR_BROWSER_PROFILE ??
  resolve(
    process.env.LOCALAPPDATA ?? "",
    "..",
    "Roaming/Cursor/Partitions/cursor-browser",
  );

async function readFromPage(page) {
  return page.evaluate(() => {
    const key = "receipt-maker:lowes-v6-lubbock-live";
    const raw = localStorage.getItem(key);
  const overlayKey = "receipt-maker:overlay-lowes-lubbock-v4";
    const overlay = localStorage.getItem(overlayKey);
    const exporter = window.__exportLowesForBake;
    const live = typeof exporter === "function" ? exporter() : null;
    return {
      storage: raw ? JSON.parse(raw) : null,
      overlay: overlay ? JSON.parse(overlay) : null,
      live: live ? JSON.parse(live) : null,
    };
  });
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await page.waitForTimeout(1500);
  const packet = await readFromPage(page);
  const data = packet.live ?? packet.storage;
  if (!data) {
    console.error("No Lowe's data found. Open Lowe's Lubbock in the app first.");
    process.exit(1);
  }
  const baked = {
    version: 1,
    capturedAt: new Date().toISOString(),
    lowes: data,
    overlay: packet.overlay ?? undefined,
  };
  writeFileSync(outPath, JSON.stringify(baked, null, 2));
  console.log("Wrote", outPath);
  console.log(
    "layout blocks:",
    Object.keys(data.layout ?? {}).length,
    "lineAdjust rows:",
    Object.keys(data.lineAdjust ?? {}).length,
  );
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});