import type { ReactNode } from "react";
import { ProductSearch } from "./ProductSearch";
import {
  PAYMENT_METHODS,
  TAX_FLAGS,
  emptyItem,
  receiptItemName,
  withSyncedTc,
  type LineItem,
  type ReceiptData,
  type TaxFlag,
} from "./receipt";

type Props = {
  data: ReceiptData;
  onChange: (next: ReceiptData) => void;
  onPrint: () => void;
  onDownload: () => void;
  onReset: () => void;
  onRandomize: () => void;
  printBusy?: boolean;
  printerConnected?: boolean;
  printerStatus?: string;
};

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function printedCode(name: string): string | null {
  const clean = name.toUpperCase().replace(/\s+/g, " ").trim();
  const printed = receiptItemName(name).trim();
  if (!printed || printed === clean) return null;
  return printed;
}

function patchItem(
  items: LineItem[],
  id: string,
  patch: Partial<LineItem>,
): LineItem[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function Editor({
  data,
  onChange,
  onPrint,
  onDownload,
  onReset,
  onRandomize,
  printBusy = false,
  printerConnected = false,
  printerStatus = "",
}: Props) {
  const set = (patch: Partial<ReceiptData>) =>
    onChange(withSyncedTc(data, patch));

  return (
    <form className="editor" onSubmit={(e) => e.preventDefault()}>
      <header className="editor-head">
        <p className="eyebrow">Thermal template</p>
        <h1>Walmart-style receipt</h1>
        <p className="lede">
          Live preview updates as you type. Export a PNG or send the receipt
          straight to the attached iPRT.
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
          Randomize IDs + TC
        </button>
        <button type="button" className="btn ghost" onClick={onReset}>
          Load sample
        </button>
      </div>
      {printerStatus ? (
        <p className={`printer-status ${printerConnected ? "ok" : "bad"}`}>
          {printerStatus}
        </p>
      ) : null}

      <section>
        <h2>Store header</h2>
        <div className="grid-2">
          <Field label="Store name">
            <input
              value={data.storeName}
              onChange={(e) => set({ storeName: e.target.value })}
              placeholder="WM Supercenter"
            />
          </Field>
          <Field label="Phone">
            <input
              value={data.phone}
              onChange={(e) => set({ phone: e.target.value })}
              placeholder="8066986394"
            />
          </Field>
          <Field label="Manager line">
            <input
              value={data.manager}
              onChange={(e) => set({ manager: e.target.value })}
              placeholder="Mgr. TBD"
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
        <div className="grid-4">
          <Field label="ST# (editable)">
            <input
              value={data.storeNumber}
              onChange={(e) => set({ storeNumber: e.target.value })}
            />
          </Field>
          <Field label="OP# (editable)">
            <input
              value={data.operatorNumber}
              onChange={(e) => set({ operatorNumber: e.target.value })}
            />
          </Field>
          <Field label="TE# (editable)">
            <input
              value={data.terminalNumber}
              onChange={(e) => set({ terminalNumber: e.target.value })}
            />
          </Field>
          <Field label="TR# (editable)">
            <input
              value={data.transactionNumber}
              onChange={(e) => set({ transactionNumber: e.target.value })}
            />
          </Field>
        </div>
        <div className="checks">
          <label className="check">
            <input
              type="checkbox"
              checked={data.showLogo}
              onChange={(e) => set({ showLogo: e.target.checked })}
            />
            Logo
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showSlogan}
              onChange={(e) => set({ showSlogan: e.target.checked })}
            />
            Slogan
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showPhone}
              onChange={(e) => set({ showPhone: e.target.checked })}
            />
            Phone
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showManager}
              onChange={(e) => set({ showManager: e.target.checked })}
            />
            Manager
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showAddress1}
              onChange={(e) => set({ showAddress1: e.target.checked })}
            />
            Address
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showAddress2}
              onChange={(e) => set({ showAddress2: e.target.checked })}
            />
            City / ZIP
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showStoreIds}
              onChange={(e) => set({ showStoreIds: e.target.checked })}
            />
            ST# OP# TE# TR#
          </label>
        </div>
      </section>

      <section>
        <h2>Items</h2>
        <ProductSearch
          onAdd={(item) => set({ items: [...data.items, item] })}
        />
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
              {item.fullName ? (
                <p className="item-source">{item.fullName}</p>
              ) : null}
              <div className="grid-2">
                <Field label="Receipt name">
                  <input
                    value={item.name}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          name: e.target.value,
                        }),
                      })
                    }
                  />
                </Field>
                <Field label="UPC">
                  <input
                    value={item.upc}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          upc: e.target.value,
                        }),
                      })
                    }
                  />
                </Field>
              </div>
              {printedCode(item.name) ? (
                <div className="fit-line">
                  <p className="hint">Prints as {printedCode(item.name)}</p>
                  <button
                    type="button"
                    onClick={() =>
                      set({
                        items: patchItem(data.items, item.id, {
                          name: printedCode(item.name) ?? item.name,
                          fullName: item.fullName || item.name.trim(),
                        }),
                      })
                    }
                  >
                    Use this code
                  </button>
                </div>
              ) : null}
              <div className="grid-4">
                <Field label="Type">
                  <select
                    value={item.kind}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          kind: e.target.value as LineItem["kind"],
                        }),
                      })
                    }
                  >
                    <option value="standard">Standard</option>
                    <option value="qty">Quantity</option>
                    <option value="weight">Weight</option>
                    <option value="markdown">Reduced to clear</option>
                  </select>
                </Field>
                <Field label="Tax flag">
                  <select
                    value={item.taxFlag}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          taxFlag: e.target.value as TaxFlag,
                        }),
                      })
                    }
                  >
                    {TAX_FLAGS.map((flag) => (
                      <option key={flag} value={flag}>
                        {flag}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={item.kind === "weight" ? "$ / lb" : "Price"}>
                  <input
                    type="number"
                    step="0.01"
                    value={item.kind === "weight" ? item.pricePerLb : item.price}
                    onChange={(e) =>
                      set({
                        items: patchItem(
                          data.items,
                          item.id,
                          item.kind === "weight"
                            ? { pricePerLb: Number(e.target.value) }
                            : { price: Number(e.target.value) },
                        ),
                      })
                    }
                  />
                </Field>
                {item.kind === "weight" ? (
                  <Field label="Weight (lb)">
                    <input
                      type="number"
                      step="0.01"
                      value={item.weightLb}
                      onChange={(e) =>
                        set({
                          items: patchItem(data.items, item.id, {
                            weightLb: Number(e.target.value),
                          }),
                        })
                      }
                    />
                  </Field>
                ) : (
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
                )}
              </div>
              {item.kind === "markdown" ? (
                <Field label="WAS price">
                  <input
                    type="number"
                    step="0.01"
                    value={item.wasPrice}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          wasPrice: Number(e.target.value),
                        }),
                      })
                    }
                  />
                </Field>
              ) : null}
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => set({ items: [...data.items, emptyItem()] })}
        >
          Add item
        </button>
      </section>

      <section>
        <h2>Tax & payment</h2>
        <div className="grid-4">
          <Field label="TAX 1 %">
            <input
              type="number"
              step="0.001"
              value={data.tax1Rate}
              onChange={(e) => set({ tax1Rate: Number(e.target.value) })}
            />
          </Field>
          <Field label="Show TAX 2">
            <select
              value={data.showTax2 ? "yes" : "no"}
              onChange={(e) => set({ showTax2: e.target.value === "yes" })}
            >
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </Field>
          <Field label="TAX 2 %">
            <input
              type="number"
              step="0.001"
              value={data.tax2Rate}
              onChange={(e) => set({ tax2Rate: Number(e.target.value) })}
              disabled={!data.showTax2}
            />
          </Field>
          <Field label="Tender amount">
            <input
              value={data.tendAmount}
              onChange={(e) => set({ tendAmount: e.target.value })}
              placeholder="Exact total"
            />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Payment">
            <select
              value={data.paymentMethod}
              onChange={(e) =>
                set({
                  paymentMethod: e.target.value as ReceiptData["paymentMethod"],
                })
              }
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date / time">
            <div className="split">
              <input
                type="date"
                value={data.date}
                onChange={(e) => set({ date: e.target.value })}
              />
              <input
                type="time"
                step="1"
                value={data.time.length === 5 ? `${data.time}:00` : data.time}
                onChange={(e) => {
                  const v = e.target.value;
                  set({ time: v.length === 5 ? `${v}:00` : v });
                }}
              />
            </div>
          </Field>
        </div>
      </section>

      <section>
        <h2>Card / EFT block</h2>
        <div className="grid-4">
          <Field label="Last 4">
            <input
              maxLength={4}
              value={data.cardLast4}
              onChange={(e) => set({ cardLast4: e.target.value })}
            />
          </Field>
          <Field label="Account flag">
            <input
              value={data.accountFlag}
              onChange={(e) => set({ accountFlag: e.target.value })}
            />
          </Field>
          <Field label="REF #">
            <input
              value={data.refNumber}
              onChange={(e) => set({ refNumber: e.target.value })}
            />
          </Field>
          <Field label="APPL CODE">
            <input
              value={data.approvalCode}
              onChange={(e) => set({ approvalCode: e.target.value })}
            />
          </Field>
          <Field label="NETWORK ID">
            <input
              value={data.networkId}
              onChange={(e) => set({ networkId: e.target.value })}
            />
          </Field>
          <Field label="TERMINAL #">
            <input
              value={data.terminalId}
              onChange={(e) => set({ terminalId: e.target.value })}
            />
          </Field>
          <Field label="AID">
            <input
              value={data.aid}
              onChange={(e) => set({ aid: e.target.value })}
            />
          </Field>
          <Field label="EMV TC">
            <input
              value={data.emvTc}
              onChange={(e) => set({ emvTc: e.target.value })}
            />
          </Field>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={data.pinVerified}
            onChange={(e) => set({ pinVerified: e.target.checked })}
          />
          Pin verified
        </label>
      </section>

      <section>
        <h2>Footer</h2>
        <div className="grid-2">
          <Field label="TC# (auto from ST/TE/TR/date/time, override OK)">
            <input
              value={data.tcNumber}
              onChange={(e) => set({ tcNumber: e.target.value })}
              inputMode="numeric"
              maxLength={20}
            />
          </Field>
          <Field label="Survey ID (editable)">
            <input
              value={data.surveyId}
              onChange={(e) => set({ surveyId: e.target.value })}
            />
          </Field>
          <Field label="QR URL">
            <input
              value={data.qrUrl}
              onChange={(e) => set({ qrUrl: e.target.value })}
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
              checked={data.surveyEnabled}
              onChange={(e) => set({ surveyEnabled: e.target.checked })}
            />
            Survey header
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.dashedRule}
              onChange={(e) => set({ dashedRule: e.target.checked })}
            />
            Dashed rule
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showWalmartPay}
              onChange={(e) => set({ showWalmartPay: e.target.checked })}
            />
            Walmart+ QR
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showCustomerCopy}
              onChange={(e) => set({ showCustomerCopy: e.target.checked })}
            />
            Customer copy
          </label>
        </div>
      </section>
    </form>
  );
}
