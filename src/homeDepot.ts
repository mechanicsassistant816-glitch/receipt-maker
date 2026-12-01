import { DEFAULT_LAYOUT, type LayoutMap } from "./layout";

export type HomeDepotReceiptStyle = "lubbock-live" | "retail" | "contractor";

export interface HomeDepotItem {
  id: string;
  sku: string;
  shortLabel: string;
  description: string;
  qty: number;
  unitPrice: number;
  lineTotal?: number;
  /** Optional right-aligned sub-line (e.g. extended calc on self-checkout slips). */
  subAmount?: number;
}

export interface ProXtraSavingLine {
  label: string;
  amount: number;
}

export interface HomeDepotData {
  receiptStyle: HomeDepotReceiptStyle;
  storeName: string;
  address1: string;
  address2: string;
  phone: string;
  storeNumber: string;
  storeManager: string;
  cityLine: string;
  registerNumber: string;
  transactionNumber: string;
  transTail: string;
  date: string;
  time: string;
  checkoutLabel: string;
  items: HomeDepotItem[];
  taxRate: number;
  nlpSavings: number;
  tender: "VISA" | "MASTERCARD" | "AMEX" | "DISCOVER" | "DEBIT" | "CASH";
  cardLast4: string;
  authCode: string;
  aid: string;
  cardBrand: string;
  jobName: string;
  cashTendered: number;
  changeDue: number;
  showProXtra: boolean;
  proXtraMember: string;
  proXtraJobName: string;
  proXtraSpendVisit: number;
  proXtraYtdSpend: number;
  proXtraYtdLabel: string;
  proXtraIncludes: ProXtraSavingLine[];
  paintRewardsBlurb: string;
  financeBlurb: string;
  showSurvey: boolean;
  surveyUserId: string;
  surveyPassword: string;
  surveyFinePrint: string;
  showReturnPolicy: boolean;
  showChipRead: boolean;
  showBarcode: boolean;
  barcodeValue: string;
  barcodeCaption: string;
  /** Line printed above the barcode on Lubbock slips. */
  barcodeLeadLine: string;
  /** When set, store meta prints as one line (trans + date + time). */
  metaCompactLine: string;
  scanLayout: boolean;
  fontSize: number;
  layout: LayoutMap;
}

export const HD_COLS = 42;
export const HD_FONT =
  '"Receipt Mono", "IBM Plex Mono", "Courier New", monospace';

export function hdUid(): string {
  return crypto.randomUUID();
}

