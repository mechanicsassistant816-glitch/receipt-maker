import sharp from "sharp";

await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 0, top: 1225, width: 576, height: 100 })
  .resize({ width: 576 * 3, kernel: "nearest" })
  .toFile("scans/_measure/look-1225.png");

await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 0, top: 1400, width: 576, height: 100 })
  .resize({ width: 576 * 3, kernel: "nearest" })
  .toFile("scans/_measure/look-1400.png");
console.log("ok");
