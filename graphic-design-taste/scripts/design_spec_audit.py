#!/usr/bin/env python3
"""Deterministic layout grid, type-scale, WCAG contrast, and image audit CLI
for the graphic-design-taste skill.

Zero external dependencies required for grid, scale, and contrast commands.
Optional Pillow (PIL) enables the `audit-image` grayscale/margin check.
"""

import argparse
import json
import math
import sys

FORMATS = {
    "ig_4x5": {
        "name": "Instagram / LinkedIn Portrait Feed (4:5)",
        "width": 1080,
        "height": 1350,
        "unit": "px",
        "margin_x": 72,
        "margin_top": 72,
        "margin_bottom": 88,
        "gutter": 24,
        "safe_zone": {
            "left": 40,
            "right": 40,
            "top": 80,
            "bottom": 100,
            "note": "Clears Instagram 3:4 profile grid side crop (~34 px/side) and LinkedIn PDF bar.",
        },
    },
    "ig_1x1": {
        "name": "Instagram / LinkedIn Square (1:1)",
        "width": 1080,
        "height": 1080,
        "unit": "px",
        "margin_x": 80,
        "margin_top": 80,
        "margin_bottom": 80,
        "gutter": 24,
        "safe_zone": {
            "left": 135,
            "right": 135,
            "top": 80,
            "bottom": 80,
            "note": "Central 810 px width survives Instagram 3:4 profile grid crop.",
        },
    },
    "ig_9x16": {
        "name": "Instagram Stories / Reels / TikTok (9:16)",
        "width": 1080,
        "height": 1920,
        "unit": "px",
        "margin_x": 65,
        "margin_top": 269,
        "margin_bottom": 672,
        "gutter": 24,
        "safe_zone": {
            "left": 65,
            "right": 65,
            "top": 269,
            "bottom": 672,
            "note": "950 x 979 px Meta universal safe box (top 14%, bottom 35%, sides 6%).",
        },
    },
    "x_16x9": {
        "name": "X / YouTube / Presentation Widescreen (16:9)",
        "width": 1600,
        "height": 900,
        "unit": "px",
        "margin_x": 64,
        "margin_top": 64,
        "margin_bottom": 72,
        "gutter": 24,
        "safe_zone": {
            "left": 64,
            "right": 64,
            "top": 64,
            "bottom": 64,
            "note": "Standard 8-pt scale perimeter margin.",
        },
    },
    "a4_print": {
        "name": "A4 Print Poster / Flyer (300 DPI, 210x297 mm)",
        "width": 2480,
        "height": 3508,
        "unit": "px",
        "margin_x": 200,
        "margin_top": 200,
        "margin_bottom": 260,
        "gutter": 56,
        "safe_zone": {
            "left": 118,
            "right": 118,
            "top": 118,
            "bottom": 118,
            "note": "Add 3 mm (35 px) bleed outside trim; keep critical text >= 10 mm (118 px) inside trim.",
        },
    },
    "a3_print": {
        "name": "A3 Print Poster (300 DPI, 297x420 mm)",
        "width": 3508,
        "height": 4961,
        "unit": "px",
        "margin_x": 280,
        "margin_top": 280,
        "margin_bottom": 360,
        "gutter": 72,
        "safe_zone": {
            "left": 118,
            "right": 118,
            "top": 118,
            "bottom": 118,
            "note": "Add 3 mm (35 px) bleed outside trim; ISO 216 Root-2 ratio (1:1.414).",
        },
    },
}

SCALES = {
    "major_third": 1.250,
    "perfect_fourth": 1.333,
    "augmented_fourth": 1.414,
    "golden": 1.618,
}


