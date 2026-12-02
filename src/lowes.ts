import {
  clearUnlockedLineAdjust,
  defaultLowesLineAdjust,
  mergeLineAdjustPreservingLocked,
  sanitizeLubbockLineAdjust,
  type LineAdjustMap,
} from "./lineAdjust";
import {
  applyLubbockLiveBakedDefaults,
  getBakedLowesPartial,
  markLubbockBakeApplied,
  shouldApplyShippedLubbockBake,
} from "./lubbockLiveBaked";
import {
  DEFAULT_LAYOUT,
  sanitizeLubbockLiveLayout,
  type LayoutMap,
} from "./layout";

export interface LowesItem {
  id: string;
  /** Lowe's item number printed at the head of the line (5-7 digits). */
  itemNumber: string;
  description: string;
  qty: number;
  /** Unit price actually charged, after any per-item discount. */
  price: number;
  /** Per-unit markdown. Prints as `DISCOUNT EACH` when greater than zero. */
  discountEach: number;
  /** Optional department / model continuation printed under the line. */
  detail: string;
}

export type LowesTender =
  | "LCC"
  | "VISA"
  | "MASTERCARD"
  | "AMEX"
  | "DISCOVER"
  | "DEBIT"
  | "CASH"
  | "GIFT";

export type LowesEntry = "SWIPED" | "CHIP" | "CONTACTLESS";

export type LowesReceiptStyle = "lubbock-live" | "psc-reference";

export interface LowesData {
  receiptStyle: LowesReceiptStyle;
  storeName: string;
  address1: string;
  address2: string;
  phone: string;
  /** `- SALE -` on a fresh sale; other prints use `- RETURN -`. */
  saleHeading: string;
  /** `SALES#: S0722HA9 4054945` — alphanumeric register batch + sales id. */
  salesNumber: string;
  transactionNumber: string;
  date: string;
  time: string;
  items: LowesItem[];
  taxRate: number;
  invoiceNumber: string;
  tender: LowesTender;
  cardLast4: string;
  authCode: string;
  /** Beginning balance printed on a MERCH/GIFT CARD tender. */
  giftBegin: number;
  chipRefId: string;
  entryMode: LowesEntry;
  customerCode: string;
  tur: string;
  tsi: string;
  aid: string;
  storeNumber: string;
  terminalNumber: string;
  /** `STORE MANAGER:` line near the footer. */
  storeManager: string;
  showAddress: boolean;
  showSalesBlock: boolean;
  showTax: boolean;
  showInvoice: boolean;
  showPayments: boolean;
  showItemsPurchased: boolean;
  showReturnPolicy: boolean;
  showStoreManager: boolean;
  showPricePromise: boolean;
  showBarcode: boolean;
  /** Match Kentucky PSC scan labels (`TOTAL TAX`, colons on totals). */
  scanLayout: boolean;
  /** Card network line, e.g. `VISA CREDIT`. */
  apl: string;
  cashTendered: number;
  changeDue: number;
  /** Compact `SALE#: … TRANS#: …` on one line (Lubbock live scan). */
  salesCompact: boolean;
  surveyId: string;
  /** Centered MyLowe's QR under the house logo (Lubbock live scan). */
  showMyLowesQr: boolean;
  myLowesQrUrl: string;
  /** Bold line under QR on Lubbock slips. */
  myLowesRewardsCaption: string;
  /** Survey / $500 winner block in a full asterisk frame at slip foot. */
  showShareFeedback: boolean;
  fontSize: number;
  layout: LayoutMap;
  /** Per-line label / amount nudges (Lubbock live). */
  lineAdjust?: LineAdjustMap;
}

/** Lowe's 80mm thermal prints run 40 monospaced columns like other POS slips. */
export const LW_COLS = 40;
/** Survey asterisk frame is slightly wider than the item column on Lubbock slips. */
export const LW_FEEDBACK_COLS = 42;
export const LW_FONT =
  '"Receipt Mono", "IBM Plex Mono", "Courier New", monospace';

/** Lubbock live scan: Share Tech Mono @ 576px (MEASUREMENT.md). */
export const LW_LUBBOCK_FONT =
  '"Receipt Mono", "Share Tech Mono", "Courier New", monospace';

/** Brand red used for the Lowe's wordmark on the header of some prints. */
export const LOWES_RED = "#004990";

export function lwUid(): string {
  return crypto.randomUUID();
}

