import type { LayoutMap } from "../layout";

export type TypographyToken = {
  fontFamily?: string;
  fallback?: string;
  fontSize?: string;
  fontWeight?: string;
  fontStyle?: string;
  lineHeight?: string;
  letterSpacing?: string;
  textTransform?: string;
  color?: string;
  scaleX?: number;
};

export type SpecBlock = {
  id: string;
  role?: string;
  bbox: { x: number; y: number; width: number; height: number };
  styleToken?: string;
  alignment?: string;
  binding?: string;
  content?: string;
};

export type SpecVariable = {
  key: string;
  label?: string;
  type: "string" | "number" | "date" | "array" | "boolean";
  defaultValue?: unknown;
  required?: boolean;
};

export type TemplateSpec = {
  specVersion: string;
  document?: { id?: string; name?: string; description?: string };
  page: {
    width: number;
    height: number;
    unit?: string;
    backgroundColor?: string;
    margins?: Record<string, number>;
    columns?: number;
  };
  typography: Record<string, TypographyToken>;
  blocks: SpecBlock[];
  variables: SpecVariable[];
  assets?: Array<{ id: string; path?: string; role?: string }>;
  qa?: {
    overlayAlignment?: {
      recommendedScale?: number;
      recommendedRotationDeg?: number;
      recommendedOffsetX?: number;
      recommendedOffsetY?: number;
    };
    knownDeviations?: string[];
  };
};

export type BundleAsset = {
  id: string;
  mime: string;
  base64: string;
  description?: string;
};

export type ReceiptImportBundle = {
  bundleVersion: "1";
  templateId: string;
  displayName: string;
  category: "receipt";
  spec: TemplateSpec;
  initialData: Record<string, unknown>;
  layout?: LayoutMap;
  scan: { mime: string; base64: string };
  overlay?: {
    opacity?: number;
    x?: number;
    y?: number;
    scale?: number;
    rotate?: number;
  };
  assets?: BundleAsset[];
  qaReport?: {
    passed?: boolean;
    inkDiffPercent?: number;
    knownDeviations?: string[];
  };
};

export type ImportedListEntry = {
  templateId: string;
  displayName: string;
  importedAt?: string;
  qaPassed?: boolean;
};

export type ImportedSession = {
  templateId: string;
  displayName: string;
  spec: TemplateSpec;
  initialData: Record<string, unknown>;
  layout: LayoutMap;
  overlayDefaults: {
    opacity: number;
    x: number;
    y: number;
    scale: number;
    rotate: number;
  };
};

export function overlayFromBundle(bundle: ReceiptImportBundle): ImportedSession["overlayDefaults"] {
  const align = bundle.spec.qa?.overlayAlignment;
  return {
    opacity: bundle.overlay?.opacity ?? 0.5,
    x: bundle.overlay?.x ?? align?.recommendedOffsetX ?? 0,
    y: bundle.overlay?.y ?? align?.recommendedOffsetY ?? 0,
    scale: bundle.overlay?.scale ?? (align?.recommendedScale ?? 1) * 100,
    rotate: bundle.overlay?.rotate ?? align?.recommendedRotationDeg ?? 0,
  };
}

export function layoutFromBundle(bundle: ReceiptImportBundle): LayoutMap {
  if (bundle.layout && Object.keys(bundle.layout).length > 0) {
    return { ...bundle.layout };
  }
  const map: LayoutMap = {};
  for (const block of bundle.spec.blocks) {
    map[block.id] = { x: 0, y: 0, scale: 1 };
  }
  return map;
}

export function sessionFromBundle(bundle: ReceiptImportBundle): ImportedSession {
  return {
    templateId: bundle.templateId,
    displayName: bundle.displayName,
    spec: bundle.spec,
    initialData: { ...bundle.initialData },
    layout: layoutFromBundle(bundle),
    overlayDefaults: overlayFromBundle(bundle),
  };
}