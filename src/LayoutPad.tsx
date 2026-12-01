import { useEffect, useRef } from "react";
import { layoutLabel, roundPose, type LayoutPose } from "./layout";

export type AlignEdge =
  | "left"
  | "center"
  | "right"
  | "top"
  | "middle"
  | "bottom";

type Props = {
  selectedIds: string[];
  pose: LayoutPose;
  onPose: (pose: LayoutPose) => void;
  onNudge: (dx: number, dy: number) => void;
  onAlign: (edge: AlignEdge) => void;
  onReset: () => void;
  itemName?: string;
};

export function LayoutPad({
  selectedIds,
  pose,
  onPose,
  onNudge,
  onAlign,
  onReset,
  itemName,
}: Props) {
  const holdRef = useRef<number | null>(null);

  useEffect(() => {
    window.addEventListener("pointerup", stopHold);
    window.addEventListener("pointercancel", stopHold);
    return () => {
      stopHold();
      window.removeEventListener("pointerup", stopHold);
      window.removeEventListener("pointercancel", stopHold);
    };
  }, []);

  function stopHold() {
    if (holdRef.current !== null) {
      window.clearInterval(holdRef.current);
      holdRef.current = null;
    }
  }

  function startHold(dx: number, dy: number) {
    stopHold();
    onNudge(dx, dy);
    holdRef.current = window.setInterval(() => {
      onNudge(dx, dy);
    }, 70);
  }

  function setAxis(axis: "x" | "y", raw: string) {
    const value = Number.parseInt(raw, 10);
    if (!Number.isFinite(value)) return;
    const delta = value - pose[axis];
    if (selectedIds.length > 1) {
      onNudge(axis === "x" ? delta : 0, axis === "y" ? delta : 0);
      return;
    }
    onPose(roundPose({ ...pose, [axis]: value }));
  }

  function setScalePercent(raw: string) {
    const value = Number.parseInt(raw, 10);
    if (!Number.isFinite(value)) return;
    onPose(
      roundPose({
        ...pose,
        scale: Math.min(2.5, Math.max(0.4, value / 100)),
      }),
    );
  }

  function setSize(axis: "width" | "height", raw: string) {
    const value = Number.parseInt(raw, 10);
    if (!Number.isFinite(value)) return;
    onPose(roundPose({ ...pose, [axis]: value }));
  }

  const disabled = selectedIds.length === 0;
  const count = selectedIds.length;
  const title =
    count === 0
      ? "Select a block on the receipt"
      : count === 1
        ? layoutLabel(selectedIds[0], itemName)
        : `${count} blocks selected`;

  return (
    <div className="layout-pad">
      <p className="layout-pad-title">{title}</p>
      <div className="layout-xy">
        <label>
          X
          <input
            type="number"
            step={1}
            disabled={disabled}
            value={disabled ? "" : pose.x}
            onChange={(event) => setAxis("x", event.target.value)}
          />
        </label>
        <label>
          Y
          <input
            type="number"
            step={1}
            disabled={disabled}
            value={disabled ? "" : pose.y}
            onChange={(event) => setAxis("y", event.target.value)}
          />
        </label>
        <label>
          %
          <input
            type="number"
            min={40}
            max={250}
            step={1}
            disabled={disabled}
            value={disabled ? "" : Math.round(pose.scale * 100)}
            onChange={(event) => setScalePercent(event.target.value)}
          />
        </label>
        <label>
          W
          <input
            type="number"
            min={16}
            step={1}
            disabled={disabled}
            placeholder="auto"
            value={disabled || pose.width === undefined ? "" : pose.width}
            onChange={(event) => setSize("width", event.target.value)}
          />
        </label>
        <label>
          H
          <input
            type="number"
            min={16}
            step={1}
            disabled={disabled}
            placeholder="auto"
            value={disabled || pose.height === undefined ? "" : pose.height}
            onChange={(event) => setSize("height", event.target.value)}
          />
        </label>
      </div>
      <div className="arrow-pad">
        <button
          type="button"
          className="arrow-pad-btn"
          disabled={disabled}
          aria-label="Nudge up"
          onPointerDown={(event) => {
            event.preventDefault();
            startHold(0, -1);
          }}
        >
          ▲
        </button>
        <button
          type="button"
          className="arrow-pad-btn"
          disabled={disabled}
          aria-label="Nudge left"
          onPointerDown={(event) => {
            event.preventDefault();
            startHold(-1, 0);
          }}
        >
          ◀
        </button>
        <button
          type="button"
          className="arrow-pad-btn"
          disabled={disabled}
          aria-label="Reset position"
          onClick={onReset}
        >
          ✛
        </button>
        <button
          type="button"
          className="arrow-pad-btn"
          disabled={disabled}
          aria-label="Nudge right"
          onPointerDown={(event) => {
            event.preventDefault();
            startHold(1, 0);
          }}
        >
          ▶
        </button>
        <button
          type="button"
          className="arrow-pad-btn"
          disabled={disabled}
          aria-label="Nudge down"
          onPointerDown={(event) => {
            event.preventDefault();
            startHold(0, 1);
          }}
        >
          ▼
        </button>
      </div>
      <div className="align-pad" role="group" aria-label="Align selection">
        <button
          type="button"
          className="align-pad-btn"
          disabled={disabled}
          aria-label="Align left"
          title="Align left"
          onClick={() => onAlign("left")}
        >
          L
        </button>
        <button
          type="button"
          className="align-pad-btn"
          disabled={disabled}
          aria-label="Align center"
          title="Align horizontal center"
          onClick={() => onAlign("center")}
        >
          C
        </button>
        <button
          type="button"
          className="align-pad-btn"
          disabled={disabled}
          aria-label="Align right"
          title="Align right"
          onClick={() => onAlign("right")}
        >
          R
        </button>
        <button
          type="button"
          className="align-pad-btn"
          disabled={disabled}
          aria-label="Align top"
          title="Align top"
          onClick={() => onAlign("top")}
        >
          T
        </button>
        <button
          type="button"
          className="align-pad-btn"
          disabled={disabled}
          aria-label="Align middle"
          title="Align vertical middle"
          onClick={() => onAlign("middle")}
        >
          M
        </button>
        <button
          type="button"
          className="align-pad-btn"
          disabled={disabled}
          aria-label="Align bottom"
          title="Align bottom"
          onClick={() => onAlign("bottom")}
        >
          B
        </button>
      </div>
      <p className="layout-pad-hint">
        Drag to move. Blue squares resize. Ctrl+click multi-select. Align snaps
        one block to the paper, or several to each other.
      </p>
    </div>
  );
}
