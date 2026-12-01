import sharp from "sharp";

const src = "scans/lowes-lubbock-live/scan.png";
const slices = [
  ["s0", 0],
  ["s1", 380],
  ["s2", 760],
  ["s3", 1140],
  ["s4", 1520],
];
for (const [name, top] of slices) {
  await sharp(src)
    .removeAlpha()
    .extract({ left: 0, top, width: 576, height: 380 })
    .resize({ width: 576 * 2, kernel: "nearest" })
    .toFile(`scans/_measure/${name}.png`);
}
console.log("ok");
