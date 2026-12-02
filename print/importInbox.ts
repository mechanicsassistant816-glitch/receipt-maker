import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve, sep } from "node:path";
import type { ReceiptImportBundle } from "../src/imported/bundleTypes";
import { decodeScanBase64, validateImportBundle } from "./bundleValidate";

export function inboxRoot(): string {
  const base =
    process.env.LOCALAPPDATA ||
    process.env.APPDATA ||
    join(homedir(), "AppData", "Local");
  return join(base, "ReceiptMaker", "inbox");
}

function templateDir(templateId: string): string {
  const root = resolve(inboxRoot());
  const dir = resolve(root, templateId);
  if (dir !== root && !dir.startsWith(root + sep)) {
    throw new Error("Invalid templateId");
  }
  return dir;
}

function safeAssetName(id: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(id)) {
    throw new Error("Invalid asset id");
  }
  return id;
}

export type SavedImport = {
  templateId: string;
  displayName: string;
  importedAt: string;
  qaPassed?: boolean;
};

export function saveImportBundle(raw: unknown): SavedImport {
  const validation = validateImportBundle(raw);
  if (!validation.ok) {
    throw new Error(validation.message);
  }
  const bundle = validation.bundle;
  const dir = templateDir(bundle.templateId);
  mkdirSync(join(dir, "assets"), { recursive: true });

  const scanBuf = decodeScanBase64(bundle.scan.base64);
  if (!scanBuf) {
    throw new Error("Invalid scan image");
  }
  const scanExt = bundle.scan.mime === "image/jpeg" ? "jpg" : "png";
  writeFileSync(join(dir, `scan.${scanExt}`), scanBuf);

  if (bundle.assets?.length) {
    for (const asset of bundle.assets) {
      const buf = decodeScanBase64(asset.base64);
      if (!buf) continue;
      const name = safeAssetName(asset.id);
      const ext =
        asset.mime === "image/jpeg"
          ? "jpg"
          : asset.mime === "image/svg+xml"
            ? "svg"
            : "png";
      writeFileSync(join(dir, "assets", `${name}.${ext}`), buf);
    }
  }

  const importedAt = new Date().toISOString();
  const session = {
    bundleVersion: bundle.bundleVersion,
    templateId: bundle.templateId,
    displayName: bundle.displayName,
    category: bundle.category,
    spec: bundle.spec,
    initialData: bundle.initialData,
    layout: bundle.layout ?? {},
    overlay: bundle.overlay,
    qaReport: bundle.qaReport,
    importedAt,
    scanFile: `scan.${scanExt}`,
  };
  writeFileSync(join(dir, "session.json"), JSON.stringify(session, null, 2));

  return {
    templateId: bundle.templateId,
    displayName: bundle.displayName,
    importedAt,
    qaPassed: bundle.qaReport?.passed,
  };
}

export function listImports(): SavedImport[] {
  const root = inboxRoot();
  if (!existsSync(root)) return [];
  const out: SavedImport[] = [];
  for (const name of readdirSync(root)) {
    const dir = join(root, name);
    if (!statSync(dir).isDirectory()) continue;
    const sessionPath = join(dir, "session.json");
    if (!existsSync(sessionPath)) continue;
    try {
      const session = JSON.parse(readFileSync(sessionPath, "utf8")) as {
        templateId?: string;
        displayName?: string;
        importedAt?: string;
        qaReport?: { passed?: boolean };
      };
      out.push({
        templateId: session.templateId ?? name,
        displayName: session.displayName ?? name,
        importedAt: session.importedAt,
        qaPassed: session.qaReport?.passed,
      });
    } catch {
      /* skip corrupt */
    }
  }
  out.sort((a, b) => (b.importedAt ?? "").localeCompare(a.importedAt ?? ""));
  return out;
}

export function readSession(templateId: string): Record<string, unknown> | null {
  const sessionPath = join(templateDir(templateId), "session.json");
  if (!existsSync(sessionPath)) return null;
  try {
    return JSON.parse(readFileSync(sessionPath, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function readScanFile(templateId: string): { body: Buffer; mime: string } | null {
  const dir = templateDir(templateId);
  for (const [file, mime] of [
    ["scan.png", "image/png"],
    ["scan.jpg", "image/jpeg"],
  ] as const) {
    const path = join(dir, file);
    if (existsSync(path)) {
      return { body: readFileSync(path), mime };
    }
  }
  return null;
}

export function readAssetFile(
  templateId: string,
  assetId: string,
): { body: Buffer; mime: string } | null {
  const safe = safeAssetName(assetId);
  const dir = join(templateDir(templateId), "assets");
  for (const [ext, mime] of [
    ["png", "image/png"],
    ["jpg", "image/jpeg"],
    ["svg", "image/svg+xml"],
  ] as const) {
    const path = join(dir, `${safe}.${ext}`);
    if (existsSync(path)) {
      return { body: readFileSync(path), mime };
    }
  }
  return null;
}