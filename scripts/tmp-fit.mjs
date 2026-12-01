import sharp from "sharp";
import { chromium } from "playwright";

const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";

// Targets from the scan @576-space, converted to app space (340/576)
const SCAN_W_576 = 513;
const SCAN_W_APP = SCAN_W_576 * 340 / 576; // ≈ 302.8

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

const probe = await p.evaluate((text) => {
  const el = document.querySelector(".lw-exclude");
  const cs = getComputedStyle(el);
  const parent = el.parentElement;
  const pcs = getComputedStyle(parent);

  const meas = (fontPx, ls, fam) => {
    const c = document.createElement("canvas").getContext("2d");
    c.font = `${fontPx}px ${fam}`;
    const w = c.measureText(text).width;
    return w + ls * (text.length - 1);
  };

  const baseFont = parseFloat(cs.fontSize);
  const availW = el.clientWidth;
  const fam = cs.fontFamily;

  return {
    fontSize: baseFont,
    family: fam,
    letterSpacing: cs.letterSpacing,
    whiteSpace: cs.whiteSpace,
    clientWidth: availW,
    scrollWidth: el.scrollWidth,
    parentFontSize: pcs.fontSize,
    measuredAtCurrent: meas(baseFont, 0, fam),
  };
}, TEXT);

// Find font-size that hits the scan width
const combos = await p.evaluate(
  ({ text, target, fam, baseSize }) => {
    const c = document.createElement("canvas").getContext("2d");
    const out = [];
    for (let fs = baseSize - 2; fs <= baseSize + 4; fs += 0.25) {
      for (const ls of [0, 0.1, 0.2, 0.3]) {
        c.font = `${fs}px ${fam}`;
        const w = c.measureText(text).width + ls * (text.length - 1);
        out.push({ fs: +fs.toFixed(2), ls, w: +w.toFixed(2), err: +Math.abs(w - target).toFixed(2) });
      }
    }
    out.sort((a, b) => a.err - b.err);
    return out.slice(0, 8);
  },
  { text: TEXT, target: SCAN_W_APP, fam: probe.family, baseSize: probe.fontSize },
);

await b.close();
console.log("probe:", JSON.stringify(probe, null, 2));
console.log("target width (app px):", SCAN_W_APP.toFixed(1));
console.log("best combos:", JSON.stringify(combos, null, 2));
