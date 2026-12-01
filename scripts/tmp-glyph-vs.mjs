import sharp from "sharp";

// Normalize scan + render exclude lines to same width, stack them.
const scanCrop = await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 24, top: 886, width: 540, height: 48 })
  .png()
  .toBuffer();

const renCrop = await sharp("scans/_measure/glyph-render.png").png().toBuffer();

const TARGET_W = 1400;
const aMeta = await sharp(scanCrop).metadata();
const cMeta = await sharp(renCrop).metadata();

const a = await sharp(scanCrop).resize({ width: TARGET_W, kernel: "lanczos3" }).png().toBuffer();
const c = await sharp(renCrop).resize({ width: TARGET_W, kernel: "lanczos3" }).png().toBuffer();

const aH = Math.round((aMeta.height / aMeta.width) * TARGET_W);
const cH = Math.round((cMeta.height / cMeta.width) * TARGET_W);

await sharp({ create: { width: TARGET_W, height: aH + cH + 16, channels: 3, background: "#e11" } })
  .composite([
    { input: a, left: 0, top: 0 },
    { input: c, left: 0, top: aH + 16 },
  ])
  .toFile("scans/_measure/glyph-vs.png");
console.log("ok", aH, cH);
