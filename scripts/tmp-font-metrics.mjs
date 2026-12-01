import sharp from "sharp";
import { chromium } from "playwright";

const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 4 });
await p.goto("http://localhost:5173/");
await p.waitForTimeout(600);

const metrics = await p.evaluate((text) => {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  const out = [];
  for (const fam of ["Share Tech Mono", "IBM Plex Mono", "Courier New", "Consolas", "monospace"]) {
    ctx.font = `22.5px ${JSON.stringify(fam)}`;
    const m = ctx.measureText(text);
    const cap = ctx.measureText("H");
    const xh = ctx.measureText("x");
    out.push({
      fam,
      width: +m.width.toFixed(2),
      advance: +(m.width / text.length).toFixed(3),
      capAsc: +(cap.actualBoundingBoxAscent ?? cap.width).toFixed(2),
      xAsc: +(xh.actualBoundingBoxAscent ?? 0).toFixed(2),
      ratio: +(m.width / text.length / (cap.actualBoundingBoxAscent || 1)).toFixed(3),
    });
  }
  return out;
}, TEXT);
await b.close();
console.log(JSON.stringify(metrics, null, 2));
