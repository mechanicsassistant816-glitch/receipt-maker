import sharp from "sharp";

// Tight crop of just "EXCLUDES" from the scan (x 33..86 was first segment)
await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 30, top: 886, width: 120, height: 42 })
  .resize({ width: 120 * 8, kernel: "nearest" })
  .toFile("scans/_measure/glyph-word.png");

// also an item description line for lowercase/numeral shapes
await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 30, top: 690, width: 300, height: 210 })
  .resize({ width: 300 * 3, kernel: "lanczos3" })
  .toFile("scans/_measure/glyph-body.png");
console.log("ok");
