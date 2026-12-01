import sharp from "sharp";

const m = await sharp("scans/lowes-lubbock-live/scan.png").metadata();
console.log("native", m.width, m.height, m.channels);

// A crisp section: the item description line area
await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 20, top: 620, width: 540, height: 120 })
  .resize({ width: 540 * 3, kernel: "lanczos3" })
  .toFile("scans/_measure/glyph-native.png");
console.log("ok");
