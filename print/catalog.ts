export type CatalogHit = {
  upc: string;
  title: string;
  brand: string;
  price: number | null;
  walmart: boolean;
};

export type CatalogResult = {
  ok: true;
  source: "upcitemdb";
  remaining: number | null;
  results: CatalogHit[];
};

type Offer = {
  merchant?: string;
  domain?: string;
  title?: string;
  price?: number | string;
};

type RemoteItem = {
  ean?: string;
  upc?: string;
  title?: string;
  brand?: string;
  offers?: Offer[];
};

const ENDPOINT = "https://api.upcitemdb.com/prod/trial/search";
const TTL_MS = 60 * 60 * 1000;
const cache = new Map<string, { at: number; value: CatalogResult }>();

export class CatalogError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function upc12(value: string | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.length >= 12) return digits.slice(-12);
  return digits.padStart(12, "0");
}

function money(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

function clean(value: string | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function isWalmart(offer: Offer): boolean {
  const blob = `${offer.domain ?? ""} ${offer.merchant ?? ""}`.toLowerCase();
  return blob.includes("walmart") || blob.includes("wal-mart");
}

function toHit(item: RemoteItem): CatalogHit | null {
  const upc = upc12(item.upc || item.ean);
  if (!upc || /^0+$/.test(upc)) return null;
  const offer = (item.offers ?? []).find(isWalmart);
  const title = clean(offer?.title) || clean(item.title);
  if (!title) return null;
  return {
    upc,
    title,
    brand: clean(item.brand),
    price: money(offer?.price),
    walmart: Boolean(offer),
  };
}

export async function searchWalmartProducts(query: string): Promise<CatalogResult> {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 80);
  if (q.length < 2) {
    throw new CatalogError("Type at least 2 characters.", 400);
  }

  const key = q.toLowerCase();
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;

  const url = `${ENDPOINT}?s=${encodeURIComponent(q)}&match_mode=0&type=product`;
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "receipt-maker/1.0",
    },
  });

  const remainingHeader = response.headers.get("x-ratelimit-remaining");
  const remaining = remainingHeader == null ? null : Number(remainingHeader);

  if (response.status === 429) {
    throw new CatalogError(
      "UPC lookup limit reached for today. The free upcitemdb trial allows 100 searches a day.",
      429,
    );
  }
  if (!response.ok) {
    throw new CatalogError(`UPC lookup failed (${response.status}).`, 502);
  }

  const body = (await response.json()) as { items?: RemoteItem[] };
  const hits = (body.items ?? [])
    .map(toHit)
    .filter((hit): hit is CatalogHit => hit !== null);

  const seen = new Set<string>();
  const unique = hits.filter((hit) => {
    if (seen.has(hit.upc)) return false;
    seen.add(hit.upc);
    return true;
  });

  const walmart = unique.filter((hit) => hit.walmart);
  const results = (walmart.length > 0 ? walmart : unique).slice(0, 8);
  const value: CatalogResult = {
    ok: true,
    source: "upcitemdb",
    remaining: Number.isFinite(remaining) ? remaining : null,
    results,
  };
  cache.set(key, { at: Date.now(), value });
  return value;
}
