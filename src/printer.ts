export type PrinterStatus = {
  ok: boolean;
  connected: boolean;
  name?: string;
  port?: string;
  device?: string;
  bytes?: number;
  message: string;
};

export async function fetchPrinterStatus(): Promise<PrinterStatus> {
  const response = await fetch("/api/printer");
  const body = (await response.json()) as PrinterStatus;
  return body;
}

/** Print the live preview image so output matches the screen exactly. */
export async function printReceiptImage(
  imageDataUrl: string,
): Promise<PrinterStatus> {
  let response: Response;
  try {
    response = await fetch("/api/print", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: imageDataUrl }),
    });
  } catch {
    return {
      ok: false,
      connected: false,
      message:
        "Could not reach Receipt Maker. Close it and open it again.",
    };
  }
  let body: PrinterStatus;
  try {
    body = (await response.json()) as PrinterStatus;
  } catch {
    return {
      ok: false,
      connected: false,
      message: `Print failed (${response.status})`,
    };
  }
  if (!response.ok && !body.message) {
    return {
      ok: false,
      connected: false,
      message: `Print failed (${response.status})`,
    };
  }
  return body;
}