export function formatHdPhone(value: string, compact = false): string {
  const d = value.replace(/\D/g, "").slice(0, 10);
  if (d.length < 10) return value;
  if (compact) {
    return `(${d.slice(0, 3)})${d.slice(3, 6)}-${d.slice(6)}`;
  }
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** Store block phone line on card/survey slips (e.g. 409-744-4895). */
export function formatHdPhoneDashed(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 10);
  if (d.length < 10) return value;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

export function formatHdDate(date: string): string {
  const [y, m, d] = date.split("-");
  if (!y || !m || !d) return date;
  return `${m}/${d}/${y.slice(-2)}`;
}

export function formatHdTimeShort(time: string): string {
  const parts = time.split(":");
  const h = Number.parseInt(parts[0] ?? "", 10);
  const m = Number.parseInt(parts[1] ?? "", 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time;
  const pad = (n: number) => n.toString().padStart(2, "0");
  const hour12 = h % 12 || 12;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${pad(hour12)}:${pad(m)} ${suffix}`;
}

export function formatHdTime12(time: string): string {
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

export function formatHdTransLeft(data: HomeDepotData): string {
  if (data.transTail.trim()) return data.transTail.trim();
  return `${data.storeNumber}  ${data.registerNumber.padStart(5, "0")}  ${data.transactionNumber}`;
}

export function formatHdAddressPhone(data: HomeDepotData): string {
  const street = data.address1.trim().toUpperCase();
  const ph = formatHdPhone(data.phone, true);
  return `${street}-${ph}`;
}

export function hdLineTotal(item: HomeDepotItem): number {
  if (item.lineTotal !== undefined && Number.isFinite(item.lineTotal)) {
    return Math.round((item.lineTotal + Number.EPSILON) * 100) / 100;
  }
  const qty = item.qty > 0 ? item.qty : 1;
  return Math.round((qty * item.unitPrice + Number.EPSILON) * 100) / 100;
}

export function hdTotals(data: HomeDepotData): {
  subtotal: number;
  tax: number;
  total: number;
} {
  let subtotal = 0;
  for (const item of data.items) subtotal += hdLineTotal(item);
  subtotal = Math.round((subtotal + Number.EPSILON) * 100) / 100;
  const tax = Math.round(
    (subtotal * (data.taxRate / 100) + Number.EPSILON) * 100,
  ) / 100;
  return {
    subtotal,
    tax,
    total: Math.round((subtotal + tax + Number.EPSILON) * 100) / 100,
  };
}

export function emptyHomeDepotItem(): HomeDepotItem {
  return {
    id: hdUid(),
    sku: "",
    shortLabel: "",
    description: "",
    qty: 1,
    unitPrice: 0,
  };
}

/** Lubbock store #0505 — your 2026-11-30 live scan. */
export function sampleHomeDepotLubbockLive(): HomeDepotData {
  return {
    receiptStyle: "lubbock-live",
    storeName: "THE HOME DEPOT",
    address1: "5801 WEST LOOP 289",
    address2: "LUBBOCK, TX 79414",
    phone: "8067881484",
    cityLine: "LUBBOCK, TX 79414",
    storeNumber: "0505",
    storeManager: "",
    registerNumber: "51",
    transactionNumber: "11778",
    transTail: "0505  00051  11778",
    metaCompactLine: "0505 00051 11778 11/30/26 04:23 PM",
    date: "2026-11-30",
    time: "16:23:00",
    checkoutLabel: "SALE SELF CHECKOUT",
    items: [
      {
        id: hdUid(),
        sku: "070462098501",
        shortLabel: "CANDY <A>",
        description: "SOUR PATCH KIDS 2OZ",
        qty: 1,
        unitPrice: 2.78,
      },
    ],
    taxRate: 8.2734,
    nlpSavings: 0,
    tender: "CASH",
    cardLast4: "",
    authCode: "",
    aid: "",
    cardBrand: "",
    jobName: "",
    cashTendered: 4,
    changeDue: 0.99,
    showProXtra: false,
    proXtraMember: "",
    proXtraJobName: "",
    proXtraSpendVisit: 0,
    proXtraYtdSpend: 0,
    proXtraYtdLabel: "",
    proXtraIncludes: [],
    paintRewardsBlurb: "",
    financeBlurb: "",
    showSurvey: false,
    surveyUserId: "",
    surveyPassword: "",
    surveyFinePrint: "",
    showReturnPolicy: true,
    showChipRead: false,
    showBarcode: true,
    barcodeValue: "05055111778301120269865",
    barcodeCaption: "0505 51 11778 11/30/2026 9865",
    barcodeLeadLine: "0505 11/30/26 04:23 PM",
    scanLayout: true,
    fontSize: 11,
    layout: { ...DEFAULT_LAYOUT },
  };
}

/** Retail slip — matches the reference photo layout (Pro Xtra, cash, SELF CHECK OUT). */
export function sampleHomeDepot(): HomeDepotData {
  return {
    receiptStyle: "retail",
    storeName: "THE HOME DEPOT",
    address1: "5801 W LOOP 289",
    address2: "LUBBOCK, TX 79414",
    phone: "8067881484",
    cityLine: "LUBBOCK, TX 79414",
    storeNumber: "0505",
    storeManager: "STORE.MGR@HOMEDEPOT.COM",
    registerNumber: "58",
    transactionNumber: "44683",
    transTail: "0505  00058  44683",
    date: "2017-12-20",
    time: "13:33:00",
    checkoutLabel: "SELF CHECK OUT",
    items: [
      {
        id: hdUid(),
        sku: "032247267847",
        shortLabel: "8 QT AVS <A>",
        description: "8 QT MG AFRICAN VIOLET POTTING MIX",
        qty: 1,
        unitPrice: 2.4,
      },
      {
        id: hdUid(),
        sku: "076818364139",
        shortLabel: "E6000 ADH <A>",
        description: "E6000 2 OZ",
        qty: 1,
        unitPrice: 4.29,
      },
      {
        id: hdUid(),
        sku: "030699185627",
        shortLabel: "DOORSTOP <A>",
        description: 'DOORSTOP, MAGNETIC W/CATCH 3"_WH',
        qty: 1,
        unitPrice: 5.98,
      },
      {
        id: hdUid(),
        sku: "737104945516",
        shortLabel: "6X24TILE <A>",
        description: "6X24 MONTAGNA SADDLE-EA",
        qty: 1,
        unitPrice: 1.93,
      },
    ],
    taxRate: 6.9178,
    nlpSavings: 0.28,
    tender: "CASH",
    cardLast4: "",
    authCode: "",
    aid: "",
    cardBrand: "",
    jobName: "HOME",
    cashTendered: 20,
    changeDue: 4.39,
    showProXtra: true,
    proXtraMember: "###-###-4030",
    proXtraJobName: "HOME",
    proXtraSpendVisit: 14.6,
    proXtraYtdSpend: 7207.94,
    proXtraYtdLabel: "2017 PRO XTRA SPEND 12/19",
    proXtraIncludes: [
      { label: "Pro Xtra 2017 Savings", amount: 1.57 },
      { label: "Pro Xtra Paint 2017 Savings", amount: 2.35 },
    ],
    paintRewardsBlurb:
      "As of 12/20/2017 your Paint Rewards level is Pro Xtra Paint Rewards; Spend 1855.25 more in qualifying paint purchases to earn Bronze (10.0% off) on select paint items.",
    financeBlurb:
      "This purchase qualifies for FUEL DISCOUNTS and 60 DAYS TO PAY on The Home Depot Commercial Credit Card. Ask an Associate to learn more or go to homedepot.com/financeoptions.",
    showSurvey: false,
    surveyUserId: "",
    surveyPassword: "",
    surveyFinePrint: "",
    showReturnPolicy: false,
    showChipRead: false,
    showBarcode: true,
    barcodeValue: "05055844683122020177202",
    barcodeCaption: "0505 58 44683 12/20/2017 7202",
    barcodeLeadLine: "",
    metaCompactLine: "",
    scanLayout: true,
    fontSize: 11,
    layout: { ...DEFAULT_LAYOUT },
  };
}

/** Self checkout + card + return policy + survey (no Pro Xtra). */
export function sampleContractorHomeDepot(): HomeDepotData {
  return {
    receiptStyle: "contractor",
    storeName: "THE HOME DEPOT",
    address1: "702 65TH STREET",
    address2: "GALVESTON, TX 77551",
    phone: "4097444895",
    cityLine: "GALVESTON, TX 77551",
    storeNumber: "6574",
    storeManager: "",
    registerNumber: "57",
    transactionNumber: "41376",
    transTail: "6574 00057 41376",
    date: "2018-07-31",
    time: "11:01:00",
    checkoutLabel: "SELF CHECK OUT",
    items: [
      {
        id: hdUid(),
        sku: "885911414104",
        shortLabel: 'DW 18GA 1-1/ <A>',
        description: 'DW 18GA 1-1/4" BRT STRT BRAD 2.5M',
        qty: 1,
        unitPrice: 7.32,
      },
      {
        id: hdUid(),
        sku: "851414002261",
        shortLabel: "STRTH WRAP <A,S>",
        description: `5"X1000' STRETCH WRAP`,
        qty: 1,
        unitPrice: 17.14,
        subAmount: 288.57,
      },
    ],
    taxRate: 8.2575,
    nlpSavings: 0,
    tender: "MASTERCARD",
    cardLast4: "3564",
    authCode: "120223/6574765",
    aid: "A0000000042203",
    cardBrand: "US DEBIT",
    jobName: "1320",
    cashTendered: 0,
    changeDue: 0,
    showProXtra: false,
    proXtraMember: "",
    proXtraJobName: "",
    proXtraSpendVisit: 0,
    proXtraYtdSpend: 0,
    proXtraYtdLabel: "",
    proXtraIncludes: [],
    paintRewardsBlurb: "",
    financeBlurb: "",
    showSurvey: true,
    surveyUserId: "2PX3 89615 83098",
    surveyPassword: "18381 83041",
    surveyFinePrint:
      "Entries must be completed within 14 days of purchase. Entrants must be 18 or older.",
    showReturnPolicy: true,
    showChipRead: false,
    showBarcode: true,
    barcodeValue: "65745741376073120188444",
    barcodeCaption: "6574 57 41376 07/31/2018 8444",
    barcodeLeadLine: "",
    metaCompactLine: "",
    scanLayout: true,
    fontSize: 11,
    layout: { ...DEFAULT_LAYOUT },
  };
}

