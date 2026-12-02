import { DEFAULT_LAYOUT, type LayoutMap } from "../layout";
import type { ImportedSession } from "./bundleTypes";

const EDIT_KEY = (id: string) => `receipt-maker:imported-edit:${id}`;
const LAYOUT_KEY = (id: string) => `receipt-maker:imported-layout:${id}`;
const ACTIVE_IMPORTED = "receipt-maker:active-imported-id";

export function loadActiveImportedId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_IMPORTED);
  } catch {
    return null;
  }
}

export function saveActiveImportedId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_IMPORTED, id);
    else localStorage.removeItem(ACTIVE_IMPORTED);
  } catch {
    /* ignore */
  }
}

export function loadImportedEdits(
  templateId: string,
  base: Record<string, unknown>,
): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(EDIT_KEY(templateId));
    if (!raw) return { ...base };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return { ...base, ...parsed };
  } catch {
    return { ...base };
  }
}

export function saveImportedEdits(
  templateId: string,
  data: Record<string, unknown>,
): void {
  try {
    localStorage.setItem(EDIT_KEY(templateId), JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

export function loadImportedLayout(
  templateId: string,
  base: LayoutMap,
): LayoutMap {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY(templateId));
    if (!raw) return { ...base };
    const parsed = JSON.parse(raw) as LayoutMap;
    return { ...base, ...parsed };
  } catch {
    return { ...base };
  }
}

export function saveImportedLayout(templateId: string, layout: LayoutMap): void {
  try {
    localStorage.setItem(LAYOUT_KEY(templateId), JSON.stringify(layout));
  } catch {
    /* ignore */
  }
}

export function mergeSessionFromStorage(session: ImportedSession): ImportedSession {
  return {
    ...session,
    initialData: loadImportedEdits(session.templateId, session.initialData),
    layout: loadImportedLayout(
      session.templateId,
      Object.keys(session.layout).length ? session.layout : { ...DEFAULT_LAYOUT },
    ),
  };
}