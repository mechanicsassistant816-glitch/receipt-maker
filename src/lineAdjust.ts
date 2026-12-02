import type { CSSProperties } from "react";
import { LOWES_LUBBOCK_FEEDBACK_LINES } from "./lowesLubbockFeedback";
import type { LowesData, LowesItem } from "./lowes";

export type LinePartId = "label" | "amt" | "starL" | "starR";

export type LinePartAdjust = {
  /** Horizontal nudge in character widths (`ch`). */
  x: number;
  /** Vertical nudge in pixels. */
  y: number;
  /** Uniform scale (1 = 100%). */
  scale: number;
  /** Horizontal scale only (1 = 100%). */
  scaleX: number;
  /** Vertical scale only (1 = 100%). */
  scaleY: number;
};

export type LineAdjustRow = Partial<Record<LinePartId, LinePartAdjust>>;

export type LineAdjustMap = Record<string, LineAdjustRow>;

export type LineCatalogEntry = {
  id: string;
  label: string;
  hasAmt: boolean;
  /** Feedback box — tune left/right * separately from text. */
  hasStarParts?: boolean;
};

export function isFeedbackLineId(lineId: string): boolean {
  return lineId.startsWith("foot:feedback:");
}

export const EMPTY_LINE_PART: LinePartAdjust = {
  x: 0,
  y: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
};

/** Scan-matched nudges for locked rows (never read from saved lineAdjust). */
export const DEFAULT_LUBBOCK_LINE_ADJUST: LineAdjustMap = {
  "count:items": {
    label: { x: -1, y: 0, scale: 1, scaleX: 1, scaleY: 1 },
    amt: { x: 4, y: 0, scale: 1, scaleX: 1, scaleY: 1 },
  },
};

function bakedLockedLinePart(
  lineId: string,
  part: LinePartId,
): LinePartAdjust {
  const baked = DEFAULT_LUBBOCK_LINE_ADJUST[lineId]?.[part];
  if (!baked) return { ...EMPTY_LINE_PART };
  return {
    x: Number.isFinite(baked.x) ? baked.x : 0,
    y: Number.isFinite(baked.y) ? baked.y : 0,
    scale:
      Number.isFinite(baked.scale) && baked.scale > 0 ? baked.scale : 1,
    scaleX:
      Number.isFinite(baked.scaleX) && baked.scaleX > 0 ? baked.scaleX : 1,
    scaleY:
      Number.isFinite(baked.scaleY) && baked.scaleY > 0 ? baked.scaleY : 1,
  };
}

export function defaultLowesLineAdjust(
  style: LowesData["receiptStyle"],
): LineAdjustMap {
  return style === "lubbock-live"
    ? { ...DEFAULT_LUBBOCK_LINE_ADJUST }
    : {};
}

/** Set false so logo→EXCLUDES lines are tunable again; set true to freeze header. */
export const LUBBOCK_LINE_TUNE_HEADER_LOCKED = false;

/** Header → EXCLUDES (line tune locked when LUBBOCK_LINE_TUNE_HEADER_LOCKED). */
const LUBBOCK_LOCKED_LINE_IDS = new Set([
  "line:store",
  "line:address",
  "line:sale-heading",
  "line:sales",
  "tot:subtotal",
  "tot:invoice",
  "tot:tax",
  "tot:total",
  "tot:cash",
  "tot:change",
  "tot:tender",
  "line:stamp",
  "count:items",
  "line:exclude",
]);

export function footFeedbackLineId(index: number): string {
  return `foot:feedback:${index}`;
}

export const FOOT_FEEDBACK_RULE_ID = "foot:feedback:rule";
export const FOOT_FEEDBACK_RULE_BOTTOM_ID = "foot:feedback:rule-bottom";
export const FOOT_FEEDBACK_RAIL_LEFT_ID = "foot:feedback:rail-left";
export const FOOT_FEEDBACK_RAIL_RIGHT_ID = "foot:feedback:rail-right";

/** Vertical side columns beside the feedback body (scan-matched). */
export const LW_LUBBOCK_FEEDBACK_RAIL_LINES = 13;

