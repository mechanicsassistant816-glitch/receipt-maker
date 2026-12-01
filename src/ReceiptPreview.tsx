import { useCallback, useEffect, useRef, type ReactNode } from "react";
import JsBarcode from "jsbarcode";
import { WalmartMark } from "./Spark";
import walmartPlusQr from "./assets/walmart-plus-qr.png";
import { MoveableBlock } from "./MoveableBlock";
import { getPose, itemLayoutId, type LayoutPose } from "./layout";
import {
  changeDue,
  computeTotals,
  encodeWalmartTcBarcode,
  formatCenteredTimestamp,
  formatEftHeadingLine,
  formatEftNetworkLine,
  formatEftPurchaseLine,
  formatItemParts,
  formatTc,
  normalizeTc,
  receiptColumnsForSize,
  receiptTrackingPx,
  fitReceiptFontSize,
  rightTotalsLine,
  storeHeaderLines,
  tendAmount,
  tenderLabel,
  type ReceiptData,
} from "./receipt";

type Props = {
  data: ReceiptData;
  selectedIds: string[];
  onSelect: (id: string, additive: boolean) => void;
  onClearSelection: () => void;
  onMoveStart: (id: string) => void;
  onMove: (dx: number, dy: number) => void;
  onPose: (id: string, pose: LayoutPose) => void;
};

