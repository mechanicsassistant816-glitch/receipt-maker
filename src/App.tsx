import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { getFontEmbedCSS, toPng } from "html-to-image";
import { ChickenExpressEditor } from "./ChickenExpressEditor";
import { ChickenExpressPreview } from "./ChickenExpressPreview";
import { Editor } from "./Editor";
import { LayoutPad } from "./LayoutPad";
import { LineTunePad } from "./LineTunePad";
import {
  clearUnlockedLineAdjust,
  defaultLowesLineAdjust,
  getLinePartAdjust,
  isLubbockLineAdjustLocked,
  linePickKey,
  setLinePartAdjust,
  type LinePartId,
} from "./lineAdjust";
import { HomeDepotEditor } from "./HomeDepotEditor";
import { HomeDepotPreview } from "./HomeDepotPreview";
import { LowesEditor } from "./LowesEditor";
import {
  bakedOverlayDefaults,
  shouldApplyShippedLubbockBake,
} from "./lubbockLiveBaked";
import { LowesPreview } from "./LowesPreview";
import { ReceiptPreview } from "./ReceiptPreview";
import {
  clearLowesLayout,
  loadLowes,
  lowesSampleForStyle,
  randomizeLowes,
  saveLowes,
  switchLowesStyle,
  type LowesData,
  type LowesReceiptStyle,
} from "./lowes";
import {
  loadHomeDepot,
  randomizeHomeDepot,
  clearHomeDepotLayout,
  homeDepotSampleForStyle,
  switchHomeDepotStyle,
  saveHomeDepot,
  type HomeDepotData,
  type HomeDepotReceiptStyle,
} from "./homeDepot";
import {
  loadChickenExpress,
  randomizeChickenExpress,
  sampleChickenExpress,
  saveChickenExpress,
  type ChickenExpressData,
} from "./chickenExpress";
import {
  DEFAULT_LAYOUT,
  DEFAULT_POSE,
  getPose,
  itemLayoutId,
  lubbockBlockIsLocked,
  nudgePose,
  roundPose,
  setPose,
  type LayoutMap,
  type LayoutPose,
} from "./layout";
import { fetchPrinterStatus, printReceiptImage } from "./printer";
import {
  loadReceipt,
  randomizeIds,
  sampleReceipt,
  saveReceipt,
  type ReceiptData,
} from "./receipt";
import chickenScanUrl from "./assets/chicken-express-scan.png";
import referenceReceiptUrl from "./assets/reference-receipt-crop.png?v=6";
import homeDepotLubbockLiveScanUrl from "../scans/home-depot-lubbock-live/scan.png";
import homeDepotRetailScanUrl from "../scans/home-depot-reference/scan.png";
import homeDepotContractorScanUrl from "../scans/home-depot-contractor/scan.png";
import lowesLubbockLiveScanUrl from "../scans/lowes-lubbock-live/scan.png";
import lowesPscScanUrl from "../scans/lowe-s-home-centers/scan.png";
import {
  homeDepotScanTokens,
  lowesScanTokens,
} from "./scanCalibrate";
import {
  fetchImportedList,
  fetchImportedSession,
  importedScanUrl,
} from "./imported/api";
import {
  loadActiveImportedId,
  mergeSessionFromStorage,
  saveActiveImportedId,
  saveImportedEdits,
  saveImportedLayout,
} from "./imported/session";
import { SpecReceiptEditor } from "./imported/SpecReceiptEditor";
import { SpecReceiptPreview } from "./imported/SpecReceiptPreview";
import type { ImportedListEntry, ImportedSession } from "./imported/bundleTypes";

type TemplateId =
  | "walmart"
  | "chicken-express"
  | "lowes"
  | "home-depot"
  | "imported";

const TEMPLATE_KEY = "receipt-maker:template";
const OVERLAY_KEY = "receipt-maker:overlay-v4";
const CE_OVERLAY_KEY = "receipt-maker:overlay-chicken-v1";
const HD_OVERLAY_LUBBOCK_KEY = "receipt-maker:overlay-home-depot-lubbock-v1";
const HD_OVERLAY_RETAIL_KEY = "receipt-maker:overlay-home-depot-retail-v1";
const HD_OVERLAY_CONTRACTOR_KEY = "receipt-maker:overlay-home-depot-contractor-v1";
const LW_OVERLAY_LEGACY_KEY = "receipt-maker:overlay-lowes-v2";
const LW_OVERLAY_LUBBOCK_KEY = "receipt-maker:overlay-lowes-lubbock-v4";
const LW_OVERLAY_LUBBOCK_V3_KEY = "receipt-maker:overlay-lowes-lubbock-v3";
const LW_OVERLAY_PSC_KEY = "receipt-maker:overlay-lowes-psc-v1";

type OverlayBlendMode =
  | "normal"
  | "multiply"
  | "difference"
  | "anaglyph";

type OverlayState = {
  on: boolean;
  opacity: number;
  x: number;
  y: number;
  scale: number;
  rotate: number;
  /** When true, scan captures pointer for dragging; otherwise receipt blocks stay clickable. */
  dragScan: boolean;
  /** Visual QA blend when scan overlay is on. */
  blendMode: OverlayBlendMode;
  /** Column / baseline grid on the paper. */
  grid: boolean;
  /** 0 = template only, 100 = full scan (split wipe). */
  wipe: number;
};

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function overlayStorageKey(
  template: TemplateId,
  hdStyle: HomeDepotReceiptStyle = "retail",
  lwStyle: LowesReceiptStyle = "lubbock-live",
  importedId: string | null = null,
): string {
  if (template === "imported" && importedId) {
    return `receipt-maker:overlay-imported-v1:${importedId}`;
  }
  if (template === "chicken-express") return CE_OVERLAY_KEY;
  if (template === "lowes") {
    if (lwStyle === "psc-reference") return LW_OVERLAY_PSC_KEY;
    return LW_OVERLAY_LUBBOCK_KEY;
  }
  if (template === "home-depot") {
    if (hdStyle === "contractor") return HD_OVERLAY_CONTRACTOR_KEY;
    if (hdStyle === "retail") return HD_OVERLAY_RETAIL_KEY;
    return HD_OVERLAY_LUBBOCK_KEY;
  }
  return OVERLAY_KEY;
}

function overlayScanUrl(
  template: TemplateId,
  hdStyle: HomeDepotReceiptStyle = "retail",
  lwStyle: LowesReceiptStyle = "lubbock-live",
  importedId: string | null = null,
): string {
  if (template === "imported" && importedId) {
    return importedScanUrl(importedId);
  }
  if (template === "chicken-express") return chickenScanUrl;
  if (template === "lowes") {
    if (lwStyle === "psc-reference") return lowesPscScanUrl;
    return lowesLubbockLiveScanUrl;
  }
  if (template === "home-depot") {
    if (hdStyle === "contractor") return homeDepotContractorScanUrl;
    if (hdStyle === "retail") return homeDepotRetailScanUrl;
    return homeDepotLubbockLiveScanUrl;
  }
  return referenceReceiptUrl;
}