def cmd_grid(args):
    fmt = FORMATS[args.format]
    w, h = fmt["width"], fmt["height"]
    mx = args.margin if args.margin is not None else fmt["margin_x"]
    mt = fmt["margin_top"]
    mb = fmt["margin_bottom"]
    g = args.gutter if args.gutter is not None else fmt["gutter"]
    cols = args.cols
    active_w = w - 2 * mx
    active_h = h - mt - mb
    col_w = (active_w - (cols - 1) * g) / cols

    warnings = []
    if mx < g * 1.5:
        warnings.append(
            f"Outer margin ({mx}px) is less than 1.5x gutter ({g}px); Gestalt proximity may weaken."
        )
    sz = fmt["safe_zone"]
    if mx < sz["left"]:
        warnings.append(
            f"Outer margin ({mx}px) intrudes on platform safe zone ({sz['left']}px)."
        )

    result = {
        "format": fmt["name"],
        "canvas": f"{w} x {h} {fmt['unit']}",
        "optical_center_y": round(h * 0.46),
        "rule_of_thirds_x": [round(w / 3), round(2 * w / 3)],
        "rule_of_thirds_y": [round(h / 3), round(2 * h / 3)],
        "margins": {"left_right": mx, "top": mt, "bottom": mb},
        "columns": cols,
        "gutter": g,
        "active_area": f"{active_w} x {active_h} {fmt['unit']}",
        "column_width": round(col_w, 2),
        "span_widths": {
            f"{n}_col": round(n * col_w + (n - 1) * g, 2) for n in range(1, cols + 1)
        },
        "safe_zone": sz,
        "warnings": warnings,
    }
    print(json.dumps(result, indent=2))


def cmd_scale(args):
    ratio = SCALES.get(args.ratio)
    if ratio is None:
        ratio = float(args.ratio)
    base = args.base
    steps = {}
    for step in range(-1, 6):
        px = round(base * (ratio ** step), 1)
        mobile_pt = round(px / 3.0, 1) if args.canvas_width == 1080 else None
        entry = {"px": px}
        if mobile_pt is not None:
            entry["rendered_360pt_mobile"] = mobile_pt
        steps[f"step_{step}"] = entry

    display_px = round(base * (ratio ** 3), 1)
    jump = round(display_px / base, 2)
    checks = []
    if args.canvas_width == 1080 and base < 33:
        checks.append(
            f"FAIL: Body size {base}px renders below Apple HIG 11pt floor on 360-375pt mobile screens (use >= 33px, ideal 48-51px)."
        )
    elif args.canvas_width == 1080 and base >= 48:
        checks.append(f"PASS: Body size {base}px renders at ~{round(base/3,1)}pt on mobile (ideal 16-17pt range).")
    if jump < 2.5:
        checks.append(
            f"NOTE: Step-3 headline ({display_px}px) is {jump}x body; for posters/social, skip to step 4 for >= 2.5x display jump."
        )
    else:
        checks.append(f"PASS: Step-3 display-to-body jump is {jump}x (>= 2.5x poster/social standard).")

    print(
        json.dumps(
            {
                "base_px": base,
                "ratio": ratio,
                "canvas_width": args.canvas_width,
                "steps": steps,
                "checks": checks,
            },
            indent=2,
        )
    )


