import { useEffect, useRef } from "react";
import {
  buildLowesLineCatalog,
  EMPTY_LINE_PART,
  getLinePartAdjust,
  isLubbockLineAdjustLocked,
  LUBBOCK_LINE_TUNE_HEADER_LOCKED,
  nudgeLinePart,
  setLinePartAdjust,
  type LineAdjustMap,
  type LinePartAdjust,
  type LinePartId,
} from "./lineAdjust";
import type { LowesData } from "./lowes";

type Props = {
  data: LowesData;
  lineAdjust: LineAdjustMap;
  selectedLineId: string | null;
  selectedPart: LinePartId;
  onSelectLine: (lineId: string, part: LinePartId) => void;
  onLineAdjust: (map: LineAdjustMap) => void;
  onResetAll: () => void;
  onSave?: () => void;
  saveStatus?: string | null;
};

function partInputs(
  part: LinePartId,
  adjust: LinePartAdjust,
  disabled: boolean,
  onSet: (next: LinePartAdjust) => void,
  onNudge: (dx: number, dy: number) => void,
) {
  const holdRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (holdRef.current !== null) window.clearInterval(holdRef.current);
    };
  }, []);

  const startHold = (dx: number, dy: number) => {
    if (holdRef.current !== null) window.clearInterval(holdRef.current);
    onNudge(dx, dy);
    holdRef.current = window.setInterval(() => onNudge(dx, dy), 70);
  };

  const stopHold = () => {
    if (holdRef.current !== null) {
      window.clearInterval(holdRef.current);
      holdRef.current = null;
    }
  };

  const title =
    part === "label"
      ? "Line text"
      : part === "amt"
        ? "Dollar amount"
        : part === "starL"
          ? "Left *"
          : "Right *";

  return (
    <div className="line-tune-part">
      <p className="line-tune-part-title">{title}</p>
      <div className="layout-xy">
        <label>
          X (ch)
          <input
            type="number"
            step={1}
            disabled={disabled}
            value={disabled ? "" : adjust.x}
            onChange={(e) => {
              const x = Number.parseFloat(e.target.value);
              if (!Number.isFinite(x)) return;
              onSet({ ...adjust, x });
            }}
          />
        </label>
        <label>
          Y (px)
          <input
            type="number"
            step={1}
            disabled={disabled}
            value={disabled ? "" : adjust.y}
            onChange={(e) => {
              const y = Number.parseFloat(e.target.value);
              if (!Number.isFinite(y)) return;
              onSet({ ...adjust, y });
            }}
          />
        </label>
        <label>
          Scale %
          <input
            type="number"
            min={40}
            max={250}
            step={1}
            disabled={disabled}
            value={disabled ? "" : Math.round(adjust.scale * 100)}
            onChange={(e) => {
              const pct = Number.parseInt(e.target.value, 10);
              if (!Number.isFinite(pct)) return;
              onSet({
                ...adjust,
                scale: Math.min(2.5, Math.max(0.4, pct / 100)),
              });
            }}
          />
        </label>
        <label>
          Scale X %
          <input
            type="number"
            min={40}
            max={250}
            step={1}
            disabled={disabled}
            value={disabled ? "" : Math.round(adjust.scaleX * 100)}
            onChange={(e) => {
              const pct = Number.parseInt(e.target.value, 10);
              if (!Number.isFinite(pct)) return;
              onSet({
                ...adjust,
                scaleX: Math.min(2.5, Math.max(0.4, pct / 100)),
              });
            }}
          />
        </label>
        <label>
          Scale Y %
          <input
            type="number"
            min={40}
            max={250}
            step={1}
            disabled={disabled}
            value={disabled ? "" : Math.round(adjust.scaleY * 100)}
            onChange={(e) => {
              const pct = Number.parseInt(e.target.value, 10);
              if (!Number.isFinite(pct)) return;
              onSet({
                ...adjust,
                scaleY: Math.min(2.5, Math.max(0.4, pct / 100)),
              });
            }}
          />
        </label>
      </div>
      <button
        type="button"
        className="btn btn-ghost line-tune-reset-part"
        disabled={disabled}
        onClick={() => onSet({ ...EMPTY_LINE_PART })}
      >
        Reset this part
      </button>
      <div className="line-tune-mini-pad">
        <button type="button" disabled={disabled} aria-label="Left" onPointerDown={(e) => { e.preventDefault(); startHold(-1, 0); }} onPointerUp={stopHold} onPointerCancel={stopHold}>◀</button>
        <button type="button" disabled={disabled} aria-label="Up" onPointerDown={(e) => { e.preventDefault(); startHold(0, -1); }} onPointerUp={stopHold} onPointerCancel={stopHold}>▲</button>
        <button type="button" disabled={disabled} aria-label="Down" onPointerDown={(e) => { e.preventDefault(); startHold(0, 1); }} onPointerUp={stopHold} onPointerCancel={stopHold}>▼</button>
        <button type="button" disabled={disabled} aria-label="Right" onPointerDown={(e) => { e.preventDefault(); startHold(1, 0); }} onPointerUp={stopHold} onPointerCancel={stopHold}>▶</button>
      </div>
    </div>
  );
}

