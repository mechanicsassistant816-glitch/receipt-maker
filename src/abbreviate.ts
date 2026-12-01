/**
 * Best-effort Walmart-style receipt name.
 * The register's private table is not public. This packs brand, variant,
 * and size into the 13-character item slot used on the scanned ticket.
 */

const COLS = 13;

const BRANDS: { re: RegExp; code: string }[] = [
  { re: /\bGREAT\s+VALUE\b/, code: "GV" },
  { re: /\bPARENTS\s+CHOICE\b/, code: "PC" },
  { re: /\bSAMS\s+CHOICE\b/, code: "SC" },
  { re: /\bMEMBERS\s+MARK\b/, code: "MM" },
  { re: /\bFRESHNESS\s+GUARANTEED\b/, code: "FG" },
  { re: /\bBETTER\s+HOMES(?:\s+AND\s+GARDENS)?\b/, code: "BHG" },
  { re: /\bOZARK\s+TRAIL\b/, code: "OT" },
  { re: /\bMAINSTAYS\b/, code: "MS" },
  { re: /\bHYPER\s+TOUGH\b/, code: "HT" },
  { re: /\bSPRING\s+VALLEY\b/, code: "SV" },
  { re: /\bWHITE\s+CLOUD\b/, code: "WC" },
  { re: /\bMOUNTAIN\s+DEW\b/, code: "MT DEW" },
  { re: /\bDR\s+PEPPER\b/, code: "DR PEPPER" },
  { re: /\bCOCA\s+COLA\b/, code: "COKE" },
  { re: /\bEQUATE\b/, code: "EQT" },
  { re: /\bMARKETSIDE\b/, code: "MKTS" },
];

const PHRASES: { re: RegExp; code: string }[] = [
  { re: /\bULTRA\s+SOFT\b/, code: "ULSOF" },
  { re: /\bULTRA\s+STRONG\b/, code: "ULSTR" },
  { re: /\bSOFT\s+AND\s+STRONG\b/, code: "SFSTR" },
  { re: /\bSUGAR\s+FREE\b/, code: "SF" },
  { re: /\bGLUTEN\s+FREE\b/, code: "GF" },
  { re: /\bFAT\s+FREE\b/, code: "FF" },
  { re: /\bREDUCED\s+FAT\b/, code: "RF" },
  { re: /\bLOW\s+FAT\b/, code: "LF" },
  { re: /\bUNSCENTED\b/, code: "UNSC" },
  { re: /\bFAMILY\s+SIZE\b/, code: "FAM" },
  { re: /\bORGANIC\b/, code: "ORG" },
];

const FILLER = new Set([
  "THE", "AND", "WITH", "OF", "FOR", "A", "AN", "IN", "ON", "BY", "TO", "FROM", "OR",
]);

const NOISE = new Set([
  "TOILET", "PAPER", "BATH", "TISSUE", "PREMIUM", "PROACTIVE", "HEALTHY", "HEALTH",
  "ADULT", "SELECT", "CLASSIC", "ORIGINAL", "FLAVOR", "FLAVORED", "BAG", "BOX",
  "CAN", "CANS", "BOTTLE", "BOTTLES", "COUNT", "PACK", "PACKS", "ROLL", "ROLLS",
  "MEGA", "SIZE",
]);

type Kind = "brand" | "code" | "desc" | "size";
type Tok = { text: string; kind: Kind };

