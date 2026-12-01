import sharp from "sharp";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:5173/");
await p.getByRole("button", { name: "Lowe's", exact: true }).click();
await p.getByRole("button", { name: "Load sample" }).click();
await p.waitForTimeout(800);
await p.evaluate(() => {
  const i = document.querySelector(".reference-overlay");
  if (i) i.style.display = "none";
});
await p.waitForTimeout(200);
const shot = await p.locator("#receipt-paper").screenshot({ scale: "css" });
await b.close();

const ren = await sharp(shot).flatten({ background: "#fffdf6" }).resize(576).png().toBuffer();
const scan = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().resize(576).png().toBuffer();
const rm = await sharp(ren).metadata();
const sm = await sharp(scan).metadata();
const H = Math.max(rm.height, sm.height);

const a = await sharp({ create: { width: 576, height: H, channels: 3, background: "#fffdf6" } })
  .composite([{ input: scan, left: 0, top: 0 }]).png().toBuffer();
const c = await sharp({ create: { width: 576, height: H, channels: 3, background: "#fffdf6" } })
  .composite([{ input: ren, left: 0, top: 0 }]).png().toBuffer();

await sharp({ create: { width: 576 * 2 + 20, height: H, channels: 3, background: "#c00" } })
  .composite([{ input: a, left: 0, top: 0 }, { input: c, left: 596, top: 0 }])
  .toFile("scans/_measure/full-sbs.png");
console.log("ok", H, "scan", sm.height, "render", rm.height);
