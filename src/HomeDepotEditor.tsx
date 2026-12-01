import type { ReactNode } from "react";
import {
  HD_STORE_PRESETS,
  emptyHomeDepotItem,
  type HomeDepotData,
  type HomeDepotItem,
  type HomeDepotReceiptStyle,
} from "./homeDepot";

type Props = {
  data: HomeDepotData;
  onChange: (next: HomeDepotData) => void;
  onPrint: () => void;
  onDownload: () => void;
  onReset: () => void;
  onResetLayout: () => void;
  onStyleChange: (style: HomeDepotReceiptStyle) => void;
  onRandomize: () => void;
  printBusy?: boolean;
  printerConnected?: boolean;
  printerStatus?: string;
};

const TENDERS: HomeDepotData["tender"][] = [
  "VISA",
  "MASTERCARD",
  "AMEX",
  "DISCOVER",
  "DEBIT",
  "CASH",
];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function patchItem(
  items: HomeDepotItem[],
  id: string,
  patch: Partial<HomeDepotItem>,
): HomeDepotItem[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function HomeDepotEditor({
  data,
  onChange,
  onPrint,
  onDownload,
  onReset,
  onResetLayout,
  onStyleChange,
  onRandomize,
  printBusy = false,
  printerConnected = false,
  printerStatus = "",
}: Props) {
  const set = (patch: Partial<HomeDepotData>) => onChange({ ...data, ...patch });

  function applyStorePreset(storeNumber: string) {
    const preset = HD_STORE_PRESETS[storeNumber];
    if (!preset) return;
    set({
      storeNumber: preset.storeNumber,
      address1: preset.address1,
      address2: preset.address2,
      cityLine: preset.cityLine,
      phone: preset.phone,
      transTail: `${preset.storeNumber}  ${data.registerNumber.padStart(5, "0")}  ${data.transactionNumber}`,
      scanLayout: false,
      storeManager: "",
      taxRate: 8.25,
    });
  }

  return (
    <form className="editor" onSubmit={(e) => e.preventDefault()}>
      <header className="editor-head">
        <p className="eyebrow">Thermal template</p>
        <h1>Home Depot receipt</h1>
        <p className="lede">
          Retail = Pro Xtra / cash photo. Contractor = self checkout + card + survey photo.
          Overlays switch with receipt style. Use Reset layout before overlay QA
          (dragged blocks break alignment). Style switch reloads the matching sample.
        </p>
      </header>

      <div className="actions">
        <button type="button" className="btn primary" onClick={onDownload}>
          Download PNG
        </button>
        <button
          type="button"
          className="btn"
          onClick={onPrint}
          disabled={printBusy || !printerConnected}
        >
          {printBusy ? "Printing…" : "Print to iPRT"}
        </button>
        <button type="button" className="btn" onClick={onRandomize}>
          Randomize IDs
        </button>
        <button type="button" className="btn ghost" onClick={onReset}>
          Load sample
        </button>
        <button type="button" className="btn ghost" onClick={onResetLayout}>
          Reset layout
        </button>
      </div>
      {printerStatus ? (
        <p className={`printer-status ${printerConnected ? "ok" : "bad"}`}>
          {printerStatus}
        </p>
      ) : null}

      <section>
        <h2>Layout</h2>
        <div className="grid-2">
          <Field label="Receipt style">
            <select
              value={data.receiptStyle}
              onChange={(e) => {
                const style = e.target.value as HomeDepotReceiptStyle;
                if (style !== data.receiptStyle) onStyleChange(style);
              }}
            >
              <option value="lubbock-live">Lubbock (your scan)</option>
              <option value="retail">Retail (Pro Xtra reference)</option>
              <option value="contractor">Contractor (card / survey)</option>
            </select>
          </Field>
        </div>
      </section>

      <section>
        <h2>Store</h2>
        <div className="grid-2">
          {data.receiptStyle === "retail" || data.receiptStyle === "lubbock-live" ? (
            <Field label="Lubbock preset">
              <select
                value={data.storeNumber}
                onChange={(e) => applyStorePreset(e.target.value)}
              >
                <option value="0505">#0505 West Loop 289</option>
                <option value="6827">#6827 East (50th St)</option>
              </select>
            </Field>
          ) : null}
          <Field label="Store #">
            <input
              value={data.storeNumber}
              onChange={(e) => set({ storeNumber: e.target.value })}
            />
          </Field>
          <Field label="Street">
            <input
              value={data.address1}
              onChange={(e) => set({ address1: e.target.value })}
            />
          </Field>
          <Field label="City line">
            <input
              value={data.cityLine}
              onChange={(e) => set({ cityLine: e.target.value })}
            />
          </Field>
          <Field label="Phone">
            <input
              value={data.phone}
              onChange={(e) => set({ phone: e.target.value })}
            />
          </Field>
          <Field label="Store manager">
            <input
              value={data.storeManager}
              onChange={(e) => set({ storeManager: e.target.value })}
            />
          </Field>
        </div>
      </section>

      <section>
        <h2>Transaction</h2>
        <div className="grid-2">
          <Field label="Date">
            <input
              type="date"
              value={data.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </Field>
          <Field label="Time">
            <input
              value={data.time}
              onChange={(e) => set({ time: e.target.value })}
              placeholder="15:07:03"
            />
          </Field>
          <Field label="Register #">
            <input
              value={data.registerNumber}
              onChange={(e) => set({ registerNumber: e.target.value })}
            />
          </Field>
          <Field label="Transaction #">
            <input
              value={data.transactionNumber}
              onChange={(e) => set({ transactionNumber: e.target.value })}
            />
          </Field>
          <Field label="Header id line">
            <input
              value={data.transTail}
              onChange={(e) => set({ transTail: e.target.value })}
              placeholder="2316 00052 42433"
            />
          </Field>
          <Field label="Checkout label">
            <input
              value={data.checkoutLabel}
              onChange={(e) => set({ checkoutLabel: e.target.value })}
            />
          </Field>
          <Field label="Tax %">
            <input
              type="number"
              step="0.01"
              value={data.taxRate}
              onChange={(e) => set({ taxRate: Number(e.target.value) || 0 })}
            />
          </Field>
          <label className="check">
            <input
              type="checkbox"
              checked={data.scanLayout}
              onChange={(e) => set({ scanLayout: e.target.checked })}
            />
            Use reference photo header lockup
          </label>
          <Field label="Font size">
            <input
              type="number"
              min={10}
              max={13}
              value={data.fontSize}
              onChange={(e) =>
                set({
                  fontSize: Math.max(10, Math.min(13, Number(e.target.value) || 11)),
                })
              }
            />
          </Field>
        </div>
      </section>

      <section>
        <h2>Line items</h2>
        {data.items.map((item, index) => (
          <div className="item-card" key={item.id}>
            <p className="item-card-title">Item {index + 1}</p>
            <div className="grid-2">
              <Field label="SKU">
                <input
                  value={item.sku}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, { sku: e.target.value }),
                    })
                  }
                />
              </Field>
              <Field label="Short label">
                <input
                  value={item.shortLabel}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, {
                        shortLabel: e.target.value,
                      }),
                    })
                  }
                />
              </Field>
              <Field label="Description">
                <input
                  value={item.description}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, {
                        description: e.target.value,
                      }),
                    })
                  }
                />
              </Field>
              <Field label="Qty">
                <input
                  type="number"
                  min={1}
                  value={item.qty}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, {
                        qty: Number(e.target.value) || 1,
                      }),
                    })
                  }
                />
              </Field>
              <Field label="Unit price">
                <input
                  type="number"
                  step="0.01"
                  value={item.unitPrice}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, {
                        unitPrice: Number(e.target.value) || 0,
                      }),
                    })
                  }
                />
              </Field>
              <Field label="Line total (optional)">
                <input
                  type="number"
                  step="0.01"
                  value={item.lineTotal ?? ""}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, {
                        lineTotal:
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value) || 0,
                      }),
                    })
                  }
                />
              </Field>
              <Field label="Sub amount (optional)">
                <input
                  type="number"
                  step="0.01"
                  value={item.subAmount ?? ""}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, {
                        subAmount:
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value) || 0,
                      }),
                    })
                  }
                />
              </Field>
            </div>
            <button
              type="button"
              className="btn ghost"
              onClick={() =>
                set({ items: data.items.filter((row) => row.id !== item.id) })
              }
            >
              Remove item
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn"
          onClick={() => set({ items: [...data.items, emptyHomeDepotItem()] })}
        >
          Add item
        </button>
      </section>

      <section>
        <h2>Retail extras</h2>
        <div className="grid-2">
          <Field label="NLP savings ($)">
            <input
              type="number"
              step="0.01"
              value={data.nlpSavings}
              onChange={(e) => set({ nlpSavings: Number(e.target.value) || 0 })}
            />
          </Field>
          <Field label="Cash tendered">
            <input
              type="number"
              step="0.01"
              value={data.cashTendered}
              onChange={(e) => set({ cashTendered: Number(e.target.value) || 0 })}
            />
          </Field>
          <Field label="Change due">
            <input
              type="number"
              step="0.01"
              value={data.changeDue}
              onChange={(e) => set({ changeDue: Number(e.target.value) || 0 })}
            />
          </Field>
          <Field label="Barcode caption">
            <input
              value={data.barcodeCaption}
              onChange={(e) => set({ barcodeCaption: e.target.value })}
            />
          </Field>
          <Field label="Pro Xtra member id">
            <input
              value={data.proXtraMember}
              onChange={(e) => set({ proXtraMember: e.target.value })}
            />
          </Field>
          <Field label="Pro Xtra visit spend">
            <input
              type="number"
              step="0.01"
              value={data.proXtraSpendVisit}
              onChange={(e) =>
                set({ proXtraSpendVisit: Number(e.target.value) || 0 })
              }
            />
          </Field>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={data.showProXtra}
            onChange={(e) => set({ showProXtra: e.target.checked })}
          />
          Show Pro Xtra member block
        </label>
      </section>

      <section>
        <h2>Payment &amp; footer</h2>
        <div className="grid-2">
          <Field label="Tender">
            <select
              value={data.tender}
              onChange={(e) =>
                set({ tender: e.target.value as HomeDepotData["tender"] })
              }
            >
              {TENDERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Card last 4">
            <input
              value={data.cardLast4}
              onChange={(e) => set({ cardLast4: e.target.value })}
            />
          </Field>
          <Field label="Auth code">
            <input
              value={data.authCode}
              onChange={(e) => set({ authCode: e.target.value })}
            />
          </Field>
          <Field label="Card brand">
            <input
              value={data.cardBrand}
              onChange={(e) => set({ cardBrand: e.target.value })}
            />
          </Field>
          <Field label="AID">
            <input value={data.aid} onChange={(e) => set({ aid: e.target.value })} />
          </Field>
          <Field label="Job / P.O. name">
            <input
              value={data.jobName}
              onChange={(e) => set({ jobName: e.target.value })}
            />
          </Field>
          <Field label="Barcode value">
            <input
              value={data.barcodeValue}
              onChange={(e) => set({ barcodeValue: e.target.value })}
            />
          </Field>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={data.showBarcode}
            onChange={(e) => set({ showBarcode: e.target.checked })}
          />
          Show barcode
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={data.showSurvey}
            onChange={(e) => set({ showSurvey: e.target.checked })}
          />
          Show survey footer
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={data.showChipRead}
            onChange={(e) => set({ showChipRead: e.target.checked })}
          />
          Show &quot;Chip Read&quot; line
        </label>
        <Field label="Survey fine print">
          <textarea
            value={data.surveyFinePrint}
            onChange={(e) => set({ surveyFinePrint: e.target.value })}
            rows={2}
          />
        </Field>
      </section>
    </form>
  );
}