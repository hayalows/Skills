#!/usr/bin/env python3
"""Draw composition guides over a design so you can see what it is really doing.

Usage:
  python3 overlay.py design.png out.png --guides thirds,phi,diagonals,centre
  python3 overlay.py design.png out.png --guides grid --cols 6 --margin 0.07 --gutter 0.02
  python3 overlay.py design.png out.png --guides safe --platform story
  python3 overlay.py design.png out.png --guides all

Guides:
  thirds     lines at 1/3 and 2/3
  phi        golden-section lines at 0.382 and 0.618
  spiral     golden spiral (Fibonacci approximation), rotate with --spiral-corner tl|tr|bl|br
  diagonals  the two main diagonals and their reciprocals (the 'dynamic symmetry' armature)
  centre     centre cross and the inner central zone
  grid       column grid from --cols, --margin and --gutter (fractions of width)
  baseline   horizontal rhythm lines every --baseline fraction of height
  safe       platform safe zones (story, reel, feed45, square, linkedin, a-print)

The guides are tools for seeing, not laws. references/composition.md explains which
ones have evidence behind them and which are habits.
"""
from __future__ import annotations

import argparse
import math

from PIL import Image, ImageDraw

COLOURS = {
    "thirds": (0, 200, 255, 200),
    "phi": (255, 196, 0, 210),
    "spiral": (255, 120, 40, 220),
    "diagonals": (255, 70, 140, 170),
    "centre": (255, 255, 255, 200),
    "grid": (90, 160, 255, 60),
    "grid_line": (90, 160, 255, 170),
    "baseline": (120, 255, 180, 70),
    "safe": (255, 40, 40, 70),
}

# Safe zones as fractions (top, bottom, left, right). Sources in references/formats-and-platforms.md.
SAFE = {
    "story": (0.14, 0.20, 0.06, 0.06),   # Meta: keep ~14% top and ~20% bottom free of key content
    "reel": (0.14, 0.35, 0.06, 0.15),    # captions, buttons and right-hand action rail
    "feed45": (0.0, 0.0, 0.0, 0.0),
    "square": (0.0, 0.0, 0.0, 0.0),
    "linkedin": (0.0, 0.0, 0.0, 0.0),
    "a-print": (0.03, 0.03, 0.03, 0.03),  # trim/bleed caution band for printed A-series posters
}


def line(d, a, b, col, w):
    d.line([a, b], fill=col, width=w)