function loadTemplate(): TemplateId {
  try {
    const stored = localStorage.getItem(TEMPLATE_KEY);
    if (stored === "chicken-express") return "chicken-express";
    if (stored === "lowes") return "lowes";
    if (stored === "home-depot") return "home-depot";
    if (stored === "imported") return "imported";
    return "walmart";
  } catch {
    return "walmart";
  }
}

function overlayModeDefaults(): Pick<OverlayState, "blendMode" | "grid" | "wipe"> {
  return { blendMode: "multiply", grid: false, wipe: 100 };
}

function defaultOverlay(template: TemplateId): OverlayState {
  const base: OverlayState = {
    on: false,
    opacity: 0.51,
    x: 0,
    y: 0,
    scale: 100,
    rotate: 0,
    dragScan: false,
    ...overlayModeDefaults(),
  };
  if (template === "lowes") {
    return {
      ...base,
      on: true,
      opacity: 0.5,
      scale: 100,
      x: 0,
      y: -22,
    };
  }
  if (template === "home-depot") {
    return { ...base, opacity: 0.5, scale: 100, y: 0 };
  }
  if (template === "imported") {
    return { ...base, on: true, opacity: 0.5, scale: 100, y: 0 };
  }
  return base;
}

function parseOverlayPartial(
  template: TemplateId,
  parsed: Partial<OverlayState>,
): OverlayState {
  return {
    on: parsed.on === true,
    opacity: clamp(Number(parsed.opacity) || 0.51, 0, 1),
    x: clamp(Number(parsed.x) || 0, -120, 120),
    y: clamp(
      Number.isFinite(Number(parsed.y))
        ? Number(parsed.y)
        : template === "lowes"
          ? -22
          : 0,
      -120,
      120,
    ),
    scale: clamp(Number(parsed.scale) || 100, 40, 220),
    rotate: clamp(Number(parsed.rotate) || 0, -15, 15),
    dragScan: parsed.dragScan === true,
    blendMode:
      parsed.blendMode === "normal" ||
      parsed.blendMode === "multiply" ||
      parsed.blendMode === "difference" ||
      parsed.blendMode === "anaglyph"
        ? parsed.blendMode
        : overlayModeDefaults().blendMode,
    grid: parsed.grid === true,
    wipe: clamp(Number(parsed.wipe) ?? 100, 0, 100),
  };
}

function loadOverlay(
  template: TemplateId = "walmart",
  hdStyle: HomeDepotReceiptStyle = "retail",
  lwStyle: LowesReceiptStyle = "lubbock-live",
  importedId: string | null = null,
): OverlayState {
  try {
    if (template === "lowes" && lwStyle === "lubbock-live") {
      const lowesRaw = localStorage.getItem("receipt-maker:lowes-v6-lubbock-live");
      if (shouldApplyShippedLubbockBake(lowesRaw)) {
        const baked = bakedOverlayDefaults();
        if (baked) {
          return parseOverlayPartial(template, baked as Partial<OverlayState>);
        }
      }
    }
    let key = overlayStorageKey(template, hdStyle, lwStyle, importedId);
    let raw = localStorage.getItem(key);
    if (!raw && template === "lowes" && lwStyle === "lubbock-live") {
      raw =
        localStorage.getItem(LW_OVERLAY_LUBBOCK_V3_KEY) ??
        localStorage.getItem(LW_OVERLAY_LEGACY_KEY);
    }
    if (!raw) {
      if (template === "lowes" && lwStyle === "lubbock-live") {
        const baked = bakedOverlayDefaults();
        if (baked) {
          return parseOverlayPartial(template, baked);
        }
      }
      return defaultOverlay(template);
    }
    const parsed = JSON.parse(raw) as Partial<OverlayState>;
    return parseOverlayPartial(template, parsed);
  } catch {
    return {
      on: false,
      opacity: 0.51,
      x: 0,
      y: 0,
      scale: 100,
      rotate: 0,
      dragScan: false,
      ...overlayModeDefaults(),
    };
  }
}

