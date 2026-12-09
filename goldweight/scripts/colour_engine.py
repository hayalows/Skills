#!/usr/bin/env python3
"""Goldweight colour engine: find the colour your market left empty.

Feed it the colours of real competitors (from Firecrawl's branding extraction,
a JSON map, or hex values you measured) and, optionally, the colour you are
considering. It works in OKLab/OKLCh, which is close to how people see
difference, and reports:

  * where every competitor sits on the hue wheel,
  * the widest empty arcs of hue among chromatic (non-grey) colours,
  * sample sRGB colours in each empty arc, with contrast against your ink and paper,
  * for each candidate: its nearest competitor, the OKLab distance, and a verdict.

Usage:
  python3 scripts/colour_engine.py --map assets/data/ghana-colour-map.json \
      --hex "Founders Live=#00B2D1" --candidate "#FF3D8B" --ink "#141414" --paper "#FAF4E7"
  python3 scripts/colour_engine.py --map competitors.json --sector telecom,bank --svg wheel.svg
  python3 scripts/colour_engine.py ... --json report.json

Map file format: {"brands":[{"name":..., "sector":..., "colours":{"primary":"#hex", ...}}]}
(the same shape as assets/data/ghana-colour-map.json).

Distances: deltaE_OK is the Euclidean distance in OKLab. CSS Color Module
Level 4 uses 0.02 as one just-noticeable difference. Goldweight's cut-offs
(twin < 0.04, close relative < 0.08) are working heuristics for brand
confusion, not a published standard. Hue is only one part of recognition:
shape, type and context also separate brands, so treat a near colour as a
risk to manage, not an automatic veto.
"""
import argparse
import json
import math
import sys

TWIN = 0.04
CLOSE = 0.08
CHROMA_MIN = 0.05  # below this a colour reads as grey/near-neutral; it does not claim a hue


# ---------- colour maths (sRGB <-> OKLab, after Bjorn Ottosson, 2020) ----------

def hex_to_rgb(h):
    h = h.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        raise ValueError(f"bad hex: {h}")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def rgb_to_hex(rgb):
    return "#" + "".join(f"{max(0, min(255, round(c * 255))):02X}" for c in rgb)


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def _delin(c):
    return 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1 / 2.4)) - 0.055


def rgb_to_oklab(rgb):
    r, g, b = (_lin(c) for c in rgb)
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = (math.copysign(abs(x) ** (1 / 3), x) for x in (l, m, s))
    return (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)


def oklab_to_rgb(lab):
    L, a, b = lab
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return tuple(_delin(c) for c in (r, g, bb))


def to_lch(lab):
    L, a, b = lab
    return L, math.hypot(a, b), (math.degrees(math.atan2(b, a)) + 360) % 360


def from_lch(L, C, h):
    return L, C * math.cos(math.radians(h)), C * math.sin(math.radians(h))


def in_gamut(rgb, eps=1e-4):
    return all(-eps <= c <= 1 + eps for c in rgb)


def gamut_fit(L, C, h):
    """Reduce chroma until the colour fits sRGB (simple, conservative)."""
    lo, hi = 0.0, C
    if in_gamut(oklab_to_rgb(from_lch(L, C, h))):
        return C
    for _ in range(30):
        mid = (lo + hi) / 2
        if in_gamut(oklab_to_rgb(from_lch(L, mid, h))):
            lo = mid
        else:
            hi = mid
    return lo


def delta_e_ok(h1, h2):
    a, b = rgb_to_oklab(hex_to_rgb(h1)), rgb_to_oklab(hex_to_rgb(h2))
    return math.dist(a, b)


def rel_lum(hexv):
    r, g, b = (_lin(c) for c in hex_to_rgb(hexv))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(h1, h2):
    a, b = rel_lum(h1), rel_lum(h2)
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


def hue_name(h):
    names = [(15, "pink-red"), (40, "red"), (70, "orange"), (100, "amber"), (120, "yellow"),
             (140, "lime"), (170, "green"), (200, "teal"), (230, "cyan"), (265, "blue"),
             (300, "indigo-violet"), (330, "purple-magenta"), (360, "pink")]
    # OKLCh hue angles: red ~ 29, yellow ~ 110, green ~ 142, cyan ~ 195, blue ~ 264, magenta ~ 328
    for limit, name in names:
        if h < limit:
            return name
    return "pink-red"


# ---------- inputs ----------