export function ReceiptPreview({
  data,
  selectedIds,
  onSelect,
  onClearSelection,
  onMoveStart,
  onMove,
  onPose,
}: Props) {
  const fontSize = fitReceiptFontSize(
    Math.max(11, Math.min(14, data.fontSize || 11)),
  );
  const WIDTH = receiptColumnsForSize(fontSize);
  const tracking = receiptTrackingPx(fontSize, WIDTH);
  const barcodeRef = useRef<SVGSVGElement>(null);
  const totals = computeTotals(data);
  const tend = tendAmount(data, totals.total);
  const change = changeDue(data, totals.total);
  const tcDigits = normalizeTc(data.tcNumber);
  const tcPretty = formatTc(data.tcNumber);
  const barcodeValue = encodeWalmartTcBarcode(tcDigits);
  // Same layout; footer clock is always form time + 8 seconds.
  const when = formatCenteredTimestamp(data.date, data.time);
  const whenFooter = formatCenteredTimestamp(data.date, data.time);
  const headerLines = storeHeaderLines(data);
  const showCard = data.paymentMethod !== "CASH";
  const tax1Label = `TAX1  ${data.tax1Rate.toFixed(4)} %`;
  const tax2Label = `TAX2  ${data.tax2Rate.toFixed(4)} %`;

  // 576 scan barcode 228×110, scaled to 340px paper.
  const barcodeBoxH = 65;
  const barcodeBoxW = 135;

  useEffect(() => {
    if (!barcodeRef.current) return;
    try {
      const svg = barcodeRef.current;
      let moduleW = 1.0;
      JsBarcode(svg, barcodeValue, {
        format: "CODE39",
        displayValue: false,
        margin: 0,
        height: barcodeBoxH,
        width: moduleW,
        background: "transparent",
        lineColor: "#000",
      });
      const naturalW = Number.parseFloat(svg.getAttribute("width") || "0") || 1;
      moduleW = Math.max(0.45, Math.min(2.2, moduleW * (barcodeBoxW / naturalW)));
      JsBarcode(svg, barcodeValue, {
        format: "CODE39",
        displayValue: false,
        margin: 0,
        height: barcodeBoxH,
        width: moduleW,
        background: "transparent",
        lineColor: "#000",
      });
      svg.setAttribute("width", String(barcodeBoxW));
      svg.setAttribute("height", String(barcodeBoxH));
      svg.setAttribute("preserveAspectRatio", "none");
      svg.style.width = "100%";
      svg.style.height = "100%";
      svg.style.display = "block";
      svg.style.imageRendering = "";
    } catch (error) {
      console.error("Barcode render failed", error);
    }
  }, [barcodeValue, barcodeBoxH, barcodeBoxW]);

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
      className="receipt"
      style={{
        fontSize: `${fontSize}px`,
        ["--receipt-tracking" as string]: `${tracking}px`,
      }}
      aria-label="Receipt preview"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !event.ctrlKey && !event.metaKey) {
          onClearSelection();
        }
      }}
    >
      {data.surveyEnabled
        ? block(
            "survey",
            "Survey header",
            <p className="rc-survey">
              Give us feedback @ survey.walmart.com
              {"\n"}
              {`Thank you! ID #:${data.surveyId}`}
            </p>,
          )
        : null}

      {data.dashedRule
        ? block(
            "dashedRule",
            "Dashed rule",
            <p className="rc-rule rc-center">{"-".repeat(WIDTH)}</p>,
          )
        : null}

      {data.showLogo
        ? block("logo", "Logo", <WalmartMark includeSlogan={false} />)
        : null}
      {data.showSlogan
        ? block(
            "slogan",
            "Slogan",
            <p className="rc-center rc-slogan">Save money. Live better.</p>,
          )
        : null}

      {headerLines.length > 0
        ? block(
            "store",
            "Store header",
            <p className="rc-center rc-store">{headerLines.join("\n")}</p>,
          )
        : null}

      {data.showStoreIds
        ? block(
            "storeIds",
            "ST / OP / TE / TR",
            <p className="rc-pre rc-left-col rc-ids">
              {`ST# ${data.storeNumber} OP# ${data.operatorNumber} TE# ${data.terminalNumber} TR# ${data.transactionNumber}`}
            </p>,
          )
        : null}

      {block(
        "itemsSold",
        "Items sold",
        <p className="rc-center rc-sold">{`# ITEMS SOLD ${totals.itemCount}`}</p>,
      )}
      {block(
        "tcNumber",
        "TC#",
        <p className="rc-center rc-tc">{`TC# ${tcPretty}`}</p>,
      )}

      <div className="rc-barcode-slot">
        <div
          className="rc-barcode"
          style={{ width: barcodeBoxW, height: barcodeBoxH }}
        >
          <svg ref={barcodeRef} />
        </div>
      </div>

      <div className="rc-items">
        {data.items.map((item, index) => {
          const id = itemLayoutId(item.id);
          return block(
            id,
            item.name.trim() || `Item ${index + 1}`,
            <p className="rc-item-block">
              {formatItemParts(item).map((row, rowIndex) => (
                <span className="rc-item-row" key={rowIndex}>
                  <span className="rc-item-left">{row.left}</span>
                  {row.right ? (
                    <span className="rc-item-price">{row.right}</span>
                  ) : null}
                </span>
              ))}
            </p>,
          );
        })}
      </div>

      {block(
        "totals",
        "Totals",
        <p className="rc-pre rc-totals">
          {[
            rightTotalsLine("SUBTOTAL", totals.subtotal.toFixed(2), WIDTH),
            rightTotalsLine(tax1Label, totals.tax1.toFixed(2), WIDTH, 2),
            data.showTax2
              ? rightTotalsLine(tax2Label, totals.tax2.toFixed(2), WIDTH, 2)
              : null,
            rightTotalsLine("TOTAL", totals.total.toFixed(2), WIDTH, 10),
            rightTotalsLine(
              tenderLabel(data.paymentMethod),
              tend.toFixed(2),
              WIDTH,
              5,
            ),
            rightTotalsLine("CHANGE DUE", change.toFixed(2), WIDTH, 6),
          ]
            .filter(Boolean)
            .join("\n")}
        </p>,
      )}

      {showCard
        ? block(
            "eft",
            "Card / EFT",
            <>
              <p className="rc-pre rc-left-col rc-eft">
                {formatEftHeadingLine(data.paymentMethod)}
                {"\n"}
                {formatEftPurchaseLine(totals.total, WIDTH)}
                {"\n"}
                {`US DEBIT- ${data.cardLast4} I ${data.accountFlag}`}
                {"\n"}
                {`REF # ${data.refNumber}`}
                {"\n"}
                {formatEftNetworkLine(data.networkId, data.approvalCode, WIDTH)}
                {"\n"}
                {`AID ${data.aid}`}
                {"\n"}
                {`TERMINAL # ${data.terminalId}`}
                {"\n"}
                {data.pinVerified ? "*Pin Verified" : "*No Signature Required"}
              </p>
              <p className="rc-pre rc-left-col rc-stamp">{when}</p>
            </>,
          )
        : block(
            "timestamp",
            "Date / time",
            <p className="rc-pre rc-left-col rc-stamp">{when}</p>,
          )}

      {data.showWalmartPay
        ? block(
            "qr",
            "Walmart+ QR",
            <div className="rc-qr-promo">
              <img
                className="rc-qr-mark"
                src={walmartPlusQr}
                alt=""
                width={56}
                height={56}
                draggable={false}
              />
              <div className="rc-qr-copy">
                <p>Get Free Delivery</p>
                <p>from this store</p>
                <p>with Walmart+</p>
              </div>
            </div>,
          )
        : null}
      {data.showWalmartPay
        ? block(
            "payPrompt",
            "Scan prompt",
            <p className="rc-center rc-pay-prompt">Scan to start a trial</p>,
          )
        : null}

      {block(
        "tagline",
        "Tagline",
        <p className="rc-center rc-tagline">
          Low prices You Can Trust. Every Day.
        </p>,
      )}
      {block(
        "timestamp2",
        "Date / time (footer)",
        <p className="rc-pre rc-left-col rc-stamp rc-footer-when">{whenFooter}</p>,
      )}

      {data.showCustomerCopy
        ? block(
            "customerCopy",
            "Customer copy",
            <p className="rc-center rc-copy">***CUSTOMER COPY***</p>,
          )
        : null}
    </article>
  );
}
