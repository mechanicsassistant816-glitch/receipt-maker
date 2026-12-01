import { abbreviateReceiptName } from "./abbreviate";
import { DEFAULT_LAYOUT, type LayoutMap } from "./layout";

export type TaxFlag = "N" | "X" | "O" | "F" | "T" | "P" | "0";

export type ItemKind = "standard" | "qty" | "weight" | "markdown";

export type PaymentMethod =
  | "CASH"
  | "DEBIT"
  | "CREDIT"
  | "VISA"
  | "MASTERCARD"
  | "EBT";

export interface LineItem {
  id: string;
  kind: ItemKind;
  /** Text printed in the 13-character item slot. */
  name: string;
  /** Full listing title when the line was filled from a product search. */
  fullName?: string;
  upc: string;
  price: number;
  qty: number;
  weightLb: number;
  pricePerLb: number;
  wasPrice: number;
  taxFlag: TaxFlag;
}

export interface ReceiptData {
  surveyEnabled: boolean;
  surveyId: string;
  dashedRule: boolean;
  storeName: string;
  phone: string;
  manager: string;
  address1: string;
  address2: string;
  storeNumber: string;
  operatorNumber: string;
  terminalNumber: string;
  transactionNumber: string;
  items: LineItem[];
  tax1Rate: number;
  tax2Rate: number;
  showTax2: boolean;
  paymentMethod: PaymentMethod;
  tendAmount: string;
  cardLast4: string;
  accountFlag: string;
  refNumber: string;
  networkId: string;
  approvalCode: string;
  terminalId: string;
  aid: string;
  emvTc: string;
  pinVerified: boolean;
  date: string;
  time: string;
  tcNumber: string;
  qrUrl: string;
  showWalmartPay: boolean;
  showCustomerCopy: boolean;
  showLogo: boolean;
  showSlogan: boolean;
  showPhone: boolean;
  showManager: boolean;
  showAddress1: boolean;
  showAddress2: boolean;
  showStoreIds: boolean;
  fontSize: number;
  layout: LayoutMap;
}

export const TAX_FLAGS: TaxFlag[] = ["N", "X", "O", "F", "T", "P", "0"];

export const PAYMENT_METHODS: PaymentMethod[] = [
  "CASH",
  "DEBIT",
  "CREDIT",
  "VISA",
  "MASTERCARD",
  "EBT",
];

