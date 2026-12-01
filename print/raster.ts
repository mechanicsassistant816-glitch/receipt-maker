import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export const PRINT_DOTS = 576;
/** ~0.25" each side at 203dpi — equal left/right inset. */
export const PRINT_MARGIN_DOTS = 48;
export const PRINT_CONTENT_DOTS = PRINT_DOTS - PRINT_MARGIN_DOTS * 2;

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
export function monoRasterEscPos(
  pixels: Uint8Array,
  imgWidth: number,
  imgHeight: number,
  {
    printWidth = PRINT_DOTS,
    threshold = 128,
    invert = false,
    xOffset,
    align = "center",
  }: {
    printWidth?: number;
    threshold?: number;
    invert?: boolean;
    /** Absolute X in dots; defaults to centered when omitted. */
    xOffset?: number;
    align?: "left" | "center" | "none";
  } = {},
): Uint8Array {
  const width = printWidth;
  const widthBytes = Math.ceil(width / 8);
  const bitmap = new Uint8Array(widthBytes * imgHeight);
  const x0 =
    xOffset !== undefined
      ? Math.round(xOffset)
      : Math.max(0, Math.floor((width - imgWidth) / 2));

  for (let y = 0; y < imgHeight; y++) {
    for (let x = 0; x < imgWidth; x++) {
      const sample = pixels[y * imgWidth + x] ?? 255;
      let black = sample < threshold;
      if (invert) black = !black;
      if (!black) continue;
      const dx = x0 + x;
      if (dx < 0 || dx >= width) continue;
      bitmap[y * widthBytes + (dx >> 3)] |= 0x80 >> (dx & 7);
    }
  }

  const header: number[] = [];
  if (align === "center") header.push(0x1b, 0x61, 1);
  else if (align === "left") header.push(0x1b, 0x61, 0);

  return concat([
    Uint8Array.from(header),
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

/** Expand black pixels so thin wordmarks print with more weight. */
function dilateBinary(pixels: Uint8Array, width: number, height: number, radius = 1): Uint8Array {
  const out = new Uint8Array(pixels.length);
  out.set(pixels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[y * width + x]! < 128) continue;
      // white pixel — darken if any neighbor is black
      let dark = false;
      for (let dy = -radius; dy <= radius && !dark; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          if (pixels[ny * width + nx]! < 128) {
            dark = true;
            break;
          }
        }
      }
      if (dark) out[y * width + x] = 0;
    }
  }
  return out;
}

export async function pngToEscPos(
  filePath: string,
  {
    maxWidth = Math.round(PRINT_DOTS * 0.62),
    printWidth = PRINT_DOTS,
    threshold = 160,
    thicken = 0,
  }: {
    maxWidth?: number;
    printWidth?: number;
    threshold?: number;
    thicken?: number;
  } = {},
): Promise<Uint8Array> {
  const targetWidth = Math.max(8, Math.round(maxWidth / 8) * 8);
  let { data, info } = await sharp(filePath)
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .trim({ threshold: 240 })
    .resize({
      width: targetWidth,
      fit: "inside",
      withoutEnlargement: false,
    })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Binarize then optionally dilate for thermal weight
  const binary = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    binary[i] = data[i]! < threshold ? 0 : 255;
  }
  data = thicken > 0 ? dilateBinary(binary, info.width, info.height, thicken) : binary;

  return monoRasterEscPos(data, info.width, info.height, {
    printWidth,
    threshold: 128,
  });
}

const LOGO_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src/assets/walmart-lockup.png",
);

let logoPixels: { data: Uint8Array; width: number; height: number } | null =
  null;

async function loadLogoPixels() {
  if (logoPixels) return logoPixels;
  const targetWidth = Math.max(
    8,
    Math.round((PRINT_CONTENT_DOTS * 0.48) / 8) * 8,
  );
  let { data, info } = await sharp(LOGO_PATH)
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .trim({ threshold: 240 })
    .resize({ width: targetWidth, fit: "inside", withoutEnlargement: false })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const binary = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    binary[i] = data[i]! < 170 ? 0 : 255;
  }
  data = dilateBinary(binary, info.width, info.height, 1);
  logoPixels = { data, width: info.width, height: info.height };
  return logoPixels;
}

/** Walmart wordmark raster; optional xOffset shifts from paper left (dots). */
export async function walmartLogoEscPos(opts?: {
  xOffset?: number;
}): Promise<Uint8Array> {
  const logo = await loadLogoPixels();
  const centered = Math.max(0, Math.floor((PRINT_DOTS - logo.width) / 2));
  return monoRasterEscPos(logo.data, logo.width, logo.height, {
    printWidth: PRINT_DOTS,
    threshold: 128,
    xOffset: opts?.xOffset ?? centered,
    align: "left",
  });
}

