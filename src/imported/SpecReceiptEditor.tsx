import type { ImportedSession, SpecVariable } from "./bundleTypes";

type Props = {
  session: ImportedSession;
  catalog: Array<{ templateId: string; displayName: string }>;
  activeId: string | null;
  onPickTemplate: (id: string) => void;
  onChange: (next: ImportedSession) => void;
  onPrint: () => void;
  onDownload: () => void;
  onRefreshList: () => void;
  printBusy?: boolean;
  printerConnected?: boolean;
  printerStatus?: string;
};

function setField(
  session: ImportedSession,
  key: string,
  value: unknown,
): ImportedSession {
  return {
    ...session,
    initialData: { ...session.initialData, [key]: value },
  };
}

function FieldString({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function renderVariable(
  v: SpecVariable,
  session: ImportedSession,
  onChange: (next: ImportedSession) => void,
) {
  const raw = session.initialData[v.key];
  if (v.type === "array") {
    return (
      <label key={v.key} className="field">
        <span>{v.label ?? v.key}</span>
        <textarea
          rows={6}
          value={JSON.stringify(raw ?? [], null, 2)}
          onChange={(e) => {
            try {
              const parsed = JSON.parse(e.target.value) as unknown;
              onChange(setField(session, v.key, parsed));
            } catch {
              /* ignore invalid json while typing */
            }
          }}
        />
      </label>
    );
  }
  if (v.type === "number") {
    const n = typeof raw === "number" ? raw : Number(raw) || 0;
    return (
      <label key={v.key} className="field">
        <span>{v.label ?? v.key}</span>
        <input
          type="number"
          step="any"
          value={n}
          onChange={(e) =>
            onChange(setField(session, v.key, Number(e.target.value)))
          }
        />
      </label>
    );
  }
  return (
    <FieldString
      key={v.key}
      label={v.label ?? v.key}
      value={raw === undefined || raw === null ? "" : String(raw)}
      onChange={(val) => onChange(setField(session, v.key, val))}
    />
  );
}

export function SpecReceiptEditor({
  session,
  catalog,
  activeId,
  onPickTemplate,
  onChange,
  onPrint,
  onDownload,
  onRefreshList,
  printBusy,
  printerConnected,
  printerStatus,
}: Props) {
  return (
    <aside className="editor">
      <header className="editor-header">
        <h1>Imported receipt</h1>
        <p className="hint">{session.displayName}</p>
      </header>
      <section className="editor-section">
        <h2>Templates</h2>
        <button type="button" className="btn ghost" onClick={() => onRefreshList()}>
          Refresh from inbox
        </button>
        {catalog.length === 0 ? (
          <p className="hint">No imports yet. Clone on Layout Cloner and use Open in Receipt Maker.</p>
        ) : (
          <ul className="imported-catalog">
            {catalog.map((t) => (
              <li key={t.templateId}>
                <button
                  type="button"
                  className={`btn ghost${activeId === t.templateId ? " active" : ""}`}
                  onClick={() => onPickTemplate(t.templateId)}
                >
                  {t.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="editor-section">
        <h2>Fields</h2>
        {session.spec.variables.map((v) => renderVariable(v, session, onChange))}
      </section>
      <footer className="editor-actions">
        <button
          type="button"
          className="btn primary"
          disabled={printBusy || !printerConnected}
          onClick={onPrint}
        >
          Print
        </button>
        <button type="button" className="btn" onClick={onDownload}>
          Download PNG
        </button>
        <p className="hint printer-status">{printerStatus ?? ""}</p>
      </footer>
    </aside>
  );
}