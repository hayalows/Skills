#!/usr/bin/env python3
"""Build registered private placeholder studies and export aggregate diagnostics."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import fitz
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "design-dna-engine/scripts"))
from measure import compare, image_palette, iou  # noqa: E402

# Rough preliminary portrait layout from a title-plus-image brief.
BASELINE = {
    "headline": (.09, .09, .91, .26),
    "art": (.09, .32, .91, .76),
    "secondary": (.09, .80, .86, .90),
}
COLORS = {"headline": "#F00FAA", "art": "#31E7CE", "secondary": "#F7DA1E"}


def scale(box, width, height):
    return tuple(round(value * (width, height)[index % 2]) for index, value in enumerate(box))


def xywh(box):
    left, top, right, bottom = box
    return (left, top, right-left, bottom-top)


def render_study(path, target, frame, boxes, fitted):
    paper = Image.new("RGB", frame, target["base"])
    draw = ImageDraw.Draw(paper)
    if fitted and "backing" in target:
        backing = target["backing"]
        draw.rectangle(backing["pixels"], fill=backing["color"])
    draw.rectangle(boxes["art"], fill=target["media"])
    for role in ("headline", "secondary"):
        x, y, x2, y2 = boxes[role]
        gray = target["ink"] if role == "headline" else "#8C807B"
        steps = max(1, min(7, round((y2-y)/(40 if role == "headline" else 25))))
        interval = (y2-y) / steps
        for i in range(steps):
            row = y + i*interval
            end = x2 if i % 3 != 2 else x + .75*(x2-x)
            draw.rectangle((x, row + .16*interval, end, row + .73*interval), fill=gray)
    draw.rectangle((0, frame[1]-21, 183, frame[1]), fill="#181818")
    draw.text((5, frame[1]-17), "PRIVATE PLACEHOLDER STUDY", fill="#FFFFFF")
    paper.save(path)


def examine(cases, refs, out):
    out.mkdir(parents=True, exist_ok=True)
    stats = []
    for case in cases:
        with fitz.open(refs / case["file"]) as source:
            page = source[case["page"]-1]
            width, height = page.rect.width, page.rect.height
            bitmap = page.get_pixmap(matrix=fitz.Matrix(1.25, 1.25), alpha=False)
        frame = bitmap.width, bitmap.height
        src = out / f"{case['id']}-reference.png"
        bitmap.save(src)
        normalized = {role: tuple(v/(width,height)[i%2] for i,v in enumerate(box))
                      for role,box in case["regions"].items()}
        ref_boxes = {role: scale(box,*frame) for role,box in normalized.items()}
        initial = {role: scale(box,*frame) for role,box in BASELINE.items()}
        # Restrict production to a 1%-increment grid after observing the reference.
        final = {role: scale([round(max(0,min(1,v)),2) for v in box],*frame)
                 for role,box in normalized.items()}
        if "backing" in case:
            case["backing"]["pixels"] = scale(
                [v/(width,height)[i%2] for i,v in enumerate(case["backing"]["box"])],*frame)
        report = {"id": case["id"], "frame": frame, "reference_boxes_xyxy_px": ref_boxes, "runs": {}}
        for label, boxes in (("baseline",initial),("fitted",final)):
            path = out / f"{case['id']}-{label}.png"
            render_study(path, case, frame, boxes, label == "fitted")
            with Image.open(src) as ref:
                overlay = ref.convert("RGB")
            draw = ImageDraw.Draw(overlay)
            for role, ref_box in ref_boxes.items():
                draw.rectangle(ref_box, outline=COLORS[role], width=2)
                draw.rectangle(boxes[role], outline="#FFFFFF", width=2)
            overlay.save(out / f"{case['id']}-{label}-overlay.png")
            report["runs"][label] = {
                "boxes_xyxy_px": boxes,
                "average_box_iou": round(sum(iou(xywh(ref_boxes[k]),xywh(b)) for k,b in boxes.items())/len(boxes),3),
                "mean_edge_error_px": round(sum(abs(p-q) for k,b in boxes.items() for p,q in zip(ref_boxes[k],b))/(4*len(boxes)),2),
                "pixels": compare(src,path),
                "palette": image_palette(path,4),
            }
        report["reference_palette"] = image_palette(src,4)
        report["notes"] = case["notes"]
        stats.append(report)
    return stats


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("private_pdf_directory", type=Path)
    parser.add_argument("private_output_directory", type=Path)
    parser.add_argument("--metrics-out", type=Path)
    args = parser.parse_args()
    data = json.loads((HERE / "reproduction.json").read_text())
    result = examine(data,args.private_pdf_directory,args.private_output_directory)
    output = json.dumps(result,indent=2) + "\n"
    if args.metrics_out:
        args.metrics_out.write_text(output)
    else:
        print(output)