/** QR on the left + promo text on the right (matches original Walmart layout). */
export async function qrPromoEscPos(
  url: string,
  lines: string[] = [
    "Get Free Delivery",
    "from this store",
    "with Walmart+",
  ],
  opts?: { xOffset?: number },
): Promise<Uint8Array> {
  const QR = await import("qrcode");
  const qrSize = 112;
  const gap = 14;
  const textWidth = 260;
  const canvasW = Math.ceil((qrSize + gap + textWidth) / 8) * 8;
  const canvasH = qrSize;

  const qrPng = await QR.toBuffer(url.slice(0, 256), {
    type: "png",
    width: qrSize,
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#000000", light: "#ffffff" },
  });

  const mid = Math.round(canvasH / 2);
  const textSvg = `
    <svg width="${textWidth}" height="${canvasH}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#fff"/>
      <text x="0" y="${mid - 20}" font-size="24" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="#000">${escapeXml(lines[0] ?? "")}</text>
      <text x="0" y="${mid + 6}" font-size="24" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="#000">${escapeXml(lines[1] ?? "")}</text>
      <text x="0" y="${mid + 32}" font-size="24" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="#000">${escapeXml(lines[2] ?? "")}</text>
    </svg>`;

  const composed = await sharp({
    create: {
      width: canvasW,
      height: canvasH,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .composite([
      { input: qrPng, left: 0, top: 0 },
      {
        input: Buffer.from(textSvg),
        left: qrSize + gap,
        top: 0,
      },
    ])
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const binary = new Uint8Array(composed.data.length);
  for (let i = 0; i < composed.data.length; i++) {
    binary[i] = composed.data[i]! < 160 ? 0 : 255;
  }

  const centered = Math.max(
    0,
    Math.floor((PRINT_DOTS - composed.info.width) / 2),
  );
  return monoRasterEscPos(binary, composed.info.width, composed.info.height, {
    printWidth: PRINT_DOTS,
    threshold: 128,
    xOffset: opts?.xOffset ?? centered,
    align: "left",
  });
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** CODE39: 9 elements per character, n=narrow w=wide, starting with a bar. */
const CODE39: Record<string, string> = {
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  ".": "wwnnnnwnn",
  " ": "nwwnnnwnn",
  $: "nwnwnwnnn",
  "/": "nwnwnnnwn",
  "+": "nwnnnwnwn",
  "%": "nnnwnwnwn",
  "*": "nwnnwnwnn",
};

function modulesFor(value: string): boolean[] {
  const payload = `*${value.toUpperCase()}*`;
  const bars: boolean[] = [];
  for (let i = 0; i < payload.length; i++) {
    const pattern = CODE39[payload[i]];
    if (!pattern) continue;
    if (i > 0) bars.push(false);
    for (let e = 0; e < pattern.length; e++) {
      const wide = pattern[e] === "w";
      const black = e % 2 === 0;
      const width = wide ? 3 : 1;
      for (let n = 0; n < width; n++) bars.push(black);
    }
  }
  return bars;
}

export function code39EscPos(
  value: string,
  {
    printWidth = PRINT_DOTS,
    height = 80,
    xOffset,
    align = "center",
  }: {
    printWidth?: number;
    height?: number;
    xOffset?: number;
    align?: "left" | "center" | "none";
  } = {},
): Uint8Array {
  const modules = modulesFor(value);
  let module = 2;
  const maxBarW =
    xOffset !== undefined ? printWidth - Math.max(0, xOffset) - 8 : printWidth - 16;
  while (modules.length * module > maxBarW && module > 1) {
    module -= 1;
  }
  const barcodeWidth = modules.length * module;
  const width = printWidth;
  const widthBytes = Math.ceil(width / 8);
  const bitmap = new Uint8Array(widthBytes * height);
  const x0 =
    xOffset !== undefined
      ? Math.round(xOffset)
      : Math.max(0, Math.floor((width - barcodeWidth) / 2));

  for (let y = 0; y < height; y++) {
    for (let i = 0; i < modules.length; i++) {
      if (!modules[i]) continue;
      for (let dx = 0; dx < module; dx++) {
        const x = x0 + i * module + dx;
        if (x < 0 || x >= width) continue;
        bitmap[y * widthBytes + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }

  const header: number[] = [];
  if (align === "center") header.push(0x1b, 0x61, 1);
  else if (align === "left") header.push(0x1b, 0x61, 0);

  return concat([
    Uint8Array.from(header),
    Uint8Array.from([
      0x1d,
      0x76,
      0x30,
      0x00,
      widthBytes & 0xff,
      (widthBytes >> 8) & 0xff,
      height & 0xff,
      (height >> 8) & 0xff,
    ]),
    bitmap,
  ]);
}

export { previewPngToEscPos } from "./preview-raster";
