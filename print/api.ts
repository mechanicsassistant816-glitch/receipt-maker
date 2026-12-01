import type { IncomingMessage, ServerResponse } from "node:http";
import { CatalogError, searchWalmartProducts } from "./catalog";
import { previewPngToEscPos } from "./preview-raster";
import { getPrinterStatus, sendRaw } from "./windowsPrinter";

const MAX_BODY = 8_000_000;

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("Print payload is too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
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