export function padLine(left: string, right: string, width = LW_COLS): string {
  const gap = width - left.length - right.length;
  if (gap <= 0) {
    const keep = Math.max(1, width - right.length - 1);
    return `${left.slice(0, keep)} ${right}`.slice(0, width);
  }
  return `${left}${" ".repeat(gap)}${right}`;
}

export function centerLine(text: string, width = LW_COLS): string {
  const t = text.slice(0, width);
  const pad = Math.max(0, width - t.length);
  return `${" ".repeat(Math.floor(pad / 2))}${t}`;
}

/** Full-width asterisk rule closing a Lubbock survey box (40 cols). */
export function lwAsteriskRule(width = LW_COLS): string {
  return "*".repeat(width);
}

/** One line inside the survey asterisk frame: `*····text····*`. */
export function lwAsteriskBoxLine(text: string, width = LW_COLS): string {
  const inner = Math.max(0, width - 2);
  const t = text.slice(0, inner);
  const pad = inner - t.length;
  const left = Math.floor(pad / 2);
  const right = pad - left;
  const body = `${" ".repeat(left)}${t}${" ".repeat(right)}`;
  return `*${body}*`.slice(0, width);
}

export function lwAsteriskBoxBlank(width = LW_COLS): string {
  return `*${" ".repeat(Math.max(0, width - 2))}*`;
}

/** Wrap long survey copy, then center each row inside the asterisk frame. */
export function lwAsteriskBoxWrap(text: string, width = LW_COLS): string[] {
  const inner = Math.max(1, width - 2);
  return wrapLine(text, inner).map((line) => lwAsteriskBoxLine(line, width));
}

export type { LowesFeedbackLine } from "./lowesLubbockFeedback";
export { LOWES_LUBBOCK_FEEDBACK_LINES } from "./lowesLubbockFeedback";

export function wrapLine(text: string, width = LW_COLS): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (!line) {
      line = word;
    } else if (line.length + 1 + word.length <= width) {
      line += ` ${word}`;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function formatLowesPhone(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 10);
  if (d.length < 10) return value;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** Sales line prints `11-28-2026`. The store stamp prints `11/28/2026`. */
export function formatLowesDate(
  date: string,
  sep: "-" | "/" = "-",
  yearDigits: 2 | 4 = 4,
): string {
  const [y, m, d] = date.split("-");
  if (!y || !m || !d) return date;
  const year = yearDigits === 2 ? y.slice(-2) : y;
  return `${m}${sep}${d}${sep}${year}`;
}

/** Scan prints `11:18:30` (24h, seconds). */
export function formatLowesTime(time: string): string {
  const parts = time.split(":");
  const h = Number.parseInt(parts[0] ?? "", 10);
  const m = Number.parseInt(parts[1] ?? "", 10);
  const s = Number.parseInt(parts[2] ?? "0", 10);
  if (![h, m, s].every((n) => Number.isFinite(n))) return time;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(h % 24)}:${pad(m % 60)}:${pad(s % 60)}`;
}

/** Store stamp prints `05:54:47 PM`. */
export function formatLowesTime12(time: string): string {
  const parts = time.split(":");
  const h = Number.parseInt(parts[0] ?? "", 10);
  const m = Number.parseInt(parts[1] ?? "", 10);
  const s = Number.parseInt(parts[2] ?? "0", 10);
  if (![h, m, s].every((n) => Number.isFinite(n))) return time;
  const pad = (n: number) => n.toString().padStart(2, "0");
  const hour12 = h % 12 || 12;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${pad(hour12)}:${pad(m % 60)}:${pad(s % 60)} ${suffix}`;
}

export function lowesQty(item: LowesItem): number {
  return item.qty > 0 ? item.qty : 1;
}

export function lowesDiscountEach(item: LowesItem): number {
  return item.discountEach > 0 ? item.discountEach : 0;
}

export function lowesLineTotal(item: LowesItem): number {
  return Math.round((item.price * lowesQty(item) + Number.EPSILON) * 100) / 100;
}

export function lowesLineDiscount(item: LowesItem): number {
  return Math.round(
    (lowesDiscountEach(item) * lowesQty(item) + Number.EPSILON) * 100,
  ) / 100;
}