export function LineTunePad({
  data,
  lineAdjust,
  selectedLineId,
  selectedPart,
  onSelectLine,
  onLineAdjust,
  onResetAll,
  onSave,
  saveStatus = null,
}: Props) {
  const catalog = buildLowesLineCatalog(data);
  const lineId = selectedLineId ?? catalog[0]?.id ?? "";
  const entry = catalog.find((c) => c.id === lineId);
  const lineLocked = isLubbockLineAdjustLocked(lineId);
  const labelAdj = getLinePartAdjust(lineAdjust, lineId, "label");
  const amtAdj = getLinePartAdjust(lineAdjust, lineId, "amt");
  const starLAdj = getLinePartAdjust(lineAdjust, lineId, "starL");
  const starRAdj = getLinePartAdjust(lineAdjust, lineId, "starR");
  const starParts = Boolean(entry?.hasStarParts);

  const patchPart = (part: LinePartId, next: LinePartAdjust) => {
    onLineAdjust(setLinePartAdjust(lineAdjust, lineId, part, next));
  };

  const nudgePart = (part: LinePartId, dx: number, dy: number) => {
    onLineAdjust(nudgeLinePart(lineAdjust, lineId, part, dx, dy));
  };

  if (data.receiptStyle !== "lubbock-live") {
    return null;
  }

  return (
    <div className="layout-pad line-tune-pad">
      <p className="layout-pad-title">Line tune (header & footer)</p>
      {LUBBOCK_LINE_TUNE_HEADER_LOCKED && lineLocked ? (
        <p className="line-tune-locked-note">
          Locked — logo through EXCLUDES (footer lines stay editable below).
        </p>
      ) : (
        <p className="line-tune-locked-note line-tune-locked-note--open">
          Header through EXCLUDES unlocked — tune in the panel or drag on the
          receipt. Layout blocks above EXCLUDES still can’t drag.
        </p>
      )}
      <label className="field line-tune-select">
        <span>Line</span>
        <select
          value={lineId}
          onChange={(e) => onSelectLine(e.target.value, selectedPart)}
        >
          {catalog.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <div className="line-tune-tabs" role="tablist">
        {starParts ? (
          <>
            <button
              type="button"
              role="tab"
              className={selectedPart === "starL" ? "active" : ""}
              aria-selected={selectedPart === "starL"}
              onClick={() => onSelectLine(lineId, "starL")}
            >
              * L
            </button>
            <button
              type="button"
              role="tab"
              className={selectedPart === "label" ? "active" : ""}
              aria-selected={selectedPart === "label"}
              onClick={() => onSelectLine(lineId, "label")}
            >
              Text
            </button>
            <button
              type="button"
              role="tab"
              className={selectedPart === "starR" ? "active" : ""}
              aria-selected={selectedPart === "starR"}
              onClick={() => onSelectLine(lineId, "starR")}
            >
              * R
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              role="tab"
              className={selectedPart === "label" ? "active" : ""}
              aria-selected={selectedPart === "label"}
              onClick={() => onSelectLine(lineId, "label")}
            >
              Text
            </button>
            <button
              type="button"
              role="tab"
              className={selectedPart === "amt" ? "active" : ""}
              aria-selected={selectedPart === "amt"}
              disabled={!entry?.hasAmt}
              onClick={() => onSelectLine(lineId, "amt")}
            >
              $
            </button>
          </>
        )}
      </div>
      {starParts
        ? selectedPart === "starL"
          ? partInputs(
              "starL",
              starLAdj,
              !lineId || lineLocked,
              (next) => patchPart("starL", next),
              (dx, dy) => nudgePart("starL", dx, dy),
            )
          : selectedPart === "starR"
            ? partInputs(
                "starR",
                starRAdj,
                !lineId || lineLocked,
                (next) => patchPart("starR", next),
                (dx, dy) => nudgePart("starR", dx, dy),
              )
            : partInputs(
                "label",
                labelAdj,
                !lineId || lineLocked,
                (next) => patchPart("label", next),
                (dx, dy) => nudgePart("label", dx, dy),
              )
        : selectedPart === "label"
          ? partInputs(
              "label",
              labelAdj,
              !lineId || lineLocked,
              (next) => patchPart("label", next),
              (dx, dy) => nudgePart("label", dx, dy),
            )
          : entry?.hasAmt
            ? partInputs(
                "amt",
                amtAdj,
                !lineId || lineLocked,
                (next) => patchPart("amt", next),
                (dx, dy) => nudgePart("amt", dx, dy),
              )
            : null}
      <div className="line-tune-actions">
        {onSave ? (
          <button
            type="button"
            className="btn primary"
            onClick={onSave}
            title="Save layout and line tune to this browser (Ctrl+S)"
          >
            Save progress
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn-ghost"
          disabled={data.receiptStyle === "lubbock-live"}
          title="Disabled on Lubbock live — use Download layout backup instead of wiping tune."
          onClick={onResetAll}
        >
          Reset unlocked line nudges
        </button>
      </div>
      {saveStatus ? (
        <p className="save-status ok" role="status">
          {saveStatus}
        </p>
      ) : null}
      <p className="layout-pad-hint">
        Drag to move (X and Y). Shift+drag = horizontal stretch (Scale X).
        Alt+drag = vertical stretch (Scale Y). Shift+Alt+drag = stretch both
        axes. Ctrl+Shift+drag = uniform Scale %. Ctrl+click multi-select, then
        drag the group with the same modifiers.
      </p>
    </div>
  );
}