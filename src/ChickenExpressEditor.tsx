import type { ReactNode } from "react";
import {
  emptyChickenItem,
  type ChickenExpressData,
  type ChickenItem,
} from "./chickenExpress";

type Props = {
  data: ChickenExpressData;
  onChange: (next: ChickenExpressData) => void;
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

function patchItem(
  items: ChickenItem[],
  id: string,
  patch: Partial<ChickenItem>,
): ChickenItem[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function ChickenExpressEditor({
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
  const set = (patch: Partial<ChickenExpressData>) =>
    onChange({ ...data, ...patch });

  return (
    <form className="editor" onSubmit={(e) => e.preventDefault()}>
      <header className="editor-head">
        <p className="eyebrow">Thermal template</p>
        <h1>Chicken Express ticket</h1>
        <p className="lede">
          Kitchen / guest ticket from the League City scan. Edit the store,
          order, and combo lines — the live preview updates as you type.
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
              checked={data.showStore}
              onChange={(e) => set({ showStore: e.target.checked })}
            />
            Store block
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showStars}
              onChange={(e) => set({ showStars: e.target.checked })}
            />
            Asterisk rule
          </label>
        </div>
      </section>

      <section>
        <h2>Order meta</h2>
        <div className="grid-4">
          <Field label="REGISTER #">
            <input
              value={data.registerNumber}
              onChange={(e) => set({ registerNumber: e.target.value })}
            />
          </Field>
          <Field label="Ordr#">
            <input
              value={data.orderNumber}
              onChange={(e) => set({ orderNumber: e.target.value })}
            />
          </Field>
          <Field label="Seat">
            <input
              value={data.seat}
              onChange={(e) => set({ seat: e.target.value })}
            />
          </Field>
          <Field label="TOTAL">
            <input
              value={data.total}
              onChange={(e) => set({ total: e.target.value })}
            />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Date / time">
            <div className="split">
              <input
                type="date"
                value={data.date}
                onChange={(e) => set({ date: e.target.value })}
              />
              <input
                type="time"
                value={data.time.length === 5 ? data.time : data.time.slice(0, 5)}
                onChange={(e) => set({ time: e.target.value })}
              />
            </div>
          </Field>
          <Field label="HERE mark">
            <input
              value={data.hereMark}
              onChange={(e) => set({ hereMark: e.target.value })}
            />
          </Field>
        </div>
        <div className="checks">
          <label className="check">
            <input
              type="checkbox"
              checked={data.showRegister}
              onChange={(e) => set({ showRegister: e.target.checked })}
            />
            Register / Ordr
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showPaid}
              onChange={(e) => set({ showPaid: e.target.checked })}
            />
            PAID
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showHere}
              onChange={(e) => set({ showHere: e.target.checked })}
            />
            HERE
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showSeat}
              onChange={(e) => set({ showSeat: e.target.checked })}
            />
            Seat
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={data.showTotal}
              onChange={(e) => set({ showTotal: e.target.checked })}
            />
            TOTAL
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
                <Field label="Qty (e.g. &lt;3pc&gt; or (2))">
                  <input
                    value={item.qty}
                    onChange={(e) =>
                      set({
                        items: patchItem(data.items, item.id, {
                          qty: e.target.value,
                        }),
                      })
                    }
                  />
                </Field>
                <Field label="Name">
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
              </div>
              <Field label="Modifiers (one per line)">
                <textarea
                  rows={4}
                  value={item.modifiers}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, {
                        modifiers: e.target.value,
                      }),
                    })
                  }
                />
              </Field>
              <label className="check">
                <input
                  type="checkbox"
                  checked={item.ruleAfter}
                  onChange={(e) =>
                    set({
                      items: patchItem(data.items, item.id, {
                        ruleAfter: e.target.checked,
                      }),
                    })
                  }
                />
                Dashed rule after this item
              </label>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => set({ items: [...data.items, emptyChickenItem()] })}
        >
          Add item
        </button>
      </section>

      <section>
        <h2>Type</h2>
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
      </section>
    </form>
  );
}
