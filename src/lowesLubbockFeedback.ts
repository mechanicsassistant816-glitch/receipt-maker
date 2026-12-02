/** Width of top/bottom rules and side-rail box (scan ~42; extra spread for rail gap). */
export const LW_LUBBOCK_FEEDBACK_FRAME_CH = 44;

/** Space between vertical * rails and interior copy. */
export const LW_LUBBOCK_FEEDBACK_RAIL_GAP_CH = 1.25;

/** Vertical spacing between stacked * on each side rail. */
export const LW_LUBBOCK_FEEDBACK_RAIL_LINE_STEP_EM = 1.22;
export const LW_LUBBOCK_FEEDBACK_RAIL_STAR_GAP_EM = 0.2;

/** Scan copy: two spaces between YOUR and ID. */
export const LW_LUBBOCK_YOUR_ID_LABEL = "YOUR  ID #";

export type LowesFeedbackLine =
  | { kind: "blank" }
  | { kind: "text"; text: string; tone?: "strong" | "fine" };

/** Scan-matched 42-col rows (template.html) from ONE OF FIVE $500 through foot. */
const LUBBOCK_FEEDBACK_TAIL_FRAMED: Record<number, string> = {
  2: "*ONE OF FIVE $500 WINNERS DRAWN MONTHLY! *",
  3: "*      ¡ENTRE EN EL SORTEO MENSUAL       *",
  4: "*PARA SER UNO DE LOS CINCO GANAD.DE $500! *",
  6: "*   ENTER BY COMPLETING A SHORT SURVEY   *",
  10: "* NO PURCHASE NECESSARY TO ENTER OR WIN. *",
};

const LUBBOCK_FEEDBACK_HEAD_FRAMED: Record<number, string> = {
  0: "*          SHARE YOUR FEEDBACK!          *",
  1: "*        ENTER FOR A CHANCE TO BE        *",
};

function frameCenter(text: string, width = LW_LUBBOCK_FEEDBACK_FRAME_CH): string {
  const inner = Math.max(0, width - 2);
  const t = text.slice(0, inner);
  const pad = inner - t.length;
  const left = Math.floor(pad / 2);
  const right = pad - left;
  return `*${" ".repeat(left)}${t}${" ".repeat(right)}*`.slice(0, width);
}

/** Inner text between the framing asterisks (padding spaces kept). */
export function feedbackFramedBody(framed: string): string {
  if (framed.length >= 2 && framed.startsWith("*") && framed.endsWith("*")) {
    return framed.slice(1, -1);
  }
  return framed;
}

/** Rows 0–1 define the box width; tail rows use the same framed width as the scan. */
export function lubbockFeedbackFramedLine(
  srcIndex: number,
  plainText: string,
  surveyId: string,
): string {
  const head = LUBBOCK_FEEDBACK_HEAD_FRAMED[srcIndex];
  if (head) return head;
  const tail = LUBBOCK_FEEDBACK_TAIL_FRAMED[srcIndex];
  if (tail) return tail;
  if (srcIndex === 9) {
    const id =
      surveyId.trim() ||
      plainText.replace(/^YOUR\s+ID #\s*/i, "").trim();
    return frameCenter(
      id ? `${LW_LUBBOCK_YOUR_ID_LABEL}${id}` : plainText,
    );
  }
  if (srcIndex === 7) {
    return "*WITHIN ONE WEEK AT: www.lowes.com/survey *";
  }
  if (srcIndex === 11) {
    return "*VOID WHERE PROHIBITED. MUST BE 18 OR OLDER TO ENTER. *";
  }
  if (srcIndex === 12) {
    return "*OFFICIAL RULES & WINNERS AT: www.lowes.com/survey *";
  }
  return frameCenter(plainText);
}
/** Lubbock #0271 scan (2026-11-30) — fixed line breaks inside the asterisk frame. */
export const LOWES_LUBBOCK_FEEDBACK_LINES: LowesFeedbackLine[] = [
  { kind: "text", text: "SHARE YOUR FEEDBACK!", tone: "strong" },
  { kind: "text", text: "ENTER FOR A CHANCE TO BE", tone: "strong" },
  { kind: "text", text: "ONE OF FIVE $500 WINNERS DRAWN MONTHLY!", tone: "strong" },
  { kind: "text", text: "¡ENTRE EN EL SORTEO MENSUAL", tone: "strong" },
  {
    kind: "text",
    text: "PARA SER UNO DE LOS CINCO GANADORES DE $500!",
    tone: "strong",
  },
  { kind: "blank" },
  { kind: "text", text: "ENTER BY COMPLETING A SHORT SURVEY" },
  {
    kind: "text",
    text: "WITHIN ONE WEEK AT: www.lowes.com/survey",
    tone: "strong",
  },
  { kind: "blank" },
  { kind: "text", text: "YOUR  ID #710123 027173 345371.", tone: "strong" },
  {
    kind: "text",
    text: "NO PURCHASE NECESSARY TO ENTER OR WIN.",
    tone: "fine",
  },
  {
    kind: "text",
    text: "VOID WHERE PROHIBITED. MUST BE 18 OR OLDER TO ENTER.",
    tone: "fine",
  },
  {
    kind: "text",
    text: "OFFICIAL RULES & WINNERS AT: www.lowes.com/survey",
    tone: "fine",
  },
];