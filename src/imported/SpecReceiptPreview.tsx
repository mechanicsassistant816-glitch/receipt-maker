import type { CSSProperties } from "react";
import { MoveableBlock } from "../MoveableBlock";
import { getPose, type LayoutPose, type LayoutMap } from "../layout";
import { importedAssetUrl } from "./api";
import type { ImportedSession, SpecBlock } from "./bundleTypes";
import { resolveBlockText, typographyStyleToken } from "./resolveContent";

type Props = {
  session: ImportedSession;
  selectedIds: string[];
  onSelect: (id: string, additive: boolean) => void;
  onClearSelection: () => void;
  onMoveStart: (id: string) => void;
  onMove: (dx: number, dy: number) => void;
  onPose: (id: string, pose: LayoutPose) => void;
};

const PREVIEW_W = 340;

function blockText(
  block: SpecBlock,
  data: Record<string, unknown>,
): string {
  if (block.role === "logo" || block.role === "barcode" || block.role === "qr") {
    return block.content ?? "";
  }
  if (block.role === "table" && block.binding === "items") {
    const items = data.items;
    if (!Array.isArray(items)) return block.content ?? "Items";
    return items
      .map((row) => {
        if (!row || typeof row !== "object") return "";
        const r = row as Record<string, unknown>;
        const name = String(r.name ?? "");
        const price = r.price !== undefined ? ` ${r.price}` : "";
        return `${name}${price}`.trim();
      })
      .join("\n");
  }
  return resolveBlockText(block.content, block.binding, data);
}

function renderBlockContent(
  session: ImportedSession,
  block: SpecBlock,
  text: string,
) {
  if (block.role === "logo") {
    const asset = session.spec.assets?.find((a) => a.role === "logo");
    const assetId = asset?.id ?? "walmart-wordmark";
    return (
      <img
        className="spec-block-logo"
        src={importedAssetUrl(session.templateId, assetId)}
        alt=""
        draggable={false}
      />
    );
  }
  if (block.role === "barcode" || block.role === "qr") {
    return <span className="spec-block-placeholder">{block.role}</span>;
  }
  return <span className="spec-block-text">{text}</span>;
}

export function SpecReceiptPreview({
  session,
  selectedIds,
  onSelect,
  onClearSelection,
  onMoveStart,
  onMove,
  onPose,
}: Props) {
  const pageW = session.spec.page.width || 576;
  const pageH = session.spec.page.height || 1333;
  const scale = PREVIEW_W / pageW;
  const paperH = Math.round(pageH * scale);
  const layout: LayoutMap = session.layout;
  const bg = session.spec.page.backgroundColor ?? "#fefefe";

  const blockStyle = (block: SpecBlock): CSSProperties => {
    const pose = getPose(layout, block.id);
    const bx = block.bbox.x * scale + pose.x;
    const by = block.bbox.y * scale + pose.y;
    const bw = block.bbox.width * scale * pose.scale;
    const bh = block.bbox.height * scale * pose.scale;
    const token = block.styleToken
      ? session.spec.typography[block.styleToken]
      : undefined;
    const align = block.alignment ?? "left";
    return {
      position: "absolute",
      left: bx,
      top: by,
      width: bw,
      height: bh,
      boxSizing: "border-box",
      ...typographyStyleToken(token as Record<string, unknown>),
      textAlign:
        align === "center" ? "center" : align === "right" ? "right" : "left",
      overflow: "hidden",
      whiteSpace: "pre-wrap",
    };
  };

  return (
    <div
      className="receipt spec-receipt"
      style={{
        width: PREVIEW_W,
        minHeight: paperH,
        background: bg,
        position: "relative",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClearSelection();
      }}
    >
      {session.spec.blocks.map((block) => {
        const text = blockText(block, session.initialData);
        const pose = getPose(layout, block.id);
        const primary = selectedIds[selectedIds.length - 1] === block.id;
        return (
          <div
            key={block.id}
            className="spec-block-anchor"
            style={blockStyle(block)}
          >
            <MoveableBlock
              id={block.id}
              label={block.id}
              pose={pose}
              selected={selectedIds.includes(block.id)}
              primary={primary}
              onSelect={onSelect}
              onMoveStart={onMoveStart}
              onMove={onMove}
              onPose={onPose}
              className="spec-block"
              allowResize={block.role === "logo" || block.role === "barcode"}
            >
              {renderBlockContent(session, block, text)}
            </MoveableBlock>
          </div>
        );
      })}
    </div>
  );
}