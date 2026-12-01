import { PNG } from "pngjs";

const PRINT_DOTS = 576;

function concat(parts: Uint8Array[]): Uint8Array {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const output = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

/** Pack a binary (0/1) pixel buffer into ESC/POS GS v 0 raster. */
function monoRasterEscPos(
  pixels: Uint8Array,
  imgWidth: number,
  imgHeight: number,
): Uint8Array {
  const width = PRINT_DOTS;
  const widthBytes = Math.ceil(width / 8);
  const bitmap = new Uint8Array(widthBytes * imgHeight);

  for (let y = 0; y < imgHeight; y++) {
    for (let x = 0; x < imgWidth; x++) {
      const sample = pixels[y * imgWidth + x] ?? 255;
      if (sample >= 128) continue;
      const dx = x;
      if (dx < 0 || dx >= width) continue;
      bitmap[y * widthBytes + (dx >> 3)] |= 0x80 >> (dx & 7);
    }
  }

  return concat([
    Uint8Array.from([0x1b, 0x61, 0]),
    Uint8Array.from([
      0x1d,
      0x76,
      0x30,
      0x00,
      widthBytes & 0xff,
      (widthBytes >> 8) & 0xff,
      imgHeight & 0xff,
      (imgHeight >> 8) & 0xff,
    ]),
    bitmap,
  ]);
}

/**
 * Barcode rows = many B/W flips. Use a softer threshold there so gaps stay open,
 * and a harder threshold on everything else so text/logo print dark.
 */
function dualThresholdBinary(
  gray: Uint8Array,
  width: number,
  height: number,
  textThreshold: number,
  barcodeThreshold: number,
): Uint8Array {
  const probe = new Uint8Array(gray.length);
  const probeCut = Math.min(barcodeThreshold + 20, textThreshold - 20);
  for (let i = 0; i < gray.length; i++) {
    probe[i] = gray[i]! < probeCut ? 0 : 255;
  }

  const minTransitions = Math.max(18, Math.floor(width * 0.045));
  const rawBarcode = new Uint8Array(height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let transitions = 0;
    for (let x = 0; x < width - 1; x++) {
      if (probe[row + x] !== probe[row + x + 1]) transitions++;
    }
    if (transitions >= minTransitions) rawBarcode[y] = 1;
  }

  const isBarcodeRow = new Uint8Array(height);
  for (let y = 0; y < height; y++) {
    if (!rawBarcode[y]) continue;
    for (let dy = -2; dy <= 2; dy++) {
      const yy = y + dy;
      if (yy >= 0 && yy < height) isBarcodeRow[yy] = 1;
    }
  }

  const binary = new Uint8Array(gray.length);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const t = isBarcodeRow[y] ? barcodeThreshold : textThreshold;
    for (let x = 0; x < width; x++) {
      const i = row + x;
      binary[i] = gray[i]! < t ? 0 : 255;
    }
  }
  return binary;
}

/** Flatten onto the paper color, then Rec.709 greyscale. */
function decodeGray(png: Buffer): { data: Uint8Array; width: number; height: number } {
  const image = PNG.sync.read(png);
  const width = image.width;
  const height = image.height;
  const src = image.data;
  const gray = new Uint8Array(width * height);
  const bgR = 255;
  const bgG = 253;
  const bgB = 246;
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    const alpha = src[p + 3]! / 255;
    const r = src[p]! * alpha + bgR * (1 - alpha);
    const g = src[p + 1]! * alpha + bgG * (1 - alpha);
    const b = src[p + 2]! * alpha + bgB * (1 - alpha);
    gray[i] = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
  }
  return { data: gray, width, height };
}

function cropRows(
  gray: Uint8Array,
  width: number,
  top: number,
  height: number,
): Uint8Array {
  return gray.subarray(top * width, (top + height) * width);
}

/** Nearest-neighbor scale to the 576-dot print head, keeping aspect ratio. */
function resizeNearest(gray: Uint8Array, width: number, height: number): {
  data: Uint8Array;
  width: number;
  height: number;
} {
  const destW = PRINT_DOTS;
  const destH = Math.max(1, Math.round((height * destW) / width));
  const data = new Uint8Array(destW * destH);
  for (let y = 0; y < destH; y++) {
    const sy = Math.min(height - 1, Math.floor((y * height) / destH));
    const srcRow = sy * width;
    const dstRow = y * destW;
    for (let x = 0; x < destW; x++) {
      const sx = Math.min(width - 1, Math.floor((x * width) / destW));
      data[dstRow + x] = gray[srcRow + sx]!;
    }
  }
  return { data, width: destW, height: destH };
}

/**
 * WYSIWYG: convert a captured preview PNG into a full-width thermal raster job.
 * Keep the full paper width so right-column prices/totals are never shaved off.
 * Only trim empty top/bottom.
 */
export async function previewPngToEscPos(
  png: Buffer,
  {
    textThreshold = 208,
    barcodeThreshold = 110,
  }: { textThreshold?: number; barcodeThreshold?: number } = {},
): Promise<Uint8Array> {
  const decoded = decodeGray(png);
  let minY = decoded.height;
  let maxY = 0;
  let found = false;
  for (let y = 0; y < decoded.height; y++) {
    const row = y * decoded.width;
    for (let x = 0; x < decoded.width; x++) {
      if (decoded.data[row + x]! < 248) {
        found = true;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        break;
      }
    }
  }

  const padY = Math.max(2, Math.round(decoded.height * 0.004));
  const top = found ? Math.max(0, minY - padY) : 0;
  const bottom = found
    ? Math.min(decoded.height - 1, maxY + padY)
    : decoded.height - 1;
  const cropH = Math.max(1, bottom - top + 1);
  const cropped = cropRows(decoded.data, decoded.width, top, cropH);
  const scaled = resizeNearest(cropped, decoded.width, cropH);
  const binary = dualThresholdBinary(
    scaled.data,
    scaled.width,
    scaled.height,
    textThreshold,
    barcodeThreshold,
  );
  const raster = monoRasterEscPos(binary, scaled.width, scaled.height);

  return concat([
    Uint8Array.from([0x1b, 0x40]),
    Uint8Array.from([0x1b, 0x61, 0]),
    raster,
    Uint8Array.from([0x0a, 0x0a, 0x0a]),
    Uint8Array.from([0x1d, 0x56, 0x41, 0x03]),
  ]);
}