def _hex_to_rgb(hex_color):
    h = hex_color.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        raise ValueError(f"Invalid hex color: {hex_color}")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def _rel_luminance(rgb):
    def chan(c):
        s = c / 255.0
        return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4

    r, g, b = (chan(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def cmd_contrast(args):
    fg_rgb = _hex_to_rgb(args.fg)
    bg_rgb = _hex_to_rgb(args.bg)
    l1 = _rel_luminance(fg_rgb)
    l2 = _rel_luminance(bg_rgb)
    lighter, darker = max(l1, l2), min(l1, l2)
    ratio = round((lighter + 0.05) / (darker + 0.05), 2)

    notes = []
    if args.fg.upper() in ("#000000", "#FFFFFF") or args.bg.upper() in ("#000000", "#FFFFFF"):
        notes.append(
            "TASTE TIP: Pure #000000/#FFFFFF detected. Consider tinted neutrals (e.g., #0D0D0F, #141413, #F7F5F0) to reduce glare."
        )

    result = {
        "foreground": args.fg.upper(),
        "background": args.bg.upper(),
        "contrast_ratio": ratio,
        "wcag_2_2": {
            "AA_normal_text_4_5": ratio >= 4.5,
            "AA_large_text_3_0": ratio >= 3.0,
            "AAA_normal_text_7_0": ratio >= 7.0,
            "AAA_large_text_4_5": ratio >= 4.5,
        },
        "notes": notes,
    }
    print(json.dumps(result, indent=2))


def cmd_audit_image(args):
    try:
        from PIL import Image, ImageStat
    except ImportError:
        print(
            json.dumps(
                {
                    "error": "Pillow (PIL) is required for audit-image. Install with: pip install pillow"
                }
            )
        )
        sys.exit(1)

    img = Image.open(args.path).convert("RGB")
    w, h = img.size
    gray = img.convert("L")
    stat = ImageStat.Stat(gray)
    mean_lum = round(stat.mean[0], 1)
    std_lum = round(stat.stddev[0], 1)

    # Check outer 4% border variance as a proxy for edge crowding / cramped margins
    bx = max(1, int(w * 0.04))
    by = max(1, int(h * 0.04))
    top_strip = gray.crop((0, 0, w, by))
    bot_strip = gray.crop((0, h - by, w, h))
    left_strip = gray.crop((0, 0, bx, h))
    right_strip = gray.crop((w - bx, 0, w, h))
    border_stds = [
        round(ImageStat.Stat(s).stddev[0], 1)
        for s in (top_strip, bot_strip, left_strip, right_strip)
    ]

    flags = []
    if std_lum < 35:
        flags.append(
            f"LOW GRAYSCALE CONTRAST (stddev={std_lum}): Elements may bleed together in grayscale test; widen light/dark separation."
        )
    else:
        flags.append(f"PASS: Grayscale luminance spread is healthy (stddev={std_lum}).")

    if max(border_stds) > 55:
        flags.append(
            f"EDGE ACTIVITY CHECK (border stddevs T/B/L/R={border_stds}): High visual contrast inside outer 4% rim. Verify intentional full-bleed photo and ensure text stays clear of edges."
        )

    print(
        json.dumps(
            {
                "file": args.path,
                "dimensions": f"{w} x {h} px",
                "aspect_ratio": round(w / h, 3),
                "grayscale_mean_luminance": mean_lum,
                "grayscale_stddev": std_lum,
                "outer_4pct_border_stddev_TBLR": border_stds,
                "audit_notes": flags,
            },
            indent=2,
        )
    )


def main():
    parser = argparse.ArgumentParser(
        description="Graphic Design Taste: Grid, Type Scale, Contrast, and Image Audit CLI"
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_grid = sub.add_parser("grid", help="Compute column widths, spans, optical center, and safe zones")
    p_grid.add_argument("--format", choices=sorted(FORMATS.keys()), default="ig_4x5")
    p_grid.add_argument("--cols", type=int, default=6)
    p_grid.add_argument("--margin", type=int, default=None)
    p_grid.add_argument("--gutter", type=int, default=None)
    p_grid.set_defaults(func=cmd_grid)

    p_scale = sub.add_parser("scale", help="Compute modular type scale and mobile 360-375pt readability check")
    p_scale.add_argument("--base", type=float, default=48.0, help="Base body size in px")
    p_scale.add_argument("--ratio", default="1.333", help="Scale name or float ratio")
    p_scale.add_argument("--canvas-width", type=int, default=1080)
    p_scale.set_defaults(func=cmd_scale)

    p_contrast = sub.add_parser("contrast", help="Check WCAG 2.2 luminance contrast between two hex colors")
    p_contrast.add_argument("--fg", required=True, help="Foreground hex color (e.g. #0D0D0F)")
    p_contrast.add_argument("--bg", required=True, help="Background hex color (e.g. #F7F5F0)")
    p_contrast.set_defaults(func=cmd_contrast)

    p_img = sub.add_parser("audit-image", help="Run grayscale contrast and edge-crowding audit on PNG/JPG")
    p_img.add_argument("path", help="Path to image file")
    p_img.set_defaults(func=cmd_audit_image)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
