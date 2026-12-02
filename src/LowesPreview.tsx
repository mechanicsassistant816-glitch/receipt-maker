import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import JsBarcode from "jsbarcode";
import { QRCodeSVG } from "qrcode.react";
import lwLogoHouse from "./assets/lw-logo-house.png";
import {
  LW_LUBBOCK_SCALE_X,
  lwLubbockAfterCaptionDropPx,
  lwLubbockAddressMtPx,
  lwLubbockCityMtPx,
  lwLubbockSaleMtPx,
  lwLubbockItemsMtPx,
  lwLubbockAmtShiftLeftPx,
  lwLubbockItemIndentPx,
  lwLubbockTotalsMtPx,
  lwLubbockInvoiceExtraMtPx,
  lwLubbockTotRowGapPx,
  lwLubbockStampMtPx,
  lwLubbockFooterDropPx,
  lwLubbockCaptionMtPx,
  lwLubbockPostLogoDropPx,
  lwLubbockQrMtPx,
  lwLubbockQrSizePx,
  lwLubbockLogoTopCropPx,
} from "./scanCalibrate";
import { MoveableBlock } from "./MoveableBlock";
import {
  getPose,
  itemLayoutId,
  lubbockBlockIsLocked,
  poseForLubbockScan,
  type LayoutPose,
} from "./layout";
import {
  formatLowesDate,
  formatLowesPhone,
  formatLowesTime,
  formatLowesTime12,
  LOWES_LUBBOCK_FEEDBACK_LINES,
  lwAsteriskBoxBlank,
  lwAsteriskRule,
  lowesDiscountEach,
  lowesLineTotal,
  lowesQty,
  lowesTotals,
  lowesTrackingPx,
  type LowesData,
  type LowesItem,
} from "./lowes";
import { lowesScanTokens } from "./scanCalibrate";
import {
  FOOT_FEEDBACK_RAIL_LEFT_ID,
  FOOT_FEEDBACK_RAIL_RIGHT_ID,
  FOOT_FEEDBACK_RULE_BOTTOM_ID,
  FOOT_FEEDBACK_RULE_ID,
  LW_LUBBOCK_FEEDBACK_RAIL_LINES,
  footFeedbackLineId,
  isLubbockLineAdjustLocked,
  lineIdForItem,
  linePartStyle,
  type LinePartId,
} from "./lineAdjust";
import {
  feedbackFramedBody,
  LW_LUBBOCK_FEEDBACK_FRAME_CH,
  LW_LUBBOCK_FEEDBACK_RAIL_GAP_CH,
  LW_LUBBOCK_FEEDBACK_RAIL_LINE_STEP_EM,
  LW_LUBBOCK_FEEDBACK_RAIL_STAR_GAP_EM,
  lubbockFeedbackFramedLine,
} from "./lowesLubbockFeedback";

type LinePickProps = {
  style?: CSSProperties;
  className?: string;
  "data-lw-line"?: string;
  "data-lw-part"?: LinePartId;
  onPointerDown?: (e: React.PointerEvent) => void;
};

type Props = {
  data: LowesData;
  selectedIds: string[];
  onSelect: (id: string, additive: boolean) => void;
  onClearSelection: () => void;
  onMoveStart: (id: string) => void;
  onMove: (dx: number, dy: number) => void;
  onPose: (id: string, pose: LayoutPose) => void;
  selectedLineParts?: Array<{ lineId: string; part: LinePartId }>;
  onLinePartPointerDown?: (
    e: React.PointerEvent,
    lineId: string,
    part: LinePartId,
  ) => void;
};

function money(n: number): string {
  return n.toFixed(2);
}

function dollars(n: number, scanLayout: boolean): string {
  return scanLayout ? money(n) : `$${money(n)}`;
}

function taxPercent(rate: number): string {
  return Number(rate.toFixed(3)).toString();
}

function LowesLubbockQrStrip({
  showQr,
  qrUrl,
  rewardsCaption,
  wrap = true,
}: {
  showQr: boolean;
  qrUrl: string;
  rewardsCaption: string;
  wrap?: boolean;
}) {
  const qrPx = lwLubbockQrSizePx();
  if (!showQr || !qrUrl.trim()) return null;
  const body = (
    <>
      <QRCodeSVG
        className="lw-mylc-qr"
        value={qrUrl.trim()}
        size={qrPx}
        level="M"
        marginSize={0}
        bgColor="#fffdf6"
        fgColor="#000000"
      />
      {rewardsCaption.trim() ? (
        <p className="lw-mylc-caption">{rewardsCaption.trim()}</p>
      ) : null}
    </>
  );
  return wrap ? (
    <div className="lw-header-lockup lw-header-lockup--qr">{body}</div>
  ) : (
    body
  );
}

