import { sanitizeLubbockLineAdjust, type LineAdjustMap } from "./lineAdjust";
import type { LayoutMap } from "./layout";
import type { LowesData } from "./lowes";
import baked from "./lubbock-live-baked.json";

export type LubbockLiveBakedFile = {
  version: number;
  capturedAt?: string;
  lowes: Partial<LowesData>;
  overlay?: Record<string, unknown>;
};

const file = baked as unknown as LubbockLiveBakedFile;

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
  const hasLayout =
    data.layout && Object.keys(data.layout).some((id) => {
      const p = data.layout![id];
      return p && (p.x !== 0 || p.y !== 0 || p.scale !== 1);
    });
  if (layout && !hasLayout) {
    out.layout = { ...layout, ...data.layout };
  }
  if (lineAdjust) {
    out.lineAdjust = { ...lineAdjust, ...(data.lineAdjust ?? {}) };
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