export function lowesTotals(data: LowesData): {
  subtotal: number;
  tax: number;
  total: number;
  discount: number;
  itemCount: number;
} {
  let subtotal = 0;
  let discount = 0;
  let itemCount = 0;
  for (const item of data.items) {
    subtotal += lowesLineTotal(item);
    discount += lowesLineDiscount(item);
    if (lowesLineTotal(item) !== 0) itemCount += lowesQty(item);
  }
  subtotal = Math.round((subtotal + Number.EPSILON) * 100) / 100;
  discount = Math.round((discount + Number.EPSILON) * 100) / 100;
  const tax = Math.round(
    (subtotal * (data.taxRate / 100) + Number.EPSILON) * 100,
  ) / 100;
  return {
    subtotal,
    tax,
    total: Math.round((subtotal + tax + Number.EPSILON) * 100) / 100,
    discount,
    itemCount,
  };
}

/**
 * Item line as printed: `<item#> <DESC> <lineTotal>`.
 * Quantity > 1 adds a `N@ <unitPrice>` line underneath.
 */
export function formatLowesItem(item: LowesItem): string[] {
  const head = padLine(
    `${item.itemNumber.trim()} ${item.description.trim()}`.trim(),
    lowesLineTotal(item).toFixed(2),
  );
  const lines = [head];
  if (item.qty > 1) {
    lines.push(`${item.qty}@ ${item.price.toFixed(2)}`);
  }
  if (item.detail.trim()) {
    for (const line of wrapLine(item.detail)) lines.push(line);
  }
  return lines;
}

/** `SUBTOTAL:` / `TOTAL TAX:` / `INVOICE n TOTAL:` — amounts in the right column. */
export function lowesTotalsBlock(
  subtotal: number,
  tax: number,
  total: number,
  showTax: boolean,
  showInvoice: boolean,
  invoiceNumber: string,
  width = LW_COLS,
): string[] {
  const lines = [padLine("SUBTOTAL:", subtotal.toFixed(2), width)];
  if (showTax) lines.push(padLine("TOTAL TAX:", tax.toFixed(2), width));
  const totalLabel = showInvoice
    ? `INVOICE ${invoiceNumber.trim() || "00000"} TOTAL:`
    : "TOTAL:";
  lines.push(padLine(totalLabel, total.toFixed(2), width));
  return lines;
}

/** Card / tender block printed under the totals. */
export function lowesPaymentLines(
  data: LowesData,
  total: number,
  width = LW_COLS,
): string[] {
  const amount = total.toFixed(2);
  if (data.tender === "CASH") {
    return [padLine("CASH:", amount, width)];
  }
  const last4 = data.cardLast4.replace(/\D/g, "").padStart(4, "0").slice(-4);
  if (data.tender === "GIFT") {
    const begin = Math.round((data.giftBegin + Number.EPSILON) * 100) / 100;
    const end = Math.round((begin - total + Number.EPSILON) * 100) / 100;
    return [
      `MERCH/GIFT CARDS: ${amount}`,
      `MERCH/GIFT CARD ${last4} AUTHCODE ${data.authCode.trim()}`,
      "BEGIN BAL TRANSACTION AMT ENDING BAL",
      `${begin.toFixed(2)} ${amount} ${end.toFixed(2)}`,
    ];
  }
  const lines = [
    padLine(`${data.tender}:`, amount, width),
    `${data.tender}: XXXXXXXXXXXX${last4} AMOUNT: ${amount}`,
    `AUTHCD: ${data.authCode.trim()} CHIP REFID:${data.chipRefId.trim()}`,
  ];
  if (data.customerCode.trim()) {
    lines.push(`CUSTOMER CODE: ${data.customerCode.trim()}`);
  }
  if (data.tur.trim() || data.tsi.trim()) {
    lines.push(
      padLine(`TVR: ${data.tur.trim()}`, `TSI: ${data.tsi.trim()}`, width),
    );
  }
  if (data.aid.trim()) lines.push(`AID: ${data.aid.trim()}`);
  return lines;
}

export function emptyLowesItem(): LowesItem {
  return {
    id: lwUid(),
    itemNumber: "",
    description: "",
    qty: 1,
    price: 0,
    discountEach: 0,
    detail: "",
  };
}

