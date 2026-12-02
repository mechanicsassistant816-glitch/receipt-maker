import type { ReceiptImportBundle } from "../src/imported/bundleTypes";

const ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

export type BundleValidation =
  | { ok: true; bundle: ReceiptImportBundle }
  | { ok: false; message: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

export function validateImportBundle(parsed: unknown): BundleValidation {
  if (!isRecord(parsed)) {
    return { ok: false, message: "Body must be a JSON object" };
  }
  if (parsed.bundleVersion !== "1") {
    return { ok: false, message: 'bundleVersion must be "1"' };
  }
  const templateId = parsed.templateId;
  if (typeof templateId !== "string" || !ID_RE.test(templateId)) {
    return { ok: false, message: "Invalid templateId" };
  }
  if (typeof parsed.displayName !== "string" || !parsed.displayName.trim()) {
    return { ok: false, message: "displayName is required" };
  }
  if (parsed.category !== "receipt") {
    return { ok: false, message: 'category must be "receipt"' };
  }
  if (!isRecord(parsed.spec)) {
    return { ok: false, message: "spec is required" };
  }
  const page = parsed.spec.page;
  if (!isRecord(page) || typeof page.width !== "number" || typeof page.height !== "number") {
    return { ok: false, message: "spec.page.width and height are required" };
  }
  if (!isRecord(parsed.spec.typography)) {
    return { ok: false, message: "spec.typography is required" };
  }
  if (!Array.isArray(parsed.spec.blocks) || parsed.spec.blocks.length < 1) {
    return { ok: false, message: "spec.blocks must be a non-empty array" };
  }
  if (!Array.isArray(parsed.spec.variables)) {
    return { ok: false, message: "spec.variables is required" };
  }
  if (!isRecord(parsed.initialData)) {
    return { ok: false, message: "initialData is required" };
  }
  if (!isRecord(parsed.scan)) {
    return { ok: false, message: "scan is required" };
  }
  const mime = parsed.scan.mime;
  if (mime !== "image/png" && mime !== "image/jpeg") {
    return { ok: false, message: "scan.mime must be image/png or image/jpeg" };
  }
  if (typeof parsed.scan.base64 !== "string" || parsed.scan.base64.length < 32) {
    return { ok: false, message: "scan.base64 is required" };
  }
  if (parsed.assets !== undefined) {
    if (!Array.isArray(parsed.assets)) {
      return { ok: false, message: "assets must be an array" };
    }
    for (const a of parsed.assets) {
      if (!isRecord(a) || typeof a.id !== "string" || !ID_RE.test(a.id)) {
        return { ok: false, message: "Invalid asset id" };
      }
    }
  }
  return { ok: true, bundle: parsed as unknown as ReceiptImportBundle };
}

export function decodeScanBase64(base64: string): Buffer | null {
  const clean = base64.includes(",") ? base64.slice(base64.indexOf(",") + 1) : base64;
  try {
    const buf = Buffer.from(clean, "base64");
    return buf.length > 32 ? buf : null;
  } catch {
    return null;
  }
}