export function isLubbockLineAdjustLocked(lineId: string): boolean {
  if (!LUBBOCK_LINE_TUNE_HEADER_LOCKED) return false;
  if (lineId.startsWith("item:")) return true;
  return LUBBOCK_LOCKED_LINE_IDS.has(lineId);
}

export function clearUnlockedLineAdjust(
  map: LineAdjustMap | undefined,
): LineAdjustMap {
  const base = defaultLowesLineAdjust("lubbock-live");
  const out: LineAdjustMap = { ...base };
  if (!map) return out;
  for (const [id, row] of Object.entries(map)) {
    if (isLubbockLineAdjustLocked(id) && row && Object.keys(row).length > 0) {
      out[id] = { ...row };
    }
  }
  return out;
}

/** Coerce stored rows; keep locked header tweaks (never discard on save). */
export function sanitizeLubbockLineAdjust(map: LineAdjustMap | undefined): LineAdjustMap {
  if (!map) return { ...defaultLowesLineAdjust("lubbock-live") };
  const out: LineAdjustMap = {};
  for (const [id, row] of Object.entries(map)) {
    if (!row) continue;
    const next: LineAdjustRow = {};
    for (const part of ["label", "amt", "starL", "starR"] as LinePartId[]) {
      const raw = row[part];
      if (!raw) continue;
      const adj: LinePartAdjust = {
        x: Number.isFinite(raw.x) ? raw.x : 0,
        y: Number.isFinite(raw.y) ? raw.y : 0,
        scale:
          Number.isFinite(raw.scale) && raw.scale > 0 ? raw.scale : 1,
        scaleX:
          Number.isFinite(raw.scaleX) && raw.scaleX > 0 ? raw.scaleX : 1,
        scaleY:
          Number.isFinite(raw.scaleY) && raw.scaleY > 0 ? raw.scaleY : 1,
      };
      if (!isLinePartEmpty(adj)) next[part] = adj;
    }
    if (Object.keys(next).length > 0) out[id] = next;
  }
  const base = defaultLowesLineAdjust("lubbock-live");
  return { ...base, ...out };
}

/** Merge saved tweaks; defaults fill gaps only. */
export function mergeLineAdjustPreservingLocked(
  style: LowesData["receiptStyle"],
  saved: LineAdjustMap | undefined,
): LineAdjustMap {
  const base = defaultLowesLineAdjust(style);
  if (!saved) return base;
  return sanitizeLubbockLineAdjust({ ...base, ...saved });
}

export function getLinePartAdjust(
  map: LineAdjustMap | undefined,
  lineId: string,
  part: LinePartId,
): LinePartAdjust {
  if (isLubbockLineAdjustLocked(lineId)) {
    const saved = map?.[lineId]?.[part];
    if (saved) {
      return {
        x: Number.isFinite(saved.x) ? saved.x : 0,
        y: Number.isFinite(saved.y) ? saved.y : 0,
        scale:
          Number.isFinite(saved.scale) && saved.scale > 0 ? saved.scale : 1,
        scaleX:
          Number.isFinite(saved.scaleX) && saved.scaleX > 0
            ? saved.scaleX
            : 1,
        scaleY:
          Number.isFinite(saved.scaleY) && saved.scaleY > 0
            ? saved.scaleY
            : 1,
      };
    }
    return bakedLockedLinePart(lineId, part);
  }
  const row = map?.[lineId]?.[part];
  return {
    x: Number.isFinite(row?.x) ? (row!.x as number) : 0,
    y: Number.isFinite(row?.y) ? (row!.y as number) : 0,
    scale:
      Number.isFinite(row?.scale) && (row!.scale as number) > 0
        ? (row!.scale as number)
        : 1,
    scaleX:
      Number.isFinite(row?.scaleX) && (row!.scaleX as number) > 0
        ? (row!.scaleX as number)
        : 1,
    scaleY:
      Number.isFinite(row?.scaleY) && (row!.scaleY as number) > 0
        ? (row!.scaleY as number)
        : 1,
  };
}

function isLinePartEmpty(adjust: LinePartAdjust): boolean {
  return (
    adjust.x === 0 &&
    adjust.y === 0 &&
    adjust.scale === 1 &&
    adjust.scaleX === 1 &&
    adjust.scaleY === 1
  );
}