export function uid(): string {
  return crypto.randomUUID();
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function parseMoney(value: string | number): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const n = Number.parseFloat(value.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export function lineTotal(item: LineItem): number {
  if (item.kind === "weight") {
    return round2(item.weightLb * item.pricePerLb);
  }
  const qty = item.qty > 0 ? item.qty : 1;
  return round2(item.price * qty);
}

export function isTax1(flag: TaxFlag): boolean {
  return flag === "X" || flag === "T";
}

export function isTax2(flag: TaxFlag): boolean {
  return flag === "O" || flag === "F";
}

export interface Totals {
  subtotal: number;
  tax1: number;
  tax2: number;
  total: number;
  itemCount: number;
  tax1Base: number;
  tax2Base: number;
}

export function computeTotals(data: ReceiptData): Totals {
  let subtotal = 0;
  let tax1Base = 0;
  let tax2Base = 0;
  let itemCount = 0;

  for (const item of data.items) {
    const amount = lineTotal(item);
    subtotal = round2(subtotal + amount);
    if (item.kind === "weight") itemCount += 1;
    else itemCount += item.qty > 0 ? item.qty : 1;

    if (isTax1(item.taxFlag)) tax1Base = round2(tax1Base + amount);
    else if (data.showTax2 && isTax2(item.taxFlag)) {
      tax2Base = round2(tax2Base + amount);
    }
  }

  const tax1 = round2(tax1Base * (data.tax1Rate / 100));
  const tax2 = data.showTax2 ? round2(tax2Base * (data.tax2Rate / 100)) : 0;
  return {
    subtotal,
    tax1,
    tax2,
    total: round2(subtotal + tax1 + tax2),
    itemCount,
    tax1Base,
    tax2Base,
  };
}

export function tendAmount(data: ReceiptData, total: number): number {
  if (data.tendAmount.trim() === "") return total;
  return round2(parseMoney(data.tendAmount));
}

export function changeDue(data: ReceiptData, total: number): number {
  return round2(Math.max(0, tendAmount(data, total) - total));
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function normalizeTc(value: string): string {
  return digitsOnly(value).padEnd(20, "0").slice(0, 20);
}

export function formatTc(value: string): string {
  return normalizeTc(value).replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

/** Build a 20-digit TC from store / register / date-time fields. */
export function buildTcNumber(
  data: Pick<
    ReceiptData,
    "storeNumber" | "terminalNumber" | "transactionNumber" | "date" | "time"
  >,
): string {
  const store = digitsOnly(data.storeNumber).padStart(5, "0").slice(-5);
  const terminal = digitsOnly(data.terminalNumber).padStart(2, "0").slice(-2);
  const transaction = digitsOnly(data.transactionNumber)
    .padStart(5, "0")
    .slice(-5);
  const [, month = "01", day = "01"] = data.date.split("-");
  const [hour = "00", minute = "00"] = data.time.split(":");
  const stamp = `${month.padStart(2, "0")}${day.padStart(2, "0")}${hour.padStart(2, "0")}${minute.padStart(2, "0")}`;
  return `${store}${terminal}${transaction}${stamp}`.slice(0, 20);
}

const CODE39 =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";

/**
 * Walmart receipt barcodes are Code39 payloads that encode the 20-digit TC.
 * Round-trips with the published base-43 transform.
 */
export function encodeWalmartTcBarcode(tcNumber: string): string {
  const digits = normalizeTc(tcNumber);
  let n =
    20n * 10n ** 24n + BigInt(digits) + 10n * 43n ** 15n;
  let out = "";
  while (n > 0n) {
    out = CODE39[Number(n % 43n)] + out;
    n /= 43n;
  }
  return out || "0";
}

export function formatPhone(value: string): string {
  const d = digitsOnly(value).slice(0, 10);
  if (d.length < 10) return value;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

export function formatDate(date: string, time: string): string {
  const [y, m, d] = date.split("-");
  if (!y || !m || !d) return `${date}    ${time}`;
  return `${m}/${d}/${y.slice(2)}    ${time}`;
}

export function formatTimestampSplit(
  date: string,
  time: string,
  width = RECEIPT_COLS,
): string {
  const [y, m, d] = date.split("-");
  const left = y && m && d ? `${m}/${d}/${y.slice(2)}` : date;
  return padLine(left, time, width);
}

export function padLine(left: string, right: string, width = RECEIPT_COLS): string {
  const gap = width - left.length - right.length;
  if (gap <= 0) {
    const keep = Math.max(1, width - right.length - 1);
    return `${left.slice(0, keep)} ${right}`.slice(0, width);
  }
  return `${left}${" ".repeat(gap)}${right}`;
}

/**
 * Measured from the cropped scan: survey + ST# lines are 37 characters
 * and span the printable width. Name field is 13; UPC 12; ~6 spaces to price.
 */
export const RECEIPT_COLS = 37;
export const ITEM_NAME_COLS = 13;
export const RECEIPT_FONT =
  '"Receipt Mono", "IBM Plex Mono", "Courier New", monospace';

/** Keep body at scan column count; type size only changes visual scale. */
export function receiptColumnsForSize(_fontSize?: number): number {
  return RECEIPT_COLS;
}

/**
 * Clamp type size so 37 mono columns fit inside the receipt content box.
 * Prevents right-edge prices/totals from overflowing the capture.
 * Content width matches scan-scaled padding (28 + 46 on 340px paper).
 */
export function fitReceiptFontSize(preferred: number): number {
  const size = Math.max(11, Math.min(14, Math.round(preferred)));
  const contentPx = 340 - 28 - 46;
  let ch = size * 0.5;
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = `400 ${size}px ${RECEIPT_FONT}`;
      const measured = ctx.measureText("0").width;
      if (measured > 0) ch = measured;
    }
  }
  if (RECEIPT_COLS * ch <= contentPx) return size;
  const fitted = Math.floor(contentPx / ch);
  return Math.max(11, Math.min(size, fitted));
}

/**
 * Extra letter-spacing so RECEIPT_COLS glyphs span the content box.
 * Keeps padLine columns visually full-width like the thermal scan.
 */
export function receiptTrackingPx(fontSize: number, cols = RECEIPT_COLS): number {
  const contentPx = 340 - 28 - 46;
  let ch = fontSize * 0.5;
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = `400 ${fontSize}px ${RECEIPT_FONT}`;
      const measured = ctx.measureText("0").width;
      if (measured > 0) ch = measured;
    }
  }
  if (cols <= 1) return 0;
  return Math.max(0, (contentPx - cols * ch) / (cols - 1));
}

/**
 * Walmart totals block: amounts share the item price digit column
 * (`2.48 X` → digits line up; two trailing spaces stand in for the tax flag).
 *
 * Labels sit close to the amounts (small gutter); TAX lines may extend
 * further left than shorter labels like SUBTOTAL.
 */
export function rightTotalsLine(
  label: string,
  amount: string,
  width = RECEIPT_COLS,
  gutter = 8,
): string {
  const right = `${amount}  `;
  const amountStart = width - right.length;
  const labelEnd = amountStart - gutter;
  if (label.length > labelEnd) {
    return padLine(label, right, width);
  }
  const start = labelEnd - label.length;
  return `${" ".repeat(start)}${label}${" ".repeat(gutter)}${right}`;
}

export type ItemLineParts = { left: string; right: string };

/** Name as it prints: short lines stay put, longer titles get a receipt code. */
export function receiptItemName(name: string): string {
  const clean = name.toUpperCase().replace(/\s+/g, " ").trim();
  if (!clean) return "".padEnd(ITEM_NAME_COLS);
  const coded =
    clean.length <= ITEM_NAME_COLS ? clean : abbreviateReceiptName(clean);
  return coded.slice(0, ITEM_NAME_COLS).padEnd(ITEM_NAME_COLS);
}

function itemNameUpc(item: LineItem): string {
  const upc = digitsOnly(item.upc).padStart(12, "0").slice(-12);
  return `${receiptItemName(item.name)}${upc}`;
}

/** Left text + right price as separate fields so the price column can stay put. */
export function formatItemParts(item: LineItem): ItemLineParts[] {
  const amount = lineTotal(item);
  const price = `${amount.toFixed(2)} ${item.taxFlag}`;
  const lines: ItemLineParts[] = [{ left: itemNameUpc(item), right: price }];

  if (item.kind === "markdown" && item.wasPrice > 0) {
    lines.unshift({
      left: "REDUCED TO CLEAR",
      right: `WAS ${item.wasPrice.toFixed(2)}`,
    });
  }
  if (item.kind === "qty" && item.qty > 1) {
    lines.push({
      left: `  ${item.qty} AT 1 FOR ${item.price.toFixed(2)}`.slice(
        0,
        RECEIPT_COLS,
      ),
      right: "",
    });
  }
  if (item.kind === "weight") {
    lines.push({
      left: `  ${item.weightLb.toFixed(2)} lb @ 1 lb /${item.pricePerLb.toFixed(2)}`.slice(
        0,
        RECEIPT_COLS,
      ),
      right: "",
    });
  }
  return lines;
}

export function formatItemLine(item: LineItem, width = RECEIPT_COLS): string[] {
  return formatItemParts(item).map((row) =>
    row.right ? padLine(row.left, row.right, width) : row.left.slice(0, width),
  );
}

export function randomSurveyId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 11; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function randomDigits(length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += Math.floor(Math.random() * 10).toString();
  }
  return out;
}

