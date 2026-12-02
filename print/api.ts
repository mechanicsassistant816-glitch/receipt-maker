import type { IncomingMessage, ServerResponse } from "node:http";
import { CatalogError, searchWalmartProducts } from "./catalog";
import { clonerCorsOrigin } from "./clonerOrigin";
import {
  listImports,
  readAssetFile,
  readScanFile,
  readSession,
  saveImportBundle,
} from "./importInbox";
import { previewPngToEscPos } from "./preview-raster";
import { getPrinterStatus, sendRaw } from "./windowsPrinter";

const MAX_BODY = 8_000_000;
const IMPORT_MAX_BODY = 24_000_000;

function readBody(req: IncomingMessage, maxBytes = MAX_BODY): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Request body is too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function applyCors(req: IncomingMessage, res: ServerResponse): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const allowed = clonerCorsOrigin();
  if (allowed && origin === allowed) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Vary", "Origin");
    return true;
  }
  if (origin.startsWith("http://127.0.0.1:") || origin.startsWith("http://localhost:")) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Vary", "Origin");
    return true;
  }
  return false;
}

function sendBinary(
  res: ServerResponse,
  status: number,
  body: Buffer,
  type: string,
): void {
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  res.setHeader("Content-Length", body.length);
  res.setHeader("Cache-Control", "no-store");
  res.end(body);
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Length", Buffer.byteLength(json));
  res.end(json);
}

function pngFromPayload(parsed: unknown): Buffer | null {
  if (!parsed || typeof parsed !== "object") return null;
  const image = (parsed as { image?: unknown }).image;
  if (typeof image !== "string" || !image) return null;
  const base64 = image.includes(",") ? image.slice(image.indexOf(",") + 1) : image;
  try {
    return Buffer.from(base64, "base64");
  } catch {
    return null;
  }
}

/** Handle a receipt-maker API request. Returns false when the URL is not an API route. */
export async function handleReceiptApi(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean> {
  const url = req.url?.split("?")[0];

  const isImportApi =
    url === "/api/import-template" ||
    url === "/api/imported" ||
    /^\/api\/imported\//.test(url ?? "");
  if (isImportApi && !applyCors(req, res)) {
    sendJson(res, 403, { ok: false, message: "CORS origin not allowed" });
    return true;
  }

  if (isImportApi && req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return true;
  }

  if (req.method === "GET" && url === "/api/imported") {
    try {
      sendJson(res, 200, { ok: true, templates: listImports() });
    } catch (error) {
      sendJson(res, 500, {
        ok: false,
        message: error instanceof Error ? error.message : "List failed",
      });
    }
    return true;
  }

  const sessionMatch = url?.match(/^\/api\/imported\/([^/]+)\/session$/);
  if (req.method === "GET" && sessionMatch) {
    const templateId = decodeURIComponent(sessionMatch[1]!);
    try {
      const session = readSession(templateId);
      if (!session) {
        sendJson(res, 404, { ok: false, message: "Template not found" });
        return true;
      }
      sendJson(res, 200, { ok: true, session });
    } catch (error) {
      sendJson(res, 400, {
        ok: false,
        message: error instanceof Error ? error.message : "Invalid templateId",
      });
    }
    return true;
  }

  const scanMatch = url?.match(/^\/api\/imported\/([^/]+)\/scan$/);
  if (req.method === "GET" && scanMatch) {
    const templateId = decodeURIComponent(scanMatch[1]!);
    try {
      const scan = readScanFile(templateId);
      if (!scan) {
        sendJson(res, 404, { ok: false, message: "Scan not found" });
        return true;
      }
      sendBinary(res, 200, scan.body, scan.mime);
    } catch {
      sendJson(res, 400, { ok: false, message: "Invalid templateId" });
    }
    return true;
  }

  const assetMatch = url?.match(/^\/api\/imported\/([^/]+)\/assets\/([^/]+)$/);
  if (req.method === "GET" && assetMatch) {
    const templateId = decodeURIComponent(assetMatch[1]!);
    const assetId = decodeURIComponent(assetMatch[2]!);
    try {
      const asset = readAssetFile(templateId, assetId);
      if (!asset) {
        sendJson(res, 404, { ok: false, message: "Asset not found" });
        return true;
      }
      sendBinary(res, 200, asset.body, asset.mime);
    } catch {
      sendJson(res, 400, { ok: false, message: "Invalid asset" });
    }
    return true;
  }

  if (req.method === "POST" && url === "/api/import-template") {
    try {
      const raw = await readBody(req, IMPORT_MAX_BODY);
      const parsed: unknown = JSON.parse(raw.toString("utf8"));
      const saved = saveImportBundle(parsed);
      sendJson(res, 200, {
        ok: true,
        templateId: saved.templateId,
        displayName: saved.displayName,
        openUrl: `/?import=${encodeURIComponent(saved.templateId)}`,
      });
    } catch (error) {
      sendJson(res, 400, {
        ok: false,
        message: error instanceof Error ? error.message : "Import failed",
      });
    }
    return true;
  }

  if (req.method === "GET" && url === "/api/products") {
    const query = new URL(req.url ?? "", "http://127.0.0.1").searchParams.get("q") ?? "";
    try {
      sendJson(res, 200, await searchWalmartProducts(query));
    } catch (error) {
      const status = error instanceof CatalogError ? error.status : 500;
      sendJson(res, status, {
        ok: false,
        message: error instanceof Error ? error.message : "Product lookup failed",
      });
    }
    return true;
  }

  if (req.method === "GET" && url === "/api/printer") {
    try {
      sendJson(res, 200, await getPrinterStatus());
    } catch (error) {
      sendJson(res, 500, {
        ok: false,
        connected: false,
        message: error instanceof Error ? error.message : "Printer status failed",
      });
    }
    return true;
  }

  if (req.method === "POST" && url === "/api/print") {
    try {
      const raw = await readBody(req);
      const parsed: unknown = JSON.parse(raw.toString("utf8"));
      const png = pngFromPayload(parsed);
      if (!png || png.length < 32) {
        sendJson(res, 400, {
          ok: false,
          message: "Expected preview image (PNG) for WYSIWYG print",
        });
        return true;
      }
      const bytes = await previewPngToEscPos(png);
      const result = await sendRaw(bytes);
      sendJson(res, result.ok ? 200 : 502, result);
    } catch (error) {
      sendJson(res, 500, {
        ok: false,
        message: error instanceof Error ? error.message : "Print failed",
      });
    }
    return true;
  }

  return false;
}