export function normalizeProductText(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " AND ")
    .replace(/[^A-Z0-9.%]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extract(
  text: string,
  re: RegExp,
  into: string[],
  fmt: (match: RegExpMatchArray) => string,
): string {
  const found = [...text.matchAll(re)];
  if (!found.length) return text;
  for (const match of found) into.push(fmt(match));
  return text.replace(re, " ").replace(/\s+/g, " ").trim();
}

function num(value: string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  if (Number.isInteger(n)) return String(n);
  const rounded = Math.round(n * 10) / 10;
  return String(rounded);
}

function takeSizes(input: string): { rest: string; variant: string[]; pack: string[] } {
  let text = input;
  const variant: string[] = [];
  const pack: string[] = [];
  text = extract(text, /\b(\d+(?:\.\d+)?)\s*%/g, variant, (m) => `${num(m[1])}%`);
  text = extract(text, /\b(\d+)\s+MEGA(?:\s+ROLLS?)?\b/g, pack, (m) => `${m[1]}M`);
  text = extract(text, /\b(\d+)\s+DOUBLE\s+ROLLS?\b/g, pack, (m) => `${m[1]}DR`);
  text = extract(text, /\b(\d+(?:\.\d+)?)\s+(?:FL\s+)?OZ\b/g, pack, (m) => `${num(m[1])}OZ`);
  text = extract(text, /\b(\d+(?:\.\d+)?)\s+(?:LBS?|POUNDS?)\b/g, pack, (m) => `${num(m[1])}LB`);
  text = extract(text, /\b(\d+(?:\.\d+)?)\s+(?:GALLONS?|GAL)\b/g, pack, (m) => `${num(m[1])}GAL`);
  text = extract(text, /\b(\d+)\s+MG\b/g, pack, (m) => `${m[1]}MG`);
  text = extract(text, /\b(\d+)\s+(?:PK|PACK|PACKS)\b/g, pack, (m) => `${m[1]}PK`);
  text = extract(text, /\b(\d+)\s+(?:CT|COUNT)\b/g, pack, (m) => `${m[1]}CT`);
  text = extract(text, /\b(\d+)\s+ROLLS?\b/g, pack, (m) => `${m[1]}RL`);
  text = extract(text, /\b(\d+(?:\.\d+)?)(ML|PK|CT|LB|OZ|GAL|RL|MG)\b/g, pack, (m) => `${num(m[1])}${m[2]}`);
  text = extract(text, /\b(\d+)M\b/g, pack, (m) => `${m[1]}M`);
  return { rest: text, variant, pack };
}

function squeeze(word: string): string {
  if (word.length <= 3) return word.slice(0, -1);
  if (word.endsWith("S") && !word.endsWith("SS")) return word.slice(0, -1);
  for (let i = word.length - 1; i >= 1; i -= 1) {
    if ("AEIOU".includes(word[i])) return word.slice(0, i) + word.slice(i + 1);
  }
  return word.slice(0, -1);
}

function joined(tokens: Tok[], spaced: boolean): string {
  return tokens
    .map((token) => token.text)
    .filter(Boolean)
    .join(spaced ? " " : "");
}

function fit(tokens: Tok[], cols: number): string {
  const desc = () => tokens.filter((token) => token.kind === "desc");

  const shrinkWhile = (spaced: boolean, min: number) => {
    let guard = 0;
    while (joined(tokens, spaced).length > cols && guard < 80) {
      guard += 1;
      const target = desc()
        .filter((token) => token.text.length > min)
        .sort((a, b) => b.text.length - a.text.length)[0];
      if (!target) break;
      const next = squeeze(target.text);
      if (!next || next === target.text) break;
      target.text = next;
    }
  };

  if (joined(tokens, true).length <= cols) return joined(tokens, true);
  shrinkWhile(true, 3);

  if (tokens.some((token) => token.kind === "size" && token.text.includes("%"))) {
    const rf = tokens.findIndex((token) => token.text === "RF");
    if (rf >= 0 && joined(tokens, true).length > cols) tokens.splice(rf, 1);
  }

  if (joined(tokens, true).length > cols) {
    for (const token of tokens) {
      if (token.kind === "size" && /^1[A-Z]/.test(token.text)) {
        token.text = token.text.slice(1);
        if (joined(tokens, true).length <= cols) break;
      }
    }
  }

  while (joined(tokens, true).length > cols && tokens.filter((token) => token.kind === "size").length > 1) {
    const index = tokens.findIndex((token) => token.kind === "size");
    if (index < 0) break;
    tokens.splice(index, 1);
  }

  for (const token of tokens) {
    if (token.kind === "brand" && token.text.includes(" ") && joined(tokens, true).length > cols) {
      token.text = token.text.replace(/\s+/g, "");
    }
  }

  if (joined(tokens, true).length <= cols) return joined(tokens, true);
  if (joined(tokens, false).length <= cols) return joined(tokens, false);

  shrinkWhile(false, 1);
  const mashed = joined(tokens, false);
  return mashed.slice(0, cols);
}

export function abbreviateReceiptName(title: string, brand = "", cols = COLS): string {
  let text = normalizeProductText(title);
  const extra = normalizeProductText(brand);
  if (extra && !text.includes(extra)) text = `${extra} ${text}`;
  let brandCode = "";
  for (const entry of BRANDS) {
    if (!entry.re.test(text)) continue;
    brandCode = entry.code;
    text = text.replace(entry.re, " ").replace(/\s+/g, " ").trim();
    break;
  }

  const phrases: string[] = [];
  for (const entry of PHRASES) {
    if (!entry.re.test(text)) continue;
    phrases.push(entry.code);
    text = text.replace(entry.re, " ").replace(/\s+/g, " ").trim();
  }

  const sizes = takeSizes(text);
  text = sizes.rest;

  const words = text.split(/\s+/).filter((word) => word && !FILLER.has(word));
  const meaningful = words.filter((word) => !NOISE.has(word));
  const kept =
    meaningful.length > 0 ? meaningful : phrases.length > 0 ? [] : words;

  const tokens: Tok[] = [
    ...(brandCode ? [{ text: brandCode, kind: "brand" as const }] : []),
    ...phrases.map((code) => ({ text: code, kind: "code" as const })),
    ...sizes.variant.map((code) => ({ text: code, kind: "size" as const })),
    ...kept.map((word) => ({ text: word, kind: "desc" as const })),
    ...sizes.pack.map((code) => ({ text: code, kind: "size" as const })),
  ];

  return fit(tokens, cols);
}
