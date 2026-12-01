import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type PrinterStatus = {
  ok: boolean;
  connected: boolean;
  name?: string;
  port?: string;
  device?: string;
  bytes?: number;
  message: string;
};

function defaultScriptPath(): string {
  const marker = import.meta.url;
  if (typeof marker === "string" && marker.startsWith("file:")) {
    return join(dirname(fileURLToPath(marker)), "send-raw.ps1");
  }
  return join(process.cwd(), "print", "send-raw.ps1");
}

let scriptPath = defaultScriptPath();

/** Packaged builds extract the helper script and point the printer calls at it. */
export function setPrinterScriptPath(path: string): void {
  scriptPath = path;
}

function runScript(args: string[], timeoutMs = 20_000): Promise<PrinterStatus> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, ...args],
      { windowsHide: true },
    );
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Printer helper timed out"));
    }, timeoutMs);
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const text = Buffer.concat(stdout).toString("utf8").trim();
      const errText = Buffer.concat(stderr).toString("utf8").trim();
      const line = text.split(/\r?\n/).filter(Boolean).at(-1) ?? "";
      try {
        const parsed = JSON.parse(line) as PrinterStatus;
        resolve(parsed);
      } catch {
        reject(
          new Error(
            errText ||
              text ||
              `Printer helper failed (exit ${code ?? "unknown"})`,
          ),
        );
      }
    });
  });
}

export function getPrinterStatus(): Promise<PrinterStatus> {
  return runScript(["-Action", "status"], 8_000);
}

export async function sendRaw(bytes: Uint8Array): Promise<PrinterStatus> {
  const dir = await mkdtemp(join(tmpdir(), "receipt-print-"));
  const filePath = join(dir, "job.bin");
  try {
    await writeFile(filePath, bytes);
    return await runScript(["-Action", "print", "-FilePath", filePath]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
