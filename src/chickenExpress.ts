import { DEFAULT_LAYOUT, type LayoutMap } from "./layout";

export interface ChickenItem {
  id: string;
  qty: string;
  name: string;
  modifiers: string;
  ruleAfter: boolean;
}

export interface ChickenExpressData {
  storeName: string;
  address1: string;
  address2: string;
  phone: string;
  registerNumber: string;
  orderNumber: string;
  date: string;
  time: string;
  paid: boolean;
  hereMark: string;
  seat: string;
  items: ChickenItem[];
  total: string;
  showLogo: boolean;
  showStore: boolean;
  showStars: boolean;
  showRegister: boolean;
  showPaid: boolean;
  showHere: boolean;
  showSeat: boolean;
  showTotal: boolean;
  fontSize: number;
  layout: LayoutMap;
}

export const CE_COLS = 40;
export const CE_FONT =
  '"Receipt Mono", "IBM Plex Mono", "Courier New", monospace';

export function ceUid(): string {
  return crypto.randomUUID();
}

export function padLine(left: string, right: string, width = CE_COLS): string {
  const gap = width - left.length - right.length;
  if (gap <= 0) {
    const keep = Math.max(1, width - right.length - 1);
    return `${left.slice(0, keep)} ${right}`.slice(0, width);
  }
  return `${left}${" ".repeat(gap)}${right}`;
}

export function centerLine(text: string, width = CE_COLS): string {
  const t = text.slice(0, width);
  const pad = Math.max(0, width - t.length);
  const left = Math.floor(pad / 2);
  return `${" ".repeat(left)}${t}`;
}

export function starRule(width = CE_COLS): string {
  return "*".repeat(width);
}

export function dashRule(width = CE_COLS): string {
  return "-".repeat(width);
}

export function formatCePhone(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 10);
  if (d.length < 10) return value;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

/** Scan uses `1/29/2019` (no zero-pad on month). */
export function formatCeDate(date: string): string {
  const [y, m, d] = date.split("-");
  if (!y || !m || !d) return date;
  return `${Number(m)}/${Number(d)}/${y}`;
}

/** Scan uses `4:26 PM`. */
export function formatCeTime(time: string): string {
  const parts = time.split(":");
  const h = Number.parseInt(parts[0] ?? "", 10);
  const min = Number.parseInt(parts[1] ?? "", 10);
  if (![h, min].every((n) => Number.isFinite(n))) return time;
  const hour12 = ((h + 11) % 12) + 1;
  const ampm = h >= 12 ? "PM" : "AM";
  return `${hour12}:${min.toString().padStart(2, "0")} ${ampm}`;
}

export function formatItemHead(item: ChickenItem): string {
  const qty = item.qty.trim();
  const name = item.name.trim();
  if (!qty) return name;
  if (!name) return qty;
  const glue = qty.endsWith(">") && !qty.includes(" ");
  return glue ? `${qty}${name}` : `${qty} ${name}`;
}

export function formatItemBlock(item: ChickenItem): string[] {
  const lines = [formatItemHead(item)];
  for (const raw of item.modifiers.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    lines.push(line.startsWith(" ") ? line : `  ${line.trim()}`);
  }
  return lines;
}

export function formatMoney(value: string | number): string {
  const n =
    typeof value === "number"
      ? value
      : Number.parseFloat(String(value).replace(/[^0-9.-]/g, ""));
  if (!Number.isFinite(n)) return String(value);
  return `$${n.toFixed(2)}`;
}

export function ceTrackingPx(fontSize: number, cols = CE_COLS): number {
  const contentPx = 340 - 24 - 24;
  let ch = fontSize * 0.5;
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = `400 ${fontSize}px ${CE_FONT}`;
      const measured = ctx.measureText("0").width;
      if (measured > 0) ch = measured;
    }
  }
  if (cols <= 1) return 0;
  return (contentPx - cols * ch) / (cols - 1);
}

export function emptyChickenItem(): ChickenItem {
  return {
    id: ceUid(),
    qty: "",
    name: "",
    modifiers: "",
    ruleAfter: true,
  };
}

export function sampleChickenExpress(): ChickenExpressData {
  return {
    storeName: "CHICKEN EXPRESS",
    address1: "1806 E Main St.",
    address2: "League City, TX 77573",
    phone: "2813162804",
    registerNumber: "1",
    orderNumber: "163",
    date: "2019-01-29",
    time: "16:26",
    paid: true,
    hereMark: "++++ HERE ++++",
    seat: "1",
    items: [
      {
        id: ceUid(),
        qty: "<3pc>",
        name: "CHICK COMB",
        modifiers: "BREAST\nTHIGH\nLEG\nREG OKRA\nBISC",
        ruleAfter: true,
      },
      {
        id: ceUid(),
        qty: "(2)",
        name: "LRG COUNTER",
        modifiers: "",
        ruleAfter: true,
      },
      {
        id: ceUid(),
        qty: "<4>",
        name: "TENDER COMBO",
        modifiers: "<4> REGULAR\nREG GREEN BEANS\nBISC",
        ruleAfter: false,
      },
    ],
    total: "17.37",
    showLogo: true,
    showStore: true,
    showStars: true,
    showRegister: true,
    showPaid: true,
    showHere: true,
    showSeat: true,
    showTotal: true,
    fontSize: 12,
    layout: { ...DEFAULT_LAYOUT },
  };
}

const STORAGE_KEY = "receipt-maker:chicken-express-v1";

function shown(value: unknown): boolean {
  return value !== false;
}

function layoutHasPoses(layout: unknown): layout is LayoutMap {
  return !!layout && typeof layout === "object" && Object.keys(layout).length > 0;
}

export function loadChickenExpress(): ChickenExpressData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return sampleChickenExpress();
    const parsed = JSON.parse(raw) as Partial<ChickenExpressData>;
    if (!parsed || !Array.isArray(parsed.items)) return sampleChickenExpress();
    const base = sampleChickenExpress();
    return {
      ...base,
      ...parsed,
      items: parsed.items,
      showLogo: shown(parsed.showLogo),
      showStore: shown(parsed.showStore),
      showStars: shown(parsed.showStars),
      showRegister: shown(parsed.showRegister),
      showPaid: shown(parsed.showPaid),
      showHere: shown(parsed.showHere),
      showSeat: shown(parsed.showSeat),
      showTotal: shown(parsed.showTotal),
      fontSize: Math.max(11, Math.min(14, Number(parsed.fontSize) || 12)),
      layout: layoutHasPoses(parsed.layout)
        ? parsed.layout!
        : { ...DEFAULT_LAYOUT },
    };
  } catch {
    return sampleChickenExpress();
  }
}

export function saveChickenExpress(data: ChickenExpressData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function randomizeChickenExpress(
  data: ChickenExpressData,
): ChickenExpressData {
  const digits = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
  return {
    ...data,
    registerNumber: String(1 + Math.floor(Math.random() * 4)),
    orderNumber: String(1 + Math.floor(Math.random() * 899)),
    seat: String(1 + Math.floor(Math.random() * 4)),
    phone: digits(10),
  };
}
