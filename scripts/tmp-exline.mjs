import sharp from "sharp";

await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 0, top: 1096, width: 576, height: 34 })
  .resize({ width: 576 * 3, kernel: "nearest" })
  .toFile("scans/_measure/exline2.png");
console.log("ok");