export function homeDepotSampleForStyle(
  style: HomeDepotReceiptStyle = "lubbock-live",
): HomeDepotData {
  if (style === "contractor") return sampleContractorHomeDepot();
  if (style === "retail") return sampleHomeDepot();
  return sampleHomeDepotLubbockLive();
}

const STORAGE_KEY_LEGACY = "receipt-maker:home-depot-v4";
const ACTIVE_STYLE_KEY = "receipt-maker:home-depot-active-style";

function storageKey(style: HomeDepotReceiptStyle): string {
  return `receipt-maker:home-depot-v5-${style}`;
}

function layoutMatchesItems(layout: LayoutMap, items: HomeDepotItem[]): boolean {
  for (const key of Object.keys(layout)) {
    if (!key.startsWith("item:")) continue;
    const itemId = key.slice(5);
    if (!items.some((row) => row.id === itemId)) return false;
  }
  return true;
}

function mergeStoredHomeDepot(
  parsed: Partial<HomeDepotData>,
  style: HomeDepotReceiptStyle,
): HomeDepotData {
  if (!parsed || !Array.isArray(parsed.items)) {
    return homeDepotSampleForStyle(style);
  }
  const base = homeDepotSampleForStyle(style);
  const mapped = parsed.items.map((item) => ({
    ...emptyHomeDepotItem(),
    ...item,
    qty: Number(item.qty) || 1,
    unitPrice: Number(item.unitPrice) || 0,
    lineTotal:
      item.lineTotal === undefined || item.lineTotal === null
        ? undefined
        : Number(item.lineTotal),
    subAmount:
      item.subAmount === undefined || item.subAmount === null
        ? undefined
        : Number(item.subAmount),
  }));
  const items =
    parsed.receiptStyle === style && mapped.length > 0 ? mapped : base.items;
  const savedLayout = layoutHasPoses(parsed.layout) ? parsed.layout! : { ...DEFAULT_LAYOUT };
  const layout =
    layoutMatchesItems(savedLayout, items) && parsed.receiptStyle === style
      ? savedLayout
      : { ...DEFAULT_LAYOUT };

  return {
    ...base,
    ...parsed,
    receiptStyle: style,
    items,
    proXtraIncludes: Array.isArray(parsed.proXtraIncludes)
      ? parsed.proXtraIncludes.map((row) => ({
          label: String(row.label || ""),
          amount: Number(row.amount) || 0,
        }))
      : base.proXtraIncludes,
    tender: parsed.tender || base.tender,
    cashTendered: Number(parsed.cashTendered) ?? base.cashTendered,
    changeDue: Number(parsed.changeDue) ?? base.changeDue,
    nlpSavings: Number(parsed.nlpSavings) || 0,
    showProXtra:
      parsed.showProXtra !== undefined
        ? Boolean(parsed.showProXtra)
        : style === "retail",
    showSurvey:
      parsed.showSurvey !== undefined ? Boolean(parsed.showSurvey) : style === "contractor",
    showReturnPolicy:
      parsed.showReturnPolicy !== undefined
        ? Boolean(parsed.showReturnPolicy)
        : style === "contractor" || style === "lubbock-live",
    barcodeLeadLine: String(parsed.barcodeLeadLine ?? base.barcodeLeadLine),
    metaCompactLine: String(parsed.metaCompactLine ?? base.metaCompactLine),
    showChipRead:
      parsed.showChipRead !== undefined ? Boolean(parsed.showChipRead) : base.showChipRead,
    surveyFinePrint: String(parsed.surveyFinePrint ?? base.surveyFinePrint),
    showBarcode: parsed.showBarcode !== false,
    scanLayout: parsed.scanLayout !== false,
    fontSize: Math.max(10, Math.min(13, Number(parsed.fontSize) || 11)),
    layout,
  };
}

