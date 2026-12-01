import sharp from "sharp";

await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 20, top: 850, width: 545, height: 80 })
  .resize({ width: 545 * 3, kernel: "nearest" })
  .toFile("scans/_measure/exact-excl.png");
console.log("ok");
