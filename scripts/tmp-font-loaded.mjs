import { chromium } from "playwright";

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:5173/");
await p.waitForTimeout(1500);

const info = await p.evaluate(async () => {
  const out = {};
  const check = (fam) => {
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d");
    ctx.font = `40px ${JSON.stringify(fam)}`;
    const sample = "HHHHHiiiiiWWWWW";
    return { width: ctx.measureText(sample).width };
  };
  for (const f of ["Receipt Mono", "Share Tech Mono", "IBM Plex Mono", "Courier New", "Consolas"]) {
    out[f] = check(f);
  }
  // is the webfont actually loaded?
  const loaded = [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`);
  return { widths: out, loaded };
});
await b.close();
console.log(JSON.stringify(info, null, 2));
