import { useState } from "react";
import { abbreviateReceiptName } from "./abbreviate";
import { emptyItem, type LineItem } from "./receipt";

type Hit = {
  upc: string;
  title: string;
  brand: string;
  price: number | null;
  walmart: boolean;
};

type Props = {
  onAdd: (item: LineItem) => void;
};

export function ProductSearch({ onAdd }: Props) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function search() {
    const q = query.trim();
    if (q.length < 2) {
      setError("Type at least 2 characters.");
      return;
    }
    setBusy(true);
    setError("");
    setNote("");
    try {
      const response = await fetch(`/api/products?q=${encodeURIComponent(q)}`);
      const body = (await response.json()) as {
        ok?: boolean;
        message?: string;
        remaining?: number | null;
        results?: Hit[];
      };
      if (!response.ok || !body.ok) {
        setHits([]);
        setError(body.message || "Lookup failed.");
        return;
      }
      const results = body.results ?? [];
      setHits(results);
      setRemaining(typeof body.remaining === "number" ? body.remaining : null);
      if (results.length === 0) {
        setNote("No Walmart listing came back for that search.");
      }
    } catch {
      setHits([]);
      setError("Lookup failed. Run the app from the dev server so /api/products is available.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="product-search">
      <p className="hint">
        Search a product name. UPCs come from UPCitemdb listings sold on Walmart.
        The receipt code is a 13-character fit — brand, variant, then size — in the
        same style as the register. It is not Walmart's private abbreviation table.
      </p>
      <div className="product-search-row">
        <input
          value={query}
          placeholder="Great Value ultra soft toilet paper"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void search();
            }
          }}
        />
        <button
          className="btn primary"
          type="button"
          disabled={busy}
          onClick={() => void search()}
        >
          {busy ? "Searching…" : "Find UPC"}
        </button>
      </div>
      {error ? <p className="printer-status bad">{error}</p> : null}
      {note ? <p className="hint">{note}</p> : null}
      {remaining != null ? (
        <p className="hint">
          {remaining} free lookups left today. A repeated search uses the cached result.
        </p>
      ) : null}
      {hits.length > 0 ? (
        <ul className="product-hits">
          {hits.map((hit) => {
            const code = abbreviateReceiptName(hit.title, hit.brand);
            return (
              <li key={hit.upc}>
                <div>
                  <strong className="product-code">{code}</strong>
                  <span className="product-title">{hit.title}</span>
                  <span className="hint">
                    UPC {hit.upc}
                    {hit.price != null ? ` · $${hit.price.toFixed(2)}` : ""}
                    {hit.walmart ? " · Walmart listing" : ""}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    onAdd({
                      ...emptyItem(),
                      name: code,
                      fullName: hit.title,
                      upc: hit.upc,
                      price: hit.price ?? 0,
                    })
                  }
                >
                  Add
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
