import type { HomeDepotReceiptStyle } from "./homeDepot";
import type { LowesReceiptStyle } from "./lowes";

/** Reference scan width (px) vs in-app preview paper width. */
export const SCAN_WIDTH = 576;
export const APP_PAPER_WIDTH = 340;
export const SCAN_TO_APP = APP_PAPER_WIDTH / SCAN_WIDTH;

export function scanToApp(px: number): number {
  return Math.round(px * SCAN_TO_APP * 100) / 100;
}

export type ReceiptScanTokens = {
  fontSize: number;
  lineHeight: number;
  letterSpacingEm: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  trackingCols: number;
  paperMinHeight: number;
};

const pad576 = (t: number, r: number, b: number, l: number) => ({
  paddingTop: scanToApp(t),
  paddingRight: scanToApp(r),
  paddingBottom: scanToApp(b),
  paddingLeft: scanToApp(l),
});

/** Playwright-scored vs scans/lowes-lubbock-live/scan.png (scripts/align-lowes-react.mjs). */
/** Matches LEARN MORE caption squeeze (whole Lubbock slip). */
export const LW_LUBBOCK_SCALE_X = 0.86;
export const LW_LUBBOCK_QR_SIZE_576 = 183;
/** Gap below house logo before QR + rest of slip (~⅛″ on 576px reference). */
export const LW_LUBBOCK_POST_LOGO_DROP_576 = 22;
/** Extra nudge below post-logo spacer (576px reference → app). */
export const LW_LUBBOCK_QR_MT_576 = 2;
/** Additional QR-down shift in 340px preview space (QR + body below). */
export const LW_LUBBOCK_QR_MT_APP_NUDGE = 2;
/** Gap QR → LEARN MORE (caption sits lower than QR, not lower than logo). */
export const LW_LUBBOCK_CAPTION_MT_576 = 26;
/** @deprecated — use LW_LUBBOCK_SCALE_X (receipt-wide). */
export const LW_LUBBOCK_CAPTION_SCALE_X = LW_LUBBOCK_SCALE_X;
/** One printed line @ 576px scan — thermal advance, 1/6" (30px). */
export const LW_LUBBOCK_LINE_BOX_576 = 30;
/** Gap caption → store block (one blank line). */
export const LW_LUBBOCK_AFTER_CAPTION_DROP_576 = LW_LUBBOCK_LINE_BOX_576;
/** Store name → street → city are consecutive lines. */
export const LW_LUBBOCK_ADDRESS_MT_576 = 0;
/** Street → city/phone (consecutive line). */
export const LW_LUBBOCK_CITY_MT_576 = 0;
/** Address → `- SALE -` (one blank line). */
export const LW_LUBBOCK_SALE_MT_576 = LW_LUBBOCK_LINE_BOX_576;
/** SALES# line → first item (one blank line). */
export const LW_LUBBOCK_ITEMS_MT_576 = LW_LUBBOCK_LINE_BOX_576;
/** All right-column amounts shift left vs scan (⅛″ + extra trim). */
export const LW_LUBBOCK_AMT_SHIFT_EXTRA_576 = 9;
export const LW_LUBBOCK_EIGHTH_IN_576 = (SCAN_WIDTH * 0.125 * 25.4) / 80;
export const LW_LUBBOCK_AMT_SHIFT_LEFT_576 =
  LW_LUBBOCK_EIGHTH_IN_576 + LW_LUBBOCK_AMT_SHIFT_EXTRA_576;
/** Item SKU/description nudge right. */
export const LW_LUBBOCK_ITEM_INDENT_576 = 19;
/** Gap last item → SUBTOTAL (one blank line). */
export const LW_LUBBOCK_TOTALS_MT_576 = LW_LUBBOCK_LINE_BOX_576;
/** SUBTOTAL → INVOICE row (consecutive line). */
export const LW_LUBBOCK_INVOICE_EXTRA_MT_576 = 0;
/** Space between INVOICE / tax / total / cash / change rows (consecutive). */
export const LW_LUBBOCK_TOT_ROW_GAP_576 = 0;
/** Gap CHANGE → `STORE: … TERMINAL: …` stamp (one blank line). */
export const LW_LUBBOCK_STAMP_MT_576 = LW_LUBBOCK_LINE_BOX_576;
/** Ink gap EXCLUDES block → barcode band on live scan (≈1.6 thermal lines @576). */
export const LW_LUBBOCK_FOOTER_DROP_576 = 48;
/** Feedback closing **** row + footer stamp clearance (@576 scan space). */
export const LW_LUBBOCK_FEEDBACK_CLOSING_EXTRA_576 = 54;

