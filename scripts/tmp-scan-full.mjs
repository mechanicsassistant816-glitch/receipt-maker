import sharp from "sharp";

await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .resize({ width: 576 })
  .toFile("scans/_measure/scan-full.png");
const m = await sharp("scans/lowes-lubbock-live/scan.png").metadata();
console.log(m.width, m.height);
