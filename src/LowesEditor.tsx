import type { ReactNode } from "react";
import {
  emptyLowesItem,
  LOWES_LUBBOCK,
  type LowesData,
  type LowesEntry,
  type LowesItem,
  type LowesReceiptStyle,
  type LowesTender,
} from "./lowes";
import { downloadLowesLayoutBackup } from "./lubbockLiveBaked";

type Props = {
  data: LowesData;
  onChange: (next: LowesData) => void;
  onPrint: () => void;
  onDownload: () => void;
  onReset: () => void;
  onResetLayout: () => void;
  onSave: () => void;
  saveStatus?: string | null;
  onStyleChange: (style: LowesReceiptStyle) => void;
  onRandomize: () => void;
  printBusy?: boolean;
  printerConnected?: boolean;
  printerStatus?: string;
};

const TENDERS: LowesTender[] = [
  "GIFT",
  "LCC",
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
  items: LowesItem[],
  id: string,
  patch: Partial<LowesItem>,
): LowesItem[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function LowesEditor({
  data,
  onChange,
  onPrint,
  onDownload,
  onReset,
  onResetLayout,
  onSave,
  saveStatus = null,
  onStyleChange,
  onRandomize,
  printBusy = false,
  printerConnected = false,
  printerStatus = "",
}: Props) {
  const set = (patch: Partial<LowesData>) => onChange({ ...data, ...patch });

  return (
    <form className="editor" onSubmit={(e) => e.preventDefault()}>
      <header className="editor-head">
        <p className="eyebrow">Thermal template</p>
        <h1>Lowe's receipt</h1>
        <p className="lede">
          Lubbock #0271 live scan or Kentucky PSC Murray reference. Switch
          receipt style to swap sample data and the scan overlay.
        </p>
      </header>

      <div className="actions">
        <button
          type="button"
          className="btn primary"
          onClick={onSave}
          title="Writes layout, line tune, and scan overlay to browser storage (Ctrl+S). Also auto-saves as you edit."
        >
          Save progress
        </button>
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
        <button
          type="button"
          className="btn ghost"
          onClick={() => downloadLowesLayoutBackup(data)}
        >
          Download layout backup
        </button>
        {data.receiptStyle === "lubbock-live" ? (
          <button
            type="button"
            className="btn ghost"
            onClick={() => set({ ...LOWES_LUBBOCK, taxRate: 8.1967 })}
          >
            Lubbock header
          </button>
        ) : null}
      </div>
      {saveStatus ? (
        <p className="save-status ok" role="status">
          {saveStatus}
        </p>
      ) : null}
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
                const style = e.target.value as LowesReceiptStyle;
                if (style !== data.receiptStyle) onStyleChange(style);
              }}
            >
              <option value="lubbock-live">Lubbock (your scan)</option>
              <option value="psc-reference">PSC reference (Murray KY)</option>
            </select>
          </Field>
        </div>
      </section>

      <section>
        <h2>Store header</h2>
        <div className="grid-2">
          <Field label="Store name">
            <input
              value={data.storeName}
              onChange={(e) => set({ storeName: e.target.value })}
            />
          </Field>
          <Field label="Phone">
            <input
              value={data.phone}
              onChange={(e) => set({ phone: e.target.value })}
            />
          </Field>
          <Field label="Address">
            <input
              value={data.address1}
              onChange={(e) => set({ address1: e.target.value })}
            />
          </Field>
          <Field label="City / state / ZIP">
            <input
              value={data.address2}
              onChange={(e) => set({ address2: e.target.value })}
            />
          </Field>
        </div>
        {data.receiptStyle === "lubbock-live" ? (
          <div className="grid-2">
            <Field label="MyLowe's QR URL">
              <input
                value={data.myLowesQrUrl}
                onChange={(e) => set({ myLowesQrUrl: e.target.value })}
              />
            </Field>
            <Field label="Line under QR">
              <input
                value={data.myLowesRewardsCaption}
                onChange={(e) =>
                  set({ myLowesRewardsCaption: e.target.value })
                }
              />
            </Field>
          </div>
        ) : null}
        <div className="checks">
          <label className="check">
            <input
              type="checkbox"
              checked={data.showAddress}
              onChange={(e) => set({ showAddress: e.target.checked })}
            />
            Address block
          </label>
        </div>
      </section>

      <section>
        <h2>Sale block</h2>
        <div className="grid-2">
          <Field label="Heading">
            <input
              value={data.saleHeading}
              onChange={(e) => set({ saleHeading: e.target.value })}
              placeholder="- SALE -"
            />
          </Field>
          <Field label="SALES#">
            <input
              value={data.salesNumber}
              onChange={(e) => set({ salesNumber: e.target.value })}
            />
          </Field>
          <Field label="TRANS#">
            <input
              value={data.transactionNumber}
              onChange={(e) => set({ transactionNumber: e.target.value })}
            />
          </Field>
          <Field label="Invoice #">
            <input
              value={data.invoiceNumber}
              onChange={(e) => set({ invoiceNumber: e.target.value })}
            />
          </Field>
        </div>
        <div className="grid-4">
          <Field label="Store#">
            <input
              value={data.storeNumber}
              onChange={(e) => set({ storeNumber: e.target.value })}
            />
          </Field>
          <Field label="Terminal">
            <input
              value={data.terminalNumber}
              onChange={(e) => set({ terminalNumber: e.target.value })}
            />
          </Field>
          <Field label="Date">
            <input
              type="date"
              value={data.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </Field>
          <Field label="Time">
            <input
              type="time"
              step="1"
              value={data.time.length === 5 ? `${data.time}:00` : data.time}
              onChange={(e) => {
                const v = e.target.value;
                set({ time: v.length === 5 ? `${v}:00` : v });
              }}
            />
          </Field>
        </div>
        <div className="checks">
          <label className="check">
            <input
              type="checkbox"
              checked={data.showSalesBlock}
              onChange={(e) => set({ showSalesBlock: e.target.checked })}
            />
            SALE / SALES# / TRANS#
          </label>
        </div>
      </section>

      <section>
        <h2>Items</h2>
        <div className="item-list">
          {data.items.length === 0 ? (
            <p className="lede">No items. Add a line or load the sample.</p>
          ) : null}
          {data.items.map((item, index) => (
            <div className="item-card" key={item.id}>
              <div className="item-card-head">
                <strong>Item {index + 1}</strong>
                <button
                  type="button"
                  className="linkish"
                  onClick={() =>
                    onChange({
                      ...data,
                      items: data.items.filter((row) => row.id !== item.id),
                    })
                  }
                >
                  Remove line
                </button>
              </div>
              <div className="grid-2">
                <Field label="Item #">
                  <input
                    value={item.itemNumber}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          itemNumber: e.target.value,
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
                <Field label="Price (each)">
                  <input
                    type="number"
                    step="0.01"
                    value={item.price}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          price: Number(e.target.value),
                        }),
                      })
                    }
                  />
                </Field>
                <Field label="Qty">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={item.qty}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          qty: Number(e.target.value),
                        }),
                      })
                    }
                  />
                </Field>
                <Field label="Discount each">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={item.discountEach || 0}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          discountEach: Number(e.target.value),
                        }),
                      })
                    }
                  />
                </Field>
              </div>
              <Field label="Extra detail (optional, wraps under the line)">
                <input
                  value={item.detail}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, {
                        detail: e.target.value,
                      }),
                    })
                  }
                />
              </Field>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => set({ items: [...data.items, emptyLowesItem()] })}
        >
          Add item
        </button>
      </section>

      <section>
        <h2>Tax & payment</h2>
        <div className="grid-4">
          <Field label="Tax %">
            <input
              type="number"
              step="0.001"
              value={data.taxRate}
              onChange={(e) => set({ taxRate: Number(e.target.value) })}
            />
          </Field>
          <Field label="Tender">
            <select
              value={data.tender}
              onChange={(e) => set({ tender: e.target.value as LowesTender })}
            >
              {TENDERS.map((tender) => (
                <option key={tender} value={tender}>
                  {tender === "GIFT" ? "MERCH/GIFT CARD" : tender}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Card entry">
            <select
              value={data.entryMode || "SWIPED"}
              onChange={(e) =>
                set({ entryMode: e.target.value as LowesEntry })
              }
            >
              <option value="SWIPED">SWIPED</option>
              <option value="CHIP">CHIP</option>
              <option value="CONTACTLESS">CONTACTLESS</option>
            </select>
          </Field>
          <Field label={data.tender === "GIFT" ? "Gift card" : "Card last 4"}>
            <input
              maxLength={4}
              value={data.cardLast4}
              onChange={(e) => set({ cardLast4: e.target.value })}
              disabled={data.tender === "CASH"}
            />
          </Field>
          <Field label="Gift begin bal">
            <input
              type="number"
              step="0.01"
              min="0"
              value={data.giftBegin || 0}
              onChange={(e) => set({ giftBegin: Number(e.target.value) })}
              disabled={data.tender !== "GIFT"}
            />
          </Field>
          <Field label="AUTHCD">
            <input
              value={data.authCode}
              onChange={(e) => set({ authCode: e.target.value })}
            />
          </Field>
          <Field label="CHIP REFID">
            <input
              value={data.chipRefId}
              onChange={(e) => set({ chipRefId: e.target.value })}
            />
          </Field>
          <Field label="CUSTOMER CODE">
            <input
              value={data.customerCode}
              onChange={(e) => set({ customerCode: e.target.value })}
            />
          </Field>
          <Field label="TUR">
            <input value={data.tur} onChange={(e) => set({ tur: e.target.value })} />
          </Field>
          <Field label="TSI">
            <input value={data.tsi} onChange={(e) => set({ tsi: e.target.value })} />
          </Field>
          <Field label="AID">
            <input value={data.aid} onChange={(e) => set({ aid: e.target.value })} />
          </Field>
        </div>
        <div className="checks">
          <label className="check">
            <input
              type="checkbox"
              checked={data.showTax}
              onChange={(e) => set({ showTax: e.target.checked })}
            />
            TOTAL TAX line
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showInvoice}
              onChange={(e) => set({ showInvoice: e.target.checked })}
            />
            INVOICE # on TOTAL line
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showPayments}
              onChange={(e) => set({ showPayments: e.target.checked })}
            />
            Card / tender block
          </label>
        </div>
      </section>

      <section>
        <h2>Footer</h2>
        <div className="grid-2">
          <Field label="Store manager">
            <input
              value={data.storeManager}
              onChange={(e) => set({ storeManager: e.target.value })}
            />
          </Field>
          <Field label="Type size">
            <input
              type="range"
              min="11"
              max="14"
              value={data.fontSize}
              onChange={(e) => set({ fontSize: Number(e.target.value) })}
            />
            <span className="hint">{data.fontSize}px</span>
          </Field>
        </div>
        <div className="checks">
          <label className="check">
            <input
              type="checkbox"
              checked={data.showItemsPurchased}
              onChange={(e) => set({ showItemsPurchased: e.target.checked })}
            />
            # items purchased
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showReturnPolicy}
              onChange={(e) => set({ showReturnPolicy: e.target.checked })}
            />
            Return policy
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showStoreManager}
              onChange={(e) => set({ showStoreManager: e.target.checked })}
            />
            Store manager
          </label>
          {data.receiptStyle === "lubbock-live" ? (
            <>
              <label className="check">
                <input
                  type="checkbox"
                  checked={data.showMyLowesQr}
                  onChange={(e) => set({ showMyLowesQr: e.target.checked })}
                />
                MyLowe&apos;s QR (under logo)
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={data.showShareFeedback}
                  onChange={(e) =>
                    set({ showShareFeedback: e.target.checked })
                  }
                />
                Share your feedback block
              </label>
            </>
          ) : null}
          <label className="check">
            <input
              type="checkbox"
              checked={data.showBarcode}
              onChange={(e) => set({ showBarcode: e.target.checked })}
            />
            Barcode
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showPricePromise}
              onChange={(e) => set({ showPricePromise: e.target.checked })}
            />
            Price promise
          </label>
        </div>
      </section>
    </form>
  );
}
