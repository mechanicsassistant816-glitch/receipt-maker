import {
  changeDue,
  computeTotals,
  encodeWalmartTcBarcode,
  eftHeading,
  formatDate,
  formatItemLine,
  formatTc,
  normalizeTc,
  padLine,
  rightTotalsLine,
  storeHeaderLines,
  tendAmount,
  tenderLabel,
  type ReceiptData,
} from "../src/receipt";
import {
  getPose,
  itemLayoutId,
  type LayoutMap,
} from "../src/layout";
import {
  code39EscPos,
  qrPromoEscPos,
  walmartLogoEscPos,
  PRINT_CONTENT_DOTS,
  PRINT_DOTS,
} from "./raster";

/** ~1/4" left; X sits ~1 col right of TR# last digit. */
const GUTTER_LEFT = 4;
const GUTTER_RIGHT = 5;
const WIDTH = 48 - GUTTER_LEFT - GUTTER_RIGHT; // 39

/**
 * Preview nudges are 1px (10px with Shift). Map tightly so small arrow
 * moves show up on the 80mm printer.
 * 340px preview width ≈ 80mm ≈ 576 dots / 48 cols.
 */
const PREVIEW_PX_WIDTH = 340;
/** ~2px per column — one arrow nudge is visible. */
const PX_PER_COL = 2;
/** ESC J units (1/180") per preview px. */
const ESC_J_PER_PX = (180 * 80) / (PREVIEW_PX_WIDTH * 25.4);
const DOTS_PER_PX = PRINT_DOTS / PREVIEW_PX_WIDTH;

function poseDelta(layout: LayoutMap | undefined, id: string) {
  const pose = getPose(layout, id);
  return {
    dxCols: Math.round(pose.x / PX_PER_COL),
    dyPx: Math.round(pose.y),
    dxDots: Math.round(pose.x * DOTS_PER_PX),
  };
}

class EscPos {
  private parts: Uint8Array[] = [];

  raw(...bytes: number[]): this {
    this.parts.push(Uint8Array.from(bytes));
    return this;
  }

  buf(data: Uint8Array): this {
    this.parts.push(data);
    return this;
  }

  text(value: string): this {
    const bytes = new Uint8Array(value.length);
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      bytes[i] = code < 128 ? code : 0x3f;
    }
    return this.buf(bytes);
  }

  line(value = ""): this {
    return this.text(`${value}\n`);
  }

  /** Fine vertical feed from preview Y (ESC J forward / ESC e reverse). */
  feedPx(dyPx: number): this {
    if (dyPx === 0) return this;
    if (dyPx > 0) {
      let units = Math.max(1, Math.round(dyPx * ESC_J_PER_PX));
      while (units > 0) {
        const n = Math.min(255, units);
        this.raw(0x1b, 0x4a, n);
        units -= n;
      }
      return this;
    }
    // Reverse: prefer ESC e (lines). ~8px ≈ 1 line at current spacing.
    const lines = Math.max(1, Math.round(Math.abs(dyPx) / 8));
    return this.raw(0x1b, 0x65, Math.min(255, lines));
  }

  /** Apply layout pose; returns shifts for text / graphics. */
  beginPose(layout: LayoutMap | undefined, id: string) {
    const delta = poseDelta(layout, id);
    this.feedPx(delta.dyPx);
    return delta;
  }

  body(value = "", dxCols = 0): this {
    const left = Math.max(0, GUTTER_LEFT + dxCols);
    const inner =
      value.length >= WIDTH ? value.slice(0, WIDTH) : value.padEnd(WIDTH);
    const right = Math.max(0, 48 - left - inner.length);
    return this.line(`${" ".repeat(left)}${inner}${" ".repeat(right)}`);
  }

  bodyCenter(value = "", dxCols = 0): this {
    const text = value.slice(0, WIDTH);
    const pad = Math.max(0, WIDTH - text.length);
    const leftPad = Math.floor(pad / 2);
    const left = Math.max(0, GUTTER_LEFT + leftPad + dxCols);
    const right = Math.max(0, 48 - left - text.length);
    return this.line(`${" ".repeat(left)}${text}${" ".repeat(right)}`);
  }

  eftPayLine(heading: string, dxCols = 0): this {
    return this.body(padLine(heading, "PAY FROM PRIMARY", WIDTH), dxCols);
  }

  align(mode: "left" | "center" | "right"): this {
    const n = mode === "center" ? 1 : mode === "right" ? 2 : 0;
    return this.raw(0x1b, 0x61, n);
  }

  bold(on: boolean): this {
    return this.raw(0x1b, 0x45, on ? 1 : 0);
  }

  toBytes(): Uint8Array {
    const total = this.parts.reduce((sum, part) => sum + part.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const part of this.parts) {
      out.set(part, offset);
      offset += part.length;
    }
    return out;
  }
}

