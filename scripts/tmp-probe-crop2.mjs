import sharp from "sharp";

const TOP = 860;
const H = 150;
const Z = 3;
await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 0, top: TOP, width: 576, height: H })
  .resize({ width: 576 * Z, kernel: "lanczos3" })
  .toFile("scans/_measure/probe-crop2.png");
console.log("ok");