def load_entries(args):
    entries = []  # (brand, role, hex, sector)
    if args.map:
        with open(args.map, encoding="utf-8") as f:
            data = json.load(f)
        sectors = set(s.strip() for s in args.sector.split(",")) if args.sector else None
        for b in data.get("brands", []):
            if sectors and not any(s in b.get("sector", "") for s in sectors):
                continue
            for role, hx in b.get("colours", {}).items():
                entries.append((b["name"], role, hx.upper(), b.get("sector", "")))
    for item in args.hex or []:
        for part in item.split(","):
            part = part.strip()
            if not part:
                continue
            if "=" in part:
                name, hx = part.split("=", 1)
            else:
                name, hx = part, part
            entries.append((name.strip(), "given", hx.strip().upper(), ""))
    if not entries:
        sys.exit("no competitor colours: pass --map and/or --hex")
    return entries


# ---------- analysis ----------

def analyse(entries, candidates, ink, paper, samples_L):
    pts = []
    for name, role, hx, sector in entries:
        L, C, h = to_lch(rgb_to_oklab(hex_to_rgb(hx)))
        pts.append({"brand": name, "role": role, "hex": hx, "sector": sector,
                    "L": round(L, 3), "C": round(C, 3), "h": round(h, 1),
                    "chromatic": C >= CHROMA_MIN, "hue_family": hue_name(h) if C >= CHROMA_MIN else "neutral"})

    hues = sorted(p["h"] for p in pts if p["chromatic"])
    gaps = []
    if hues:
        for i, h in enumerate(hues):
            nxt = hues[(i + 1) % len(hues)] + (360 if i == len(hues) - 1 else 0)
            width = nxt - h
            if width > 0:
                gaps.append({"from": round(h, 1), "to": round(nxt % 360, 1), "width": round(width, 1),
                             "centre": round((h + width / 2) % 360, 1)})
    gaps.sort(key=lambda g: -g["width"])

    open_space = []
    for g in gaps[:4]:
        opts = []
        for L in samples_L:
            C = gamut_fit(L, 0.20, g["centre"])
            hx = rgb_to_hex(oklab_to_rgb(from_lch(L, C, g["centre"])))
            opts.append({"hex": hx, "L": L, "C": round(C, 3),
                         "contrast_ink": round(contrast(hx, ink), 2) if ink else None,
                         "contrast_paper": round(contrast(hx, paper), 2) if paper else None})
        open_space.append({**g, "hue_family": hue_name(g["centre"]), "samples": opts})

    checks = []
    for cand in candidates:
        cand = cand.upper()
        L, C, h = to_lch(rgb_to_oklab(hex_to_rgb(cand)))
        dists = sorted(({"brand": p["brand"], "role": p["role"], "hex": p["hex"],
                         "deltaE_ok": round(delta_e_ok(cand, p["hex"]), 3),
                         "hue_diff": round(min(abs(h - p["h"]), 360 - abs(h - p["h"])), 1)}
                        for p in pts), key=lambda d: d["deltaE_ok"])
        near = dists[0]
        if near["deltaE_ok"] < TWIN:
            verdict = "TWIN: reads as the same colour as " + near["brand"]
        elif near["deltaE_ok"] < CLOSE:
            verdict = "CLOSE RELATIVE of " + near["brand"] + ": separate it with shape, type and a second colour, or move"
        else:
            verdict = "DISTINCT from every measured competitor"
        in_gap = None
        for g in gaps:
            lo, w = g["from"], g["width"]
            if (h - lo) % 360 <= w:
                in_gap = g
                break
        checks.append({"candidate": cand, "L": round(L, 3), "C": round(C, 3), "h": round(h, 1),
                       "hue_family": hue_name(h) if C >= CHROMA_MIN else "neutral",
                       "nearest": dists[:3], "verdict": verdict,
                       "sits_in_gap_of_width": in_gap["width"] if in_gap else None,
                       "contrast_ink": round(contrast(cand, ink), 2) if ink else None,
                       "contrast_paper": round(contrast(cand, paper), 2) if paper else None})
    return pts, gaps, open_space, checks