def draw(img: Image.Image, guides: list, opts) -> Image.Image:
    W, H = img.size
    base = img.convert("RGBA")
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    lw = max(2, int(min(W, H) / 400))

    if "grid" in guides:
        m, g, n = opts.margin * W, opts.gutter * W, opts.cols
        colw = (W - 2 * m - (n - 1) * g) / n
        for i in range(n):
            x0 = m + i * (colw + g)
            d.rectangle([x0, 0, x0 + colw, H], fill=COLOURS["grid"])
        line(d, (m, 0), (m, H), COLOURS["grid_line"], lw)
        line(d, (W - m, 0), (W - m, H), COLOURS["grid_line"], lw)
        mt = opts.margin * W
        line(d, (0, mt), (W, mt), COLOURS["grid_line"], lw)
        line(d, (0, H - mt), (W, H - mt), COLOURS["grid_line"], lw)

    if "baseline" in guides:
        step = opts.baseline * H
        y = step
        while y < H:
            line(d, (0, y), (W, y), COLOURS["baseline"], 1)
            y += step

    if "safe" in guides and opts.platform in SAFE:
        t, b, l, r = SAFE[opts.platform]
        if t:
            d.rectangle([0, 0, W, t * H], fill=COLOURS["safe"])
        if b:
            d.rectangle([0, H - b * H, W, H], fill=COLOURS["safe"])
        if l:
            d.rectangle([0, 0, l * W, H], fill=COLOURS["safe"])
        if r:
            d.rectangle([W - r * W, 0, W, H], fill=COLOURS["safe"])

    if "thirds" in guides:
        for f in (1 / 3, 2 / 3):
            line(d, (f * W, 0), (f * W, H), COLOURS["thirds"], lw)
            line(d, (0, f * H), (W, f * H), COLOURS["thirds"], lw)

    if "phi" in guides:
        for f in (0.382, 0.618):
            line(d, (f * W, 0), (f * W, H), COLOURS["phi"], lw)
            line(d, (0, f * H), (W, f * H), COLOURS["phi"], lw)

    if "diagonals" in guides:
        col = COLOURS["diagonals"]
        line(d, (0, 0), (W, H), col, lw)
        line(d, (W, 0), (0, H), col, lw)
        # reciprocals: from each corner, perpendicular to the opposite main diagonal
        for (x0, y0), (dx, dy) in [((0, 0), (H, W)), ((W, 0), (-H, W)), ((0, H), (H, -W)), ((W, H), (-H, -W))]:
            # walk along direction until hitting the frame
            tmax = min([t for t in [
                (W - x0) / dx if dx > 0 else (-x0 / dx if dx < 0 else math.inf),
                (H - y0) / dy if dy > 0 else (-y0 / dy if dy < 0 else math.inf)] if t > 0])
            line(d, (x0, y0), (x0 + dx * tmax, y0 + dy * tmax), col, max(1, lw - 1))

    if "centre" in guides:
        s = min(W, H) * 0.04
        line(d, (W / 2 - s, H / 2), (W / 2 + s, H / 2), COLOURS["centre"], lw)
        line(d, (W / 2, H / 2 - s), (W / 2, H / 2 + s), COLOURS["centre"], lw)
        d.rectangle([W * 0.3, H * 0.3, W * 0.7, H * 0.7], outline=COLOURS["centre"], width=1)

    if "spiral" in guides:
        draw_spiral(d, W, H, opts.spiral_corner, COLOURS["spiral"], lw)

    return Image.alpha_composite(base, layer).convert("RGB")


def draw_spiral(d, W, H, corner, col, lw):
    """Golden-rectangle subdivision with quarter arcs, fitted to the frame."""
    phi = (1 + 5 ** 0.5) / 2
    # work in a golden rectangle fitted inside the frame (landscape or portrait)
    if W / H >= 1:
        gw, gh = (W, W / phi) if W / phi <= H else (H * phi, H)
    else:
        gw, gh = (H / phi, H) if H / phi <= W else (W, W * phi)
    ox, oy = (W - gw) / 2, (H - gh) / 2
    x, y, w, h = 0.0, 0.0, gw, gh
    pts_rects = []
    direction = 0
    for _ in range(9):
        if w >= h:
            s = h
            sq = (x, y, s, s) if direction % 4 in (0, 3) else (x + w - s, y, s, s)
            if direction % 4 in (0, 3):
                x += s
            w -= s
        else:
            s = w
            sq = (x, y, s, s) if direction % 4 in (1, 0) else (x, y + h - s, s, s)
            if direction % 4 in (1, 0):
                y += s
            h -= s
        pts_rects.append(sq)
        direction += 1
    def tf(px, py):
        if corner in ("tr", "br"):
            px = gw - px
        if corner in ("bl", "br"):
            py = gh - py
        return ox + px, oy + py
    for i, (sx, sy, s, _) in enumerate(pts_rects):
        a, b = tf(sx, sy), tf(sx + s, sy + s)
        d.rectangle([min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])], outline=col, width=1)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("image")
    ap.add_argument("out")
    ap.add_argument("--guides", default="thirds,phi,centre")
    ap.add_argument("--cols", type=int, default=6)
    ap.add_argument("--margin", type=float, default=0.07)
    ap.add_argument("--gutter", type=float, default=0.02)
    ap.add_argument("--baseline", type=float, default=0.02)
    ap.add_argument("--platform", default="story")
    ap.add_argument("--spiral-corner", default="tl", choices=["tl", "tr", "bl", "br"])
    a = ap.parse_args()
    guides = a.guides.split(",")
    if "all" in guides:
        guides = ["thirds", "phi", "diagonals", "centre"]
    img = Image.open(a.image)
    draw(img, guides, a).save(a.out)
    print(a.out)


if __name__ == "__main__":
    main()
