import sharp from "sharp";

const scan = await sharp("scans/lowes-lubbock-live/scan.png").resize(340).png().toBuffer();
const TOP = 540;
const H = 130;
const Z = 4;
await sharp(scan)
  .extract({ left: 0, top: TOP, width: 340, height: H })
  .resize({ width: 340 * Z, kernel: "lanczos3" })
  .toFile("scans/_measure/exclude-scan.png");
console.log("ok");