function LowesLubbockHeader({
  showQr,
  qrUrl,
  rewardsCaption,
}: {
  showQr: boolean;
  qrUrl: string;
  rewardsCaption: string;
}) {
  return (
    <div className="lw-header-lockup">
      <div className="lw-logo-card">
        <img
          className="lw-logo-house"
          src={lwLogoHouse}
          alt=""
          draggable={false}
        />
      </div>
      <LowesLubbockQrStrip
        showQr={showQr}
        qrUrl={qrUrl}
        rewardsCaption={rewardsCaption}
        wrap={false}
      />
    </div>
  );
}

function LowesShareFeedback({
  surveyId,
  spanLine,
}: {
  surveyId: string;
  spanLine?: (
    lineId: string,
    part: LinePartId,
    className: string,
    child: ReactNode,
  ) => ReactNode;
}) {
  const id = surveyId.trim();
  const rule = lwAsteriskRule(LW_LUBBOCK_FEEDBACK_FRAME_CH);
  const headMeasureRef = useRef<HTMLDivElement>(null);
  const [tailWidthPx, setTailWidthPx] = useState<number | null>(null);

  const rows = LOWES_LUBBOCK_FEEDBACK_LINES.map((row, srcIndex) => {
    if (row.kind === "blank") {
      return {
        srcIndex,
        line: lwAsteriskBoxBlank(LW_LUBBOCK_FEEDBACK_FRAME_CH),
        tone: undefined as "strong" | "fine" | undefined,
      };
    }
    const plainText =
      /^YOUR\s+ID #/i.test(row.text) && id
        ? `YOUR  ID #${id}`
        : row.text;
    return {
      srcIndex,
      line: lubbockFeedbackFramedLine(srcIndex, plainText, id),
      tone: row.tone,
    };
  }).filter((row): row is NonNullable<typeof row> => row !== null);

  const headRows = rows.filter((row) => row.srcIndex < 2);
  const tailRows = rows.filter((row) => row.srcIndex >= 2);

  const headLineKey = headRows.map((r) => r.line).join("|");
  useLayoutEffect(() => {
    const slot = headMeasureRef.current;
    if (!slot) return;
    const sample = slot.querySelector<HTMLElement>(".lw-feedback-edge");
    const w = sample?.getBoundingClientRect().width ?? null;
    setTailWidthPx(w && w > 0 ? Math.round(w * 100) / 100 : null);
  }, [id, headLineKey]);

  const framedRuleRow = (lineId: string, className: string, framed: string) => {
    const body = feedbackFramedBody(framed);
    if (spanLine) {
      return (
        <p className={`${className} lw-feedback-edge--parts`}>
          {spanLine(lineId, "starL", "lw-feedback-star", "*")}
          {spanLine(lineId, "label", "lw-feedback-body", body)}
          {spanLine(lineId, "starR", "lw-feedback-star", "*")}
        </p>
      );
    }
    return <p className={className}>{framed}</p>;
  };

  const textOnlyRow = (
    lineId: string,
    className: string,
    framed: string,
    blank = false,
  ) => {
    if (blank) {
      return (
        <p
          className={`${className} lw-feedback-edge lw-feedback-edge--text-only lw-feedback-blank`}
          aria-hidden
        >
          {"\u00a0"}
        </p>
      );
    }
    const text = feedbackFramedBody(framed).trim();
    if (spanLine) {
      return (
        <p
          className={`${className} lw-feedback-edge lw-feedback-edge--text-only`}
        >
          {spanLine(lineId, "label", "lw-feedback-body", text)}
        </p>
      );
    }
    return (
      <p className={`${className} lw-feedback-edge lw-feedback-edge--text-only`}>
        {text}
      </p>
    );
  };

  const railColumn = (lineId: string, side: "l" | "r") => {
    const stars = Array.from({ length: LW_LUBBOCK_FEEDBACK_RAIL_LINES }, () => "*");
    const cls = `lw-feedback-rail lw-feedback-rail--${side}`;
    if (spanLine) {
      return (
        <div className={cls} aria-hidden>
          {stars.map((star, i) => (
            <p key={i} className="lw-feedback-rail-line">
              {spanLine(lineId, "label", "lw-feedback-rail-star", star)}
            </p>
          ))}
        </div>
      );
    }
    return (
      <div className={cls} aria-hidden>
        {stars.map((star, i) => (
          <p key={i} className="lw-feedback-rail-line">
            {star}
          </p>
        ))}
      </div>
    );
  };

  const rowEl = (
    row: (typeof rows)[number],
    displayIndex: number,
    inTail: boolean,
  ) => {
    const cls =
      row.tone === "strong"
        ? "lw-feedback-strong"
        : row.tone === "fine"
          ? "lw-feedback-fine"
          : !inTail && displayIndex === 0
            ? "lw-feedback-head"
            : undefined;
    const extra =
      row.srcIndex === 7 || row.srcIndex === 11 || row.srcIndex === 12
        ? " lw-feedback-age-line"
        : "";
    const className = `lw-feedback-edge${cls ? ` ${cls}` : ""}${extra}`;
    const lineId = footFeedbackLineId(row.srcIndex);
    const isBlank = row.line.startsWith("*") && row.line.endsWith("*") && !row.line.slice(1, -1).trim();
    return (
      <span key={`${row.srcIndex}-${row.line}`}>
        {textOnlyRow(lineId, className, row.line, isBlank)}
      </span>
    );
  };

  return (
    <div
      className="lw-feedback lw-feedback--boxed lw-feedback--side-rails"
      style={
        {
          ["--lw-feedback-ch" as string]: String(LW_LUBBOCK_FEEDBACK_FRAME_CH),
          ["--lw-feedback-rail-gap" as string]: `${LW_LUBBOCK_FEEDBACK_RAIL_GAP_CH}ch`,
          ["--lw-feedback-rail-step" as string]: `${LW_LUBBOCK_FEEDBACK_RAIL_LINE_STEP_EM}em`,
          ["--lw-feedback-rail-star-gap" as string]: `${LW_LUBBOCK_FEEDBACK_RAIL_STAR_GAP_EM}em`,
        } as CSSProperties
      }
    >
      {framedRuleRow(
        FOOT_FEEDBACK_RULE_ID,
        "lw-feedback-edge lw-feedback-rule lw-feedback-rule--top",
        rule,
      )}
      <div className="lw-feedback-head-measure" ref={headMeasureRef}>
        {headRows.map((row, i) => rowEl(row, i, false))}
      </div>
      <div
        className="lw-feedback-body-grid"
        style={
          tailWidthPx != null
            ? ({ ["--lw-feedback-tail-w" as string]: `${tailWidthPx}px` } as CSSProperties)
            : undefined
        }
      >
        {railColumn(FOOT_FEEDBACK_RAIL_LEFT_ID, "l")}
        <div
          className="lw-feedback-tail"
        >
          {tailRows.map((row, i) => rowEl(row, i, true))}
        </div>
        {railColumn(FOOT_FEEDBACK_RAIL_RIGHT_ID, "r")}
      </div>
      {framedRuleRow(
        FOOT_FEEDBACK_RULE_BOTTOM_ID,
        "lw-feedback-edge lw-feedback-rule lw-feedback-rule--end",
        rule,
      )}
    </div>
  );
}

