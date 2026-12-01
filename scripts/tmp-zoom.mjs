import sharp from "sharp";

const src = "scans/lowes-lubbock-live/scan.png";
// items section: y 470..620 in 576-space
await sharp(src)
  .removeAlpha()
  .extract({ left: 24, top: 470, width: 528, height: 150 })
  .resize({ width: 528 * 4, kernel: "lanczos3" })
  .toFile("scans/_measure/items-zoom.png");
console.log("ok");