export function emptyItem(): LineItem {
  return {
    id: uid(),
    kind: "standard",
    name: "",
    upc: randomDigits(12),
    price: 0,
    qty: 1,
    weightLb: 1,
    pricePerLb: 0,
    wasPrice: 0,
    taxFlag: "X",
  };
}

export function sampleReceipt(): ReceiptData {
  const sample: ReceiptData = {
    surveyEnabled: true,
    surveyId: "7WSY1Q1HK3NM",
    dashedRule: false,
    storeName: "WM Supercenter",
    phone: "8066986394",
    manager: "Mgr. TBD",
    address1: "6315 82ND ST",
    address2: "LUBBOCK TX 79424",
    storeNumber: "04299",
    operatorNumber: "009008",
    terminalNumber: "08",
    transactionNumber: "01687",
    items: [
      {
        id: uid(),
        kind: "standard",
        name: "DR PEPPER",
        upc: "078000082400",
        price: 2.48,
        qty: 1,
        weightLb: 1,
        pricePerLb: 0,
        wasPrice: 0,
        taxFlag: "X",
      },
      {
        id: uid(),
        kind: "standard",
        name: "NRD GUM CLUS",
        upc: "079200049050",
        price: 1.98,
        qty: 1,
        weightLb: 1,
        pricePerLb: 0,
        wasPrice: 0,
        taxFlag: "X",
      },
      {
        id: uid(),
        kind: "standard",
        name: "NK MINI 2PK",
        upc: "810162292530",
        price: 4.96,
        qty: 1,
        weightLb: 1,
        pricePerLb: 0,
        wasPrice: 0,
        taxFlag: "X",
      },
    ],
    tax1Rate: 8.25,
    tax2Rate: 0,
    showTax2: false,
    paymentMethod: "DEBIT",
    tendAmount: "",
    cardLast4: "6307",
    accountFlag: "2",
    refNumber: "ULEI36627608",
    networkId: "0005",
    approvalCode: "24RPA0",
    terminalId: "27105908",
    aid: "A0000000042203",
    emvTc: "AF8F12D95E891D4D",
    pinVerified: false,
    date: "2026-08-20",
    time: "21:40:10",
    tcNumber: "",
    qrUrl: "https://www.walmart.com/plus",
    showWalmartPay: true,
    showCustomerCopy: false,
    showLogo: true,
    showSlogan: false,
    showPhone: true,
    showManager: true,
    showAddress1: true,
    showAddress2: true,
    showStoreIds: true,
    fontSize: 12,
    layout: { ...DEFAULT_LAYOUT },
  };
  sample.tcNumber = "18788360879509583498";
  return sample;
}

