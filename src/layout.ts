export type ResizeHandle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export type LayoutPose = {
  x: number;
  y: number;
  scale: number;
  width?: number;
  height?: number;
};

export type LayoutMap = Record<string, LayoutPose>;

export const DEFAULT_POSE: LayoutPose = { x: 0, y: 0, scale: 1 };

/**
 * Factory default block poses (matched scan layout).
 * Empty = all blocks at origin; spacing comes from CSS + formatters.
 */
export const DEFAULT_LAYOUT: LayoutMap = {};

export const RESIZE_HANDLES: ResizeHandle[] = [
  "n",
  "s",
  "e",
  "w",
  "ne",
  "nw",
  "se",
  "sw",
];

const MIN_SIZE = 16;

export const LAYOUT_LABELS: Record<string, string> = {
  survey: "Survey header",
  dashedRule: "Dashed rule",
  logo: "Logo",
  slogan: "Slogan",
  store: "Store header",
  storeIds: "ST / OP / TE / TR",
  items: "Item list",
  totals: "Totals",
  eft: "Card / EFT",
  timestamp: "Date / time",
  itemsSold: "Items sold",
  tcNumber: "TC#",
  barcode: "Barcode",
  tagline: "Tagline",
  timestamp2: "Date / time (footer)",
  payPrompt: "Scan prompt",
  qr: "Walmart+ QR",
  customerCopy: "Customer copy",
  ceLogo: "Logo",
  ceStore: "Store header",
  ceStars: "Asterisk rule",
  ceRegister: "Register / order",
  cePaid: "PAID",
  ceHere: "HERE",
  ceSeat: "Seat",
  ceTotal: "TOTAL",
  lwLogo: "Logo",
  lwStore: "Store name",
  lwAddress: "Store address",
  lwSales: "Sale / sales #",
  lwTotals: "Totals",
  lwPayments: "Payment",
  lwStamp: "Store / terminal",
  lwItemsPurchased: "Items purchased",
  lwReturn: "Return policy",
  lwRewardsBlurb: "My Lowe's Rewards card",
  lwManager: "Store manager",
  lwPromise: "Price promise",
  lwDiscount: "Total discount",
  lwBarcode: "Barcode",
  lwFeedback: "Share your feedback",
  lwStampFooter: "Store stamp (footer)",
};

export function itemLayoutId(id: string): string {
  return `item:${id}`;
}

export function layoutLabel(id: string, fallback?: string): string {
  if (LAYOUT_LABELS[id]) return LAYOUT_LABELS[id];
  if (id.startsWith("item:")) return fallback || "Item";
  return id;
}

/** Footer blocks (unlocked) — layout X/Y persists after nudge. */
export const LUBBOCK_FOOTER_BLOCK_IDS = new Set([
  "lwBarcode",
  "lwReturn",
  "lwRewardsBlurb",
  "lwManager",
  "lwPromise",
  "lwFeedback",
  "lwSurvey",
  "lwStampFooter",
]);

/** Logo, barcode, and footer may keep manual X/Y; body uses CSS band tokens only. */
export const LUBBOCK_MANUAL_POSE_IDS = new Set([
  "lwLogo",
  "lwBarcode",
  ...LUBBOCK_FOOTER_BLOCK_IDS,
]);

/** Header through EXCLUDES line — footer blocks stay free to nudge. */
export const LUBBOCK_LOCKED_BLOCK_IDS = new Set([
  "lwLogo",
  "lwStore",
  "lwAddress",
  "lwSales",
  "lwTotals",
  "lwDiscount",
  "lwPayments",
  "lwStamp",
  "lwItemsPurchased",
]);

export function lubbockBlockIsLocked(id: string): boolean {
  if (LUBBOCK_LOCKED_BLOCK_IDS.has(id)) return true;
  return id.startsWith("item:");
}

/** Scan-matched Lubbock slip — drop block size; strip body X/Y (prevents stacked ghosts). */
export function sanitizeLubbockLiveLayout(layout: LayoutMap | undefined): LayoutMap {
  if (!layout) return { ...DEFAULT_LAYOUT };
  const out: LayoutMap = {};
  for (const [id, pose] of Object.entries(layout)) {
    if (!pose) continue;
    if (lubbockBlockIsLocked(id) && !LUBBOCK_MANUAL_POSE_IDS.has(id)) {
      continue;
    }
    const next = poseForLubbockScan(pose, id);
    const empty =
      next.x === 0 &&
      next.y === 0 &&
      next.scale === 1 &&
      next.width === undefined &&
      next.height === undefined;
    if (!empty) out[id] = next;
  }
  return out;
}

