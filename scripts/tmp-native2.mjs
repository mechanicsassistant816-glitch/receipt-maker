import sharp from "sharp";

// Native 576 scan, crop the item area, nearest upscale x3 to see true pixels
await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 24, top: 660, width: 340, height: 120 })
  .resize({ width: 340 * 3, kernel: "nearest" })
  .toFile("scans/_measure/native-1.png");

await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 24, top: 870, width: 360, height: 46 })
  .resize({ width: 360 * 3, kernel: "nearest" })
  .toFile("scans/_measure/native-2.png");
console.log("ok");
