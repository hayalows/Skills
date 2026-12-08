#!/usr/bin/env python3
"""Inspect rendered SVG text bounds, source color pairs, and reference images."""
from __future__ import annotations

import argparse
import csv
import json
import math
import subprocess
from pathlib import Path

def bounds(svg):
    svg = Path(svg).resolve(strict=True)
    response = subprocess.run(["inkscape", str(svg), "--query-all"],
                              capture_output=True, check=True, text=True)
    return {
        row[0]: tuple(float(value) for value in row[1:])
        for row in csv.reader(response.stdout.splitlines()) if len(row) == 5
    }


def luminance(hex_color):
    rgb = [int(hex_color.lstrip("#")[i:i+2], 16) / 255 for i in (0, 2, 4)]
    r, g, b = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb]
    return .2126*r + .7152*g + .0722*b


def contrast(a, b):
    low, high = sorted((luminance(a), luminance(b)))
    return (high + .05) / (low + .05)


def iou(a, b):
    x1, y1 = max(a[0], b[0]), max(a[1], b[1])
    x2, y2 = min(a[0]+a[2], b[0]+b[2]), min(a[1]+a[3], b[1]+b[3])
    intersection = max(0, x2-x1) * max(0, y2-y1)
    union = a[2]*a[3]+b[2]*b[3]-intersection
    return intersection / union if union > 0 else 0


def audit(svg, spec):
    available = bounds(svg)
    w, h = spec["size"]
    text = [layer for layer in spec["layers"] if layer["kind"] == "text"]
    rows = []
    for layer in text:
        x, y, width, height = available[layer["id"]]
        margins = {"left": x, "top": y, "right": w-x-width, "bottom": h-y-height}
        target = layer.get("min_margin", 0)
        color = layer.get("backing", spec["background"])
        ratio = contrast(layer["fill"], color)
        rows.append({
            "id": layer["id"],
            "ink_box": [round(v, 2) for v in (x, y, width, height)],
            "min_margin": round(min(margins.values()), 2),
            "required_margin_met": min(margins.values()) >= target,
            "declared_backing_ratio": round(ratio, 2),
            "declared_backing_target_met": ratio >= layer.get("target_ratio", 4.5),
        })
    collisions = []
    for index, layer in enumerate(text):
        for other in text[index+1:]:
            overlap = iou(available[layer["id"]], available[other["id"]])
            if overlap > .002:
                collisions.append([layer["id"], other["id"], round(overlap, 4)])
    return {"text": rows, "possible_text_collisions": collisions}


def image_palette(path, count=6):
    from PIL import Image
    with Image.open(path) as image:
        image = image.convert("RGB")
        image.thumbnail((420, 420))
        indexed = image.quantize(colors=count, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        colors = indexed.getpalette()
        pixels = image.width*image.height
        return [
            {"hex": "#" + "".join(f"{c:02X}" for c in colors[i*3:i*3+3]),
             "area": round(n/pixels, 4)}
            for n, i in sorted(indexed.getcolors(), reverse=True)
        ]


def compare(a_path, b_path):
    from PIL import Image, ImageChops, ImageStat
    with Image.open(a_path) as a_src, Image.open(b_path) as b_src:
        a, b = a_src.convert("RGB"), b_src.convert("RGB")
        if a.size != b.size:
            raise ValueError("Render registered reference and study at the same dimensions.")
        diff = ImageChops.difference(a, b)
        stat = ImageStat.Stat(diff)
        return {
            "size": a.size,
            "mean_rgb_distance": round(sum(stat.mean) / 3, 3),
            "rms_rgb_distance": round(math.sqrt(sum(v*v for v in stat.rms) / 3), 3),
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest="mode", required=True)
    for mode, names in {"audit": ("svg", "spec"), "palette": ("image",),
                         "compare": ("reference", "study")}.items():
        command = modes.add_parser(mode)
        for name in names:
            command.add_argument(name, type=Path)
    args = parser.parse_args()
    if args.mode == "audit":
        result = audit(args.svg, json.loads(args.spec.read_text(encoding="utf-8")))
    elif args.mode == "palette":
        result = image_palette(args.image)
    else:
        result = compare(args.reference, args.study)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
