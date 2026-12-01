import sharp from "sharp";
import { chromium } from "playwright";

const DSF = 4;
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: DSF });
await p.goto("http://localhost:5173/");
await p.getByRole("button", { name: "Lowe's", exact: true }).click();
await p.getByRole("button", { name: "Load sample" }).click();
await p.waitForTimeout(800);
await p.evaluate(() => {
  const i = document.querySelector(".reference-overlay");
  if (i) i.style.display = "none";
});
await p.waitForTimeout(100);

const paper = await p.locator("#receipt-paper").boundingBox();
const ex = await p.locator(".lw-exclude").first().boundingBox();
const shot = await p.locator("#receipt-paper").screenshot({ scale: "device" });
await b.close();

const m = await sharp(shot).metadata();
const k = m.width / paper.width;
console.log("device shot", m.width, "k", k.toFixed(3));

const left = Math.max(0, Math.round((ex.x - paper.x - 12) * k));
const top = Math.max(0, Math.round((ex.y - paper.y - 12) * k));
const w = Math.round((ex.width + 24) * k);
const h = Math.round((ex.height + 24) * k);
console.log({ left, top, w, h });

await sharp(shot)
  .extract({ left, top, width: w, height: h })
  .flatten({ background: "#fffdf6" })
  .toFile("scans/_measure/glyph-render.png");
console.log("ok");