/** Lubbock #0271 — your 2026-11-30 live scan. */
export function sampleLowesLubbockLive(): LowesData {
  return applyLubbockLiveBakedDefaults({
    receiptStyle: "lubbock-live",
    storeName: "LOWE'S HOME CENTERS, LLC",
    address1: "5022 WEST LOOP 289",
    address2: "LUBBOCK, TX 79424",
    phone: "8067913000",
    saleHeading: "- SALE -",
    salesNumber: "S0271SIR 5289653",
    transactionNumber: "758140721",
    date: "2026-11-30",
    time: "15:57:35",
    items: [
      {
        id: lwUid(),
        itemNumber: "668989",
        description: "GATORADE COOL BLUE RASPB",
        qty: 1,
        price: 2.28,
        discountEach: 0,
        detail: "",
      },
      {
        id: lwUid(),
        itemNumber: "121389",
        description: "MT DEW 20-FL OZ PL SGL",
        qty: 1,
        price: 2.58,
        discountEach: 0,
        detail: "",
      },
    ],
    taxRate: 8.23045267489691,
    invoiceNumber: "71012",
    tender: "CASH",
    cardLast4: "",
    authCode: "",
    giftBegin: 0,
    chipRefId: "",
    entryMode: "SWIPED",
    customerCode: "",
    tur: "",
    tsi: "",
    aid: "",
    apl: "",
    cashTendered: 10,
    changeDue: 4.74,
    salesCompact: true,
    surveyId: "710123 027173 345371.",
    storeNumber: "0271",
    terminalNumber: "43",
    storeManager: "",
    showAddress: true,
    showSalesBlock: true,
    showTax: true,
    showInvoice: true,
    showPayments: true,
    showItemsPurchased: true,
    showReturnPolicy: true,
    showStoreManager: false,
    showPricePromise: false,
    showBarcode: true,
    showMyLowesQr: true,
    myLowesQrUrl: "https://www.lowes.com/mylowesrewards",
    myLowesRewardsCaption: "LEARN MORE AT LOWES.COM/MYLOWESREWARDS",
    showShareFeedback: true,
    scanLayout: true,
    fontSize: 11.5,
    layout: { ...DEFAULT_LAYOUT },
    lineAdjust: defaultLowesLineAdjust("lubbock-live"),
  });
}

/** Murray KY #0722 — Kentucky PSC exhibit (`scans/lowe-s-home-centers/scan.png`). */
export function sampleLowesPscReference(): LowesData {
  return {
    receiptStyle: "psc-reference",
    storeName: "LOWE'S HOME CENTERS, LLC",
    address1: "1400 LOWE'S DRIVE",
    address2: "MURRAY, KY 42071",
    phone: "2707539099",
    saleHeading: "- SALE -",
    salesNumber: "S0722AVZ 4403618",
    transactionNumber: "24326309",
    date: "2023-09-21",
    time: "14:57:59",
    items: [
      {
        id: lwUid(),
        itemNumber: "195492",
        description: "HM 1/2-IN X 6-IN GLV",
        qty: 20,
        price: 1.42,
        discountEach: 0.16,
        detail: "",
      },
      {
        id: lwUid(),
        itemNumber: "12166",
        description: "1/2-IN X 10-FT #4 STEEL R",
        qty: 2,
        price: 6.28,
        discountEach: 0,
        detail: "",
      },
    ],
    taxRate: 6,
    invoiceNumber: "24096",
    tender: "VISA",
    cardLast4: "7724",
    authCode: "022728",
    giftBegin: 0,
    chipRefId: "072224307404",
    entryMode: "CHIP",
    customerCode: "cr02cap",
    tur: "8080008000",
    tsi: "6800",
    aid: "A0000000031010",
    apl: "VISA CREDIT",
    cashTendered: 0,
    changeDue: 0,
    salesCompact: false,
    surveyId: "",
    storeNumber: "0722",
    terminalNumber: "24",
    storeManager: "",
    showAddress: true,
    showSalesBlock: true,
    showTax: true,
    showInvoice: true,
    showPayments: true,
    showItemsPurchased: true,
    showReturnPolicy: true,
    showStoreManager: false,
    showPricePromise: true,
    showBarcode: false,
    showMyLowesQr: false,
    myLowesQrUrl: "",
    myLowesRewardsCaption: "",
    showShareFeedback: false,
    scanLayout: true,
    fontSize: 12,
    layout: { ...DEFAULT_LAYOUT },
  };
}

/** @deprecated Use {@link sampleLowesLubbockLive} or {@link lowesSampleForStyle}. */
export function sampleLowes(): LowesData {
  return sampleLowesLubbockLive();
}