const STORAGE_KEY = "receipt-maker:walmart-v2";
const LAYOUT_BACKUP_KEY = "receipt-maker:layout-backup-v1";

function shown(value: unknown): boolean {
  return value !== false;
}

function layoutHasPoses(layout: unknown): layout is LayoutMap {
  return !!layout && typeof layout === "object" && Object.keys(layout).length > 0;
}

function readLayoutBackup(): LayoutMap {
  try {
    const raw = localStorage.getItem(LAYOUT_BACKUP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as LayoutMap;
    return layoutHasPoses(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function loadReceipt(): ReceiptData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return sampleReceipt();
    const parsed = JSON.parse(raw) as Partial<ReceiptData>;
    if (!parsed || !Array.isArray(parsed.items)) return sampleReceipt();
    const base = sampleReceipt();
    return {
      ...base,
      ...parsed,
      items: parsed.items,
      showLogo: shown(parsed.showLogo),
      showSlogan: shown(parsed.showSlogan),
      showPhone: shown(parsed.showPhone),
      showManager: shown(parsed.showManager),
      showAddress1: shown(parsed.showAddress1),
      showAddress2: shown(parsed.showAddress2),
      showStoreIds: shown(parsed.showStoreIds),
      fontSize: Math.max(11, Math.min(14, Number(parsed.fontSize) || 12)),
      // Prefer saved poses; fall back to factory default (matched scan).
      layout: layoutHasPoses(parsed.layout)
        ? parsed.layout!
        : { ...DEFAULT_LAYOUT },
    };
  } catch {
    return sampleReceipt();
  }
}

export function storeHeaderLines(data: ReceiptData): string[] {
  const lines: string[] = [];
  if (data.storeName.trim()) lines.push(data.storeName.trim());

  const phone = data.showPhone ? formatPhone(data.phone).trim() : "";
  const manager = data.showManager ? data.manager.trim() : "";
  if (phone && manager) lines.push(`${phone} ${manager}`);
  else if (phone) lines.push(phone);
  else if (manager) lines.push(manager);

  if (data.showAddress1 && data.address1.trim()) lines.push(data.address1.trim());
  if (data.showAddress2 && data.address2.trim()) lines.push(data.address2.trim());
  return lines;
}

export function saveReceipt(data: ReceiptData): void {
  // Never clobber a backed-up layout with an empty one
  if (layoutHasPoses(data.layout)) {
    localStorage.setItem(LAYOUT_BACKUP_KEY, JSON.stringify(data.layout));
  } else {
    const backup = readLayoutBackup();
    if (layoutHasPoses(backup)) {
      data = { ...data, layout: backup };
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function randomizeIds(data: ReceiptData): ReceiptData {
  const next: ReceiptData = {
    ...data,
    surveyId: randomSurveyId(),
    storeNumber: randomDigits(5),
    operatorNumber: randomDigits(4),
    terminalNumber: String(1 + Math.floor(Math.random() * 30)),
    transactionNumber: randomDigits(4),
    refNumber: randomDigits(12),
    networkId: randomDigits(4),
    approvalCode: randomDigits(6),
    terminalId: `MX${randomDigits(6)}`,
    emvTc: Array.from(
      { length: 16 },
      () => "0123456789ABCDEF"[Math.floor(Math.random() * 16)],
    ).join(""),
    cardLast4: randomDigits(4),
  };
  return { ...next, tcNumber: buildTcNumber(next) };
}

export function withSyncedTc(
  data: ReceiptData,
  patch: Partial<ReceiptData>,
): ReceiptData {
  const next = { ...data, ...patch };
  const touchesTcSource =
    patch.storeNumber !== undefined ||
    patch.terminalNumber !== undefined ||
    patch.transactionNumber !== undefined ||
    patch.date !== undefined ||
    patch.time !== undefined;
  if (touchesTcSource && patch.tcNumber === undefined) {
    next.tcNumber = buildTcNumber(next);
  } else if (patch.tcNumber !== undefined) {
    next.tcNumber = normalizeTc(patch.tcNumber);
  }
  return next;
}

export function tenderLabel(method: PaymentMethod): string {
  if (method === "CASH") return "CASH TEND";
  if (method === "EBT") return "EBT TEND";
  if (method === "VISA") return "VISA TEND";
  if (method === "MASTERCARD") return "MASTERCARD TEND";
  if (method === "CREDIT") return "CREDIT TEND";
  return "DEBIT TEND";
}

export function eftHeading(method: PaymentMethod): string {
  if (method === "CASH") return "";
  if (method === "EBT") return "EBT";
  if (method === "DEBIT") return "EFT DEBIT";
  return "EFT CREDIT";
}

/** Scan: short gap between heading and PAY FROM PRIMARY (not full-width pad). */
export function formatEftHeadingLine(method: PaymentMethod): string {
  const left = eftHeading(method);
  if (!left) return "PAY FROM PRIMARY";
  return `${left}  PAY FROM PRIMARY`;
}

/** Scan: amount indented 4 cols under "DEBIT", then TOTAL PURCHASE. */
export function formatEftPurchaseLine(
  total: number,
  width = RECEIPT_COLS,
): string {
  const amount = total.toFixed(2);
  return `${amount} TOTAL PURCHASE`.slice(0, width);
}

/** Scan: NETWORK ID. #### APPL CODE ###### */
export function formatEftNetworkLine(
  networkId: string,
  approvalCode: string,
  width = RECEIPT_COLS,
): string {
  return `NETWORK ID. ${networkId} APPL CODE ${approvalCode}`.slice(0, width);
}

/**
 * Shared receipt stamp: `MM/DD/YY    HH:MM:SS` (4 spaces).
 * Center with CSS — do not pad with spaces (letter-spacing would inflate the gap).
 */
export function formatCenteredTimestamp(date: string, time: string): string {
  const [y, m, d] = date.split("-");
  const left = y && m && d ? `${m}/${d}/${y.slice(2)}` : date;
  const clock = normalizeTime(time);
  return `${left}    ${clock}`;
}

/** Normalize to HH:MM:SS so footer +8s stays in sync with the form clock. */
export function normalizeTime(time: string): string {
  const parts = time.split(":");
  const h = Number.parseInt(parts[0] ?? "", 10);
  const m = Number.parseInt(parts[1] ?? "", 10);
  const s = Number.parseInt(parts[2] ?? "0", 10);
  if (![h, m, s].every((n) => Number.isFinite(n))) return time;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(h % 24)}:${pad(m % 60)}:${pad(s % 60)}`;
}

/** Add seconds to HH:MM or HH:MM:SS (footer stamp is form time + 8s). */
export function timePlus(time: string, addSec: number): string {
  const parts = time.split(":").map((n) => Number.parseInt(n, 10));
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return time;
  let h = parts[0];
  let m = parts[1];
  let s = parts.length >= 3 ? parts[2] : 0;
  s += addSec;
  m += Math.floor(s / 60);
  s = ((s % 60) + 60) % 60;
  h += Math.floor(m / 60);
  m = ((m % 60) + 60) % 60;
  h = ((h % 24) + 24) % 24;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}
