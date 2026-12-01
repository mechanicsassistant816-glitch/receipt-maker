import { useCallback, useEffect, useRef, type ReactNode } from "react";
import JsBarcode from "jsbarcode";
import { MoveableBlock } from "./MoveableBlock";
import { getPose, itemLayoutId, type LayoutPose } from "./layout";
import hdHeaderBandRetail from "./assets/hd-header-band-retail.png";
import hdHeaderBandContractor from "./assets/hd-header-band-contractor.png";
import hdHeaderBandLubbockLive from "./assets/hd-header-band-lubbock-live.png";
import { HomeDepotStencilLogo } from "./HomeDepotLogo";
import {
  formatHdAddressPhone,
  formatHdDate,
  formatHdPhone,
  formatHdPhoneDashed,
  formatHdTimeShort,
  formatHdTransLeft,
  hdLineTotal,
  hdTotals,
  type HomeDepotData,
  hdTrackingPx,
  type HomeDepotItem,
} from "./homeDepot";
import { homeDepotScanTokens } from "./scanCalibrate";

type Props = {
  data: HomeDepotData;
  selectedIds: string[];
  onSelect: (id: string, additive: boolean) => void;
  onClearSelection: () => void;
  onMoveStart: (id: string) => void;
  onMove: (dx: number, dy: number) => void;
  onPose: (id: string, pose: LayoutPose) => void;
};

function money(n: number): string {
  return n.toFixed(2);
}

function HdBarcode({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !value) return;
    try {
      JsBarcode(node, value, {
        format: "CODE128",
        displayValue: false,
        margin: 0,
        height: dataBarcodeHeight,
        width: 1.35,
        background: "transparent",
        lineColor: "#111",
      });
    } catch (error) {
      console.error("Home Depot barcode failed", error);
    }
  }, [value]);
  return <svg ref={ref} className="hd-barcode" />;
}

const dataBarcodeHeight = 58;

function ItemBlock({
  item,
  parenWrap,
}: {
  item: HomeDepotItem;
  parenWrap: boolean;
}) {
  const total = hdLineTotal(item);
  const desc = item.description.trim();
  return (
    <div className="hd-item">
      <div className="hd-item-line1">
        <span className="hd-item-sku">{`${item.sku.trim()} ${item.shortLabel.trim()}`.trim()}</span>
        <span className="hd-amt">{money(total)}</span>
      </div>
      {desc ? (
        <p className="hd-item-desc">
          {parenWrap ? `(${desc})` : desc}
        </p>
      ) : null}
      {item.subAmount !== undefined && Number.isFinite(item.subAmount) ? (
        <p className="hd-item-sub">
          <span className="hd-amt">{money(item.subAmount)}</span>
        </p>
      ) : null}
    </div>
  );
}

function totalLine(label: string, amount: string, strong = false) {
  return (
    <div className={`hd-tot-line${strong ? " hd-tot-line--grand" : ""}`}>
      <span>{label}</span>
      <span className="hd-amt">{amount}</span>
    </div>
  );
}