function LowesMark() {
  return (
    <svg className="lw-mark" viewBox="0 0 440 196" aria-hidden="true">
      <path
        d="M220 16 L314 78 H332 V90 H416 V180 H24 V90 H108 V78 H126 Z"
        fill="none"
        stroke="#111"
        strokeWidth="14"
        strokeLinejoin="miter"
      />
      <text
        x="220"
        y="158"
        textAnchor="middle"
        fill="#111"
        fontFamily="Arial Black, Arial, sans-serif"
        fontSize="58"
        fontWeight="900"
        letterSpacing="-1"
      >
        LOWE'S
      </text>
      <text x="376" y="116" fill="#111" fontFamily="Arial, sans-serif" fontSize="15">
        ®
      </text>
    </svg>
  );
}

function LowesBarcode({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !value) return;
    try {
      JsBarcode(node, value, {
        format: "CODE128",
        displayValue: false,
        margin: 0,
        /** Scan bars span 38px @340 (≈64px @576). */
        height: 40,
        width: 1.35,
        background: "transparent",
        lineColor: "#111",
      });
    } catch (error) {
      console.error("Lowe's barcode failed", error);
    }
  }, [value]);
  return <svg ref={ref} className="lw-barcode" preserveAspectRatio="none" />;
}

function ItemLines({
  item,
  scanLayout,
  linePart,
}: {
  item: LowesItem;
  scanLayout: boolean;
  linePart?: (lineId: string, part: LinePartId) => LinePickProps;
}) {
  const qty = lowesQty(item);
  const off = lowesDiscountEach(item);
  const was = item.price + off;
  const lineId = lineIdForItem(item);
  const labelPick = linePart?.(lineId, "label") ?? {};
  const amtPick = linePart?.(lineId, "amt") ?? {};
  return (
    <div className="lw-item">
      <div className="lw-row">
        <span
          className={`lw-desc${labelPick.className ? ` ${labelPick.className}` : ""}`}
          style={labelPick.style}
          data-lw-line={labelPick["data-lw-line"]}
          data-lw-part={labelPick["data-lw-part"]}
          onPointerDown={labelPick.onPointerDown}
        >
          {`${item.itemNumber.trim()} ${item.description.trim()}`.trim()}
        </span>
        <span
          className={`lw-amt${amtPick.className ? ` ${amtPick.className}` : ""}`}
          style={amtPick.style}
          data-lw-line={amtPick["data-lw-line"]}
          data-lw-part={amtPick["data-lw-part"]}
          onPointerDown={amtPick.onPointerDown}
        >
          {dollars(lowesLineTotal(item), scanLayout)}
        </span>
      </div>
      {off > 0 ? (
        <div className="lw-disc">
          <span className="lw-was">{dollars(was, scanLayout)}</span>
          <span className="lw-disc-label">DISCOUNT EACH</span>
          <span className="lw-amt">{`-${dollars(off, scanLayout)}`}</span>
        </div>
      ) : null}
      {qty > 1 ? (
        <div className="lw-each">
          <span>{`${qty} @`}</span>
          <span className="lw-amt">{dollars(item.price, scanLayout)}</span>
        </div>
      ) : null}
      {item.detail.trim()
        ? item.detail
            .split("\n")
            .filter((line) => line.trim())
            .map((line) => (
              <div className="lw-detail" key={line}>
                {line.trim()}
              </div>
            ))
        : null}
    </div>
  );
}

