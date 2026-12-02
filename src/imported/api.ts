import type { ImportedListEntry } from "./bundleTypes";
import type { ImportedSession } from "./bundleTypes";

export function importedScanUrl(templateId: string): string {
  return `/api/imported/${encodeURIComponent(templateId)}/scan`;
}

export function importedAssetUrl(templateId: string, assetId: string): string {
  return `/api/imported/${encodeURIComponent(templateId)}/assets/${encodeURIComponent(assetId)}`;
}

export async function fetchImportedList(): Promise<ImportedListEntry[]> {
  const res = await fetch("/api/imported");
  if (!res.ok) return [];
  const body = (await res.json()) as { templates?: ImportedListEntry[] };
  return body.templates ?? [];
}

export async function fetchImportedSession(
  templateId: string,
): Promise<ImportedSession | null> {
  const res = await fetch(
    `/api/imported/${encodeURIComponent(templateId)}/session`,
  );
  if (!res.ok) return null;
  const body = (await res.json()) as {
    session?: {
      templateId: string;
      displayName: string;
      spec: ImportedSession["spec"];
      initialData: Record<string, unknown>;
      layout?: ImportedSession["layout"];
      overlay?: Partial<ImportedSession["overlayDefaults"]>;
    };
  };
  const s = body.session;
  if (!s?.spec) return null;
  const spec = s.spec as ImportedSession["spec"];
  const layout = (s.layout as ImportedSession["layout"]) ?? {};
  return {
    templateId: s.templateId,
    displayName: s.displayName,
    spec,
    initialData: { ...(s.initialData as Record<string, unknown>) },
    layout,
    overlayDefaults: {
      opacity: s.overlay?.opacity ?? 0.5,
      x: s.overlay?.x ?? 0,
      y: s.overlay?.y ?? 0,
      scale: s.overlay?.scale ?? 100,
      rotate: s.overlay?.rotate ?? 0,
    },
  };
}

export async function postImportBundle(bundle: unknown): Promise<{
  ok: boolean;
  templateId?: string;
  openUrl?: string;
  message?: string;
}> {
  const res = await fetch("/api/import-template", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bundle),
  });
  return (await res.json()) as {
    ok: boolean;
    templateId?: string;
    openUrl?: string;
    message?: string;
  };
}