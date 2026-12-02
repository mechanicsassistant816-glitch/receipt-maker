import { spawn } from "node:child_process";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { getAsset, getAssetKeys, isSea } from "node:sea";
import { fileURLToPath } from "node:url";
import { handleReceiptApi } from "../print/api";
import { readClonerPublicUrl } from "../print/clonerOrigin";
import { setPrinterScriptPath } from "../print/windowsPrinter";

const HOST = "127.0.0.1";
const PORT_START = 3847;
const WWW = "www/";
const LOCK_PATH = join(tmpdir(), "receipt-maker.port.json");

function projectRootFromBundle(): string {
  const marker = import.meta.url;
  if (typeof marker === "string" && marker.startsWith("file:")) {
    return resolve(dirname(fileURLToPath(marker)), "..");
  }
  return process.cwd();
}

const projectRoot = projectRootFromBundle();
const distDir = join(projectRoot, "dist");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".map": "application/json",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
};

const seaKeys = new Set<string>();

function send(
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

function wwwKey(urlPath: string): string | null {
  let pathName = urlPath;
  try {
    pathName = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (pathName.includes("\0") || pathName.includes("..")) return null;
  const rel = pathName === "/" ? "index.html" : pathName.replace(/^\/+/, "");
  if (!rel) return null;
  return WWW + rel;
}

function readWww(key: string): Buffer | null {
  if (isSea()) {
    if (!seaKeys.has(key)) return null;
    return Buffer.from(getAsset(key));
  }
  const rel = key.slice(WWW.length);
  const file = resolve(distDir, rel);
  const root = resolve(distDir);
  if (file !== root && !file.startsWith(root + sep)) return null;
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  return readFileSync(file);
}

function preparePrinterScript(): void {
  const dir = join(tmpdir(), "receipt-maker");
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, "send-raw.ps1");
  if (isSea()) {
    for (const key of getAssetKeys()) seaKeys.add(key);
    writeFileSync(dest, Buffer.from(getAsset("print/send-raw.ps1")));
  } else {
    writeFileSync(dest, readFileSync(join(projectRoot, "print", "send-raw.ps1")));
  }
  setPrinterScriptPath(dest);
}

function openBrowser(url: string): void {
  // cmd /c start is a child of this process and Windows closes it — and the
  // browser it just opened — as soon as cmd exits. explorer hands the URL to
  // the already-running shell, so the browser stays open.
  const child = spawn("explorer.exe", [url], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();
}

function appRevision(): string {
  const asset = [...seaKeys].find((key) => /www\/assets\/index-.*\.js$/.test(key));
  return asset ? asset.slice(asset.lastIndexOf("/") + 1) : "";
}

async function existingInstance(): Promise<string | null> {
  if (!existsSync(LOCK_PATH)) return null;
  try {
    const saved = JSON.parse(readFileSync(LOCK_PATH, "utf8")) as {
      pid?: number;
      url?: string;
    };
    if (!saved.pid || !saved.url) return null;
    process.kill(saved.pid, 0);
    const response = await fetch(saved.url, { signal: AbortSignal.timeout(800) });
    if (!response.ok) return null;
    const html = await response.text();
    const revision = appRevision();
    if (!revision || html.includes(revision)) return saved.url;
    // An older Receipt Maker is still serving this PC. Close it so this
    // copy can open the template that is packed inside the exe.
    try {
      process.kill(saved.pid);
    } catch {
      /* already exiting */
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 400));
    return null;
  } catch {
    return null;
  }
}

function releaseLock(): void {
  try {
    const saved = JSON.parse(readFileSync(LOCK_PATH, "utf8")) as { pid?: number };
    if (saved.pid === process.pid) unlinkSync(LOCK_PATH);
  } catch {
    /* already gone */
  }
}

async function onRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    if (await handleReceiptApi(req, res)) return;
    const urlPath = req.url?.split("?")[0] ?? "/";
    if (urlPath.startsWith("/api/")) {
      send(
        res,
        404,
        Buffer.from('{"ok":false,"message":"Not found"}'),
        "application/json; charset=utf-8",
      );
      return;
    }
    const key = wwwKey(urlPath);
    const body = key ? readWww(key) : null;
    if (!body) {
      send(res, 404, Buffer.from("Not found"), "text/plain; charset=utf-8");
      return;
    }
    const ext = extname(key ?? "").toLowerCase();
    send(res, 200, body, TYPES[ext] ?? "application/octet-stream");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Server error";
    if (!res.headersSent) {
      send(
        res,
        500,
        Buffer.from(JSON.stringify({ ok: false, message })),
        "application/json; charset=utf-8",
      );
    } else {
      res.end();
    }
  }
}

function bind(server: ReturnType<typeof createServer>, port: number): Promise<number> {
  return new Promise((resolvePromise, reject) => {
    const onError = (error: NodeJS.ErrnoException) => {
      server.off("error", onError);
      if (error.code === "EADDRINUSE" && port < PORT_START + 30) {
        resolvePromise(bind(server, port + 1));
        return;
      }
      reject(error);
    };
    server.once("error", onError);
    server.listen(port, HOST, () => {
      server.off("error", onError);
      resolvePromise(port);
    });
  });
}

async function main(): Promise<void> {
  process.title = "Receipt Maker";
  preparePrinterScript();

  const already = await existingInstance();
  if (already) {
    openBrowser(already);
    console.log(`Receipt Maker is already running at ${already}`);
    return;
  }

  const server = createServer((req, res) => {
    void onRequest(req, res);
  });
  const port = await bind(server, PORT_START);
  // A new query misses the browser cache left by an older exe on this PC.
  const revision = appRevision() || String(Date.now());
  const url = `http://${HOST}:${port}/?v=${encodeURIComponent(revision)}`;
  writeFileSync(LOCK_PATH, JSON.stringify({ pid: process.pid, url }));
  process.on("exit", releaseLock);
  process.on("SIGINT", () => process.exit(0));
  process.on("SIGTERM", () => process.exit(0));

  const setupName = "Ipirit-iPRT-Driver-Setup.exe";
  const setupDir = isSea() ? dirname(process.execPath) : join(projectRoot, "release");
  const setupPath = join(setupDir, setupName);

  console.log("");
  console.log("  Receipt Maker");
  console.log(`  ${url}`);
  if (existsSync(setupPath)) {
    console.log(`  Printer setup: ${setupPath}`);
  }
  console.log("  Close this window to quit.");
  console.log("");
  openBrowser(url);

  const clonerUrl = readClonerPublicUrl();
  if (clonerUrl) {
    console.log(`  Layout Cloner: ${clonerUrl}`);
    openBrowser(clonerUrl);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