export function loadHomeDepotForStyle(style: HomeDepotReceiptStyle): HomeDepotData {
  try {
    const raw = localStorage.getItem(storageKey(style));
    if (!raw) return homeDepotSampleForStyle(style);
    const parsed = JSON.parse(raw) as Partial<HomeDepotData>;
    return mergeStoredHomeDepot(parsed, style);
  } catch {
    return homeDepotSampleForStyle(style);
  }
}

export function switchHomeDepotStyle(
  current: HomeDepotData,
  nextStyle: HomeDepotReceiptStyle,
): HomeDepotData {
  saveHomeDepot(current);
  return loadHomeDepotForStyle(nextStyle);
}

export function clearHomeDepotLayout(data: HomeDepotData): HomeDepotData {
  return { ...data, layout: { ...DEFAULT_LAYOUT } };
}

export const HD_STORE_PRESETS: Record<
  string,
  Pick<
    HomeDepotData,
    "storeNumber" | "address1" | "address2" | "cityLine" | "phone"
  >
> = {
  "0505": {
    storeNumber: "0505",
    address1: "5801 W LOOP 289",
    address2: "LUBBOCK, TX 79414",
    cityLine: "LUBBOCK, TX 79414",
    phone: "8067881484",
  },
  "6827": {
    storeNumber: "6827",
    address1: "2615 50TH STREET",
    address2: "LUBBOCK, TX 79413",
    cityLine: "LUBBOCK, TX 79413",
    phone: "8067914102",
  },
};

