function getByPath(data: Record<string, unknown>, key: string): unknown {
  return data[key];
}

export function resolveBlockText(
  content: string | undefined,
  binding: string | undefined,
  data: Record<string, unknown>,
): string {
  if (content?.includes("{")) {
    return content.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => {
      const v = getByPath(data, key);
      return v === undefined || v === null ? "" : String(v);
    });
  }
  if (binding && !content) {
    const keys = binding.split(",").map((k) => k.trim());
    const parts = keys
      .map((key) => {
        const v = getByPath(data, key);
        if (v === undefined || v === null) return "";
        if (Array.isArray(v)) return "";
        return String(v);
      })
      .filter(Boolean);
    if (parts.length) return parts.join(" ");
  }
  return content ?? "";
}

export type TypographyCSS = {
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string;
  fontStyle?: string;
  lineHeight?: string;
  letterSpacing?: string;
  textTransform?: string;
  color?: string;
  transform?: string;
};

export function typographyStyleToken(
  token: Record<string, unknown> | undefined,
): TypographyCSS {
  if (!token) return {};
  return {
    fontFamily: token.fontFamily
      ? `${String(token.fontFamily)}, ${String(token.fallback ?? "monospace")}`
      : undefined,
    fontSize: token.fontSize as string | undefined,
    fontWeight: token.fontWeight as string | undefined,
    fontStyle: token.fontStyle as string | undefined,
    lineHeight: token.lineHeight as string | undefined,
    letterSpacing: token.letterSpacing as string | undefined,
    textTransform: token.textTransform as string | undefined,
    color: token.color as string | undefined,
    transform:
      typeof token.scaleX === "number" && token.scaleX !== 1
        ? `scaleX(${token.scaleX})`
        : undefined,
  };
}