export const LOWES_SCAN_TOKENS: Record<LowesReceiptStyle, ReceiptScanTokens> = {
  "lubbock-live": {
    fontSize: scanToApp(22.5),
    /** Thermal advance: 30px per line @576 (1/6") → 1.3333 × 22.5px type. */
    lineHeight: 1.3333,
    letterSpacingEm: 0,
    paddingTop: scanToApp(9),
    paddingRight: scanToApp(14),
    paddingBottom: scanToApp(18 + LW_LUBBOCK_FEEDBACK_CLOSING_EXTRA_576),
    paddingLeft: scanToApp(14),
    trackingCols: 40,
    paperMinHeight: scanToApp(1938 + LW_LUBBOCK_FEEDBACK_CLOSING_EXTRA_576),
  },
  "psc-reference": {
    fontSize: scanToApp(22),
    lineHeight: 1.22,
    letterSpacingEm: -0.015,
    ...pad576(24, 20, 32, 20),
    trackingCols: 40,
    paperMinHeight: scanToApp(891),
  },
};

export const HOME_DEPOT_SCAN_TOKENS: Record<HomeDepotReceiptStyle, ReceiptScanTokens> = {
  "lubbock-live": {
    /** Playwright ink diff vs scans/home-depot-lubbock-live/scan.png (align-lubbock-quick.mjs hd). */
    fontSize: 9.7,
    lineHeight: 1.16,
    letterSpacingEm: -0.021,
    paddingTop: 9,
    paddingRight: 8,
    paddingBottom: scanToApp(16),
    paddingLeft: 8,
    trackingCols: 42,
    paperMinHeight: scanToApp(743),
  },
  retail: {
    fontSize: scanToApp(20),
    lineHeight: 1.2,
    letterSpacingEm: -0.02,
    ...pad576(20, 16, 28, 16),
    trackingCols: 42,
    paperMinHeight: scanToApp(1540),
  },
  contractor: {
    fontSize: scanToApp(11),
    lineHeight: 1.13,
    letterSpacingEm: -0.02,
    paddingTop: 0,
    paddingRight: scanToApp(6),
    paddingBottom: scanToApp(12),
    paddingLeft: scanToApp(7),
    trackingCols: 42,
    paperMinHeight: scanToApp(1759),
  },
};

export function lowesScanTokens(style: LowesReceiptStyle): ReceiptScanTokens {
  return LOWES_SCAN_TOKENS[style];
}

export function homeDepotScanTokens(style: HomeDepotReceiptStyle): ReceiptScanTokens {
  return HOME_DEPOT_SCAN_TOKENS[style];
}

/** Lubbock live header chrome (576× reference → app). */
export const LW_LUBBOCK_LOGO_WIDTH_RATIO = 0.79;
/**
 * The page is laid out so the house mark is fully visible — nothing is pulled
 * up under the paper edge. Set the crop to 0 and let the flow start below it.
 */
export const LW_LUBBOCK_LOGO_TOP_CROP_576 = 0;

export function lwLubbockLogoTopCropPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_LOGO_TOP_CROP_576) * 100) / 100;
}

export function lwLubbockQrSizePx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_QR_SIZE_576));
}

export function lwLubbockPostLogoDropPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_POST_LOGO_DROP_576) * 100) / 100;
}

export function lwLubbockQrMtPx(): number {
  return (
    Math.round(scanToApp(LW_LUBBOCK_QR_MT_576) * 100) / 100 +
    LW_LUBBOCK_QR_MT_APP_NUDGE
  );
}

export function lwLubbockCaptionMtPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_CAPTION_MT_576) * 100) / 100;
}

export function lwLubbockAfterCaptionDropPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_AFTER_CAPTION_DROP_576) * 100) / 100;
}

export function lwLubbockAddressMtPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_ADDRESS_MT_576) * 100) / 100;
}

export function lwLubbockCityMtPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_CITY_MT_576) * 100) / 100;
}

export function lwLubbockSaleMtPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_SALE_MT_576) * 100) / 100;
}

export function lwLubbockItemsMtPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_ITEMS_MT_576) * 100) / 100;
}

export function lwLubbockAmtShiftLeftPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_AMT_SHIFT_LEFT_576) * 100) / 100;
}

export function lwLubbockItemIndentPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_ITEM_INDENT_576) * 100) / 100;
}

export function lwLubbockTotalsMtPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_TOTALS_MT_576) * 100) / 100;
}

export function lwLubbockInvoiceExtraMtPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_INVOICE_EXTRA_MT_576) * 100) / 100;
}

export function lwLubbockTotRowGapPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_TOT_ROW_GAP_576) * 100) / 100;
}

export function lwLubbockStampMtPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_STAMP_MT_576) * 100) / 100;
}

export function lwLubbockFooterDropPx(): number {
  return Math.round(scanToApp(LW_LUBBOCK_FOOTER_DROP_576) * 100) / 100;
}