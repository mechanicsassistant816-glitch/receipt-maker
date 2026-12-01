import sharp from "sharp";
import { chromium } from "playwright";

// ---- render: screenshot the .lw-exclude element itself, high res ----
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 6 });
await p.goto("http://localhost:5173/");
await p.getByRole("button", { name: "Lowe's", exact: true }).click();
await p.getByRole("button", { name: "Load sample" }).click();
await p.waitForTimeout(900);
await p.evaluate(() => {
  const i = document.querySelector(".reference-overlay");
  if (i) i.style.display = "none";
});
await p.waitForTimeout(200);
const renShot = await p.locator(".lw-exclude").first().screenshot({ scale: "device" });
const box = await p.locator(".lw-exclude").first().boundingBox();
await b.close();

// ---- scan: crop the same line, found by matching its ink pattern ----
// Derived: paper spans scan y 0..1938 for render height 1174.8 css
const k = 1938 / 1174.8;
const scanY = Math.round((box.y - 168) * k); // approximate; refined below
const scanCrop = await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 24, top: Math.max(0, scanY - 4), width: 534, height: 44 })
  .png()
  .toBuffer();

// normalize both to the same width
const TARGET_W = 1600;
const a = await sharp(scanCrop).resize({ width: TARGET_W, kernel: "nearest" }).png().toBuffer();
const c = await sharp(renShot).flatten({ background: "#fffdf6" }).resize({ width: TARGET_W, kernel: "lanczos3" }).png().toBuffer();
const ah = (await sharp(a).metadata()).height;
const ch = (await sharp(c).metadata()).height;

await sharp({ create: { width: TARGET_W, height: ah + ch + 16, channels: 3, background: "#c00" } })
  .composite([{ input: a, left: 0, top: 0 }, { input: c, left: 0, top: ah + 16 }])
  .toFile("scans/_measure/the-line.png");

console.log("scanY", scanY, "render el box", JSON.stringify(box), "heights", ah, ch);