export function linePartStyle(
  map: LineAdjustMap | undefined,
  lineId: string,
  part: LinePartId,
): CSSProperties | undefined {
  const { x, y, scale, scaleX, scaleY } = getLinePartAdjust(map, lineId, part);
  if (isLinePartEmpty({ x, y, scale, scaleX, scaleY })) return undefined;
  const transforms: string[] = [];
  if (x !== 0 || y !== 0) {
    transforms.push(`translate(${x}ch, ${y}px)`);
  }
  if (scaleX !== 1) transforms.push(`scaleX(${scaleX})`);
  if (scaleY !== 1) transforms.push(`scaleY(${scaleY})`);
  if (scale !== 1) transforms.push(`scale(${scale})`);
  return {
    transform: transforms.join(" "),
    transformOrigin:
      part === "amt" || part === "starR"
        ? "right center"
        : part === "label"
          ? "center center"
          : "left center",
  };
}

export function setLinePartAdjust(
  map: LineAdjustMap | undefined,
  lineId: string,
  part: LinePartId,
  adjust: LinePartAdjust,
): LineAdjustMap {
  if (isLubbockLineAdjustLocked(lineId)) return { ...(map ?? {}) };
  const base = { ...(map ?? {}) };
  const row = { ...(base[lineId] ?? {}) };
  const empty = isLinePartEmpty(adjust);
  if (empty) {
    delete row[part];
  } else {
    row[part] = {
      x: adjust.x,
      y: adjust.y,
      scale: Math.round(adjust.scale * 100) / 100,
      scaleX: Math.round(adjust.scaleX * 100) / 100,
      scaleY: Math.round(adjust.scaleY * 100) / 100,
    };
  }
  if (Object.keys(row).length === 0) {
    delete base[lineId];
  } else {
    base[lineId] = row;
  }
  return base;
}

export function nudgeLinePart(
  map: LineAdjustMap | undefined,
  lineId: string,
  part: LinePartId,
  dx: number,
  dy: number,
): LineAdjustMap {
  if (isLubbockLineAdjustLocked(lineId)) return { ...(map ?? {}) };
  const cur = getLinePartAdjust(map, lineId, part);
  return setLinePartAdjust(map, lineId, part, {
    ...cur,
    x: cur.x + dx,
    y: cur.y + dy,
  });
}

export function linePickKey(lineId: string, part: LinePartId): string {
  return `${lineId}::${part}`;
}

export function moveLineParts(
  map: LineAdjustMap | undefined,
  picks: ReadonlyArray<{ lineId: string; part: LinePartId }>,
  dxCh: number,
  dyPx: number,
): LineAdjustMap {
  let next = { ...(map ?? {}) };
  for (const { lineId, part } of picks) {
    if (isLubbockLineAdjustLocked(lineId)) continue;
    const cur = getLinePartAdjust(next, lineId, part);
    next = setLinePartAdjust(next, lineId, part, {
      ...cur,
      x: Math.round((cur.x + dxCh) * 1000) / 1000,
      y: Math.round(cur.y + dyPx),
    });
  }
  return next;
}

