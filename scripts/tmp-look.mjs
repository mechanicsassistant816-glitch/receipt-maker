import sharp from "sharp";

await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 16, top: 1490, width: 550, height: 120 })
  .resize({ width: 550 * 3, kernel: "nearest" })
  .toFile("scans/_measure/found3.png");
console.log("ok");