export function lowesSampleForStyle(
  style: LowesReceiptStyle = "lubbock-live",
): LowesData {
  if (style === "psc-reference") return sampleLowesPscReference();
  return sampleLowesLubbockLive();
}

export const LOWES_LUBBOCK: Pick<
  LowesData,
  "storeName" | "address1" | "address2" | "phone" | "storeNumber" | "salesNumber"
> = {
  storeName: "LOWE'S HOME CENTERS, LLC",
  address1: "5022 WEST LOOP 289",
  address2: "LUBBOCK, TX 79424",
  phone: "8067913000",
  storeNumber: "0271",
  salesNumber: "S0271US0 3644746",
};

const STORAGE_KEY_LEGACY = "receipt-maker:lowes-v5";
const ACTIVE_STYLE_KEY = "receipt-maker:lowes-active-style";

function storageKey(style: LowesReceiptStyle): string {
  return `receipt-maker:lowes-v6-${style}`;
}

function shown(value: unknown): boolean {
  return value !== false;
}

function layoutHasPoses(layout: unknown): layout is LayoutMap {
  return !!layout && typeof layout === "object" && Object.keys(layout).length > 0;
}

function layoutMatchesItems(layout: LayoutMap, items: LowesItem[]): boolean {
  for (const key of Object.keys(layout)) {
    if (!key.startsWith("item:")) continue;
    const itemId = key.slice(5);
    if (!items.some((row) => row.id === itemId)) return false;
  }
  return true;
}

function mergeStoredLowes(
  parsed: Partial<LowesData>,
  style: LowesReceiptStyle,
): LowesData {
  if (!parsed || !Array.isArray(parsed.items)) {
    return lowesSampleForStyle(style);
  }
  const base = lowesSampleForStyle(style);
  const mapped = parsed.items.map((item) => ({
    ...emptyLowesItem(),
    ...item,
    discountEach: Number(item.discountEach) || 0,
    qty: Number(item.qty) || 1,
    price: Number(item.price) || 0,
  }));
  const styleMatches =
    parsed.receiptStyle === style ||
    (parsed.receiptStyle === undefined && style === "lubbock-live");
  const items = styleMatches && mapped.length > 0 ? mapped : base.items;
  const savedLayout = layoutHasPoses(parsed.layout) ? parsed.layout! : { ...DEFAULT_LAYOUT };
  let layout =
    layoutMatchesItems(savedLayout, items) && styleMatches
      ? savedLayout
      : { ...DEFAULT_LAYOUT };
  if (style === "lubbock-live") {
    layout = sanitizeLubbockLiveLayout(layout);
  }

  const merged: LowesData = {
    ...base,
    ...parsed,
    receiptStyle: style,
    items,
    entryMode: parsed.entryMode || base.entryMode,
    tender: parsed.tender || base.tender,
    giftBegin: Number.isFinite(Number(parsed.giftBegin))
      ? Number(parsed.giftBegin)
      : base.giftBegin,
    showAddress: shown(parsed.showAddress),
    showSalesBlock: shown(parsed.showSalesBlock),
    showTax: shown(parsed.showTax),
    showInvoice: shown(parsed.showInvoice),
    showPayments: shown(parsed.showPayments),
    showItemsPurchased: shown(parsed.showItemsPurchased),
    showReturnPolicy: shown(parsed.showReturnPolicy),
    showStoreManager: shown(parsed.showStoreManager),
    showPricePromise:
      parsed.showPricePromise !== undefined
        ? Boolean(parsed.showPricePromise)
        : base.showPricePromise,
    showBarcode: shown(parsed.showBarcode),
    scanLayout: parsed.scanLayout !== false,
    apl: parsed.apl || base.apl,
    cashTendered: Number(parsed.cashTendered) ?? base.cashTendered,
    changeDue: Number(parsed.changeDue) ?? base.changeDue,
    salesCompact:
      parsed.salesCompact !== undefined
        ? Boolean(parsed.salesCompact)
        : base.salesCompact,
    surveyId: String(parsed.surveyId ?? base.surveyId),
    showMyLowesQr:
      parsed.showMyLowesQr !== undefined
        ? Boolean(parsed.showMyLowesQr)
        : base.showMyLowesQr,
    myLowesQrUrl: String(parsed.myLowesQrUrl ?? base.myLowesQrUrl),
    myLowesRewardsCaption: String(
      parsed.myLowesRewardsCaption ?? base.myLowesRewardsCaption,
    ),
    showShareFeedback:
      parsed.showShareFeedback !== undefined
        ? Boolean(parsed.showShareFeedback)
        : base.showShareFeedback,
    fontSize: Math.max(
      10,
      Math.min(14, Number(parsed.fontSize) || base.fontSize),
    ),
    layout,
    lineAdjust:
      style === "lubbock-live"
        ? sanitizeLubbockLineAdjust({
            ...defaultLowesLineAdjust(style),
            ...(parsed.lineAdjust && typeof parsed.lineAdjust === "object"
              ? parsed.lineAdjust
              : {}),
          })
        : mergeLineAdjustPreservingLocked(
            style,
            parsed.lineAdjust && typeof parsed.lineAdjust === "object"
              ? parsed.lineAdjust
              : undefined,
          ),
  };
  return merged;
}