/**
 * Lowe's register slip. The sample is store 0271, Lubbock. The form matches
 * the outlined house mark, dollar prices, tax rate, gift-card tender, and
 * centered policy footer.
 */
export function LowesPreview({
  data,
  selectedIds,
  onSelect,
  onClearSelection,
  onMoveStart,
  onMove,
  onPose,
  selectedLineParts,
  onLinePartPointerDown,
}: Props) {
  const scanLayout = data.scanLayout !== false;
  const lubbockLiveScan =
    scanLayout && data.receiptStyle === "lubbock-live";
  const linePart = useCallback(
    (lineId: string, part: LinePartId): LinePickProps => {
      if (!lubbockLiveScan || isLubbockLineAdjustLocked(lineId)) return {};
      const style = linePartStyle(data.lineAdjust, lineId, part);
      if (!onLinePartPointerDown) {
        return style ? { style, className: "lw-tunable" } : {};
      }
      const selected = selectedLineParts?.some(
        (p) => p.lineId === lineId && p.part === part,
      );
      const primary =
        selectedLineParts?.length &&
        selectedLineParts[selectedLineParts.length - 1].lineId === lineId &&
        selectedLineParts[selectedLineParts.length - 1].part === part;
      return {
        style,
        className: `lw-tunable${selected ? " lw-tune-selected" : ""}${primary ? " lw-tune-primary" : ""}`,
        "data-lw-line": lineId,
        "data-lw-part": part,
        onPointerDown: (e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          onLinePartPointerDown(e, lineId, part);
        },
      };
    },
    [data.lineAdjust, lubbockLiveScan, onLinePartPointerDown, selectedLineParts],
  );
  const spanLine = (lineId: string, part: LinePartId, className: string, child: ReactNode) => {
    const pick = linePart(lineId, part);
    return (
      <span
        className={`${className}${pick.className ? ` ${pick.className}` : ""}`}
        style={pick.style}
        data-lw-line={pick["data-lw-line"]}
        data-lw-part={pick["data-lw-part"]}
        onPointerDown={pick.onPointerDown}
      >
        {child}
      </span>
    );
  };
  const pLine = (lineId: string, className: string, child: ReactNode) => {
    const pick = linePart(lineId, "label");
    return (
      <p
        className={`${className}${pick.className ? ` ${pick.className}` : ""}`}
        style={pick.style}
        data-lw-line={pick["data-lw-line"]}
        data-lw-part={pick["data-lw-part"]}
        onPointerDown={pick.onPointerDown}
      >
        {child}
      </p>
    );
  };

  const bodyP = (lineId: string, className: string, child: ReactNode) =>
    lubbockLiveScan && isLubbockLineAdjustLocked(lineId) ? (
      <p className={className}>{child}</p>
    ) : (
      pLine(lineId, className, child)
    );

  const bodySpan = (
    lineId: string,
    part: LinePartId,
    className: string,
    child: ReactNode,
  ) =>
    lubbockLiveScan && isLubbockLineAdjustLocked(lineId) ? (
      <span className={className}>{child}</span>
    ) : (
      spanLine(lineId, part, className, child)
    );
  const divLine = (lineId: string, className: string, child: ReactNode) => {
    const pick = linePart(lineId, "label");
    return (
      <div
        className={`${className}${pick.className ? ` ${pick.className}` : ""}`}
        style={pick.style}
        data-lw-line={pick["data-lw-line"]}
        data-lw-part={pick["data-lw-part"]}
        onPointerDown={pick.onPointerDown}
      >
        {child}
      </div>
    );
  };
  const postLogoDrop = lubbockLiveScan ? lwLubbockPostLogoDropPx() : 0;
  const scanTokens = lowesScanTokens(data.receiptStyle);
  const fontSize = scanLayout
    ? scanTokens.fontSize
    : Math.max(10, Math.min(14, data.fontSize || 11.5));
  const tracking = scanLayout
    ? lowesTrackingPx(
        fontSize,
        scanTokens.trackingCols,
        340 - scanTokens.paddingLeft - scanTokens.paddingRight,
      )
    : 0;
  const totals = lowesTotals(data);
  const phone = formatLowesPhone(data.phone);
  const saleDate = formatLowesDate(data.date, "-", 2);
  const stampDate = formatLowesDate(data.date, "/", 2);
  const timeLabel = scanLayout
    ? formatLowesTime(data.time)
    : formatLowesTime12(data.time);
  const giftBegin = Math.round(((data.giftBegin || 0) + Number.EPSILON) * 100) / 100;
  const giftEnd = Math.round((giftBegin - totals.total + Number.EPSILON) * 100) / 100;
  const cityLine = [data.address2.trim(), phone].filter(Boolean).join("  ");
  const amt = (n: number) => dollars(n, scanLayout);
  const last4 = data.cardLast4.replace(/\D/g, "").padStart(4, "0").slice(-4);
  const barcodeValue =
    `${data.storeNumber}${data.terminalNumber}${data.transactionNumber}${data.invoiceNumber}`.replace(
      /\s+/g,
      "",
    ) || "0000";

  const block = useCallback(
    (id: string, label: string, children: ReactNode, className?: string) => {
      const raw = getPose(data.layout, id);
      const pose = lubbockLiveScan ? poseForLubbockScan(raw, id) : raw;
      return (
        <MoveableBlock
          id={id}
          label={label}
          pose={pose}
          allowMove={!lubbockLiveScan || !lubbockBlockIsLocked(id)}
          allowResize={!lubbockLiveScan || id === "lwBarcode"}
          selected={selectedIds.includes(id)}
          primary={selectedIds[selectedIds.length - 1] === id}
          onSelect={onSelect}
          onMoveStart={onMoveStart}
          onMove={onMove}
          onPose={onPose}
          className={className}
        >
          {children}
        </MoveableBlock>
      );
    },
    [data.layout, lubbockLiveScan, onMove, onMoveStart, onPose, onSelect, selectedIds],
  );

  return (
    <article
      className={`receipt lw-receipt${scanLayout ? " lw-receipt--scan" : ""} lw-receipt--${data.receiptStyle}`}
      style={
        scanLayout
          ? {
              fontSize: `${fontSize}px`,
              lineHeight: scanTokens.lineHeight,
              ["--receipt-tracking" as string]:
                data.receiptStyle === "lubbock-live" ? "0px" : `${tracking}px`,
              padding: `${scanTokens.paddingTop}px ${scanTokens.paddingRight}px ${scanTokens.paddingBottom}px ${scanTokens.paddingLeft}px`,
              minHeight: `${scanTokens.paperMinHeight}px`,
              ...(data.receiptStyle === "lubbock-live"
                ? {
                    transform: `scaleX(${LW_LUBBOCK_SCALE_X})`,
                    transformOrigin: "center top",
                    ["--lw-scale-x" as string]: String(LW_LUBBOCK_SCALE_X),
                    ["--lw-post-logo-drop" as string]: `${postLogoDrop}px`,
                    ["--lw-qr-mt" as string]: `${lwLubbockQrMtPx()}px`,
                    ["--lw-logo-top-crop" as string]: `${lwLubbockLogoTopCropPx()}px`,
                    ["--lw-caption-mt" as string]: `${lwLubbockCaptionMtPx()}px`,
                    ["--lw-after-caption-drop" as string]: `${lwLubbockAfterCaptionDropPx()}px`,
                    ["--lw-address-mt" as string]: `${lwLubbockAddressMtPx()}px`,
                    ["--lw-city-mt" as string]: `${lwLubbockCityMtPx()}px`,
                    ["--lw-sale-mt" as string]: `${lwLubbockSaleMtPx()}px`,
                    ["--lw-items-mt" as string]: `${lwLubbockItemsMtPx()}px`,
                    ["--lw-amt-shift-left" as string]: `${lwLubbockAmtShiftLeftPx()}px`,
                    ["--lw-item-indent" as string]: `${lwLubbockItemIndentPx()}px`,
                    ["--lw-totals-mt" as string]: `${lwLubbockTotalsMtPx()}px`,
                    ["--lw-invoice-extra-mt" as string]: `${lwLubbockInvoiceExtraMtPx()}px`,
                    ["--lw-tot-row-gap" as string]: `${lwLubbockTotRowGapPx()}px`,
                    ["--lw-stamp-mt" as string]: `${lwLubbockStampMtPx()}px`,
                    ["--lw-footer-drop" as string]: `${lwLubbockFooterDropPx()}px`,
                  }
                : {}),
            }
          : {
              fontSize: `${fontSize}px`,
              ["--receipt-tracking" as string]: "0px",
            }
      }
      aria-label="Lowe's receipt preview"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !event.ctrlKey && !event.metaKey) {
          onClearSelection();
        }
      }}
    >
      {block(
        "lwLogo",
        "Logo",
        scanLayout && data.receiptStyle === "lubbock-live" ? (
          <LowesLubbockHeader
            showQr={data.showMyLowesQr}
            qrUrl={data.myLowesQrUrl}
            rewardsCaption={data.myLowesRewardsCaption}
          />
        ) : (
          <LowesMark />
        ),
      )}

      {data.storeName.trim()
        ? block(
            "lwStore",
            "Store name",
            bodyP(
              "line:store",
              "lw-center lw-store-name",
              data.storeName.trim(),
            ),
          )
        : null}

      {data.showAddress
        ? block(
            "lwAddress",
            "Store address",
            scanLayout && data.receiptStyle === "lubbock-live" ? (
              <>
                {data.address1.trim()
                  ? bodyP(
                      "line:address",
                      "lw-center lw-address-street",
                      data.address1.trim(),
                    )
                  : null}
                {cityLine
                  ? bodyP("line:address", "lw-center lw-address-city", cityLine)
                  : null}
              </>
            ) : (
              <p className="lw-center">
                {[data.address1.trim(), cityLine].filter(Boolean).join("\n")}
              </p>
            ),
          )
        : null}

      {data.showSalesBlock
        ? block(
            "lwSales",
            "Sale / sales #",
            data.salesCompact ? (
              <>
                {data.receiptStyle === "lubbock-live" ? (
                  bodyP(
                    "line:sale-heading",
                    "lw-center lw-sale",
                    data.saleHeading.trim() || "- SALE -",
                  )
                ) : null}
                {bodyP(
                  "line:sales",
                  "lw-salesline",
                  `SALES#: ${data.salesNumber.trim()} TRANS#: ${data.transactionNumber.trim()} ${saleDate}`,
                )}
              </>
            ) : (
              <>
                <p className="lw-center lw-sale">{data.saleHeading.trim() || "- SALE -"}</p>
                <p className="lw-salesline">{`SALES#: ${data.salesNumber.trim()} TRANS#:`}</p>
                <p className="lw-salesline">{`${data.transactionNumber.trim()} ${saleDate}`}</p>
              </>
            ),
          )
        : null}

      <div className="lw-items">
        {data.items.map((item, index) => {
          const id = itemLayoutId(item.id);
          return (
            <div key={item.id}>
              {block(
                id,
                item.description.trim() || `Item ${index + 1}`,
                <ItemLines
                  item={item}
                  scanLayout={scanLayout}
                  linePart={linePart}
                />,
              )}
            </div>
          );
        })}
      </div>

      {block(
        "lwTotals",
        "Totals",
        <div className="lw-totals">
          <div className="lw-tot">
            {bodySpan(
              "tot:subtotal",
              "label",
              "",
              scanLayout ? "SUBTOTAL:" : "SUBTOTAL",
            )}
            {bodySpan("tot:subtotal", "amt", "", amt(totals.subtotal))}
          </div>
          {data.salesCompact && data.showInvoice ? (
            <div className="lw-tot lw-invoice">
              {bodySpan(
                "tot:invoice",
                "label",
                "",
                `INVOICE ${data.invoiceNumber.trim() || "00000"} TOTAL:`,
              )}
              {bodySpan("tot:invoice", "amt", "", amt(totals.total))}
            </div>
          ) : null}
          {data.showTax ? (
            <div className="lw-tot">
              {bodySpan(
                "tot:tax",
                "label",
                "",
                scanLayout
                  ? "TOTAL TAX:"
                  : `TAX (${taxPercent(data.taxRate)}%)`,
              )}
              {bodySpan("tot:tax", "amt", "", amt(totals.tax))}
            </div>
          ) : null}
          {!scanLayout ? (
            <div className="lw-tot lw-total">
              <span>TOTAL</span>
              <span>{amt(totals.total)}</span>
            </div>
          ) : null}
          {data.showInvoice && !data.salesCompact ? (
            <div className="lw-tot lw-invoice">
              <span>{`INVOICE ${data.invoiceNumber.trim() || "00000"} TOTAL:`}</span>
              <span>{amt(totals.total)}</span>
            </div>
          ) : null}
          {scanLayout && !data.salesCompact && data.tender !== "CASH" ? (
            <div className="lw-tot lw-total">
              <span>TOTAL</span>
              <span>{amt(totals.total)}</span>
            </div>
          ) : null}
          {scanLayout && data.tender !== "CASH" ? (
            <div className="lw-tot">
              <span>{`${data.tender}:`}</span>
              <span>{amt(totals.total)}</span>
            </div>
          ) : null}
          {scanLayout && data.tender === "CASH" ? (
            <>
              <div className="lw-tot">
                {bodySpan("tot:total", "label", "", "TOTAL")}
                {bodySpan("tot:total", "amt", "", amt(totals.total))}
              </div>
              <div className="lw-tot">
                {bodySpan("tot:cash", "label", "", "CASH")}
                {bodySpan("tot:cash", "amt", "", money(data.cashTendered))}
              </div>
              <div className="lw-tot">
                {bodySpan("tot:change", "label", "", "CHANGE")}
                {bodySpan("tot:change", "amt", "", money(data.changeDue))}
              </div>
            </>
          ) : null}
        </div>,
      )}

      {totals.discount > 0
        ? block(
            "lwDiscount",
            "Total discount",
            <div className="lw-tot lw-discount">
              <span>TOTAL DISCOUNT:</span>
              <span>{amt(totals.discount)}</span>
            </div>,
          )
        : null}

      {data.showPayments && data.tender !== "CASH"
        ? block(
            "lwPayments",
            "Payment",
            <div className="lw-pay">
              {data.tender === "GIFT" ? (
                <>
                  <p>{`MERCH/GIFT CARDS: ${money(totals.total)}`}</p>
                  <p>{`MERCH/GIFT CARD ${last4} AUTHCODE ${data.authCode.trim()}`}</p>
                  <p>BEGIN BAL TRANSACTION AMT ENDING BAL</p>
                  <div className="lw-gift-vals">
                    <span>{money(giftBegin)}</span>
                    <span>{money(totals.total)}</span>
                    <span>{money(giftEnd)}</span>
                  </div>
                </>
              ) : scanLayout ? (
                <>
                  <p>{`${data.tender}: XXXXXXXXXXXX${last4} AMOUNT: ${money(totals.total)} AUTHCD: ${data.authCode.trim()}`}</p>
                  <p>{`CHIP REFID:${data.chipRefId.trim()} ${saleDate} ${timeLabel}`}</p>
                  {data.customerCode.trim() || data.apl.trim() ? (
                    <p>{`CUSTOMER CODE: ${data.customerCode.trim() || "no"}  APL: ${data.apl.trim()}`}</p>
                  ) : null}
                  {data.tur.trim() || data.tsi.trim() ? (
                    <p>{`TVR: ${data.tur.trim()}  TSI: ${data.tsi.trim()}`}</p>
                  ) : null}
                  {data.aid.trim() ? <p>{`AID: ${data.aid.trim()}`}</p> : null}
                </>
              ) : (
                <>
                  <p>{`${data.tender}: XXXXXXXXXXXX${last4} AMOUNT:${money(totals.total)} AUTHCD: ${data.authCode.trim()}`}</p>
                  <p>{`${data.entryMode || "SWIPED"} REFID:${data.chipRefId.trim()} ${stampDate} ${timeLabel}`}</p>
                </>
              )}
            </div>,
          )
        : null}

      {block(
        "lwStamp",
        "Store / terminal / date",
        <>
          {scanLayout && lubbockLiveScan
            ? bodyP(
                "line:stamp",
                "lw-stamp",
                `STORE: ${data.storeNumber.trim()} TERMINAL: ${data.terminalNumber.trim()} ${stampDate} ${timeLabel}`,
              )
            : (
              <p className="lw-stamp">
                {scanLayout
                  ? `STORE: ${data.storeNumber.trim()} TERMINAL: ${data.terminalNumber.trim()} ${stampDate} ${timeLabel}`
                  : `STORE: ${data.storeNumber.trim()} TERMINAL: ${data.terminalNumber.trim()} ${stampDate}`}
              </p>
            )}
          {!scanLayout ? <p className="lw-center lw-time">{timeLabel}</p> : null}
        </>,
      )}

      {data.showItemsPurchased
        ? block(
            "lwItemsPurchased",
            "# of items purchased",
            <div className="lw-count">
              <div className="lw-tot lw-count-row">
                {bodySpan(
                  "count:items",
                  "label",
                  "",
                  "# OF ITEMS PURCHASED:",
                )}
                {bodySpan(
                  "count:items",
                  "amt",
                  "",
                  String(totals.itemCount),
                )}
              </div>
              {bodyP(
                "line:exclude",
                "lw-exclude",
                "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS",
              )}
            </div>,
          )
        : null}

      {data.showBarcode
        ? block(
            "lwBarcode",
            "Barcode",
            divLine(
              "foot:barcode",
              "lw-barcode-slot",
              <LowesBarcode value={barcodeValue} />,
            ),
          )
        : null}

      {data.showReturnPolicy
        ? block(
            "lwReturn",
            "Return policy",
            <div className="lw-legal">
              {lubbockLiveScan ? (
                <>
                  {pLine(
                    "foot:thanks",
                    "",
                    "THANK YOU FOR SHOPPING LOWE'S.",
                  )}
                  {pLine(
                    "foot:return:0",
                    "",
                    "FOR FULL DETAILS ON OUR RETURN POLICY, VISIT",
                  )}
                  {pLine("foot:return:1", "", "[ LOWES.COM/RETURNS ]")}
                  {pLine(
                    "foot:return:2",
                    "",
                    "A WRITTEN COPY OF THE RETURN POLICY IS AVAILABLE",
                  )}
                  {pLine(
                    "foot:return:3",
                    "",
                    "AT OUR CUSTOMER SERVICE DESK",
                  )}
                </>
              ) : (
                <>
                  <p>THANK YOU FOR SHOPPING LOWE&apos;S.</p>
                  <p>FOR FULL DETAILS ON OUR RETURN POLICY, VISIT</p>
                  <p>[ LOWES.COM/RETURNS ]</p>
                  <p>A WRITTEN COPY OF THE RETURN POLICY IS AVAILABLE</p>
                  <p>AT OUR CUSTOMER SERVICE DESK</p>
                </>
              )}
            </div>,
          )
        : null}

      {data.showReturnPolicy && data.receiptStyle === "lubbock-live"
        ? block(
            "lwRewardsBlurb",
            "My Lowe's Rewards card",
            <div className="lw-rewards-blurb">
              {pLine(
                "foot:rewards:0",
                "",
                "MY LOWE'S REWARDS CREDIT CARD-HOLDERS GET MORE.",
              )}
              {pLine(
                "foot:rewards:1",
                "",
                "FOR DETAILS VISIT LOWES.COM/MYLOWESREWARDS",
              )}
            </div>,
          )
        : null}

      {data.showStoreManager && data.storeManager.trim()
        ? block(
            "lwManager",
            "Store manager",
            lubbockLiveScan
              ? pLine(
                  "foot:manager",
                  "lw-manager",
                  `STORE MANAGER: ${data.storeManager.trim()}`,
                )
              : (
                <p className="lw-manager">{`STORE MANAGER: ${data.storeManager.trim()}`}</p>
              ),
          )
        : null}

      {data.showPricePromise
        ? block(
            "lwPromise",
            "Price promise",
            <div className="lw-legal">
              {lubbockLiveScan ? (
                <>
                  {pLine("foot:promise:0", "", "[ LOWE'S PRICE PROMISE ]")}
                  {pLine("foot:promise:1", "", "FOR MORE DETAILS, VISIT")}
                  {pLine("foot:promise:2", "", "LOWES.COM/PRICEPROMISE")}
                </>
              ) : (
                <>
                  <p>[ LOWE'S PRICE PROMISE ]</p>
                  <p>FOR MORE DETAILS, VISIT</p>
                  <p>LOWES.COM/PRICEPROMISE</p>
                </>
              )}
            </div>,
          )
        : null}

      {data.showShareFeedback && data.receiptStyle === "lubbock-live"
        ? block(
            "lwFeedback",
            "Share your feedback",
            <LowesShareFeedback surveyId={data.surveyId} spanLine={spanLine} />,
          )
        : data.surveyId.trim()
          ? block(
              "lwSurvey",
              "Survey ID",
              <p className="lw-center">{`YOUR ID # ${data.surveyId.trim()}`}</p>,
            )
          : null}

      {data.showShareFeedback && data.receiptStyle === "lubbock-live"
        ? block(
            "lwStampFooter",
            "Store / terminal (footer)",
            pLine(
              "foot:stamp-footer",
              "lw-stamp",
              `STORE: ${data.storeNumber.trim()} TERMINAL: ${data.terminalNumber.trim()} ${stampDate} ${timeLabel}`,
            ),
          )
        : null}
    </article>
  );
}
