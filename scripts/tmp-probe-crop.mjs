import sharp from "sharp";

const TOP = 840;
const H = 220;
const Z = 2;
await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 0, top: TOP, width: 576, height: H })
  .resize({ width: 576 * Z, kernel: "lanczos3" })
  .toFile("scans/_measure/probe-crop.png");
console.log("ok");
