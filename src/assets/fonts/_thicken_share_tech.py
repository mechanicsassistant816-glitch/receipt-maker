"""Build a medium-weight Share Tech Mono by expanding outlines.

Advance widths stay the same so the 37-column grid does not grow.
"""
from pathlib import Path

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from pathops import FillType, LineCap, LineJoin, Path as SkiaPath, PathOp, op

HERE = Path(__file__).resolve().parent
SRC = HERE / "ShareTechMono-Regular.ttf"
DST = HERE / "ShareTechMono-Medium.ttf"
# ~0.028 em. At 12px that is ~0.34px per side — medium, not bold.
RADIUS = 28


def thicken_path(path: SkiaPath, radius: float) -> SkiaPath:
    if not list(path.contours):
        return path
    path.convertConicsToQuads()
    ring = SkiaPath(path)
    ring.stroke(radius * 2, LineCap.BUTT_CAP, LineJoin.ROUND_JOIN, 2)
    ring.convertConicsToQuads()
    # Boolean union, not stacking contours — stacking left hollow stems.
    out = op(path, ring, PathOp.UNION, fix_winding=True, clockwise=False)
    out.fillType = FillType.WINDING
    out.simplify(fix_winding=True, clockwise=False)
    out.convertConicsToQuads()
    return out


def main() -> None:
    font = TTFont(SRC)
    upm = font["head"].unitsPerEm
    glyph_set = font.getGlyphSet()
    glyf = font["glyf"]
    print(f"UPM {upm}, radius {RADIUS} ({RADIUS / upm:.3f} em)")

    for name in font.getGlyphOrder():
        g = glyf[name]
        if g.numberOfContours == 0:
            continue
        src = SkiaPath()
        glyph_set[name].draw(src.getPen(glyphSet=glyph_set))
        try:
            fat = thicken_path(src, RADIUS)
        except Exception as exc:
            print(f"skip {name}: {exc}")
            continue
        if not list(fat.contours):
            continue
        fat.convertConicsToQuads()
        pen = TTGlyphPen(glyph_set)
        fat.draw(pen)
        glyf[name] = pen.glyph()

    name_tbl = font["name"]
    for rec in name_tbl.names:
        if rec.nameID in (1, 4, 6, 16, 18):
            text = rec.toUnicode()
            if "Regular" in text:
                rec.string = text.replace("Regular", "Medium")
            elif rec.nameID == 1 and "Medium" not in text:
                rec.string = f"{text} Medium"

    font.save(DST)
    check = TTFont(DST)
    for name in ("I", "A", "S", "zero"):
        src_n = font["glyf"][name].numberOfContours
        out_n = check["glyf"][name].numberOfContours
        print(f"  {name}: contours {out_n} (src {src_n})")
    print(f"wrote {DST} ({DST.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