export async function buildReceiptEscPos(data: ReceiptData): Promise<Uint8Array> {
  const totals = computeTotals(data);
  const tend = tendAmount(data, totals.total);
  const change = changeDue(data, totals.total);
  const barcodeValue = encodeWalmartTcBarcode(normalizeTc(data.tcNumber));
  const when = formatDate(data.date, data.time);
  const headerLines = storeHeaderLines(data);
  const showCard = data.paymentMethod !== "CASH";
  const tax1Label = `TAX1  ${data.tax1Rate.toFixed(4)} %`;
  const tax2Label = `TAX2  ${data.tax2Rate.toFixed(4)} %`;
  const layout = data.layout;
  const doc = new EscPos();

  doc.raw(0x1b, 0x40).raw(0x1b, 0x74, 0).raw(0x1b, 0x33, 22).align("left");

  if (data.surveyEnabled) {
    const { dxCols } = doc.beginPose(layout, "survey");
    doc
      .body("Give us feedback @ survey.walmart.com", dxCols)
      .body(`Thank you! ID #:${data.surveyId}`, dxCols);
  }

  if (data.dashedRule) {
    const { dxCols } = doc.beginPose(layout, "dashedRule");
    doc.body("-".repeat(WIDTH), dxCols);
  }

  if (data.showLogo) {
    const { dxDots } = doc.beginPose(layout, "logo");
    const base = Math.round(PRINT_DOTS / 2 - PRINT_CONTENT_DOTS * 0.24);
    doc
      .align("left")
      .buf(await walmartLogoEscPos({ xOffset: Math.max(0, base + dxDots) }))
      .line();
  }
  if (data.showSlogan) {
    const { dxCols } = doc.beginPose(layout, "slogan");
    doc.bold(true).bodyCenter("Save money. Live better.", dxCols).bold(false);
  }

  if (headerLines.length) {
    const { dxCols } = doc.beginPose(layout, "store");
    for (const line of headerLines) doc.bodyCenter(line, dxCols);
  }
  if (data.showStoreIds) {
    const { dxCols } = doc.beginPose(layout, "storeIds");
    doc.bodyCenter(
      `ST# ${data.storeNumber} OP# ${data.operatorNumber} TE# ${data.terminalNumber} TR# ${data.transactionNumber}`,
      dxCols,
    );
  }

  {
    const sold = doc.beginPose(layout, "itemsSold");
    doc.body().bold(true).bodyCenter(`# ITEMS SOLD ${totals.itemCount}`, sold.dxCols);
    const tc = doc.beginPose(layout, "tcNumber");
    doc.bodyCenter(`TC# ${formatTc(data.tcNumber)}`, tc.dxCols).bold(false);
  }

  {
    const { dxDots } = doc.beginPose(layout, "barcode");
    const barW = Math.round(PRINT_CONTENT_DOTS * 0.5);
    const base = Math.round((PRINT_DOTS - barW) / 2);
    doc.align("left").buf(
      code39EscPos(barcodeValue, {
        printWidth: PRINT_DOTS,
        height: 98,
        xOffset: Math.max(0, base + dxDots),
        align: "left",
      }),
    );
  }

  for (const item of data.items) {
    const { dxCols } = doc.beginPose(layout, itemLayoutId(item.id));
    for (const row of formatItemLine(item, WIDTH)) {
      doc.body(row, dxCols);
    }
  }

  {
    const { dxCols } = doc.beginPose(layout, "totals");
    doc
      .body()
      .body(rightTotalsLine("SUBTOTAL", totals.subtotal.toFixed(2), WIDTH), dxCols)
      .body(rightTotalsLine(tax1Label, totals.tax1.toFixed(2), WIDTH, 2), dxCols);
    if (data.showTax2) {
      doc.body(rightTotalsLine(tax2Label, totals.tax2.toFixed(2), WIDTH, 2), dxCols);
    }
    doc
      .body(rightTotalsLine("TOTAL", totals.total.toFixed(2), WIDTH, 10), dxCols)
      .body(
        rightTotalsLine(tenderLabel(data.paymentMethod), tend.toFixed(2), WIDTH, 5),
        dxCols,
      )
      .body(rightTotalsLine("CHANGE DUE", change.toFixed(2), WIDTH, 6), dxCols)
      .body();
  }

  if (showCard) {
    const { dxCols } = doc.beginPose(layout, "eft");
    doc
      .eftPayLine(eftHeading(data.paymentMethod), dxCols)
      .body(`  ${totals.total.toFixed(2)} TOTAL PURCHASE`, dxCols)
      .body(
        `ACCOUNT # **** **** **** ${data.cardLast4} ${data.accountFlag}`,
        dxCols,
      )
      .body(`NETWORK ID ${data.networkId}`, dxCols)
      .body(`REF # ${data.refNumber}`, dxCols)
      .body(`AUTH CODE ${data.approvalCode}`, dxCols)
      .body(`TERMINAL ID ${data.terminalId}`, dxCols)
      .body(
        data.pinVerified ? "*Pin Verified" : "*No Signature Required",
        dxCols,
      )
      .bodyCenter(when, dxCols)
      .body();
  } else {
    const { dxCols } = doc.beginPose(layout, "timestamp");
    doc.bodyCenter(when, dxCols).body();
  }

  if (data.showWalmartPay) {
    const { dxDots } = doc.beginPose(layout, "qr");
    const base = Math.round(PRINT_DOTS / 2 - 200);
    doc
      .align("left")
      .buf(
        await qrPromoEscPos(data.qrUrl || "https://www.walmart.com/plus", undefined, {
          xOffset: Math.max(0, base + dxDots),
        }),
      );
    const prompt = doc.beginPose(layout, "payPrompt");
    doc.bodyCenter("Scan to start a trial", prompt.dxCols).body();
  }

  {
    const tag = doc.beginPose(layout, "tagline");
    doc.bold(true).body("Low prices You Can Trust. Every Day.", tag.dxCols).bold(false);
  }
  {
    const ts = doc.beginPose(layout, "timestamp2");
    doc.bodyCenter(when, ts.dxCols).body();
  }

  if (data.showCustomerCopy) {
    const { dxCols } = doc.beginPose(layout, "customerCopy");
    doc.bodyCenter("***CUSTOMER COPY***", dxCols).body();
  }

  doc.body().body().body().raw(0x1d, 0x56, 0x41, 0x03);
  return doc.toBytes();
}
