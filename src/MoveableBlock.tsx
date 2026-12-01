import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  applyResize,
  RESIZE_HANDLES,
  type LayoutPose,
  type ResizeHandle,
} from "./layout";

type DragMode = "move" | ResizeHandle;

type Props = {
  id: string;
  label: string;
  pose: LayoutPose;
  selected: boolean;
  primary: boolean;
  onSelect: (id: string, additive: boolean) => void;
  onMoveStart: (id: string) => void;
  onMove: (dx: number, dy: number) => void;
  onPose: (id: string, pose: LayoutPose) => void;
  children: ReactNode;
  className?: string;
  allowResize?: boolean;
  allowMove?: boolean;
};

export function MoveableBlock({
  id,
  label,
  pose,
  selected,
  primary,
  onSelect,
  onMoveStart,
  onMove,
  onPose,
  children,
  className,
  allowResize = true,
  allowMove = true,
}: Props) {
  const nodeRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    mode: DragMode;
    pointerId: number;
    startX: number;
    startY: number;
    origin: LayoutPose & { width: number; height: number };
  } | null>(null);

  useEffect(() => {
    function onPointerMove(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (drag.mode === "move") {
        onMove(dx, dy);
        return;
      }
      onPose(id, applyResize(drag.origin, drag.mode, dx, dy));
    }

    function onPointerUp(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      dragRef.current = null;
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [id, onMove, onPose]);

  function measuredSize(): { width: number; height: number } {
    const node = nodeRef.current;
    const scale = pose.scale || 1;
    const rect = node?.getBoundingClientRect();
    return {
      width: pose.width ?? Math.max(16, (rect?.width ?? 40) / scale),
      height: pose.height ?? Math.max(16, (rect?.height ?? 24) / scale),
    };
  }

  function startDrag(event: ReactPointerEvent, mode: DragMode) {
    event.preventDefault();
    event.stopPropagation();
    const additive = event.ctrlKey || event.metaKey;
    onSelect(id, additive);
    if (mode === "move" && !allowMove) return;
    if (additive && mode === "move") return;

    const size = measuredSize();
    dragRef.current = {
      mode,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: { ...pose, ...size },
    };
    if (mode === "move") onMoveStart(id);
  }

  const sized = pose.width !== undefined || pose.height !== undefined;
  // Only clip sized media (barcode). Text blocks must stay visible — overflow:hidden
  // was cutting off right-aligned prices/totals after a resize.
  const clipOverflow = Boolean(className?.includes("moveable-barcode") && sized);

  return (
    <div
      ref={nodeRef}
      className={`moveable${selected ? " selected" : ""}${primary ? " primary" : ""}${sized ? " is-sized" : ""}${!allowMove ? " moveable--locked" : ""}${className ? ` ${className}` : ""}`}
      data-layout-id={id}
      style={{
        transform: `translate(${pose.x}px, ${pose.y}px) scale(${pose.scale})`,
        width: pose.width !== undefined ? `${pose.width}px` : undefined,
        height: pose.height !== undefined ? `${pose.height}px` : undefined,
        overflow: clipOverflow ? "hidden" : "visible",
      }}
      onPointerDown={(event) => startDrag(event, "move")}
    >
      {selected ? (
        <span className="moveable-ui moveable-label">{label}</span>
      ) : null}
      {children}
      {selected && allowResize
        ? RESIZE_HANDLES.map((handle) => (
            <button
              key={handle}
              type="button"
              className={`moveable-ui moveable-handle handle-${handle}`}
              aria-label={`Resize ${label} ${handle}`}
              onPointerDown={(event) => startDrag(event, handle)}
            />
          ))
        : null}
    </div>
  );
}