function layoutHasPoses(layout: unknown): layout is LayoutMap {
  return !!layout && typeof layout === "object" && Object.keys(layout).length > 0;
}

export function loadHomeDepot(): HomeDepotData {
  try {
    const legacy = localStorage.getItem(STORAGE_KEY_LEGACY);
    if (legacy && !localStorage.getItem(storageKey("retail"))) {
      localStorage.setItem(storageKey("retail"), legacy);
    }
    const activeRaw = localStorage.getItem(ACTIVE_STYLE_KEY);
    const active: HomeDepotReceiptStyle =
      activeRaw === "contractor" || activeRaw === "retail" || activeRaw === "lubbock-live"
        ? activeRaw
        : "lubbock-live";
    return loadHomeDepotForStyle(active);
  } catch {
    return sampleHomeDepotLubbockLive();
  }
}

export function saveHomeDepot(data: HomeDepotData): void {
  localStorage.setItem(storageKey(data.receiptStyle), JSON.stringify(data));
  localStorage.setItem(ACTIVE_STYLE_KEY, data.receiptStyle);
}

export function hdTrackingPx(
  fontSize: number,
  cols = HD_COLS,
  contentPx = 292,
): number {
  let ch = fontSize * 0.5;
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = `400 ${fontSize}px ${HD_FONT}`;
      const measured = ctx.measureText("0").width;
      if (measured > 0) ch = measured;
    }
  }
  if (cols <= 1) return 0;
  return (contentPx - cols * ch) / (cols - 1);
}

export function randomizeHomeDepot(data: HomeDepotData): HomeDepotData {
  const digits = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
  const store = data.storeNumber || "0505";
  const reg = data.registerNumber.padStart(2, "0");
  const trans = digits(5);
  return {
    ...data,
    transactionNumber: trans,
    transTail: `${store}  ${reg.padStart(5, "0")}  ${trans}`,
    barcodeCaption: `${store} ${reg} ${trans} ${formatHdDate(data.date)} ${digits(4)}`,
    barcodeValue: `${store}${reg}${trans}${data.date.replace(/-/g, "")}${digits(4)}`,
  };
}