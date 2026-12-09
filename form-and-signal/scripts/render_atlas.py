#!/usr/bin/env python3
"""Draw the Form & Signal layout atlas as ten standalone SVG sheets."""
import argparse
import csv
from html import escape
from pathlib import Path
from textwrap import wrap

PALETTE = {
    "H": "#172b28", "I": "#a6c1b0", "S": "#d9d1c0", "P": "#adc3db", "A": "#b33f30"
}
LEGEND = {
    "H": "Headline", "I": "Image", "S": "Support", "P": "Proof", "A": "Action"
}
SOURCE = Path(__file__).resolve().parents[1] / "assets" / "layout-atlas.tsv"


def decode_boxes(value):
    for box in value.split(";"):
        role, geometry = box.split(":")
        x, y, width, height = (int(part) for part in geometry.split(","))
        if role not in PALETTE or min(x, y) < 0 or min(width, height) <= 0:
            raise ValueError(f"Invalid role or dimensions for {box}")
        if x + width > 100 or y + height > 100:
            raise ValueError(f"Box out of bounds: {box}")
        yield role, x, y, width, height


def read_atlas(path=SOURCE):
    families = {}
    with path.open(encoding="utf-8", newline="") as source:
        for number, row in enumerate(csv.DictReader(source, delimiter="\t"), start=1):
            row["id"] = number
            row["geometry"] = tuple(decode_boxes(row["boxes"]))
            families.setdefault(row["family"], []).append(row)
    return families


def svg_text(x, y, copy, size, color="#172b28", family="sans-serif", weight="normal"):
    return (
        f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" '
        f'font-weight="{weight}" fill="{color}">{escape(copy)}</text>'
    )


def draw_sheet(family, rows):
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1060 1280" role="img">',
        f"<title>Form &amp; Signal layout atlas, {escape(family)}</title>",
        '<rect width="1060" height="1280" fill="#f7f2e7"/>',
        svg_text(48, 43, "FORM & SIGNAL / LAYOUT ATLAS", 14, weight="bold"),
        svg_text(48, 105, family, 55, family="serif"),
    ]
    for col, (key, role) in enumerate(LEGEND.items()):
        x = 468 + col * 106
        parts.append(f'<rect x="{x}" y="84" width="12" height="12" fill="{PALETTE[key]}"/>')
        parts.append(svg_text(x+17, 95, role, 13))

    for index, row in enumerate(rows):
        card_x = 48 + (index % 2) * 508
        card_y = 136 + (index // 2) * 214
        parts.append(f'<path d="M {card_x} {card_y} h 456" stroke="#9caa9e"/>')
        px, py, pw, ph = card_x, card_y + 22, 102, 132
        parts.append(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" fill="#fffaf1" stroke="#c0baaa"/>')
        for role, x, y, width, height in row["geometry"]:
            left, top = px + pw*x/100, py + ph*y/100
            bw, bh = pw*width/100, ph*height/100
            parts.append(
                f'<rect x="{left:.2f}" y="{top:.2f}" width="{bw:.2f}" height="{bh:.2f}" '
                f'fill="{PALETTE[role]}" stroke="#fffaf1" stroke-width="0.45"/>'
            )
        tx = card_x + 122
        parts.append(svg_text(tx, card_y+39, f'{row["id"]:02d}  {row["name"]}', 19, weight="bold"))
        y = card_y + 66
        for copy in wrap(row["use"], 43):
            parts.append(svg_text(tx, y, copy, 14))
            y += 19
        y += 8
        for copy in wrap(row["watch"], 44):
            parts.append(svg_text(tx, y, copy, 14, "#644036"))
            y += 19

    parts.append(svg_text(48, 1251, "Use the shape as a starting point. Adjust for real image, copy and viewing size.", 14))
    parts.append("</svg>")
    return "\n".join(parts)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path)
    families = read_atlas()
    parser.add_argument("--family", choices=tuple(families))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for number, (family, rows) in enumerate(families.items(), start=1):
        if args.family and family != args.family:
            continue
        file = args.out / f"{number:02d}-{family.lower()}.svg"
        file.write_text(draw_sheet(family, rows), encoding="utf-8")
        print(file)


if __name__ == "__main__":
    main()
