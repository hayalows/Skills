#!/usr/bin/env python3
"""Check a rendered design against the evidence-based rules in references/.

Usage:
  python3 lint.py design.layout.json               # rules only (from compose.py output)
  python3 lint.py design.layout.json --image design.png   # also measure contrast on the real pixels
  python3 lint.py design.layout.json --strict      # exit 1 on any FAIL (for tests and CI)

Each rule prints PASS, WARN or FAIL with the reference that explains it. A WARN is a
question to answer, not an order: sometimes the brief wins (references/critique.md).
"""
from __future__ import annotations

import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

SAFE = {"story": (0.14, 0.20), "reel": (0.14, 0.35)}
SOCIAL = {"ig-portrait", "square", "story", "linkedin", "x-post", "pinterest", "youtube-thumb", "reel"}


def hexrgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def run(layout_path, image_path=None):
    L = json.load(open(layout_path))
    W, H = L["size"]
    fmt = L.get("format", "")
    els = [e for e in L["elements"] if e.get("text")]
    out = []

    def add(level, rule, msg, ref):
        out.append((level, rule, msg, ref))

    # phone factor: a 1080-wide social image shows at about 390 CSS px on a phone
    social = fmt in SOCIAL
    phone = 390 / W if social else None

    # 1 one dominant element
    sizes = sorted([e["font_px"] for e in els], reverse=True)
    head = next((e for e in els if e["role"] in ("headline", "number")), None)
    if head is None:
        add("FAIL", "hierarchy", "No headline. Every piece needs one entry point.", "layout-and-hierarchy.md#one-entry-point")
    elif len(sizes) > 1:
        top = max(e["font_px"] for e in els if e["role"] in ("headline", "number"))
        second = max([e["font_px"] for e in els if e["role"] not in ("headline", "number")] or [1])
        ratio = top / second
        if ratio >= 2.5:
            add("PASS", "hierarchy", f"Display to next level = {ratio:.1f}x.", "layout-and-hierarchy.md#scale-contrast")
        elif ratio >= 1.6:
            add("WARN", "hierarchy", f"Display to next level only {ratio:.1f}x; aim for 2.5x or more so one thing wins.", "layout-and-hierarchy.md#scale-contrast")
        else:
            add("FAIL", "hierarchy", f"Display to next level {ratio:.1f}x: nothing dominates.", "layout-and-hierarchy.md#scale-contrast")

    # 2 type families
    fams = sorted({e.get("font_family") for e in els if e.get("font_family")})
    if len(fams) <= 2:
        add("PASS", "type-families", f"{len(fams)} {'family' if len(fams) == 1 else 'families'}: {', '.join(fams)}.", "typography.md#two-families")
    else:
        add("WARN", "type-families", f"{len(fams)} families ({', '.join(fams)}). Two is the safe ceiling.", "typography.md#two-families")

    # 3 minimum readable size
    for e in els:
        if not e.get("essential", True):
            continue
        if social:
            css = e["font_px"] * phone
            if css < 9.5:
                add("FAIL", "min-size", f"{e['role']} renders at about {css:.1f}px on a phone. Too small to read.", "formats-and-platforms.md#text-size-on-phones")
            elif css < 11:
                add("WARN", "min-size", f"{e['role']} renders at about {css:.1f}px on a phone; 11px or more is safer.", "formats-and-platforms.md#text-size-on-phones")

    # 4 contrast
    if image_path:
        import analyse  # noqa
        import cv2
        img = cv2.imread(image_path)
        sx, sy = img.shape[1] / W, img.shape[0] / H
        for e in els:
            x, y, w, h = e["box"]
            x0, y0 = max(0, int(x * sx)), max(0, int(y * sy))
            x1, y1 = min(img.shape[1], int((x + w) * sx)), min(img.shape[0], int((y + h) * sy))
            if x1 - x0 < 2 or y1 - y0 < 2 or not e.get("color"):
                continue
            if e.get("rotated") and e.get("bg"):
                ratio = analyse.wcag(hexrgb(e["color"]), hexrgb(e["bg"]))
                add("PASS" if ratio >= 3 else "FAIL", "contrast", f"{e['role']} (rotated, declared colours): {ratio:.1f}:1.", "colour.md#contrast")
                continue
            patch = img[y0:y1, x0:x1].reshape(-1, 3).astype(float)
            fg = hexrgb(e["color"])
            fg_bgr = [fg[2], fg[1], fg[0]]
            # background = pixels least like the text colour (the 60% farthest)
            d = ((patch - fg_bgr) ** 2).sum(axis=1)
            bgpix = patch[d >= sorted(d)[int(len(d) * 0.4)]]
            bg = bgpix.mean(axis=0)
            ratio = analyse.wcag(fg, [bg[2], bg[1], bg[0]])
            large = (e["font_px"] * (phone or 1)) >= 24 or e["role"] in ("headline", "number")
            need = 3.0 if large else 4.5
            lvl = "PASS" if ratio >= need else ("WARN" if ratio >= need * 0.8 else "FAIL")
            add(lvl, "contrast", f"{e['role']}: {ratio:.1f}:1 (needs {need}:1).", "colour.md#contrast")

    # 5 safe zones
    if fmt in SAFE:
        t, b = SAFE[fmt]
        for e in els:
            x, y, w, h = e["box"]
            if not e.get("essential", True):
                continue
            if y < t * H or y + h > (1 - b) * H:
                add("WARN", "safe-zone", f"{e['role']} sits in the {fmt} overlay zone (top {int(t * 100)}%, bottom {int(b * 100)}%).", "formats-and-platforms.md#safe-zones")

    # 6 edge crowding
    for e in els:
        x, y, w, h = e["box"]
        if e["role"] in ("headline", "number"):
            continue  # display type may bleed on purpose
        edge = min(x, y, W - (x + w), H - (y + h)) / min(W, H)
        if edge < 0.025:
            add("WARN", "margins", f"{e['role']} is {edge * 100:.1f}% from the edge; give it at least 3%.", "layout-and-hierarchy.md#margins")

    # 7 overlaps between text elements
    for i, a in enumerate(els):
        for bb in els[i + 1:]:
            ax, ay, aw, ah = a["box"]
            bx, by, bw, bh = bb["box"]
            ix = max(0, min(ax + aw, bx + bw) - max(ax, bx))
            iy = max(0, min(ay + ah, by + bh) - max(ay, by))
            if ix * iy > 0.04 * min(aw * ah, bw * bh):
                add("FAIL", "overlap", f"{a['role']} and {bb['role']} overlap.", "layout-and-hierarchy.md#grouping")

    # 8 words on social
    if social:
        words = sum(len(e["text"].split()) for e in els)
        hw = len(head["text"].split()) if head else 0
        if hw > 12:
            add("WARN", "headline-length", f"Headline has {hw} words. Feeds are scanned in under two seconds; aim for 12 or fewer.", "formats-and-platforms.md#speed-of-feed")
        if words > 60:
            add("WARN", "word-count", f"{words} words in the image. Move detail to the caption or a carousel.", "formats-and-platforms.md#speed-of-feed")
        else:
            add("PASS", "word-count", f"{words} words in the image.", "formats-and-platforms.md#speed-of-feed")

    # 9 action
    if L.get("goal") in (None, "action") and not any(e["role"] == "cta" for e in els):
        add("WARN", "cta", "No call to action. If the piece should make people do something, say what and how.", "persuasion-and-action.md#one-clear-action")

    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("layout")
    ap.add_argument("--image")
    ap.add_argument("--strict", action="store_true")
    a = ap.parse_args()
    img = a.image
    if not img:
        guess = a.layout.replace(".layout.json", ".png")
        img = guess if os.path.exists(guess) else None
    res = run(a.layout, img)
    fails = 0
    for lvl, rule, msg, ref in res:
        print(f"{lvl:<5} {rule:<16} {msg}  [{ref}]")
        fails += lvl == "FAIL"
    print(f"\n{sum(r[0] == 'PASS' for r in res)} pass, {sum(r[0] == 'WARN' for r in res)} warn, {fails} fail")
    if a.strict and fails:
        sys.exit(1)


if __name__ == "__main__":
    main()
