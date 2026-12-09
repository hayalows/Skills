#!/usr/bin/env python3
"""Turn set type into vector outlines for a wordmark study.

Shapes the text with HarfBuzz (real kerning and ligatures), instances variable axes,
applies optional per-gap spacing in font units, and writes an SVG where every glyph is its
own <path id="g-N-char">, so a designer can redraw or replace single letters.

  python outline.py font.ttf "gyaade" out.svg --axes opsz=144,wght=540,SOFT=50 --gaps "0,0,-10,0,0" --size 400
  python outline.py font.ttf "gyaade" out.json --json      # glyph boxes and advances for construction drawings

The font licence must allow outlining in a logo (OFL and Apache do). Record the font, axes and
licence in the brand file. Outlined type is the start of a wordmark, not the end: refine by eye.
"""
import argparse, json, re, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen


def parse_axes(s):
    if not s:
        return {}
    return {k.strip(): float(v) for k, v in (p.split("=") for p in s.split(","))}


def shape(font_path, text, axes):
    import uharfbuzz as hb
    blob = hb.Blob.from_file_path(font_path)
    face = hb.Face(blob)
    font = hb.Font(face)
    if axes:
        font.set_variations(axes)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(font, buf, {"kern": True, "liga": True})
    return buf.glyph_infos, buf.glyph_positions


def outline(font_path, text, axes=None, gaps=None, size=400, pad=0.08, colour="#1C1B18"):
    axes = axes or {}
    tt = TTFont(font_path)
    if axes and "fvar" in tt:
        from fontTools.varLib.instancer import instantiateVariableFont
        tt = instantiateVariableFont(tt, axes, inplace=False)
    upm = tt["head"].unitsPerEm
    gs = tt.getGlyphSet()
    order = tt.getGlyphOrder()
    infos, positions = shape(font_path, text, axes)
    gaps = gaps or []
    scale = size / upm
    x = 0
    glyphs = []
    for i, (info, pos) in enumerate(zip(infos, positions)):
        name = order[info.codepoint]
        pen = SVGPathPen(gs)
        tpen = TransformPen(pen, (scale, 0, 0, -scale, (x + pos.x_offset) * scale, 0))
        gs[name].draw(tpen)
        bp = BoundsPen(gs); gs[name].draw(bp)
        ch = text[info.cluster] if info.cluster < len(text) else "?"
        glyphs.append({"index": i, "char": ch, "glyph": name, "x": round(x * scale, 2), "advance": round(pos.x_advance * scale, 2), "bounds": [round(v * scale, 2) for v in bp.bounds] if bp.bounds else None, "d": re.sub(r"-?\d+\.\d+", lambda m: f"{float(m.group()):.2f}".rstrip("0").rstrip("."), pen.getCommands())})
        x += pos.x_advance + (gaps[i] if i < len(gaps) else 0)
    width = x * scale
    asc = tt["hhea"].ascent * scale
    desc = -tt["hhea"].descent * scale
    return {"font": font_path, "axes": axes, "text": text, "size": size, "upm": upm, "width": round(width, 2), "ascent": round(asc, 2), "descent": round(desc, 2), "glyphs": glyphs, "pad": pad, "colour": colour}


def to_svg(o):
    p = o["size"] * o["pad"]
    w = o["width"] + 2 * p
    h = o["ascent"] + o["descent"] + 2 * p
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}" width="{w:.0f}" height="{h:.0f}">',
           f'<g transform="translate({p:.1f},{p + o["ascent"]:.1f})" fill="{o["colour"]}">']
    for g in o["glyphs"]:
        out.append(f'<path id="g-{g["index"]}-{g["char"]}" d="{g["d"]}"/>')
    out.append("</g></svg>")
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("font"); ap.add_argument("text"); ap.add_argument("out")
    ap.add_argument("--axes", default=""); ap.add_argument("--gaps", default="")
    ap.add_argument("--size", type=float, default=400); ap.add_argument("--colour", default="#1C1B18")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    gaps = [float(v) for v in a.gaps.split(",")] if a.gaps else []
    o = outline(a.font, a.text, parse_axes(a.axes), gaps, a.size, colour=a.colour)
    with open(a.out, "w") as f:
        if a.json:
            json.dump({k: v for k, v in o.items()}, f, indent=1)
        else:
            f.write(to_svg(o))
    print(json.dumps({"width": o["width"], "glyphs": [(g["char"], g["x"], g["advance"]) for g in o["glyphs"]]}))


if __name__ == "__main__":
    main()
