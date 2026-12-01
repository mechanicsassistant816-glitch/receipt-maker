import sharp from "sharp";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 4 });
await p.goto("http://localhost:5173/");
await p.getByRole("button", { name: "Lowe's", exact: true }).click();
await p.getByRole("button", { name: "Load sample" }).click();
await p.waitForTimeout(900);
await p.evaluate(() => {
  const i = document.querySelector(".reference-overlay");
  if (i) i.style.display = "none";
});
await p.waitForTimeout(200);
const shot = await p.locator("#receipt-paper").screenshot({ scale: "device" });
await b.close();

const ren576 = await sharp(shot).flatten({ background: "#fffdf6" }).resize(576).png().toBuffer();
const scan576 = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().resize(576).png().toBuffer();

const TOP = 1080, H = 60, Z = 4;
const a = await sharp(scan576).extract({ left: 0, top: TOP, width: 576, height: H }).resize({ width: 576 * Z, kernel: "nearest" }).png().toBuffer();
const c = await sharp(ren576).extract({ left: 0, top: TOP, width: 576, height: H }).resize({ width: 576 * Z, kernel: "lanczos3" }).png().toBuffer();
await sharp({ create: { width: 576 * Z, height: H * Z * 2 + 10, channels: 3, background: "#c00" } })
  .composite([{ input: a, left: 0, top: 0 }, { input: c, left: 0, top: H * Z + 10 }])
  .toFile("scans/_measure/fair-excl.png");
console.log("ok");
