import { useCallback, type ReactNode } from "react";
import chickenLogo from "./assets/chicken-express-logo.png";
import { MoveableBlock } from "./MoveableBlock";
import { getPose, itemLayoutId, type LayoutPose } from "./layout";
import {
  CE_COLS,
  ceTrackingPx,
  dashRule,
  formatCeDate,
  formatCePhone,
  formatCeTime,
  formatItemBlock,
  formatMoney,
  padLine,
  starRule,
  type ChickenExpressData,
} from "./chickenExpress";

type Props = {
  data: ChickenExpressData;
  selectedIds: string[];
  onSelect: (id: string, additive: boolean) => void;
  onClearSelection: () => void;
  onMoveStart: (id: string) => void;
  onMove: (dx: number, dy: number) => void;
  onPose: (id: string, pose: LayoutPose) => void;
};

export function ChickenExpressPreview({
  data,
  selectedIds,
  onSelect,
  onClearSelection,
  onMoveStart,
  onMove,
  onPose,
}: Props) {
  const fontSize = Math.max(11, Math.min(14, data.fontSize || 12));
  const tracking = ceTrackingPx(fontSize, CE_COLS);
  const phone = formatCePhone(data.phone);
  const dateLabel = formatCeDate(data.date);
  const timeLabel = formatCeTime(data.time);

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
      className="receipt ce-receipt"
      style={{
        fontSize: `${fontSize}px`,
        ["--receipt-tracking" as string]: `${tracking}px`,
      }}
      aria-label="Chicken Express preview"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !event.ctrlKey && !event.metaKey) {
          onClearSelection();
        }
      }}
    >
      {data.showLogo
        ? block(
            "ceLogo",
            "Logo",
            <div className="ce-logo">
              <img
                src={chickenLogo}
                alt=""
                width={192}
                height={67}
                draggable={false}
              />
            </div>,
          )
        : null}

      {data.showStore
        ? block(
            "ceStore",
            "Store header",
            <p className="ce-store">
              {`** ${data.storeName.trim()} **`}
              {"\n"}
              {data.address1.trim()}
              {"\n"}
              {data.address2.trim()}
              {"\n"}
              {`PH: ${phone}`}
            </p>,
          )
        : null}

      {data.showStars
        ? block(
            "ceStars",
            "Asterisk rule",
            <p className="ce-center ce-stars">{starRule(CE_COLS)}</p>,
          )
        : null}

      {data.showRegister
        ? block(
            "ceRegister",
            "Register / order",
            <p className="ce-pre ce-register">
              {padLine(`REGISTER #${data.registerNumber}`, dateLabel, CE_COLS)}
              {"\n"}
              {padLine(`Ordr#${data.orderNumber}`, timeLabel, CE_COLS)}
            </p>,
          )
        : null}

      {data.showPaid
        ? block(
            "cePaid",
            "PAID",
            <p className="ce-center ce-paid">*** PAID ***</p>,
          )
        : null}

      {data.showHere
        ? block(
            "ceHere",
            "HERE",
            <p className="ce-center ce-here">{data.hereMark}</p>,
          )
        : null}

      {data.showSeat
        ? block(
            "ceSeat",
            "Seat",
            <p className="ce-center ce-seat">{`*** Seat ${data.seat} ***`}</p>,
          )
        : null}

      <div className="ce-items">
        {data.items.map((item, index) => {
          const id = itemLayoutId(item.id);
          return (
            <div key={item.id}>
              {block(
                id,
                item.name.trim() || `Item ${index + 1}`,
                <p className="ce-item">{formatItemBlock(item).join("\n")}</p>,
              )}
              {item.ruleAfter
                ? block(
                    `${id}:rule`,
                    "Dashed rule",
                    <p className="ce-rule">{dashRule(CE_COLS)}</p>,
                  )
                : null}
            </div>
          );
        })}
      </div>

      {data.showTotal
        ? block(
            "ceTotal",
            "TOTAL",
            <p className="ce-pre ce-total">
              {padLine("", `TOTAL: ${formatMoney(data.total)}`, CE_COLS)}
            </p>,
          )
        : null}
    </article>
  );
}