export function loadLowesForStyle(style: LowesReceiptStyle): LowesData {
  try {
    const raw = localStorage.getItem(storageKey(style));
    if (
      style === "lubbock-live" &&
      shouldApplyShippedLubbockBake(raw)
    ) {
      const baked = getBakedLowesPartial();
      if (baked) {
        const data = mergeStoredLowes(baked, style);
        markLubbockBakeApplied();
        return data;
      }
    }
    if (!raw) return lowesSampleForStyle(style);
    const parsed = JSON.parse(raw) as Partial<LowesData>;
    return mergeStoredLowes(parsed, style);
  } catch {
    return lowesSampleForStyle(style);
  }
}

export function switchLowesStyle(
  current: LowesData,
  nextStyle: LowesReceiptStyle,
): LowesData {
  saveLowes(current);
  return loadLowesForStyle(nextStyle);
}

export function clearLowesLayout(data: LowesData): LowesData {
  if (data.receiptStyle === "lubbock-live") {
    return {
      ...data,
      layout: sanitizeLubbockLiveLayout({ ...DEFAULT_LAYOUT }),
      lineAdjust: data.lineAdjust,
    };
  }
  return {
    ...data,
    layout: { ...DEFAULT_LAYOUT },
    lineAdjust: clearUnlockedLineAdjust(data.lineAdjust),
  };
}

export function loadLowes(): LowesData {
  try {
    const legacy = localStorage.getItem(STORAGE_KEY_LEGACY);
    if (legacy && !localStorage.getItem(storageKey("lubbock-live"))) {
      localStorage.setItem(storageKey("lubbock-live"), legacy);
    }
    const activeRaw = localStorage.getItem(ACTIVE_STYLE_KEY);
    const active: LowesReceiptStyle =
      activeRaw === "psc-reference" || activeRaw === "lubbock-live"
        ? activeRaw
        : "lubbock-live";
    return loadLowesForStyle(active);
  } catch {
    return sampleLowesLubbockLive();
  }
}

export function saveLowes(data: LowesData): void {
  const payload =
    data.receiptStyle === "lubbock-live"
      ? {
          ...data,
          layout: sanitizeLubbockLiveLayout(data.layout),
          lineAdjust: sanitizeLubbockLineAdjust(data.lineAdjust),
        }
      : data;
  localStorage.setItem(storageKey(data.receiptStyle), JSON.stringify(payload));
  localStorage.setItem(ACTIVE_STYLE_KEY, data.receiptStyle);
}

export function randomizeLowes(data: LowesData): LowesData {
  const digits = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
  const letters = (n: number) =>
    Array.from(
      { length: n },
      () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(Math.random() * 24)],
    ).join("");
  return {
    ...data,
    salesNumber: `S${digits(4)}${letters(3)} ${digits(7)}`,
    transactionNumber: digits(9),
    invoiceNumber: digits(5),
    storeNumber: digits(4),
    terminalNumber: String(1 + Math.floor(Math.random() * 40)),
    authCode: digits(5),
    chipRefId: digits(12),
    cardLast4: digits(4),
    customerCode: `cr${digits(2)}${letters(3)}`,
  };
}

export function lowesTrackingPx(
  fontSize: number,
  cols = LW_COLS,
  contentPx = 292,
): number {
  let ch = fontSize * 0.5;
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = `400 ${fontSize}px ${LW_LUBBOCK_FONT}`;
      const measured = ctx.measureText("0").width;
      if (measured > 0) ch = measured;
    }
  }
  if (cols <= 1) return 0;
  return (contentPx - cols * ch) / (cols - 1);
}
