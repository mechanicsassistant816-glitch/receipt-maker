import sharp from "sharp";

// nearest-neighbour upscale so we see the true pixel shapes
await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: 30, top: 884, width: 520, height: 50 })
  .resize({ width: 520 * 4, kernel: "nearest" })
  .toFile("scans/_measure/glyph-nn.png");
console.log("ok");
