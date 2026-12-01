import sharp from "sharp";

const crops = [
  ["n1", 0, 108, 192, 40],
  ["n2", 0, 145, 192, 40],
  ["n3", 0, 185, 192, 40],
  ["n4", 0, 285, 192, 40],
  ["n5", 0, 320, 192, 40],
];
for (const [name, l, t, w, h] of crops) {
  await sharp("scans/lowes-lubbock-live/scan.png")
    .removeAlpha()
    .resize({ width: 192, kernel: "nearest" })
    .extract({ left: l, top: t, width: w, height: h })
    .resize({ width: w * 9, kernel: "nearest" })
    .toFile(`scans/_measure/${name}.png`);
}
console.log("ok");