export function buildLowesLineCatalog(data: LowesData): LineCatalogEntry[] {
  const lines: LineCatalogEntry[] = [];

  if (data.storeName.trim()) {
    lines.push({ id: "line:store", label: "Store name", hasAmt: false });
  }
  if (data.showAddress) {
    lines.push({ id: "line:address", label: "Store address", hasAmt: false });
  }
  if (data.showSalesBlock) {
    lines.push({ id: "line:sale-heading", label: "− SALE −", hasAmt: false });
    lines.push({ id: "line:sales", label: "SALES# / TRANS#", hasAmt: false });
  }

  for (const item of data.items) {
    const label =
      item.description.trim() || item.itemNumber.trim() || "Item line";
    lines.push({
      id: `item:${item.id}`,
      label: `Item — ${label.slice(0, 28)}`,
      hasAmt: true,
    });
  }

  lines.push({ id: "tot:subtotal", label: "SUBTOTAL", hasAmt: true });
  if (data.salesCompact && data.showInvoice) {
    lines.push({ id: "tot:invoice", label: "INVOICE TOTAL", hasAmt: true });
  }
  if (data.showTax) {
    lines.push({ id: "tot:tax", label: "TOTAL TAX", hasAmt: true });
  }
  if (data.tender === "CASH") {
    lines.push({ id: "tot:total", label: "TOTAL", hasAmt: true });
    lines.push({ id: "tot:cash", label: "CASH", hasAmt: true });
    lines.push({ id: "tot:change", label: "CHANGE", hasAmt: true });
  } else if (data.scanLayout) {
    lines.push({ id: "tot:total", label: "TOTAL", hasAmt: true });
    lines.push({
      id: "tot:tender",
      label: `${data.tender} tender`,
      hasAmt: true,
    });
  }

  lines.push({
    id: "line:stamp",
    label: "STORE / TERMINAL / date",
    hasAmt: false,
  });

  if (data.showItemsPurchased) {
    lines.push({ id: "count:items", label: "# ITEMS PURCHASED", hasAmt: true });
    lines.push({
      id: "line:exclude",
      label: "EXCLUDES FEES…",
      hasAmt: false,
    });
  }

  if (data.receiptStyle === "lubbock-live") {
    if (data.showBarcode) {
      lines.push({ id: "foot:barcode", label: "Barcode", hasAmt: false });
    }
    if (data.showReturnPolicy) {
      lines.push({
        id: "foot:thanks",
        label: "THANK YOU FOR SHOPPING LOWE'S",
        hasAmt: false,
      });
      const returnLabels = [
        "Return — FOR FULL DETAILS… VISIT",
        "Return — LOWES.COM/RETURNS",
        "Return — WRITTEN COPY… AVAILABLE",
        "Return — CUSTOMER SERVICE",
      ];
      returnLabels.forEach((label, i) => {
        lines.push({ id: `foot:return:${i}`, label, hasAmt: false });
      });
    }
    if (data.showReturnPolicy) {
      lines.push({
        id: "foot:rewards:0",
        label: "Rewards blurb (line 1)",
        hasAmt: false,
      });
      lines.push({
        id: "foot:rewards:1",
        label: "Rewards blurb (line 2)",
        hasAmt: false,
      });
    }
    if (data.showStoreManager && data.storeManager.trim()) {
      lines.push({ id: "foot:manager", label: "STORE MANAGER", hasAmt: false });
    }
    if (data.showPricePromise) {
      lines.push({ id: "foot:promise:0", label: "PRICE PROMISE", hasAmt: false });
      lines.push({
        id: "foot:promise:1",
        label: "PRICE PROMISE — FOR MORE…",
        hasAmt: false,
      });
      lines.push({
        id: "foot:promise:2",
        label: "PRICE PROMISE — URL",
        hasAmt: false,
      });
    }
    if (data.showShareFeedback) {
      lines.push({
        id: FOOT_FEEDBACK_RULE_ID,
        label: "Feedback — top rule (****)",
        hasAmt: false,
        hasStarParts: true,
      });
      LOWES_LUBBOCK_FEEDBACK_LINES.forEach((row, i) => {
        if (row.kind === "blank") {
          lines.push({
            id: footFeedbackLineId(i),
            label: `Feedback — spacer (${i})`,
            hasAmt: false,
          });
          return;
        }
        const preview =
          /^YOUR\s+ID #/i.test(row.text) && data.surveyId.trim()
            ? `YOUR  ID #${data.surveyId.trim()}`
            : row.text;
        lines.push({
          id: footFeedbackLineId(i),
          label: `Feedback — ${preview.slice(0, 26)}`,
          hasAmt: false,
        });
      });
      lines.push({
        id: FOOT_FEEDBACK_RAIL_LEFT_ID,
        label: "Feedback — left rail (13×*)",
        hasAmt: false,
      });
      lines.push({
        id: FOOT_FEEDBACK_RAIL_RIGHT_ID,
        label: "Feedback — right rail (13×*)",
        hasAmt: false,
      });
      lines.push({
        id: FOOT_FEEDBACK_RULE_BOTTOM_ID,
        label: "Feedback — bottom rule (****)",
        hasAmt: false,
        hasStarParts: true,
      });
      lines.push({
        id: "foot:stamp-footer",
        label: "Footer STORE / TERMINAL",
        hasAmt: false,
      });
    }
  }

  return lines;
}

export function lineIdForItem(item: LowesItem): string {
  return `item:${item.id}`;
}