export function poseWithoutBlockSize(pose: LayoutPose): LayoutPose {
  const { width, height, ...rest } = pose;
  return rest;
}

export function poseForLubbockScan(pose: LayoutPose, id: string): LayoutPose {
  const { x, y, scale } = poseWithoutBlockSize(pose);
  const s = scale && scale > 0 ? scale : 1;
  if (LUBBOCK_MANUAL_POSE_IDS.has(id)) {
    return {
      x: Number.isFinite(x) ? x : 0,
      y: Number.isFinite(y) ? y : 0,
      scale: s,
    };
  }
  if (lubbockBlockIsLocked(id)) {
    return { x: 0, y: 0, scale: 1 };
  }
  return { x: 0, y: 0, scale: 1 };
}

export function getPose(layout: LayoutMap | undefined, id: string): LayoutPose {
  const pose = layout?.[id];
  if (!pose) return DEFAULT_POSE;
  return {
    x: Number.isFinite(pose.x) ? pose.x : 0,
    y: Number.isFinite(pose.y) ? pose.y : 0,
    scale: Number.isFinite(pose.scale) && pose.scale > 0 ? pose.scale : 1,
    width:
      Number.isFinite(pose.width) && (pose.width ?? 0) > 0
        ? pose.width
        : undefined,
    height:
      Number.isFinite(pose.height) && (pose.height ?? 0) > 0
        ? pose.height
        : undefined,
  };
}

export function setPose(
  layout: LayoutMap | undefined,
  id: string,
  pose: LayoutPose,
): LayoutMap {
  return { ...layout, [id]: pose };
}

export function roundPose(pose: LayoutPose): LayoutPose {
  return {
    x: Math.round(pose.x),
    y: Math.round(pose.y),
    scale: Math.round(pose.scale * 100) / 100,
    width:
      pose.width !== undefined ? Math.max(MIN_SIZE, Math.round(pose.width)) : undefined,
    height:
      pose.height !== undefined
        ? Math.max(MIN_SIZE, Math.round(pose.height))
        : undefined,
  };
}

/**
 * Fix poses that break print: narrow text boxes clip totals/prices;
 * barcode dragged down overlaps the first item line.
 */
export function sanitizeLayoutForPrint(layout: LayoutMap | undefined): LayoutMap {
  if (!layout || Object.keys(layout).length === 0) return {};
  const next: LayoutMap = {};
  for (const [id, pose] of Object.entries(layout)) {
    if (id === "barcode") {
      next[id] = roundPose({
        ...pose,
        y: Math.min(0, pose.y ?? 0),
        width:
          pose.width !== undefined
            ? Math.min(240, Math.max(96, pose.width))
            : undefined,
        height:
          pose.height !== undefined
            ? Math.min(56, Math.max(40, pose.height))
            : undefined,
      });
      continue;
    }
    // Text rows must keep full width — drop box size that caused overflow:hidden clips
    const { width: _w, height: _h, ...rest } = pose;
    next[id] = roundPose({ ...rest, width: undefined, height: undefined });
  }
  return next;
}

export function applyResize(
  origin: LayoutPose & { width: number; height: number },
  handle: ResizeHandle,
  screenDx: number,
  screenDy: number,
): LayoutPose {
  const scale = origin.scale || 1;
  let { x, y } = origin;
  let width = origin.width;
  let height = origin.height;
  const dx = screenDx / scale;
  const dy = screenDy / scale;

  if (handle.includes("e")) width += dx;
  if (handle.includes("s")) height += dy;
  if (handle.includes("w")) {
    width -= dx;
    x += screenDx;
  }
  if (handle.includes("n")) {
    height -= dy;
    y += screenDy;
  }

  if (width < MIN_SIZE) {
    if (handle.includes("w")) x -= (MIN_SIZE - width) * scale;
    width = MIN_SIZE;
  }
  if (height < MIN_SIZE) {
    if (handle.includes("n")) y -= (MIN_SIZE - height) * scale;
    height = MIN_SIZE;
  }

  return roundPose({ ...origin, x, y, width, height });
}

export function nudgePose(
  pose: LayoutPose,
  dx: number,
  dy: number,
): LayoutPose {
  return roundPose({ ...pose, x: pose.x + dx, y: pose.y + dy });
}
