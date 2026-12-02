import {
  defaultLowesLineAdjust,
  sanitizeLubbockLineAdjust,
  type LineAdjustMap,
} from "./lineAdjust";
import { sanitizeLubbockLiveLayout, type LayoutMap } from "./layout";
import type { LowesData } from "./lowes";
import baked from "./lubbock-live-baked.json";

export type LubbockLiveBakedFile = {
  version: number;
  capturedAt?: string;
  lowes: Partial<LowesData>;
  overlay?: Record<string, unknown>;
};

const file = baked as unknown as LubbockLiveBakedFile;

export const LUBBOCK_BAKE_APPLIED_KEY = "receipt-maker:lubbock-bake-applied";

export function lubbockBakeVersion(): number {
  return Number(file.version) || 0;
}

export function getBakedLowesPartial(): Partial<LowesData> | undefined {
  const lowes = file.lowes;
  if (!lowes || !Array.isArray(lowes.items) || lowes.items.length === 0) {
    return undefined;
  }
  return lowes;
}

export function bakedOverlayDefaults(): Record<string, unknown> | undefined {
  const o = file.overlay;
  return o && typeof o === "object" ? o : undefined;
}

/** Visitors / stale storage should pick up the shipped bake when version bumps. */
export function shouldApplyShippedLubbockBake(raw: string | null): boolean {
  if (!getBakedLowesPartial()) return false;
  if (!raw) return true;
  try {
    const applied = Number(localStorage.getItem(LUBBOCK_BAKE_APPLIED_KEY) ?? 0);
    return lubbockBakeVersion() > applied;
  } catch {
    return true;
  }
}

export function markLubbockBakeApplied(): void {
  try {
    localStorage.setItem(LUBBOCK_BAKE_APPLIED_KEY, String(lubbockBakeVersion()));
  } catch {
    /* ignore */
  }
}

function bakedLayout(): LayoutMap | undefined {
  const layout = file.lowes.layout;
  if (!layout || typeof layout !== "object" || !Object.keys(layout).length) {
    return undefined;
  }
  return layout as LayoutMap;
}

function bakedLineAdjust(): LineAdjustMap | undefined {
  const map = file.lowes.lineAdjust;
  if (!map || typeof map !== "object" || !Object.keys(map).length) {
    return undefined;
  }
  return sanitizeLubbockLineAdjust(map as LineAdjustMap);
}

/**
 * Only fills missing layout / line-tune — never overwrites saved Lubbock data.
 * Used for first-time sample only (no localStorage yet).
 */
export function applyLubbockLiveBakedDefaults(data: LowesData): LowesData {
  if (data.receiptStyle !== "lubbock-live") return data;
  const out: LowesData = { ...data };
  const layout = bakedLayout();
  const lineAdjust = bakedLineAdjust();
  if (layout) {
    out.layout = sanitizeLubbockLiveLayout({
    ...(data.layout ?? {}),
    ...layout,
    });
  }
  if (lineAdjust) {
    out.lineAdjust = sanitizeLubbockLineAdjust({
      ...defaultLowesLineAdjust("lubbock-live"),
      ...(data.lineAdjust ?? {}),
      ...lineAdjust,
    });
  }
  return out;
}

export function downloadLowesLayoutBackup(data: LowesData): void {
  const blob = new Blob(
    [
      JSON.stringify(
        {
          savedAt: new Date().toISOString(),
          receiptStyle: data.receiptStyle,
          layout: data.layout,
          lineAdjust: data.lineAdjust,
          lowes: data,
        },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `lowes-${data.receiptStyle}-layout-backup.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}