export function HomeDepotPreview({
  data,
  selectedIds,
  onSelect,
  onClearSelection,
  onMoveStart,
  onMove,
  onPose,
}: Props) {
  const lubbockLive = data.receiptStyle === "lubbock-live";
  const contractor = data.receiptStyle === "contractor";
  const retailLegacy = data.receiptStyle === "retail";
  const scanLayout = data.scanLayout !== false;
  const scanTokens = homeDepotScanTokens(data.receiptStyle);
  const fontSize = scanLayout
    ? scanTokens.fontSize
    : Math.max(10, Math.min(13, data.fontSize || 11));
  const contentPx =
    340 - scanTokens.paddingLeft - scanTokens.paddingRight;
  const tracking = scanLayout
    ? hdTrackingPx(fontSize, scanTokens.trackingCols, contentPx)
    : 0;
  const letterSpacing =
    scanLayout && lubbockLive && scanTokens.letterSpacingEm !== 0
      ? `${scanTokens.letterSpacingEm}em`
      : scanLayout
        ? `${tracking}px`
        : undefined;
  const totals = hdTotals(data);
  const last4 = data.cardLast4.replace(/\D/g, "").padStart(4, "0").slice(-4);
  const transLeft = formatHdTransLeft(data);
  const dateRight = `${formatHdDate(data.date)}  ${formatHdTimeShort(data.time)}`;
  const headerBand = lubbockLive
    ? hdHeaderBandLubbockLive
    : contractor
      ? hdHeaderBandContractor
      : hdHeaderBandRetail;
  const policyExpires = (() => {
    const [y, m, d] = data.date.split("-");
    if (!y || !m || !d) return "04/27/20";
    const dt = new Date(Number(y), Number(m) - 1, Number(d));
    dt.setDate(dt.getDate() + 90);
    return `${String(dt.getMonth() + 1).padStart(2, "0")}/${String(dt.getDate()).padStart(2, "0")}/${String(dt.getFullYear()).slice(-2)}`;
  })();

  const block = useCallback(
    (id: string, label: string, children: ReactNode, className?: string) => (
      <MoveableBlock
        id={id}
        label={label}
        pose={getPose(data.layout, id)}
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
    ),
    [data.layout, onMove, onMoveStart, onPose, onSelect, selectedIds],
  );

  return (
    <article
      className={`receipt hd-receipt${retailLegacy ? " hd-receipt--retail" : ""}${lubbockLive ? " hd-receipt--lubbock" : ""}${scanLayout ? " hd-receipt--scan" : ""} hd-receipt--${data.receiptStyle}`}
      style={
        scanLayout
          ? {
              fontSize: `${fontSize}px`,
              lineHeight: scanTokens.lineHeight,
              letterSpacing,
              padding: `${scanTokens.paddingTop}px ${scanTokens.paddingRight}px ${scanTokens.paddingBottom}px ${scanTokens.paddingLeft}px`,
              minHeight: `${scanTokens.paperMinHeight}px`,
            }
          : { fontSize: `${fontSize}px` }
      }
      aria-label="Home Depot receipt preview"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !event.ctrlKey && !event.metaKey) {
          onClearSelection();
        }
      }}
    >
      {block(
        "hdBrand",
        "Logo & slogan",
        scanLayout ? (
          <img
            className="hd-header-band"
            src={headerBand}
            width={576}
            alt=""
            draggable={false}
          />
        ) : (
          <HomeDepotStencilLogo />
        ),
      )}

      {block(
        "hdStore",
        "Store block",
        lubbockLive ? (
          <>
            <p className="hd-line">{data.address1.trim().toUpperCase()}</p>
            <p className="hd-line">{data.cityLine.trim() || data.address2.trim()}</p>
            <p className="hd-line">{formatHdPhone(data.phone, true)}</p>
            <p className="hd-line">
              {data.metaCompactLine.trim() ||
                `${transLeft} ${formatHdDate(data.date).replace(/\//g, "/")} ${formatHdTimeShort(data.time)}`}
            </p>
            <p className="hd-line hd-checkout">
              {data.checkoutLabel.trim() || "SALE SELF CHECKOUT"}
            </p>
          </>
        ) : retailLegacy ? (
          <>
            <p className="hd-line">{formatHdAddressPhone(data)}</p>
            {data.storeManager.trim() ? (
              <p className="hd-line">{`STORE MGR: ${data.storeManager.trim().toUpperCase()}`}</p>
            ) : null}
            <p className="hd-meta-split">
              <span>{transLeft}</span>
              <span>{dateRight}</span>
            </p>
            <p className="hd-line hd-checkout">
              {data.checkoutLabel.trim() || "SELF CHECK OUT"}
            </p>
          </>
        ) : (
          <>
            <p className="hd-line">{data.address1.trim().toUpperCase()}</p>
            <p className="hd-line">{formatHdPhoneDashed(data.phone)}</p>
            {data.storeManager.trim() ? (
              <p className="hd-line">{`STORE MANAGER: ${data.storeManager.trim()}`}</p>
            ) : null}
            <p className="hd-meta-split">
              <span>{transLeft}</span>
              <span>{dateRight}</span>
            </p>
            <p className="hd-line hd-checkout">
              {data.checkoutLabel.trim() || "SELF CHECK OUT"}
            </p>
          </>
        ),
      )}

      <div className="hd-items">
        {data.items.map((item, index) => {
          const id = itemLayoutId(item.id);
          return (
            <div key={item.id}>
              {block(
                id,
                item.shortLabel.trim() || `Item ${index + 1}`,
                <ItemBlock item={item} parenWrap={retailLegacy} />,
              )}
            </div>
          );
        })}
      </div>

      {retailLegacy && data.nlpSavings > 0
        ? block(
            "hdNlp",
            "NLP savings",
            <p className="hd-nlp">{`NLP Savings  $${money(data.nlpSavings)}`}</p>,
          )
        : null}

      {block(
        "hdTotals",
        "Totals",
        <div className="hd-totals">
          {totalLine("SUBTOTAL", money(totals.subtotal))}
          {totalLine("SALES TAX", money(totals.tax))}
          {totalLine("TOTAL", `$${money(totals.total)}`, true)}
        </div>,
      )}

      {block(
        "hdPayment",
        "Payment",
        data.tender === "CASH" ? (
          <div className="hd-pay">
            <p>{`CASH  ${money(data.cashTendered)}`}</p>
            <p>{`CHANGE DUE  ${money(data.changeDue)}`}</p>
          </div>
        ) : (
          <div className="hd-pay">
            <p>{`XXXXXXXXXXXX${last4} ${data.tender}`}</p>
            <p>{`USD$ ${money(totals.total)}`}</p>
            <p>{`AUTH CODE ${data.authCode.trim()}`}</p>
            {data.showChipRead ? <p>Chip Read</p> : null}
            <p>{`AID ${data.aid.trim()}`}</p>
            {data.cardBrand.trim() ? <p>{data.cardBrand.trim()}</p> : null}
            {data.jobName.trim() ? (
              <p>{`P.O.#/JOB NAME: ${data.jobName.trim()}`}</p>
            ) : null}
          </div>
        ),
      )}

      {retailLegacy && data.showProXtra
        ? block(
            "hdProXtra",
            "Pro Xtra",
            <div className="hd-proxtra">
              <p className="hd-proxtra-rule">--------------------------------------------------</p>
              <p>{`NEW LOWER PRICE (NLP) SAVINGS $${money(data.nlpSavings)}`}</p>
              <p className="hd-proxtra-head">PRO XTRA MEMBER STATEMENT</p>
              <p>{`PRO XTRA ${data.proXtraMember} SUMMARY`}</p>
              <p>{`THIS RECEIPT PO/JOB NAME: ${data.proXtraJobName.trim() || data.jobName.trim()}`}</p>
              <p>{`PRO XTRA SPEND THIS VISIT:  $${money(data.proXtraSpendVisit)}`}</p>
              <p>{`${data.proXtraYtdLabel}:  $${money(data.proXtraYtdSpend)}`}</p>
              <p>INCLUDES:</p>
              {data.proXtraIncludes.map((row) => (
                <p key={row.label}>{`${row.label} $${money(row.amount)}`}</p>
              ))}
              {data.paintRewardsBlurb.trim() ? (
                <p className="hd-proxtra-blurb">{data.paintRewardsBlurb.trim()}</p>
              ) : null}
              {data.financeBlurb.trim() ? (
                <p className="hd-proxtra-blurb">{data.financeBlurb.trim()}</p>
              ) : null}
            </div>,
          )
        : null}

      {data.showBarcode
        ? block(
            "hdBarcode",
            "Barcode",
            <div className="hd-barcode-wrap">
              {data.barcodeLeadLine.trim() ? (
                <p className="hd-barcode-lead">{data.barcodeLeadLine.trim()}</p>
              ) : null}
              <HdBarcode value={data.barcodeValue.trim() || transLeft.replace(/\s+/g, "")} />
              {data.barcodeCaption.trim() ? (
                <p className="hd-barcode-cap">{data.barcodeCaption.trim()}</p>
              ) : null}
            </div>,
          )
        : null}

      {(contractor || lubbockLive) && data.showReturnPolicy
        ? block(
            "hdPolicy",
            "Return policy",
            <div className="hd-policy">
              <p>*************** RETURN POLICY ***************</p>
              <p className="hd-policy-grid">POLICY ID&nbsp;&nbsp;DAYS&nbsp;&nbsp;POLICY EXPIRES ON</p>
              <p className="hd-policy-grid">{`1&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;90&nbsp;&nbsp;&nbsp;&nbsp;${policyExpires}`}</p>
            </div>,
          )
        : null}

      {contractor && data.showSurvey
        ? block(
            "hdSurvey",
            "Survey",
            <div className="hd-survey">
              <p>******************************** DID WE NAIL IT? ********************************</p>
              <p>Take a short survey for a chance</p>
              <p>TO WIN A $5,000 HOME DEPOT GIFT CARD</p>
              <p>Opine en espanol</p>
              <p>www.homedepot.com/survey</p>
              <p>{`User ID: ${data.surveyUserId.trim()}`}</p>
              <p>{`PASSWORD: ${data.surveyPassword.trim()}`}</p>
              {data.surveyFinePrint.trim() ? (
                <p className="hd-survey-fine">{data.surveyFinePrint.trim()}</p>
              ) : null}
            </div>,
          )
        : null}
    </article>
  );
}