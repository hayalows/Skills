#!/usr/bin/env python3
"""Compose editable SVG from ordered type, shape and cleared artwork layers."""
from __future__ import annotations

import argparse
import base64
import json
import re
import subprocess
from pathlib import Path
from xml.etree import ElementTree as ET

NS = "http://www.w3.org/2000/svg"
ET.register_namespace("", NS)
SVG_PREFIX = "{"+NS+"}"
SAFE_ART_TAGS = {
    "svg", "g", "title", "desc", "defs", "path", "rect", "circle", "ellipse",
    "line", "polyline", "polygon", "clipPath", "pattern", "linearGradient",
    "radialGradient", "stop", "mask",
}
SHAPE_TAGS = {"rect", "path", "ellipse", "circle", "line", "polygon", "polyline"}
IMAGE_FORMATS = {
    ".png": ("image/png", b"\x89PNG\r\n\x1a\n"),
    ".jpg": ("image/jpeg", b"\xff\xd8\xff"),
    ".jpeg": ("image/jpeg", b"\xff\xd8\xff"),
}
RIGHTS_CLEARED = {"original", "licensed-for-output", "authorized-for-output"}
ART_TAGS = {SVG_PREFIX + tag for tag in SAFE_ART_TAGS}
URL = re.compile(r"url\(#([\w.-]+)\)")


def node(tag, attrs=None, text=None):
    element = ET.Element(SVG_PREFIX + tag, {k: str(v) for k, v in (attrs or {}).items()})
    element.text = text
    return element


def asset_path(root, entry):
    path = (root / entry["file"]).resolve(strict=True)
    if not path.is_relative_to(root.resolve()):
        raise ValueError("Artwork must resolve within the spec directory.")
    restriction = entry.get("restriction")
    rights = entry.get("rights")
    if (
        rights not in RIGHTS_CLEARED or not entry.get("source") or not restriction
        or (rights != "original" and not entry.get("permission_reference"))
    ):
        raise ValueError(f"Asset {entry['file']} needs clearance, provenance and use scope.")
    return path


def artwork(path, namespace):
    source = ET.fromstring(path.read_bytes())
    if source.tag != SVG_PREFIX + "svg" or "viewBox" not in source.attrib:
        raise ValueError("Vector artwork must be SVG with a viewBox.")
    ids = set()
    for item in source.iter():
        if item.tag not in ART_TAGS:
            raise ValueError(f"Unsupported vector art element {item.tag}.")
        for name, value in item.attrib.items():
            if (
                name not in {"id", "class"} and (
                    name.lower().startswith("on") or name in {"style", "href"}
                    or name.endswith("}href")
                )
            ):
                raise ValueError(f"Unsupported vector art attribute {name}.")
            if "url(" in value.lower() and not URL.fullmatch(value):
                raise ValueError(f"External or unsupported SVG reference in {name}.")
        if "id" in item.attrib:
            identifier = item.attrib["id"]
            if identifier in ids:
                raise ValueError(f"Duplicate vector art id {identifier}.")
            ids.add(identifier)
    for item in source.iter():
        for name, value in tuple(item.attrib.items()):
            if name == "id":
                item.set(name, namespace + value)
            match = URL.fullmatch(value)
            if match:
                if match[1] not in ids:
                    raise ValueError(f"Unresolved vector art reference {match[1]}.")
                item.set(name, f"url(#{namespace}{match[1]})")
    return source


def add_type(group, layer):
    attrs = {
        "id": layer["id"], "x": layer["x"], "y": layer["y"],
        "font-family": layer["family"], "font-size": layer["size"],
        "fill": layer["fill"],
        "font-weight": layer.get("weight", "normal"),
        "font-style": layer.get("style", "normal"),
        "letter-spacing": layer.get("tracking", 0),
        "text-anchor": layer.get("anchor", "start"),
        "font-kerning": "normal",
    }
    text = node("text", attrs)
    for index, line in enumerate(layer["lines"]):
        text.append(node("tspan", {"x": layer["x"], "y": layer["y"] + index * layer["leading"]}, line))
    group.append(text)


def add_asset(group, layer, entry, root):
    path = asset_path(root, entry)
    attrs = {key: layer[key] for key in ("x", "y", "width", "height")}
    attrs.update({
        "id": layer["id"],
        "preserveAspectRatio": layer.get("fit", "xMidYMid meet"),
        "overflow": "hidden",
    })
    if path.suffix.lower() == ".svg":
        art = artwork(path, layer["id"] + "--art--")
        art.attrib.update({k: str(v) for k, v in attrs.items()})
    else:
        mime, signature = IMAGE_FORMATS[path.suffix.lower()]
        content = path.read_bytes()
        if not content.startswith(signature):
            raise ValueError(f"Invalid {mime} signature in {path.name}.")
        data = base64.b64encode(content).decode("ascii")
        art = node("image", attrs | {"href": f"data:{mime};base64,{data}"})
    clip_id = layer["id"] + "--frame"
    defs = node("defs")
    clip = node("clipPath", {"id": clip_id, "clipPathUnits": "userSpaceOnUse"})
    clip.append(node("rect", {key: layer[key] for key in ("x", "y", "width", "height")}))
    defs.append(clip)
    group.append(defs)
    clipped = node("g", {"clip-path": f"url(#{clip_id})"})
    clipped.append(art)
    group.append(clipped)


def render(spec, root):
    w, h = spec["size"]
    canvas = node("svg", {
        "width": w, "height": h, "viewBox": f"0 0 {w} {h}", "role": "img",
        "aria-labelledby": "design-title design-desc",
    })
    canvas.append(node("title", {"id": "design-title"}, spec["title"]))
    canvas.append(node("desc", {"id": "design-desc"}, spec["alt"]))
    canvas.append(node("rect", {"width": w, "height": h, "fill": spec["background"]}))
    used_ids = {"design-title", "design-desc"}
    for layer in spec["layers"]:
        layer_id = layer["id"]
        if not re.fullmatch(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*", layer_id) or layer_id in used_ids:
            raise ValueError(f"Invalid or repeated layer ID {layer_id}.")
        used_ids.add(layer_id)
        kind = layer["kind"]
        if kind == "text":
            add_type(canvas, layer)
        elif kind == "asset":
            add_asset(canvas, layer, spec["assets"][layer["asset"]], root)
        elif kind in SHAPE_TAGS:
            attrs = layer["attrs"] | {"id": layer_id}
            if set(attrs) - {
                "id", "x", "y", "height", "width", "rx", "ry", "stroke-width",
                "fill", "stroke", "d", "points", "x1", "x2", "y1", "y2", "cx", "cy",
                "r", "opacity", "stroke-linecap", "stroke-dasharray",
            } or any("url(" in str(value).lower() for value in attrs.values()):
                raise ValueError(f"Invalid shape attributes in {layer_id}.")
            canvas.append(node(kind, attrs))
        else:
            raise ValueError(f"Unknown layer kind {kind}.")
    ET.indent(canvas, space="  ")
    return ET.tostring(canvas, encoding="unicode") + "\n"


def export_png(svg_path, png_path, width=None):
    command = ["inkscape", str(svg_path), f"--export-filename={png_path}"]
    if width:
        command.append(f"--export-width={width}")
    subprocess.run(command, check=True, capture_output=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spec", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--png", action="store_true")
    args = parser.parse_args()
    spec = json.loads(args.spec.read_text(encoding="utf-8"))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(render(spec, args.spec.parent), encoding="utf-8")
    if args.png:
        export_png(args.output, args.output.with_suffix(".png"))


if __name__ == "__main__":
    main()