export function App() {
  const [template, setTemplate] = useState<TemplateId>(() => loadTemplate());
  const [data, setData] = useState<ReceiptData>(() => loadReceipt());
  const [chicken, setChicken] = useState<ChickenExpressData>(() =>
    loadChickenExpress(),
  );
  const [lowes, setLowes] = useState<LowesData>(() => loadLowes());
  const [homeDepot, setHomeDepot] = useState<HomeDepotData>(() => loadHomeDepot());
  const [importedCatalog, setImportedCatalog] = useState<ImportedListEntry[]>(
    [],
  );
  const [activeImportedId, setActiveImportedId] = useState<string | null>(() =>
    loadActiveImportedId(),
  );
  const [importedSession, setImportedSession] =
    useState<ImportedSession | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lineTuneSelection, setLineTuneSelection] = useState<
    Array<{ lineId: string; part: LinePartId }>
  >([]);
  const lineTuneSelectionRef = useRef(lineTuneSelection);
  lineTuneSelectionRef.current = lineTuneSelection;
  type LinePartDragMode =
    | "move"
    | "scale"
    | "scaleX"
    | "scaleY"
    | "scaleXY";

  const lineDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origins: Record<string, ReturnType<typeof getLinePartAdjust>>;
    chPx: number;
    mode: LinePartDragMode;
  } | null>(null);
  const linePartDragByRef = useRef<
    (dxPx: number, dyPx: number) => void
  >(() => {});
  const [printBusy, setPrintBusy] = useState(false);
  const [printerConnected, setPrinterConnected] = useState(false);
  const [printerStatus, setPrinterStatus] = useState("Looking for iPRT…");
  const [lowesSaveStatus, setLowesSaveStatus] = useState<string | null>(null);
  const lowesSaveStatusTimerRef = useRef<number | null>(null);
  const [overlay, setOverlay] = useState<OverlayState>(() => {
    const initialTemplate = loadTemplate();
    if (initialTemplate === "home-depot") {
      return loadOverlay(initialTemplate, loadHomeDepot().receiptStyle);
    }
    if (initialTemplate === "lowes") {
      return loadOverlay(initialTemplate, "retail", loadLowes().receiptStyle);
    }
    return loadOverlay(initialTemplate);
  });
  const paperRef = useRef<HTMLDivElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const allowSaveRef = useRef(false);
  const chickenSaveRef = useRef(false);
  const homeDepotSaveRef = useRef(false);
  const overlayImgRef = useRef<HTMLImageElement>(null);
  const overlayDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;
  const printBusyRef = useRef(false);
  const statusInFlightRef = useRef(false);
  const ignoreStatusUntilRef = useRef(0);
  printBusyRef.current = printBusy;
  const selectedRef = useRef(selectedIds);
  const dataRef = useRef(data);
  const chickenRef = useRef(chicken);
  const lowesRef = useRef(lowes);
  const homeDepotRef = useRef(homeDepot);
  const importedSessionRef = useRef(importedSession);
  const activeImportedIdRef = useRef(activeImportedId);
  const templateRef = useRef(template);
  const moveOriginsRef = useRef<Record<string, LayoutPose>>({});
  selectedRef.current = selectedIds;
  dataRef.current = data;
  chickenRef.current = chicken;
  lowesRef.current = lowes;
  homeDepotRef.current = homeDepot;
  importedSessionRef.current = importedSession;
  activeImportedIdRef.current = activeImportedId;
  templateRef.current = template;

  function patchActiveLayout(updater: (layout: LayoutMap) => LayoutMap) {
    if (templateRef.current === "imported") {
      setImportedSession((current) => {
        if (!current) return current;
        const layout = updater(current.layout);
        saveImportedLayout(current.templateId, layout);
        return { ...current, layout };
      });
      return;
    }
    if (templateRef.current === "chicken-express") {
      setChicken((current) => ({ ...current, layout: updater(current.layout) }));
    } else if (templateRef.current === "lowes") {
      setLowes((current) => ({ ...current, layout: updater(current.layout) }));
    } else if (templateRef.current === "home-depot") {
      setHomeDepot((current) => ({ ...current, layout: updater(current.layout) }));
    } else {
      setData((current) => ({ ...current, layout: updater(current.layout) }));
    }
  }

  function lubbockLockedBlock(id: string): boolean {
    return (
      templateRef.current === "lowes" &&
      lowesRef.current.receiptStyle === "lubbock-live" &&
      lubbockBlockIsLocked(id)
    );
  }

  function scrollPreviewToTarget(selector: string) {
    const paper = paperRef.current;
    if (!paper) return;
    const target = paper.querySelector(selector) as HTMLElement | null;
    if (!target) return;
    const scrollEl = previewScrollRef.current;
    if (!scrollEl) {
      target.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    const pad = 24;
    const scrollRect = scrollEl.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const stickyTop = 8;
    const visibleTop = scrollRect.top + pad + stickyTop;
    const visibleBottom = scrollRect.bottom - pad;
    if (targetRect.top < visibleTop || targetRect.bottom > visibleBottom) {
      target.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function updatePose(id: string, pose: LayoutPose) {
    if (lubbockLockedBlock(id)) return;
    patchActiveLayout((layout) => setPose(layout, id, pose));
  }

  function selectBlock(id: string, additive: boolean) {
    clearLineTuneSelection();
    const prev = selectedRef.current;
    let next: string[];
    if (additive) {
      next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
    } else if (prev.includes(id)) {
      next = prev;
    } else {
      next = [id];
    }
    selectedRef.current = next;
    setSelectedIds(next);
  }

  function clearSelection() {
    selectedRef.current = [];
    setSelectedIds([]);
  }

  function clearLineTuneSelection() {
    setLineTuneSelection([]);
  }

  function saveLowesProgress() {
    const style = lowesRef.current.receiptStyle;
    saveLowes(lowesRef.current);
    localStorage.setItem(
      overlayStorageKey("lowes", "retail", style),
      JSON.stringify(overlayRef.current),
    );
    localStorage.setItem(TEMPLATE_KEY, "lowes");
    const stamp = new Date().toLocaleString(undefined, {
      dateStyle: "short",
      timeStyle: "medium",
    });
    setLowesSaveStatus(
      `Saved layout, line tune, and overlay in this browser (${stamp}).`,
    );
    if (lowesSaveStatusTimerRef.current !== null) {
      window.clearTimeout(lowesSaveStatusTimerRef.current);
    }
    lowesSaveStatusTimerRef.current = window.setTimeout(
      () => setLowesSaveStatus(null),
      12_000,
    );
  }

  useEffect(() => {
    return () => {
      if (lowesSaveStatusTimerRef.current !== null) {
        window.clearTimeout(lowesSaveStatusTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (template !== "lowes") return;
      if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== "s") return;
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) {
        return;
      }
      ev.preventDefault();
      saveLowesProgress();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [template]);

  async function refreshImportedCatalog() {
    const list = await fetchImportedList();
    setImportedCatalog(list);
  }

  async function openImportedTemplate(templateId: string) {
    const session = await fetchImportedSession(templateId);
    if (!session) return;
    const merged = mergeSessionFromStorage(session);
    setImportedSession(merged);
    setActiveImportedId(templateId);
    saveActiveImportedId(templateId);
    setSelectedIds([]);
    setTemplate("imported");
    localStorage.setItem(TEMPLATE_KEY, "imported");
    const overlayKey = overlayStorageKey(
      "imported",
      "retail",
      "lubbock-live",
      templateId,
    );
    const raw = localStorage.getItem(overlayKey);
    if (raw) {
      setOverlay(
        parseOverlayPartial(
          "imported",
          JSON.parse(raw) as Partial<OverlayState>,
        ),
      );
    } else {
      setOverlay(
        parseOverlayPartial("imported", {
          on: true,
          opacity: merged.overlayDefaults.opacity,
          x: merged.overlayDefaults.x,
          y: merged.overlayDefaults.y,
          scale: merged.overlayDefaults.scale,
          rotate: merged.overlayDefaults.rotate,
        }),
      );
    }
  }

  useEffect(() => {
    void refreshImportedCatalog();
    const params = new URLSearchParams(window.location.search);
    const importId = params.get("import");
    if (importId) void openImportedTemplate(importId);
  }, []);

  useEffect(() => {
    if (template !== "imported" || !activeImportedId || importedSession) return;
    void openImportedTemplate(activeImportedId);
  }, [template, activeImportedId, importedSession]);

  function nextLinePartSelection(
    prev: Array<{ lineId: string; part: LinePartId }>,
    lineId: string,
    part: LinePartId,
    additive: boolean,
  ): Array<{ lineId: string; part: LinePartId }> {
    const hit = prev.findIndex((p) => p.lineId === lineId && p.part === part);
    if (additive) {
      if (hit >= 0) return prev.filter((_, i) => i !== hit);
      return [...prev, { lineId, part }];
    }
    if (hit >= 0) return prev;
    return [{ lineId, part }];
  }

  function selectLinePart(
    lineId: string,
    part: LinePartId,
    additive: boolean,
  ): Array<{ lineId: string; part: LinePartId }> | undefined {
    if (isLubbockLineAdjustLocked(lineId)) return undefined;
    clearSelection();
    const next = nextLinePartSelection(
      lineTuneSelectionRef.current,
      lineId,
      part,
      additive,
    );
    lineTuneSelectionRef.current = next;
    setLineTuneSelection(next);
    return next;
  }

  function measureLineChPx(): number {
    const paper = paperRef.current;
    if (!paper) return 8;
    const receipt =
      paper.querySelector<HTMLElement>(".receipt.lw-receipt") ?? paper;
    const cs = getComputedStyle(receipt);
    const probe = document.createElement("span");
    probe.textContent = "0";
    probe.style.cssText =
      "position:absolute;visibility:hidden;white-space:pre;";
    probe.style.font = cs.font;
    probe.style.letterSpacing = cs.letterSpacing;
    paper.appendChild(probe);
    const w = probe.getBoundingClientRect().width;
    paper.removeChild(probe);
    return w > 0 ? w : 8;
  }

  function linePartDragModeFromEvent(e: {
    shiftKey: boolean;
    altKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
  }): LinePartDragMode {
    if (e.shiftKey && e.altKey) return "scaleXY";
    if (e.shiftKey && (e.ctrlKey || e.metaKey)) return "scale";
    if (e.shiftKey) return "scaleX";
    if (e.altKey) return "scaleY";
    return "move";
  }

  function clampLineScale(v: number): number {
    return Math.min(2.5, Math.max(0.4, Math.round(v * 100) / 100));
  }

  const LINE_DRAG_VISUAL: Record<LinePartDragMode, string | null> = {
    move: null,
    scaleX: "drag-scale-x",
    scaleY: "drag-scale-y",
    scale: "drag-scale-uniform",
    scaleXY: "drag-scale-xy",
  };

  function setLineDragVisual(mode: LinePartDragMode | null) {
    const paper = paperRef.current;
    if (!paper) return;
    const receipt = paper.querySelector<HTMLElement>(".receipt.lw-receipt");
    if (!receipt) return;
    receipt.classList.remove(
      "drag-scale-x",
      "drag-scale-y",
      "drag-scale-uniform",
      "drag-scale-xy",
    );
    if (mode) {
      const cls = LINE_DRAG_VISUAL[mode];
      if (cls) receipt.classList.add(cls);
    }
  }

  function beginLinePartDrag(
    picks: Array<{ lineId: string; part: LinePartId }>,
    pointerId: number,
    clientX: number,
    clientY: number,
    mode: LinePartDragMode,
  ) {
    if (picks.length === 0) return;
    const map = lowesRef.current.lineAdjust ?? defaultLowesLineAdjust("lubbock-live");
    const origins: Record<string, ReturnType<typeof getLinePartAdjust>> = {};
    for (const pick of picks) {
      origins[linePickKey(pick.lineId, pick.part)] = getLinePartAdjust(
        map,
        pick.lineId,
        pick.part,
      );
    }
    lineDragRef.current = {
      pointerId,
      startX: clientX,
      startY: clientY,
      origins,
      chPx: measureLineChPx(),
      mode,
    };
  }

  function linePartDragBy(dxPx: number, dyPx: number) {
    const drag = lineDragRef.current;
    if (!drag) return;
    const dxCh = dxPx / drag.chPx;
    const scaleUniformDelta = -dyPx / 320;
    const scaleXDelta = dxPx / 320;
    const scaleYDelta = -dyPx / 320;
    setLowes((current) => {
      let map = current.lineAdjust ?? defaultLowesLineAdjust("lubbock-live");
      for (const [key, origin] of Object.entries(drag.origins)) {
        const sep = key.indexOf("::");
        const lineId = key.slice(0, sep);
        const part = key.slice(sep + 2) as LinePartId;
        if (isLubbockLineAdjustLocked(lineId)) continue;
        let next = { ...origin };
        switch (drag.mode) {
          case "scaleX":
            next.scaleX = clampLineScale(origin.scaleX + scaleXDelta);
            break;
          case "scaleY":
            next.scaleY = clampLineScale(origin.scaleY + scaleYDelta);
            break;
          case "scale":
            next.scale = clampLineScale(origin.scale + scaleUniformDelta);
            break;
          case "scaleXY":
            next.scaleX = clampLineScale(origin.scaleX + scaleXDelta);
            next.scaleY = clampLineScale(origin.scaleY + scaleYDelta);
            break;
          default:
            next.x = Math.round((origin.x + dxCh) * 1000) / 1000;
            next.y = Math.round(origin.y + dyPx);
            break;
        }
        map = setLinePartAdjust(map, lineId, part, next);
      }
      return { ...current, lineAdjust: map };
    });
  }
  linePartDragByRef.current = linePartDragBy;

  function onLinePartPointerDown(
    e: ReactPointerEvent,
    lineId: string,
    part: LinePartId,
  ) {
    if (isLubbockLineAdjustLocked(lineId)) return;
    e.preventDefault();
    e.stopPropagation();
    const additive = e.ctrlKey || e.metaKey;
    const picks = selectLinePart(lineId, part, additive);
    if (!picks || additive) return;
    const dragMode = linePartDragModeFromEvent(e);
    beginLinePartDrag(picks, e.pointerId, e.clientX, e.clientY, dragMode);
    setLineDragVisual(dragMode);
    const pid = e.pointerId;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      ev.preventDefault();
      const drag = lineDragRef.current;
      if (!drag || drag.pointerId !== pid) return;
      linePartDragByRef.current(
        ev.clientX - drag.startX,
        ev.clientY - drag.startY,
      );
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onUp, true);
      lineDragRef.current = null;
      setLineDragVisual(null);
    };
    document.addEventListener("pointermove", onMove, { capture: true });
    document.addEventListener("pointerup", onUp, { capture: true });
    document.addEventListener("pointercancel", onUp, { capture: true });
  }

  function moveStart(id: string) {
    const ids = selectedRef.current.includes(id) ? selectedRef.current : [id];
    const layout =
      templateRef.current === "imported"
        ? (importedSessionRef.current?.layout ?? {})
        : templateRef.current === "chicken-express"
          ? chickenRef.current.layout
          : templateRef.current === "lowes"
            ? lowesRef.current.layout
            : templateRef.current === "home-depot"
              ? homeDepotRef.current.layout
              : dataRef.current.layout;
    moveOriginsRef.current = Object.fromEntries(
      ids.map((itemId) => [itemId, getPose(layout, itemId)]),
    );
  }

  function moveBy(dx: number, dy: number) {
    const origins = moveOriginsRef.current;
    patchActiveLayout((layout) => {
      let next = layout;
      for (const [id, origin] of Object.entries(origins)) {
        if (lubbockLockedBlock(id)) continue;
        next = setPose(
          next,
          id,
          roundPose({ ...origin, x: origin.x + dx, y: origin.y + dy }),
        );
      }
      return next;
    });
  }

  function nudgeSelected(dx: number, dy: number) {
    const ids = selectedRef.current;
    if (ids.length === 0) return;
    patchActiveLayout((layout) => {
      let next = layout;
      for (const id of ids) {
        if (lubbockLockedBlock(id)) continue;
        next = setPose(next, id, nudgePose(getPose(next, id), dx, dy));
      }
      return next;
    });
  }

  type AlignEdge = "left" | "center" | "right" | "top" | "middle" | "bottom";

  function alignSelected(edge: AlignEdge) {
    const paper = paperRef.current;
    const ids = selectedRef.current;
    if (!paper || ids.length === 0) return;

    const paperRect = paper.getBoundingClientRect();
    const boxes = ids
      .map((id) => {
        const node = paper.querySelector(
          `[data-layout-id="${CSS.escape(id)}"]`,
        ) as HTMLElement | null;
        if (!node) return null;
        const rect = node.getBoundingClientRect();
        return {
          id,
          left: rect.left - paperRect.left,
          right: rect.right - paperRect.left,
          top: rect.top - paperRect.top,
          bottom: rect.bottom - paperRect.top,
          width: rect.width,
          height: rect.height,
        };
      })
      .filter((box): box is NonNullable<typeof box> => box !== null)
      .filter((box) => !lubbockLockedBlock(box.id));

    if (boxes.length === 0) return;

    let target: number;
    if (boxes.length === 1) {
      const box = boxes[0];
      const padX = 8;
      const padY = 8;
      switch (edge) {
        case "left":
          target = padX;
          break;
        case "center":
          target = (paperRect.width - box.width) / 2;
          break;
        case "right":
          target = paperRect.width - box.width - padX;
          break;
        case "top":
          target = padY;
          break;
        case "middle":
          target = (paperRect.height - box.height) / 2;
          break;
        case "bottom":
          target = paperRect.height - box.height - padY;
          break;
      }
    } else {
      switch (edge) {
        case "left":
          target = Math.min(...boxes.map((b) => b.left));
          break;
        case "center":
          target =
            (Math.min(...boxes.map((b) => b.left)) +
              Math.max(...boxes.map((b) => b.right))) /
            2;
          break;
        case "right":
          target = Math.max(...boxes.map((b) => b.right));
          break;
        case "top":
          target = Math.min(...boxes.map((b) => b.top));
          break;
        case "middle":
          target =
            (Math.min(...boxes.map((b) => b.top)) +
              Math.max(...boxes.map((b) => b.bottom))) /
            2;
          break;
        case "bottom":
          target = Math.max(...boxes.map((b) => b.bottom));
          break;
      }
    }

    patchActiveLayout((layout) => {
      let next = layout;
      for (const box of boxes) {
        const pose = getPose(next, box.id);
        let dx = 0;
        let dy = 0;
        if (boxes.length === 1) {
          if (edge === "left" || edge === "center" || edge === "right") {
            dx = target - box.left;
          } else {
            dy = target - box.top;
          }
        } else if (edge === "left") {
          dx = target - box.left;
        } else if (edge === "center") {
          dx = target - (box.left + box.width / 2);
        } else if (edge === "right") {
          dx = target - box.right;
        } else if (edge === "top") {
          dy = target - box.top;
        } else if (edge === "middle") {
          dy = target - (box.top + box.height / 2);
        } else {
          dy = target - box.bottom;
        }
        if (dx !== 0 || dy !== 0) {
          next = setPose(next, box.id, nudgePose(pose, dx, dy));
        }
      }
      return next;
    });
  }

  useEffect(() => {
    const pick = lineTuneSelection[lineTuneSelection.length - 1];
    if (!pick || template !== "lowes" || lowes.receiptStyle !== "lubbock-live") {
      return;
    }
    const partSel = `[data-lw-line="${CSS.escape(pick.lineId)}"][data-lw-part="${CSS.escape(pick.part)}"]`;
    scrollPreviewToTarget(partSel);
  }, [lineTuneSelection, template, lowes.receiptStyle]);

  useEffect(() => {
    const id = selectedIds[selectedIds.length - 1];
    if (!id) return;
    scrollPreviewToTarget(`[data-layout-id="${CSS.escape(id)}"]`);
  }, [selectedIds]);

  useEffect(() => {
    // Skip the initial mount save; persist only real edits after hydration.
    if (!allowSaveRef.current) {
      allowSaveRef.current = true;
      return;
    }
    saveReceipt(data);
  }, [data]);

  useEffect(() => {
    if (!chickenSaveRef.current) {
      chickenSaveRef.current = true;
      return;
    }
    saveChickenExpress(chicken);
  }, [chicken]);

  useEffect(() => {
    saveLowes(lowes);
  }, [lowes]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (
      window as unknown as { __exportLowesForBake?: () => string }
    ).__exportLowesForBake = () => JSON.stringify(lowes);
  }, [lowes]);

  useEffect(() => {
    if (!homeDepotSaveRef.current) {
      homeDepotSaveRef.current = true;
      return;
    }
    saveHomeDepot(homeDepot);
  }, [homeDepot]);

  useEffect(() => {
    localStorage.setItem(TEMPLATE_KEY, template);
  }, [template]);

  const hdStyleRef = useRef<HomeDepotReceiptStyle>(homeDepot.receiptStyle);
  const lwStyleRef = useRef<LowesReceiptStyle>(lowes.receiptStyle);

  useEffect(() => {
    localStorage.setItem(
      overlayStorageKey(
        template,
        template === "home-depot" ? homeDepot.receiptStyle : "retail",
        template === "lowes" ? lowes.receiptStyle : "lubbock-live",
      ),
      JSON.stringify(overlay),
    );
  }, [overlay, template, homeDepot.receiptStyle, lowes.receiptStyle]);

  useEffect(() => {
    if (template !== "home-depot") return;
    const prev = hdStyleRef.current;
    if (prev === homeDepot.receiptStyle) return;
    localStorage.setItem(
      overlayStorageKey("home-depot", prev, "lubbock-live"),
      JSON.stringify(overlayRef.current),
    );
    setOverlay(loadOverlay("home-depot", homeDepot.receiptStyle));
    hdStyleRef.current = homeDepot.receiptStyle;
  }, [homeDepot.receiptStyle, template]);

  useEffect(() => {
    if (template !== "lowes") return;
    const prev = lwStyleRef.current;
    if (prev === lowes.receiptStyle) return;
    localStorage.setItem(
      overlayStorageKey("lowes", "retail", prev),
      JSON.stringify(overlayRef.current),
    );
    setOverlay(loadOverlay("lowes", "retail", lowes.receiptStyle));
    lwStyleRef.current = lowes.receiptStyle;
  }, [lowes.receiptStyle, template]);

  useEffect(() => {
    const node = overlayImgRef.current;
    if (!node || !overlay.on) return;
    const onWheel = (event: globalThis.WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const step = event.deltaY > 0 ? -4 : 4;
      setOverlay((current) => ({
        ...current,
        scale: clamp(current.scale + step, 40, 220),
      }));
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [overlay.on]);

  function patchOverlay(patch: Partial<OverlayState>) {
    setOverlay((current) => ({ ...current, ...patch }));
  }

  function onOverlayPointerDown(event: ReactPointerEvent<HTMLImageElement>) {
    if (!overlayRef.current.dragScan) return;
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const current = overlayRef.current;
    overlayDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: current.x,
      originY: current.y,
    };
  }

  function onOverlayPointerMove(event: ReactPointerEvent<HTMLImageElement>) {
    const drag = overlayDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    patchOverlay({
      x: Math.round(drag.originX + (event.clientX - drag.startX)),
      y: Math.round(drag.originY + (event.clientY - drag.startY)),
    });
  }

  function onOverlayPointerUp(event: ReactPointerEvent<HTMLImageElement>) {
    if (overlayDragRef.current?.pointerId === event.pointerId) {
      overlayDragRef.current = null;
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function refreshPrinter() {
      if (
        printBusyRef.current ||
        statusInFlightRef.current ||
        Date.now() < ignoreStatusUntilRef.current
      ) {
        return;
      }
      statusInFlightRef.current = true;
      try {
        const status = await fetchPrinterStatus();
        if (cancelled || printBusyRef.current) return;
        setPrinterConnected(status.connected);
        setPrinterStatus(status.message);
      } catch {
        if (cancelled || printBusyRef.current) return;
        setPrinterConnected(false);
        setPrinterStatus("Print server unavailable. Close Receipt Maker and open it again.");
      } finally {
        statusInFlightRef.current = false;
      }
    }

    void refreshPrinter();
    const timer = window.setInterval(() => {
      void refreshPrinter();
    }, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const ids = selectedRef.current;
      if (ids.length === 0) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      const step = event.shiftKey ? 10 : 1;
      if (event.key === "ArrowUp") {
        event.preventDefault();
        nudgeSelected(0, -step);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        nudgeSelected(0, step);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        nudgeSelected(-step, 0);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        nudgeSelected(step, 0);
      } else if (event.key === "Escape") {
        clearSelection();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function capturePreviewPng(): Promise<string> {
    const node = paperRef.current;
    if (!node) throw new Error("Preview not ready");
    node.classList.add("is-exporting");
    // Let selection chrome hide before capture
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    try {
      // html-to-image often falls back to system mono unless fonts are embedded
      await document.fonts.ready;
      const px = Math.max(
        11,
        Math.min(
          14,
          (templateRef.current === "chicken-express"
            ? chickenRef.current.fontSize
            : templateRef.current === "lowes"
              ? lowesRef.current.scanLayout !== false
                ? lowesScanTokens(lowesRef.current.receiptStyle).fontSize
                : lowesRef.current.fontSize
              : templateRef.current === "home-depot"
                ? homeDepotRef.current.scanLayout !== false
                  ? homeDepotScanTokens(homeDepotRef.current.receiptStyle)
                      .fontSize
                  : homeDepotRef.current.fontSize
                : dataRef.current.fontSize) || 12,
        ),
      );
      try {
        const fontLoads = [
          document.fonts.load(`400 ${px}px "Receipt Mono"`),
          document.fonts.load(`500 ${px}px "Receipt Mono"`),
        ];
        if (templateRef.current === "lowes" && lowesRef.current.receiptStyle === "lubbock-live") {
          fontLoads.push(
            document.fonts.load(`700 ${px}px "Receipt Mono"`),
          );
        }
        await Promise.all(fontLoads);
      } catch {
        // Broken @font-face must not abort print (surfaces as NetworkError)
      }
      let fontEmbedCSS: string | undefined;
      try {
        fontEmbedCSS = await getFontEmbedCSS(node);
      } catch {
        fontEmbedCSS = undefined;
      }
      return await toPng(node, {
        // ~576 dots wide on 80mm after server resize
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: "#fffdf6",
        fontEmbedCSS,
      });
    } finally {
      node.classList.remove("is-exporting");
    }
  }

  async function sendToPrinter() {
    if (printBusy) return;
    setPrintBusy(true);
    setPrinterStatus("Capturing preview…");
    clearSelection();
    try {
      const image = await capturePreviewPng();
      setPrinterStatus("Sending to iPRT…");
      const result = await printReceiptImage(image);
      setPrinterConnected(result.connected);
      setPrinterStatus(result.message);
      ignoreStatusUntilRef.current = Date.now() + 8000;
    } catch (error) {
      setPrinterConnected(false);
      setPrinterStatus(
        error instanceof Error ? error.message : "Print failed",
      );
    } finally {
      setPrintBusy(false);
    }
  }

  async function downloadPng() {
    try {
      const url = await capturePreviewPng();
      const link = document.createElement("a");
      link.download =
        template === "chicken-express"
          ? `chicken-express-${chicken.orderNumber || "preview"}.png`
          : template === "lowes"
            ? `lowes-${lowes.invoiceNumber || "preview"}.png`
            : template === "home-depot"
              ? `home-depot-${homeDepot.transactionNumber || "preview"}.png`
              : template === "imported"
                ? `imported-${importedSession?.templateId ?? "preview"}.png`
                : `receipt-${data.transactionNumber || "preview"}.png`;
      link.href = url;
      link.click();
    } catch (error) {
      console.error(error);
      window.print();
    }
  }

  function switchTemplate(next: TemplateId) {
    if (next === template) return;
    localStorage.setItem(
      overlayStorageKey(
        template,
        template === "home-depot" ? homeDepotRef.current.receiptStyle : "retail",
        template === "lowes" ? lowesRef.current.receiptStyle : "lubbock-live",
        template === "imported" ? activeImportedIdRef.current : null,
      ),
      JSON.stringify(overlay),
    );
    localStorage.setItem(TEMPLATE_KEY, next);
    setTemplate(next);
    setSelectedIds([]);
    const nextImportedId =
      next === "imported" ? activeImportedIdRef.current : null;
    setOverlay(
      loadOverlay(
        next,
        next === "home-depot" ? homeDepotRef.current.receiptStyle : "retail",
        next === "lowes" ? lowesRef.current.receiptStyle : "lubbock-live",
        nextImportedId,
      ),
    );
    if (next === "imported") {
      void refreshImportedCatalog();
    }
  }

  const activeLayout =
    template === "imported"
      ? (importedSession?.layout ?? {})
      : template === "chicken-express"
        ? chicken.layout
        : template === "lowes"
          ? lowes.layout
          : template === "home-depot"
            ? homeDepot.layout
            : data.layout;
  const selectedItemName = (() => {
    const id = selectedIds[selectedIds.length - 1];
    if (!id?.startsWith("item:")) return undefined;
    if (template === "chicken-express") {
      return chicken.items.find((item) => itemLayoutId(item.id) === id)?.name;
    }
    if (template === "lowes") {
      return lowes.items.find((item) => itemLayoutId(item.id) === id)
        ?.description;
    }
    if (template === "home-depot") {
      return homeDepot.items.find((item) => itemLayoutId(item.id) === id)
        ?.shortLabel;
    }
    return data.items.find((item) => itemLayoutId(item.id) === id)?.name;
  })();

  return (
    <div className="app">
      <nav className="app-tabs" aria-label="Receipt templates">
        <button
          type="button"
          className={`app-tab${template === "walmart" ? " active" : ""}`}
          onClick={() => switchTemplate("walmart")}
        >
          Walmart
        </button>
        <button
          type="button"
          className={`app-tab${template === "chicken-express" ? " active" : ""}`}
          onClick={() => switchTemplate("chicken-express")}
        >
          Chicken Express
        </button>
        <button
          type="button"
          className={`app-tab${template === "lowes" ? " active" : ""}`}
          onClick={() => switchTemplate("lowes")}
        >
          Lowe's
        </button>
        <button
          type="button"
          className={`app-tab${template === "home-depot" ? " active" : ""}`}
          onClick={() => switchTemplate("home-depot")}
        >
          Home Depot
        </button>
        <button
          type="button"
          className={`app-tab${template === "imported" ? " active" : ""}`}
          onClick={() => switchTemplate("imported")}
        >
          Imported
        </button>
      </nav>
      {template === "walmart" ? (
        <Editor
          data={data}
          onChange={setData}
          onPrint={() => {
            void sendToPrinter();
          }}
          onDownload={() => {
            void downloadPng();
          }}
          onReset={() => {
            setSelectedIds([]);
            setData(() => ({
              ...sampleReceipt(),
              layout: { ...DEFAULT_LAYOUT },
            }));
          }}
          onRandomize={() => setData(randomizeIds(data))}
          printBusy={printBusy}
          printerConnected={printerConnected}
          printerStatus={printerStatus}
        />
      ) : template === "chicken-express" ? (
        <ChickenExpressEditor
          data={chicken}
          onChange={setChicken}
          onPrint={() => {
            void sendToPrinter();
          }}
          onDownload={() => {
            void downloadPng();
          }}
          onReset={() => {
            setSelectedIds([]);
            setChicken(() => ({
              ...sampleChickenExpress(),
              layout: { ...DEFAULT_LAYOUT },
            }));
          }}
          onRandomize={() => setChicken(randomizeChickenExpress(chicken))}
          printBusy={printBusy}
          printerConnected={printerConnected}
          printerStatus={printerStatus}
        />
      ) : template === "lowes" ? (
        <LowesEditor
          data={lowes}
          onChange={setLowes}
          onSave={saveLowesProgress}
          saveStatus={lowesSaveStatus}
          onStyleChange={(style) => {
            setSelectedIds([]);
            setLowes(switchLowesStyle(lowes, style));
          }}
          onResetLayout={() => {
            setSelectedIds([]);
            setLowes(clearLowesLayout(lowes));
          }}
          onPrint={() => {
            void sendToPrinter();
          }}
          onDownload={() => {
            void downloadPng();
          }}
          onReset={() => {
            setSelectedIds([]);
            setLowes(() => ({
              ...lowesSampleForStyle(lowes.receiptStyle),
              layout: { ...DEFAULT_LAYOUT },
            }));
          }}
          onRandomize={() => setLowes(randomizeLowes(lowes))}
          printBusy={printBusy}
          printerConnected={printerConnected}
          printerStatus={printerStatus}
        />
      ) : template === "imported" ? (
        importedSession ? (
          <SpecReceiptEditor
            session={importedSession}
            catalog={importedCatalog}
            activeId={activeImportedId}
            onPickTemplate={(id) => void openImportedTemplate(id)}
            onChange={(next) => {
              setImportedSession(next);
              saveImportedEdits(next.templateId, next.initialData);
            }}
            onRefreshList={() => void refreshImportedCatalog()}
            onPrint={() => {
              void sendToPrinter();
            }}
            onDownload={() => {
              void downloadPng();
            }}
            printBusy={printBusy}
            printerConnected={printerConnected}
            printerStatus={printerStatus}
          />
        ) : (
          <aside className="editor">
            <header className="editor-header">
              <h1>Imported receipt</h1>
              <p className="hint">
                No template loaded. Clone a receipt on Layout Cloner and click Open
                in Receipt Maker, or pick one below.
              </p>
            </header>
            <button
              type="button"
              className="btn ghost"
              onClick={() => void refreshImportedCatalog()}
            >
              Refresh from inbox
            </button>
            <ul className="imported-catalog">
              {importedCatalog.map((t) => (
                <li key={t.templateId}>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => void openImportedTemplate(t.templateId)}
                  >
                    {t.displayName}
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )
      ) : (
        <HomeDepotEditor
          data={homeDepot}
          onChange={setHomeDepot}
          onStyleChange={(style) => {
            setSelectedIds([]);
            setHomeDepot(switchHomeDepotStyle(homeDepot, style));
          }}
          onResetLayout={() => {
            setSelectedIds([]);
            setHomeDepot(clearHomeDepotLayout(homeDepot));
          }}
          onPrint={() => {
            void sendToPrinter();
          }}
          onDownload={() => {
            void downloadPng();
          }}
          onReset={() => {
            setSelectedIds([]);
            setHomeDepot((current) => ({
              ...homeDepotSampleForStyle(current.receiptStyle),
              layout: { ...DEFAULT_LAYOUT },
            }));
          }}
          onRandomize={() => setHomeDepot(randomizeHomeDepot(homeDepot))}
          printBusy={printBusy}
          printerConnected={printerConnected}
          printerStatus={printerStatus}
        />
      )}
      <aside className="preview-pane">
        <div className="preview-toolbar">
          <span>Live preview</span>
          <label className="overlay-controls">
            <input
              type="checkbox"
              checked={overlay.on}
              onChange={(e) => patchOverlay({ on: e.target.checked })}
            />
            Scan overlay
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(overlay.opacity * 100)}
              disabled={!overlay.on}
              onChange={(e) =>
                patchOverlay({ opacity: Number(e.target.value) / 100 })
              }
              aria-label="Overlay transparency"
            />
            <span className="hint">{Math.round(overlay.opacity * 100)}%</span>
          </label>
        </div>
        {overlay.on ? (
          <div className="overlay-tools">
            <label>
              Opacity
              <input
                type="range"
                min={5}
                max={100}
                value={Math.round(overlay.opacity * 100)}
                onChange={(e) =>
                  patchOverlay({ opacity: Number(e.target.value) / 100 })
                }
              />
              <span className="hint">{Math.round(overlay.opacity * 100)}%</span>
            </label>
            <label>
              Scale
              <input
                type="range"
                min={40}
                max={220}
                value={overlay.scale}
                onChange={(e) =>
                  patchOverlay({ scale: Number(e.target.value) })
                }
              />
              <span className="hint">{overlay.scale}%</span>
            </label>
            <label>
              Rotate
              <input
                type="range"
                min={-15}
                max={15}
                step={0.5}
                value={overlay.rotate}
                onChange={(e) =>
                  patchOverlay({ rotate: Number(e.target.value) })
                }
              />
              <span className="hint">{overlay.rotate}°</span>
            </label>
            <label>
              X
              <input
                type="number"
                value={overlay.x}
                onChange={(e) =>
                  patchOverlay({ x: Number(e.target.value) || 0 })
                }
              />
            </label>
            <label>
              Y
              <input
                type="number"
                value={overlay.y}
                onChange={(e) =>
                  patchOverlay({ y: Number(e.target.value) || 0 })
                }
              />
            </label>
            <button
              type="button"
              className="btn"
              onClick={() =>
                patchOverlay({
                  x: 0,
                  y: 0,
                  scale: 100,
                  rotate: 0,
                  opacity: 0.45,
                })
              }
            >
              Reset overlay
            </button>
            <label>
              Blend
              <select
                value={overlay.blendMode}
                onChange={(e) => {
                  const blendMode = e.target.value as OverlayBlendMode;
                  patchOverlay({
                    blendMode,
                    opacity:
                      blendMode === "difference" || blendMode === "anaglyph"
                        ? 1
                        : overlay.opacity,
                  });
                }}
              >
                <option value="multiply">Multiply (onion)</option>
                <option value="normal">Normal</option>
                <option value="difference">Difference</option>
                <option value="anaglyph">Red / cyan</option>
              </select>
            </label>
            <label>
              Wipe
              <input
                type="range"
                min={0}
                max={100}
                value={overlay.wipe}
                onChange={(e) =>
                  patchOverlay({ wipe: Number(e.target.value) })
                }
              />
              <span className="hint">{overlay.wipe}%</span>
            </label>
            <label className="overlay-drag-toggle">
              <input
                type="checkbox"
                checked={overlay.grid}
                onChange={(e) => patchOverlay({ grid: e.target.checked })}
              />
              Grid
            </label>
            <label className="overlay-drag-toggle">
              <input
                type="checkbox"
                checked={overlay.dragScan}
                onChange={(e) => patchOverlay({ dragScan: e.target.checked })}
              />
              Drag scan
            </label>
            <span className="hint">
              Difference / anaglyph: black = aligned; red=cyan shows drift direction.
              {overlay.dragScan
                ? " Scan captures clicks — turn off to move receipt blocks."
                : " Enable Drag scan to nudge the overlay."}
            </span>
          </div>
        ) : null}
        <div className="preview-scroll" ref={previewScrollRef}>
          <div className="preview-workspace">
            <div
              className={[
                "paper-compare",
                template === "home-depot" ||
                (template === "lowes" && lowes.receiptStyle === "psc-reference")
                  ? "has-tall-scan"
                  : "",
                overlay.on ? `blend-${overlay.blendMode}` : "",
                overlay.on && overlay.grid ? "show-qa-grid" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={
                overlay.on
                  ? ({
                      ["--overlay-wipe" as string]: `${overlay.wipe}%`,
                    } as React.CSSProperties)
                  : undefined
              }
            >
              <div
                className="paper-shadow"
                ref={paperRef}
                id="receipt-paper"
                style={
                  overlay.grid &&
                  template === "lowes" &&
                  lowes.receiptStyle === "lubbock-live"
                    ? (() => {
                        const t = lowesScanTokens("lubbock-live");
                        return {
                          ["--qa-line-h" as string]: `${t.fontSize * t.lineHeight}px`,
                          ["--qa-ch" as string]: `${t.fontSize * 0.52}px`,
                        } as React.CSSProperties;
                      })()
                    : overlay.grid
                      ? ({
                          ["--qa-line-h" as string]: "14px",
                          ["--qa-ch" as string]: "7px",
                        } as React.CSSProperties)
                      : undefined
                }
              >
                {template === "walmart" ? (
                  <ReceiptPreview
                    data={data}
                    selectedIds={selectedIds}
                    onSelect={selectBlock}
                    onClearSelection={clearSelection}
                    onMoveStart={moveStart}
                    onMove={moveBy}
                    onPose={updatePose}
                  />
                ) : template === "chicken-express" ? (
                  <ChickenExpressPreview
                    data={chicken}
                    selectedIds={selectedIds}
                    onSelect={selectBlock}
                    onClearSelection={clearSelection}
                    onMoveStart={moveStart}
                    onMove={moveBy}
                    onPose={updatePose}
                  />
                ) : template === "lowes" ? (
                  <LowesPreview
                    data={lowes}
                    selectedIds={selectedIds}
                    onSelect={selectBlock}
                    onClearSelection={clearSelection}
                    onMoveStart={moveStart}
                    onMove={moveBy}
                    onPose={updatePose}
                    selectedLineParts={lineTuneSelection}
                    onLinePartPointerDown={onLinePartPointerDown}
                  />
                ) : template === "imported" && importedSession ? (
                  <SpecReceiptPreview
                    session={importedSession}
                    selectedIds={selectedIds}
                    onSelect={selectBlock}
                    onClearSelection={clearSelection}
                    onMoveStart={moveStart}
                    onMove={moveBy}
                    onPose={updatePose}
                  />
                ) : template === "imported" ? (
                  <p className="hint">Select an imported template in the editor column.</p>
                ) : (
                  <HomeDepotPreview
                    data={homeDepot}
                    selectedIds={selectedIds}
                    onSelect={selectBlock}
                    onClearSelection={clearSelection}
                    onMoveStart={moveStart}
                    onMove={moveBy}
                    onPose={updatePose}
                  />
                )}
              </div>
              {overlay.on ? (
                <img
                  ref={overlayImgRef}
                  className={[
                    "reference-overlay",
                    overlay.dragScan ? "is-draggable" : "",
                    `blend-${overlay.blendMode}`,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  src={overlayScanUrl(
                    template,
                    template === "home-depot" ? homeDepot.receiptStyle : "retail",
                    template === "lowes" ? lowes.receiptStyle : "lubbock-live",
                    template === "imported" ? activeImportedId : null,
                  )}
                  alt="Reference scan overlay"
                  draggable={false}
                  onPointerDown={onOverlayPointerDown}
                  onPointerMove={onOverlayPointerMove}
                  onPointerUp={onOverlayPointerUp}
                  onPointerCancel={onOverlayPointerUp}
                  style={{
                    opacity:
                      overlay.blendMode === "difference" ||
                      overlay.blendMode === "anaglyph"
                        ? 1
                        : overlay.opacity,
                    left: overlay.x,
                    top: overlay.y,
                    width: `${(340 * overlay.scale) / 100}px`,
                    transform: `rotate(${overlay.rotate}deg)`,
                    clipPath:
                      overlay.wipe < 100
                        ? `inset(0 calc(100% - ${overlay.wipe}%) 0 0)`
                        : undefined,
                  }}
                />
              ) : null}
            </div>
            <div className="layout-pads-column">
              <LayoutPad
                selectedIds={selectedIds}
                pose={
                  selectedIds.length
                    ? getPose(activeLayout, selectedIds[selectedIds.length - 1])
                    : DEFAULT_POSE
                }
                itemName={selectedItemName}
                onPose={(pose) => {
                  const id = selectedIds[selectedIds.length - 1];
                  if (id) updatePose(id, pose);
                }}
                onNudge={nudgeSelected}
                onAlign={alignSelected}
                onReset={() => {
                  patchActiveLayout((layout) => {
                    let next = layout;
                    for (const id of selectedRef.current) {
                      if (lubbockLockedBlock(id)) continue;
                      next = setPose(next, id, DEFAULT_POSE);
                    }
                    return next;
                  });
                }}
              />
              {template === "lowes" && lowes.receiptStyle === "lubbock-live" ? (
                <LineTunePad
                  data={lowes}
                  lineAdjust={
                    lowes.lineAdjust ??
                    defaultLowesLineAdjust("lubbock-live")
                  }
                  onSave={saveLowesProgress}
                  saveStatus={lowesSaveStatus}
                  selectedLineId={
                    lineTuneSelection[lineTuneSelection.length - 1]?.lineId ??
                    null
                  }
                  selectedPart={
                    lineTuneSelection[lineTuneSelection.length - 1]?.part ??
                    "label"
                  }
                  onSelectLine={(lineId, part) => selectLinePart(lineId, part, false)}
                  onLineAdjust={(map) =>
                    setLowes((current) => ({ ...current, lineAdjust: map }))
                  }
                  onResetAll={() =>
                    setLowes((current) => ({
                      ...current,
                      lineAdjust: clearUnlockedLineAdjust(current.lineAdjust),
                    }))
                  }
                />
              ) : null}
            </div>
          </div>
        </div>
        <p className="disclaimer">
          {template === "chicken-express"
            ? "Mock generator for props, design, and personal records. Not a Chicken Express product and not valid proof of purchase."
            : template === "lowes"
              ? "Mock generator for props, design, and personal records. Not a Lowe's product and not valid proof of purchase."
              : template === "home-depot"
                ? "Mock generator for props, design, and personal records. Not a Home Depot product and not valid proof of purchase."
                : "Mock generator for props, design, and personal records. Not a Walmart product and not valid proof of purchase."}
        </p>
      </aside>
    </div>
  );
}
