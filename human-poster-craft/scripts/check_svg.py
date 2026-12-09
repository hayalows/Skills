#!/usr/bin/env python3
"""Check native poster SVG deliverables; never substitutes for visual proofing."""
import argparse
import math
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

NS = "{http://www.w3.org/2000/svg}"

def length(raw):
    return float(re.fullmatch(r"(\d+(?:\.\d+)?)(?:px)?", raw or "").group(1))

def check(path, size):
    source = Path(path).read_text(encoding="utf-8")
    issues = []
    if re.search(r"<!\s*(?:DOCTYPE|ENTITY)", source, flags=re.I):
        return ["DOCTYPE/entities not allowed; export a self-contained source"]
    try:
        root = ET.fromstring(source)
    except ET.ParseError as error:
        return [f"invalid XML: {error}"]
    if root.tag != NS + "svg":
        return ["not an SVG document"]
    try:
        w, h = length(root.get("width")), length(root.get("height"))
        vb = [float(v) for v in re.split(r"[\s,]+", root.attrib["viewBox"].strip())]
        if (w, h) != size or len(vb) != 4 or not all(map(math.isfinite, vb)) or min(vb[2:]) <= 0:
            issues.append(f"expected {size[0]}×{size[1]} px and positive finite viewBox")
        elif not math.isclose(vb[2] / vb[3], w / h, rel_tol=0.001):
            issues.append("viewBox and canvas aspect ratios differ")
    except (AttributeError, KeyError, ValueError):
        issues.append("explicit pixel dimensions and numeric viewBox required")
    if not any((x.text or "").strip() for x in root.iter(NS + "title")):
        issues.append("missing descriptive <title>")
    if not any((x.text or "").strip() for x in root.iter(NS + "desc")):
        issues.append("missing visual <desc>")
    for element in root.iter():
        kind = element.tag.rsplit("}", 1)[-1].lower()
        if kind in ("script", "foreignobject"):
            issues.append(f"disallowed element: {kind}")
        for key, value in element.attrib.items():
            name = key.rsplit("}", 1)[-1].lower()
            if name.startswith("on"):
                issues.append(f"event handler {name}")
            if name in ("href", "src") and not (value.startswith("#") or value.startswith("data:image/png;") or value.startswith("data:image/jpeg;") or value.startswith("data:image/webp;")):
                issues.append("non-embedded href/src; keep clickable destinations in the caption")
    if re.search(r"@import\b|url\(\s*['\"]?(?!#)(?!['\"])(?:https?:|//|file:)", source, flags=re.I):
        issues.append("external CSS resource")
    return list(dict.fromkeys(issues))

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("files", nargs="+")
    p.add_argument("--size", nargs=2, type=int, default=(1080, 1350))
    a = p.parse_args()
    bad = False
    for path in a.files:
        try:
            issues = check(path, tuple(a.size))
        except OSError as error:
            issues = [str(error)]
        bad |= bool(issues)
        print(f"{path}: " + ("; ".join(issues) if issues else "PASS"))
    return int(bad)

if __name__ == "__main__":
    sys.exit(main())
