import sharp from "sharp";

const m = await sharp("scans/_measure/full-sbs.png").metadata();
console.log("full-sbs", m.width, m.height);

// left column = scan (0..575), right column = render (596..1171)
const TOP = 1040, H = 170, Z = 3;
const scan = await sharp("scans/_measure/full-sbs.png")
  .extract({ left: 0, top: TOP, width: 576, height: H })
  .resize({ width: 576 * Z, kernel: "nearest" }).png().toBuffer();
const ren = await sharp("scans/_measure/full-sbs.png")
  .extract({ left: 596, top: TOP, width: 576, height: H })
  .resize({ width: 576 * Z, kernel: "nearest" }).png().toBuffer();

await sharp({ create: { width: 576 * Z, height: H * Z * 2 + 12, channels: 3, background: "#c00" } })
  .composite([{ input: scan, left: 0, top: 0 }, { input: ren, left: 0, top: H * Z + 12 }])
  .toFile("scans/_measure/glyph-fair.png");
console.log("ok", 576 * Z, H * Z * 2 + 12);
