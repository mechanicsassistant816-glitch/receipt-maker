import sharp from "sharp";

// big nearest-neighbour crops of whole text rows to identify the typeface
const crops = [
  ["row-a", 24, 300, 530, 40],
  ["row-b", 24, 400, 530, 40],
  ["row-c", 24, 470, 530, 40],
  ["row-d", 24, 620, 530, 40],
  ["row-e", 24, 700, 530, 40],
  ["row-f", 24, 890, 530, 40],
];
for (const [name, l, t, w, h] of crops) {
  await sharp("scans/lowes-lubbock-live/scan.png")
    .removeAlpha()
    .extract({ left: l, top: t, width: w, height: h })
    .resize({ width: w * 4, kernel: "nearest" })
    .toFile(`scans/_measure/${name}.png`);
}
console.log("ok");