def svg_wheel(pts, open_space, checks, path):
    size, cx, cy, R = 520, 260, 260, 200
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}" '
           f'font-family="Inter, Arial, sans-serif"><rect width="100%" height="100%" fill="#FFFFFF"/>']
    for g in open_space[:3]:
        a0, a1 = math.radians(g["from"] - 90), math.radians(g["from"] + g["width"] - 90)
        large = 1 if g["width"] > 180 else 0
        x0, y0 = cx + R * math.cos(a0), cy + R * math.sin(a0)
        x1, y1 = cx + R * math.cos(a1), cy + R * math.sin(a1)
        out.append(f'<path d="M{cx},{cy} L{x0:.1f},{y0:.1f} A{R},{R} 0 {large} 1 {x1:.1f},{y1:.1f} Z" '
                   f'fill="#EAF7EE" stroke="#9AD3A8" stroke-dasharray="4 4"/>')
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="none" stroke="#DDDDDD"/>')
    for p in pts:
        r = R * min(1.0, p["C"] / 0.3) if p["chromatic"] else 12
        a = math.radians(p["h"] - 90)
        x, y = cx + r * math.cos(a), cy + r * math.sin(a)
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="9" fill="{p["hex"]}" stroke="#111" stroke-width="1"><title>'
                   f'{p["brand"]} {p["role"]} {p["hex"]}</title></circle>')
    for c in checks:
        r = R * min(1.0, c["C"] / 0.3)
        a = math.radians(c["h"] - 90)
        x, y = cx + r * math.cos(a), cy + r * math.sin(a)
        out.append(f'<rect x="{x - 11:.1f}" y="{y - 11:.1f}" width="22" height="22" fill="{c["candidate"]}" '
                   f'stroke="#111" stroke-width="3"/><text x="{x + 16:.1f}" y="{y + 5:.1f}" font-size="13" '
                   f'font-weight="700">{c["candidate"]}</text>')
    out.append(f'<text x="20" y="{size - 20}" font-size="12" fill="#444">Hue round the circle, chroma outwards (OKLCh). '
               f'Circles: competitors. Square: candidate. Green arcs: widest empty hues.</text></svg>')
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(out))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--map", help="JSON map of brands and colours")
    ap.add_argument("--sector", help="only brands whose sector contains one of these comma-separated words")
    ap.add_argument("--hex", action="append", help='extra competitor colours: "Name=#hex,Name2=#hex"')
    ap.add_argument("--candidate", action="append", default=[], help="colour(s) you are considering")
    ap.add_argument("--ink", default="#141414", help="your main text colour")
    ap.add_argument("--paper", default="#FFFFFF", help="your main background colour")
    ap.add_argument("--svg", help="write a hue-wheel SVG here")
    ap.add_argument("--json", help="write the full report here")
    args = ap.parse_args()

    entries = load_entries(args)
    pts, gaps, open_space, checks = analyse(entries, args.candidate, args.ink, args.paper, (0.62, 0.72, 0.82))

    print(f"Competitor colours measured: {len(pts)} ({sum(p['chromatic'] for p in pts)} chromatic)\n")
    print("HUE MAP (OKLCh)")
    for p in sorted(pts, key=lambda p: (not p["chromatic"], p["h"])):
        print(f"  {p['hex']}  h={p['h']:5.1f}  C={p['C']:.3f}  L={p['L']:.3f}  {p['hue_family']:15} {p['brand']} ({p['role']})")
    print("\nWIDEST EMPTY HUE ARCS")
    for g in open_space:
        print(f"  {g['width']:5.1f} deg  from h={g['from']} to h={g['to']}  centre {g['centre']} ({g['hue_family']})")
        for s in g["samples"]:
            print(f"      sample {s['hex']}  L={s['L']}  contrast with ink {s['contrast_ink']}:1, with paper {s['contrast_paper']}:1")
    for c in checks:
        print(f"\nCANDIDATE {c['candidate']}  h={c['h']} ({c['hue_family']})")
        print(f"  verdict: {c['verdict']}")
        for d in c["nearest"]:
            print(f"    {d['deltaE_ok']:.3f} deltaE_OK, {d['hue_diff']:5.1f} deg from {d['brand']} {d['role']} {d['hex']}")
        print(f"  contrast: ink {c['contrast_ink']}:1, paper {c['contrast_paper']}:1 "
              f"(4.5 body text, 3.0 large text, WCAG 2.x)")
    if args.svg:
        svg_wheel(pts, open_space, checks, args.svg)
        print(f"\nwrote {args.svg}")
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump({"competitors": pts, "gaps": gaps, "open_space": open_space, "candidates": checks,
                       "thresholds": {"twin": TWIN, "close": CLOSE, "chroma_min": CHROMA_MIN}}, f, indent=1)
        print(f"wrote {args.json}")


if __name__ == "__main__":
    main()
