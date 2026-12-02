import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

function readClonerUrlFile(): string | null {
  const candidates: string[] = [];
  if (process.env.RECEIPT_CLONER_URL) {
    candidates.push(process.env.RECEIPT_CLONER_URL.trim());
  }
  try {
    const exeDir = dirname(process.execPath);
    candidates.push(join(exeDir, "cloner.url"));
    candidates.push(join(exeDir, "release", "cloner.url"));
    candidates.push(join(process.cwd(), "release", "cloner.url"));
  } catch {
    /* ignore */
  }
  for (const path of candidates) {
    if (!path || path.startsWith("http")) continue;
    if (!existsSync(path)) continue;
    try {
      const line = readFileSync(path, "utf8").split(/\r?\n/)[0]?.trim();
      if (line) return line;
    } catch {
      /* ignore */
    }
  }
  for (const url of candidates) {
    if (url?.startsWith("http")) return url;
  }
  return null;
}

/** Allowed CORS origin for Layout Cloner (derived from cloner.url or env). */
export function clonerCorsOrigin(): string | null {
  if (process.env.RECEIPT_CLONER_ORIGIN) {
    return process.env.RECEIPT_CLONER_ORIGIN.trim();
  }
  const url = readClonerUrlFile();
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export function readClonerPublicUrl(): string | null {
  if (process.env.RECEIPT_CLONER_URL) {
    return process.env.RECEIPT_CLONER_URL.trim();
  }
  const fromFile = readClonerUrlFile();
  if (fromFile?.startsWith("http")) return fromFile;
  return null;
}