#!/usr/bin/env python3
"""Render the independent Counterform signature across three formats."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from compose import export_png, render  # noqa: E402

INK = "#171B20"
PAPER = "#F2EEDB"
CITRON = "#D5EB57"
VIOLET = "#544AAC"
SANS = "Nimbus Sans, Liberation Sans, sans-serif"


def mark(color, angle):
    # Two rails, one central gap, two offset teeth. Rotation is rigid.
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
  <g transform="rotate({angle} 300 300)" fill="{color}">
    <path d="M60 65H540V215H350V292H251V215H60Z"/>
    <path d="M60 385H171V308H270V385H540V535H60Z"/>
  </g>
</svg>
"""


def copy(identifier, lines, x, y, size, fill, weight=400, leading=None):
    return {
        "id": identifier, "kind": "text", "lines": lines, "x": x, "y": y,
        "size": size, "leading": leading or size, "fill": fill,
        "family": SANS, "weight": weight, "min_margin": 20
    }


def graphic(x, y, w, h):
    return {"id": "joint", "kind": "asset", "asset": "joint",
            "x": x, "y": y, "width": w, "height": h}


def cases():
    return [
        ("portrait", [1080, 1350], INK, CITRON, 0, [
            copy("maker", ["COUNTERFORM / TOOL LIBRARY"], 76, 117, 34, PAPER, 700),
            graphic(328, 128, 772, 772),
            copy("headline", ["Borrow.", "Build. Return."], 72, 917, 113, PAPER, 700),
            copy("explanation", ["Tools you can share with your neighbours."], 77, 1197, 41, PAPER),
        ]),
        ("landscape", [1440, 810], PAPER, VIOLET, 90, [
            graphic(-85, -113, 886, 886),
            copy("maker", ["COUNTERFORM / TOOL LIBRARY"], 757, 145, 32, INK, 700),
            copy("headline", ["Fix it", "together."], 750, 365, 137, INK, 700, 123),
            copy("explanation", ["Bring a small repair and learn", "how to do it with a neighbour."], 760, 615, 38, INK, leading=49),
        ]),
        ("shelf-tag", [540, 900], VIOLET, PAPER, 180, [
            copy("maker", ["COUNTERFORM"], 48, 95, 36, PAPER, 700),
            graphic(94, 126, 412, 412),
            copy("headline", ["Return", "tools here."], 45, 624, 84, PAPER, 700, 78),
            copy("explanation", ["Clean and dry, please."], 47, 827, 34, PAPER),
        ]),
    ]


def build(out, png):
    for name, size, bg, fg, angle, layers in cases():
        art = out / f"{name}-joint.svg"
        art.write_text(mark(fg, angle), encoding="utf-8")
        spec = {
            "key": name, "title": "Counterform fictional tool library",
            "alt": "Two offset joinery rails accompany messages for a fictional shared tool library.",
            "size": size, "background": bg,
            "assets": {"joint": {"file": art.name, "rights": "original",
                                 "restriction": "Original fictional brand artwork",
                                 "source": "Counterform geometric construction in build.py"}},
            "layers": layers,
        }
        for suffix, model in (
            ("", spec),
            ("-without-joint", spec | {"layers": [layer for layer in layers if layer["id"] != "joint"]}),
        ):
            svg = out / f"{name}{suffix}.svg"
            svg.write_text(render(model, out), encoding="utf-8")
            if png:
                export_png(svg, svg.with_suffix(".png"))
        (out / f"{name}.json").write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--png", action="store_true")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    build(args.out, args.png)
