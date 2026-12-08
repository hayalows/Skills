#!/usr/bin/env python3
"""Render a poster, flyer or social graphic from a short JSON brief.

Usage:
  python3 compose.py brief.json                 # writes PNG, HTML and layout JSON next to the brief
  python3 compose.py brief.json --out dir/      # choose the output folder
  python3 compose.py brief.json --format story  # override the format
  python3 compose.py brief.json --all-formats   # one file per format in the brief's "formats" list
  python3 compose.py --list                     # archetypes, formats, palettes and type pairings

A brief looks like this (every field except layout and content.headline is optional):
{
  "layout": "swiss-axis",
  "format": "ig-portrait",
  "palette": "midnight-signal",
  "type": "swiss",
  "content": {
    "kicker": "Kumasi Design Week",
    "headline": "Make it plain",
    "sub": "Three days on clarity in African design",
    "body": "Talks, crits and a poster wall.",
    "details": ["12 to 14 March 2027", "KNUST Great Hall"],
    "cta": "Register at kdw.gh",
    "brand": "KDW"
  },
  "image": {"src": "photo.jpg", "focus": [0.5, 0.4]},
  "options": {"grain": 0.06, "symbol": "sun"}
}

The archetypes come from measured classics and from the evidence in references/. Each one
states why it works in ARCHETYPES[...]["why"], and the layout JSON carries that note so the
rationale travels with the file.

Requires Python 3.9+, Playwright for Python with Chromium (or Google Chrome), numpy and OpenCV
(only for the photo-gaze layout).
"""
from __future__ import annotations

import argparse
import base64
import html
import json
import math
import mimetypes
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FONT_DIR = os.path.join(ROOT, "assets", "fonts")

# ------------------------------------------------------------------ formats
FORMATS = {
    "ig-portrait": (1080, 1350, "Instagram and Facebook feed 4:5. Meta recommends 4:5 for single-image feed ads."),
    "square": (1080, 1080, "1:1 feed post; also LinkedIn square."),
    "story": (1080, 1920, "9:16 Stories and Reels cover. Keep ~14% top and ~20% bottom clear."),
    "linkedin": (1200, 627, "LinkedIn single-image landscape 1.91:1."),
    "x-post": (1600, 900, "16:9 landscape for X and presentations."),
    "pinterest": (1000, 1500, "Pinterest 2:3 standard pin."),
    "youtube-thumb": (1280, 720, "16:9 thumbnail."),
    "a4": (2480, 3508, "A4 portrait at 300 ppi."),
    "a3": (3508, 4961, "A3 portrait at 300 ppi."),
    "a2-preview": (2480, 3508, "A-series poster proportion (1:1.414) at proof size."),
    "flyer-a5": (1748, 2480, "A5 flyer at 300 ppi."),
    "dl-flyer": (1240, 2480, "DL flyer 99x210 mm, 1:2 tall."),
    "poster-50x70": (2362, 3307, "50x70 cm poster proportion at proof size (100 ppi)."),
}

# ------------------------------------------------------------------ palettes
PALETTES = {
    "midnight-signal": {"ground": "#16111F", "ink": "#EEE9DA", "accent": "#EC5442", "muted": "#9C9A8C",
                        "why": "Near-black field with a warm off-white and one red signal. Dark ground lets light type carry the frame; one accent marks the information layer (Muller-Brockmann, Der Film)."},
    "paper-ink": {"ground": "#F3EFE7", "ink": "#151413", "accent": "#D9411E", "muted": "#6E6A63",
                  "why": "Warm paper and ink. Black on light reads fastest and looks editorial; Ogilvy argued ads that look like editorial get read."},
    "signal-red": {"ground": "#C9261C", "ink": "#FFF6EE", "accent": "#FFF6EE", "muted": "#F3B3A6",
                   "why": "One saturated field colour owns the whole frame, the way a brand colour becomes a distinctive asset when used consistently."},
    "forest-cream": {"ground": "#0F3A2D", "ink": "#F2EADB", "accent": "#E8B54A", "muted": "#9DB3A4",
                     "why": "Deep green and cream read as calm, natural and premium; the gold accent carries action items."},
    "cobalt-sun": {"ground": "#1E3CB8", "ink": "#FFFFFF", "accent": "#FFD23F", "muted": "#A9B6EE",
                   "why": "Blue is associated with competence and trust in marketing studies; the yellow accent gives a high-contrast target for the call to action."},
    "kumasi-market": {"ground": "#F5EEE2", "ink": "#1A1714", "accent": "#D8A31A", "accent2": "#1C7A4A", "accent3": "#C2272D", "muted": "#7A6F62",
                      "why": "Warm ground with gold, green and red used as accents, not as stripes: local colour memory without cliche (Kenya Hara: let local culture inform a universal language)."},
    "blush-editorial": {"ground": "#F4E1D6", "ink": "#2A1814", "accent": "#B4361F", "muted": "#8E6C61",
                        "why": "Soft warm ground and deep brown ink; quiet, intimate and readable."},
    "mono": {"ground": "#FFFFFF", "ink": "#111111", "accent": "#111111", "muted": "#777777",
             "why": "Black and white. Zero colour noise; type and space do all the work (Think Small)."},
    "night-lime": {"ground": "#0D0D0D", "ink": "#F4F4F0", "accent": "#C8F031", "muted": "#8A8A86",
                   "why": "Black with a fluorescent accent; limited high-contrast palettes recur in award-winning posters (TDC 2023)."},
    "clay-sky": {"ground": "#E9DCC9", "ink": "#2B2520", "accent": "#2A4FB4", "muted": "#8D7F70",
                 "why": "Earth ground with a cool blue accent; warm-cool contrast separates figure from ground."},
}

# ------------------------------------------------------------------ type pairings
FONTFACES = {
    "Fraunces": [("fraunces-latin-full-normal.woff2", "normal", "100 900"), ("fraunces-latin-full-italic.woff2", "italic", "100 900")],
    "Inter": [("inter-latin-opsz-normal.woff2", "normal", "100 900")],
    "Archivo": [("archivo-latin-wdth-normal.woff2", "normal", "100 900")],
    "Bricolage": [("bricolage-grotesque-latin-wdth-normal.woff2", "normal", "200 800")],
    "Playfair": [("playfair-display-latin-wght-normal.woff2", "normal", "400 900"), ("playfair-display-latin-wght-italic.woff2", "italic", "400 900")],
    "Instrument Serif": [("instrument-serif-latin-400-normal.woff2", "normal", "400"), ("instrument-serif-latin-400-italic.woff2", "italic", "400")],
    "DM Serif Display": [("dm-serif-display-latin-400-normal.woff2", "normal", "400")],
    "Bebas Neue": [("bebas-neue-latin-400-normal.woff2", "normal", "400")],
    "Space Grotesk": [("space-grotesk-latin-400-normal.woff2", "normal", "400"), ("space-grotesk-latin-700-normal.woff2", "normal", "700")],
    "Libre Caslon Display": [("libre-caslon-display-latin-400-normal.woff2", "normal", "400")],
    "Libre Baskerville": [("libre-baskerville-latin-400-normal.woff2", "normal", "400"), ("libre-baskerville-latin-400-italic.woff2", "italic", "400"), ("libre-baskerville-latin-700-normal.woff2", "normal", "700")],
    "Syne": [("syne-latin-700-normal.woff2", "normal", "700")],
}

TYPE = {
    "swiss": {"display": ("Archivo", 600, "normal", "'wdth' 100"), "text": ("Archivo", 450, "normal", "'wdth' 100"),
              "tracking": -0.035, "why": "One neo-grotesque family in two weights: the Swiss habit of structure over type variety (Vignelli: a small type palette)."},
    "editorial": {"display": ("Fraunces", 380, "normal", "'opsz' 144, 'SOFT' 30"), "text": ("Inter", 420, "normal", ""),
                  "tracking": -0.03, "why": "High-contrast optical-size serif for the voice, quiet grotesque for facts. Familiar magazine pairing."},
    "classic": {"display": ("Libre Caslon Display", 400, "normal", ""), "text": ("Libre Baskerville", 400, "normal", ""),
                "tracking": -0.01, "why": "Book serifs. Ogilvy set copy in serif because readers know it from books and newspapers."},
    "modern-serif": {"display": ("Instrument Serif", 400, "normal", ""), "text": ("Inter", 430, "normal", ""),
                     "tracking": -0.02, "why": "Condensed contemporary serif; fits long headlines at large size without shouting."},
    "loud": {"display": ("Bebas Neue", 400, "normal", ""), "text": ("Space Grotesk", 400, "normal", ""),
             "tracking": 0.0, "why": "All-caps condensed display for distance and speed; a slightly quirky grotesque for details."},
    "expressive": {"display": ("Bricolage", 760, "normal", "'wdth' 80, 'opsz' 96"), "text": ("Bricolage", 420, "normal", "'wdth' 100, 'opsz' 14"),
                   "tracking": -0.04, "why": "One variable family with character; width and weight do the hierarchy."},
    "luxe": {"display": ("Playfair", 500, "italic", ""), "text": ("Inter", 400, "normal", ""),
             "tracking": -0.02, "why": "Didone italic for elegance, grotesque for clarity."},
    "grotesk": {"display": ("Inter", 760, "normal", "'opsz' 32"), "text": ("Inter", 430, "normal", "'opsz' 14"),
                "tracking": -0.045, "why": "Tight heavy grotesque: neutral, modern, fast to read."},
    "display-serif": {"display": ("DM Serif Display", 400, "normal", ""), "text": ("Inter", 430, "normal", ""),
                      "tracking": -0.02, "why": "Warm high-contrast serif headline with clean text."},
    "poster-wide": {"display": ("Syne", 700, "normal", ""), "text": ("Space Grotesk", 400, "normal", ""),
                    "tracking": -0.02, "why": "Wide, idiosyncratic display for culture and events."},
}

# ------------------------------------------------------------------ archetypes
ARCHETYPES = {
    "swiss-axis": {
        "source": "Josef Muller-Brockmann, Der Film, 1960 (measured in references/measured-works.md)",
        "why": "One huge title band below the middle, bleeding off one edge, and all facts hung on a single vertical axis. The empty upper half makes the title the only thing to look at; the axis makes the facts read as one group (proximity).",
        "best_for": "events, exhibitions, launches, talks; one strong word or short phrase",
    },
    "small-subject": {
        "source": "DDB, Volkswagen Think Small, 1959",
        "why": "A small subject in a large empty field. The emptiness is the message: confidence, focus, premium. The subject faces into the frame toward the headline (inward bias), and the reading order is picture, headline, copy (Ogilvy).",
        "best_for": "products, premium services, honest or contrarian messages",
    },
    "quote-field": {
        "source": "Abbott Mead Vickers, The Economist 'White out of Red', 1988",
        "why": "A single brand-colour field, a two-line quote spanning about four-fifths of the width, and a tiny attribution flush right that works as the punchline. Few elements, so the line gets all the attention.",
        "best_for": "witty lines, testimonials, brand campaigns, quotes",
    },
    "editorial": {
        "source": "David Ogilvy, Rolls-Royce and Ogilvy on Advertising",
        "why": "Picture first, headline under the picture, then copy. Ogilvy reported 10% more readers for headlines below the illustration, captions read about four times as often as body copy, and editorial-looking ads read more than ad-looking ads.",
        "best_for": "long-copy sells, explainers, carousels' first slide with a photo",
    },
    "type-image": {
        "source": "TDC 2023 lettering winners (Zizi, Slam)",
        "why": "The word is the picture. Extreme scale contrast (the title can be 30 to 50 times the info type) gives instant figure-ground; small facts sit in the margins as a second reading layer.",
        "best_for": "music, culture, one-word campaigns, brand moments",
    },
    "photo-gaze": {
        "source": "Gaze-cueing studies: Sajjacholapunt & Ball 2014; Palcu et al. 2017",
        "why": "A face draws the eye; when the face looks toward the message, viewers look at the message longer and remember the brand better. The script detects the face and puts the headline where the person is looking.",
        "best_for": "people-led social posts, testimonials, recruitment, services",
    },
    "split": {
        "source": "Classic catalogue and editorial spreads; inward bias research",
        "why": "Two clear zones: image and message. Clear grouping by region makes the post easy to parse at speed. The subject should face the text side.",
        "best_for": "product plus offer, before/after, speaker cards",
    },
    "big-number": {
        "source": "Infographic and retail practice; isolation effect",
        "why": "One number set huge becomes the image. A distinct, isolated element is easier to find and remember when it is the one thing that matters.",
        "best_for": "prices, statistics, countdowns, dates, results",
    },
    "event-stack": {
        "source": "Poster information hierarchy (what, when, where, how)",
        "why": "Three-level hierarchy: the event, then the facts, then the action. Ticket-like rules group the facts so the eye can find date and place without reading everything.",
        "best_for": "flyers, church and community events, workshops",
    },
    "diagonal": {
        "source": "Constructivist and sports posters",
        "why": "A rising diagonal reads as movement and energy. Use it when the message is about change, speed or launch; keep facts horizontal so they stay readable.",
        "best_for": "launches, sport, sales, youth events",
    },
    "mosaic": {
        "source": "Principal, Jardins de Metis 2022 (TDC 2023)",
        "why": "Coloured modules build the word. Repetition of one shape language gives order; colour variety gives play. Facts run in a narrow band at the edge.",
        "best_for": "festivals, kids and family, playful brands",
    },
    "centered-icon": {
        "source": "Absolut Perfection; symmetry preference research (Hubner 2025)",
        "why": "A single symbol on the central axis with the line beneath it. Finished pictures with positional symmetry were liked more than balanced or clustered ones; centre placement suits a non-directional subject.",
        "best_for": "premium, faith and reflection, announcements, seasonal greetings",
    },
}

# ------------------------------------------------------------------ helpers
E = html.escape


def esc(s: str | None) -> str:
    """Escape, keep the last two words together, and allow manual line breaks with '|'."""
    if not s:
        return ""
    parts = [E(p.strip()) for p in s.split("|")]
    # never break inside a hyphenated word such as Make-up
    parts = [re.sub(r"(\w+(?:-\w+)+)", r'<span style="white-space:nowrap">\1</span>', p) for p in parts]
    # keep phone numbers, times and amounts together
    parts = [re.sub(r"(?<=\d) (?=\d)|(?<=\d) (?=(am|pm|AM|PM)\b)|(?<=\b(GH|US|No)) (?=\d)", "&nbsp;", p) for p in parts]
    out = []
    for p in parts:
        words = p.split(" ")
        if len(words) >= 3 and len(words[-1]) < 10 and len(words[-2]) + len(words[-1]) < 13:
            p = " ".join(words[:-2]) + " " + words[-2] + "&nbsp;" + words[-1]
        out.append(p)
    if len(out) > 1:  # manual breaks are deliberate: keep each line whole
        out = [f'<span style="white-space:nowrap">{p}</span>' for p in out]
    return "<br>".join(out)


def smart(s: str | None) -> str | None:
    if not s:
        return s
    s = re.sub(r'(^|[\s(\[])"', r"\1“", s)
    s = s.replace('"', "”")
    s = re.sub(r"(\w)'(\w)", r"\1’\2", s)
    s = re.sub(r"(^|\s)'", r"\1‘", s).replace("'", "’")
    s = s.replace(" -- ", " – ").replace("...", "…")
    return s


def data_uri(path: str) -> str:
    mime = mimetypes.guess_type(path)[0] or "image/jpeg"
    with open(path, "rb") as fh:
        return f"data:{mime};base64," + base64.b64encode(fh.read()).decode()


def font_css() -> str:
    rules = []
    for fam, files in FONTFACES.items():
        for fn, style, weight in files:
            p = os.path.join(FONT_DIR, fn)
            if os.path.exists(p):
                rules.append(f"@font-face{{font-family:'{fam}';src:url('file://{p}') format('woff2');"
                             f"font-style:{style};font-weight:{weight};font-display:block}}")
    return "\n".join(rules)


def symbol_svg(kind: str, colour: str, accent: str) -> str:
    """Original, simple symbols drawn in a 100x100 box."""
    c, a = colour, accent
    if kind == "sun":
        rays = "".join(f'<rect x="48.6" y="2" width="2.8" height="16" rx="1.4" fill="{c}" transform="rotate({i * 15} 50 50)"/>' for i in range(24))
        return f'<svg viewBox="0 0 100 100">{rays}<circle cx="50" cy="50" r="22" fill="{a}"/></svg>'
    if kind == "arch":
        return f'<svg viewBox="0 0 100 100"><path d="M18 96V46a32 32 0 0 1 64 0v50z" fill="{a}"/><path d="M34 96V50a16 16 0 0 1 32 0v46z" fill="{c}" opacity=".18"/></svg>'
    if kind == "circle":
        return f'<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="{a}"/></svg>'
    if kind == "star":
        pts = []
        for i in range(16):
            r = 48 if i % 2 == 0 else 12
            t = math.pi * i / 8 - math.pi / 2
            pts.append(f"{50 + r * math.cos(t):.2f},{50 + r * math.sin(t):.2f}")
        return f'<svg viewBox="0 0 100 100"><polygon points="{" ".join(pts)}" fill="{a}"/></svg>'
    if kind == "drop":
        return f'<svg viewBox="0 0 100 100"><path d="M50 4C50 4 16 46 16 64a34 34 0 0 0 68 0C84 46 50 4 50 4z" fill="{a}"/></svg>'
    if kind == "leaf":
        return f'<svg viewBox="0 0 100 100"><path d="M10 90C10 40 40 10 92 8c0 52-32 82-82 82z" fill="{a}"/><path d="M14 86L70 30" stroke="{c}" stroke-width="2" opacity=".35"/></svg>'
    if kind == "notebook":
        lines = "".join(f'<rect x="34" y="{30 + i * 9}" width="40" height="2.4" rx="1.2" fill="{c}" opacity=".28"/>' for i in range(6))
        return (f'<svg viewBox="0 0 100 100"><rect x="22" y="12" width="62" height="80" rx="4" fill="{a}"/>'
                f'<rect x="22" y="12" width="9" height="80" rx="3" fill="{c}" opacity=".85"/>{lines}'
                f'<rect x="66" y="8" width="7" height="26" fill="{c}"/><path d="M66 34l3.5-4 3.5 4z" fill="{a}"/></svg>')
    if kind == "dot":
        return f'<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="16" fill="{a}"/></svg>'
    return ""


# ------------------------------------------------------------------ the page
FIT_JS = r"""
function squeeze(el, limitY, minPx){
  // shrink an element's font until its bottom clears limitY
  let f=parseFloat(getComputedStyle(el).fontSize);
  for(let i=0;i<60 && el.getBoundingClientRect().bottom>limitY && f>minPx;i++){f*=0.96; el.style.fontSize=f+'px';}
}
async function fitAll(){
  await document.fonts.ready;
  const els=[...document.querySelectorAll('[data-fit]')];
  for(const el of els){
    const mode=el.dataset.fit, min=+el.dataset.min||8, max=+el.dataset.max||2000;
    const box=el.parentElement.dataset.box==='1'?el.parentElement:el;
    const W=+el.dataset.w||box.clientWidth, H=+el.dataset.h||1e9;
    let lo=min, hi=max, best=min;
    for(let i=0;i<22;i++){
      const mid=(lo+hi)/2; el.style.fontSize=mid+'px';
      const r=el.getBoundingClientRect();
      const q=document.createRange(); q.selectNodeContents(el); const tw=q.getBoundingClientRect().width;
      const ok = mode==='line' ? (Math.max(tw, el.scrollWidth>el.clientWidth+1?el.scrollWidth:0)<=W+0.5 && r.height<=H+0.5)
                               : (el.scrollWidth<=W+0.5 && el.scrollHeight<=H+0.5);
      if(ok){best=mid;lo=mid}else{hi=mid}
    }
    el.style.fontSize=best+'px';
  }
  // second pass hooks (layouts can define window.afterFit)
  if(window.afterFit) window.afterFit();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const out=[];
  document.querySelectorAll('[data-role]').forEach(el=>{
    const r=el.getBoundingClientRect(), cs=getComputedStyle(el);
    // tight box of the text itself, not the container
    let tb=r;
    if(el.innerText && el.innerText.trim()){
      const range=document.createRange(); range.selectNodeContents(el);
      const rr=range.getBoundingClientRect(); if(rr.width>0) tb=rr;
    }
    out.push({role:el.dataset.role,text:(el.innerText||'').trim().slice(0,160),
      box:[tb.left,tb.top,tb.width,tb.height].map(v=>Math.round(v)),
      font_px:Math.round(parseFloat(cs.fontSize)*10)/10, font_family:cs.fontFamily.split(',')[0].replace(/["']/g,''),
      font_weight:cs.fontWeight, color:el.dataset.color||null, bg:el.dataset.bg||null,
      essential:el.dataset.essential!=='0', rotated:!!el.closest('#dg')});
  });
  window.__layout=out; document.body.dataset.ready='1';
}
fitAll();
"""


def page(W, H, pal, typ, css, body, grain=0.0):
    d_f, d_w, d_s, d_v = typ["display"]
    t_f, t_w, t_s, t_v = typ["text"]
    grain_layer = ""
    if grain > 0:
        grain_layer = (f'<svg class="grain" width="{W}" height="{H}"><filter id="n"><feTurbulence type="fractalNoise" '
                       f'baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>'
                       f'<rect width="100%" height="100%" filter="url(#n)" opacity="{grain}"/></svg>')
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
{font_css()}
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:{W}px;height:{H}px;overflow:hidden;background:{pal['ground']}}}
body{{position:relative;color:{pal['ink']};font-family:'{t_f}',sans-serif;font-weight:{t_w};
  font-variation-settings:{t_v or 'normal'};-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;
  font-kerning:normal;font-feature-settings:'kern','liga','tnum' 0}}
.d{{font-family:'{d_f}',serif;font-weight:{d_w};font-style:{d_s};font-variation-settings:{d_v or 'normal'};
  letter-spacing:{typ['tracking']}em;line-height:.9}}
.t{{font-family:'{t_f}',sans-serif;font-weight:{t_w};font-variation-settings:{t_v or 'normal'};line-height:1.32}}
.abs{{position:absolute}}
[data-fit]{{white-space:normal;text-wrap:balance}}
[data-fit=line]{{white-space:nowrap}}
.grain{{position:absolute;inset:0;mix-blend-mode:multiply;pointer-events:none}}
{css}
</style></head><body>{body}{grain_layer}<script>{FIT_JS}</script></body></html>"""


# ------------------------------------------------------------------ layout builders
def el(role, text, cls, style, color, bg, fit=None, mn=None, mx=None, w=None, h=None, essential=True, tag="div"):
    if "color:" not in re.sub(r"background[^;]*;?", "", style):
        style = style.rstrip(";") + f";color:{color}"
    attrs = [f'data-role="{role}"', f'class="{cls}"', f'style="{style}"', f'data-color="{color}"']
    if bg:
        attrs.append(f'data-bg="{bg}"')
    if fit:
        attrs.append(f'data-fit="{fit}"')
    if mn:
        attrs.append(f'data-min="{mn}"')
    if mx:
        attrs.append(f'data-max="{mx}"')
    if w:
        attrs.append(f'data-w="{w}"')
    if h:
        attrs.append(f'data-h="{h}"')
    if not essential:
        attrs.append('data-essential="0"')
    return f"<{tag} {' '.join(attrs)}>{text}</{tag}>"


def details_html(c, sep=" · "):
    return sep.join(esc(d) for d in c.get("details", []))


def build(spec, W, H, pal, typ):
    c = {k: smart(v) if isinstance(v, str) else v for k, v in spec.get("content", {}).items()}
    o = spec.get("options", {})
    layout = spec.get("layout", "swiss-axis")
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    m = round(min(W, H) * o.get("margin", 0.066))      # outer margin
    s = min(W, H) / 1080                                 # scale against a 1080 frame
    portrait = H >= W
    base = H * 0.0235 if portrait else H * 0.045
    textpx = round(max(34 * s, base, 12 * W / 390))  # info level; 12 px on a 390 px-wide phone at least
    small = round(textpx * 0.82)
    css, b = "", []
    fn = LAYOUTS.get(layout)
    if not fn:
        sys.exit(f"Unknown layout '{layout}'. Use --list.")
    css, b = fn(c, o, W, H, m, s, textpx, small, pal, spec)
    return css, "\n".join(b)


def L_swiss_axis(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    wide = W >= H * 0.95
    axis = round(W * o.get("axis", 0.283 if not wide else 0.066))
    band_top = H * o.get("band_top", 0.56 if not wide else 0.31)
    band_h = H * (0.22 if not wide else 0.30)
    b = []
    if c.get("kicker"):
        b.append(el("kicker", esc(c["kicker"]), "abs t", f"left:{axis}px;top:{m}px;width:{W - axis - m}px;font-size:{tp}px;font-weight:600", acc, g))
    if c.get("sub"):
        b.append(el("sub", esc(c["sub"]), "abs t", f"left:{axis}px;top:{m + tp * 1.35}px;width:{W - axis - m}px;font-size:{tp}px", acc, g))
    # title: fit one line across the full width with a slight left bleed
    bleed = round(W * o.get("bleed", 0.03))
    b.append(el("headline", esc(c.get("headline", "")).replace("<br>", " "), "abs d",
                f"left:{-bleed}px;top:{band_top}px;width:{W + bleed - m * 0.4}px;line-height:.8;color:{ink}", ink, g,
                fit="line", mn=40, mx=int(band_h * 1.25), w=W + bleed - m * 0.4, h=band_h))
    y = H * (0.80 if H > W else 0.80)
    info = []
    if c.get("details"):
        info.append("<br>".join(E(d) for d in c["details"]))
    if c.get("body"):
        info.append(esc(c["body"]))
    if info:
        b.append(el("details", "<br><br>".join(info), "abs t",
                    f"left:{axis}px;top:{y}px;width:{(W * 0.55 - axis - W * 0.03) if wide else (W - axis - m)}px;font-size:{tp}px;line-height:1.22", acc, g))
    if c.get("cta"):
        if wide:  # second column on the same row as the facts
            b.append(el("cta", esc(c["cta"]), "abs t", f"left:{W * 0.55}px;width:{W * 0.45 - m}px;font-size:{tp}px;font-weight:700", ink, g))
        else:
            b.append(el("cta", esc(c["cta"]), "abs t", f"left:{axis}px;bottom:{m}px;font-size:{tp}px;font-weight:700", ink, g))
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs t", f"right:{m}px;bottom:{m}px;font-size:{sm}px;text-align:right", mut, g, essential=False))
    css = "body::after{content:'';}"
    # place headline baseline: after fit, push the band so its bottom sits at band_top+band_h
    css += ""
    b.append(f"<script>window.afterFit=()=>{{const h=document.querySelector('[data-role=headline]');"
             f"const r=h.getBoundingClientRect();h.style.top=({band_top + band_h}-r.height)+'px';"
             f"const d=document.querySelector('[data-role=details]');if(d){{d.style.top=({band_top + band_h}+{tp}*1.6)+'px'}}"
             f"const k=document.querySelector('[data-role=cta]');if(k&&{str(wide).lower()}){{k.style.top=({band_top + band_h}+{tp}*1.6)+'px'}}"
             f"else if(k&&d){{const db=d.getBoundingClientRect().bottom;const kb=k.getBoundingClientRect();if(kb.top<db+{tp}*0.4){{k.style.bottom='auto';k.style.top=(db+{tp}*0.4)+'px'}}}}}}</script>")
    return css, b


def L_small_subject(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    field_h = H * o.get("field", 0.64 if H > W else 0.7)
    subj = spec.get("image", {}).get("src")
    sw = W * o.get("subject_size", 0.2)
    sx, sy = W * o.get("subject_x", 0.24), H * o.get("subject_y", 0.24)
    field_bg = o.get("field_colour", g)
    b.append(f'<div class="abs" style="left:0;top:0;width:{W}px;height:{field_h}px;background:{field_bg}"></div>')
    if subj:
        flip = "transform:scaleX(-1);" if o.get("flip") else ""
        b.append(f'<img data-role="subject" class="abs" style="left:{sx}px;top:{sy}px;width:{sw}px;{flip}" src="{data_uri(subj)}">')
    elif o.get("symbol"):
        b.append(f'<div data-role="subject" class="abs" style="left:{sx}px;top:{sy}px;width:{sw}px;height:{sw}px">{symbol_svg(o["symbol"], ink, acc)}</div>')
    ground2 = o.get("paper", "#FFFFFF" if field_bg != "#FFFFFF" else g)
    b.append(f'<div class="abs" style="left:0;top:{field_h}px;width:{W}px;height:{H - field_h}px;background:{ground2}"></div>')
    hy = field_h + (H - field_h) * 0.14
    hs = round(tp * 2.5)
    b.append(el("headline", esc(c.get("headline")), "abs d", f"left:{m}px;top:{hy}px;width:{W - 2 * m}px;text-align:center;font-size:{hs}px;line-height:1;color:{ink}", ink, ground2))
    cols = [x for x in [c.get("body"), c.get("sub"), details_html(c, "<br>")] if x]
    if cols:
        n = len(cols)
        gut = W * 0.03
        cw = (W - 2 * m - (n - 1) * gut) / n
        for i, col in enumerate(cols):
            role = ["body", "sub", "details"][i] if i < 3 else "body"
            b.append(el(role, col if "<br>" in col else esc(col), "abs t",
                        f"left:{m + i * (cw + gut)}px;top:{hy + hs * 1.55}px;width:{cw}px;font-size:{round(tp * 0.9)}px;line-height:1.32;hyphens:auto", ink, ground2))
    if c.get("cta"):
        b.append(el("cta", esc(c["cta"]), "abs t", f"left:{m}px;width:{W - 2 * m}px;text-align:center;font-size:{tp}px;font-weight:700", ink, ground2))
        b.append("<script>window.afterFit=()=>{let y=0;document.querySelectorAll('[data-role=body],[data-role=sub],[data-role=details]').forEach(e=>{y=Math.max(y,e.getBoundingClientRect().bottom)});"
                 f"const c=document.querySelector('[data-role=cta]');c.style.top=(Math.max(y+{tp}*1.2,{H}-{m}*0.7-c.offsetHeight))+'px'}}</script>")
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs t", f"right:{m}px;top:{m}px;font-size:{sm}px;font-weight:700", ink, field_bg, essential=False))
    return "", b


def L_quote_field(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    qw = W * o.get("measure", 0.82)
    left = (W - qw) / 2
    qh = H * (0.42 if H > W else 0.46)
    b.append(el("headline", esc(c.get("headline")), "abs d",
                f"left:{left}px;top:{(H - qh) / 2 - H * 0.03}px;width:{qw}px;text-align:center;line-height:1.02;color:{ink}", ink, g,
                fit="box", mn=30, mx=int(H * 0.2), w=qw, h=qh))
    if c.get("attribution"):
        b.append(el("attribution", esc(c["attribution"]), "abs d",
                    f"left:{left}px;width:{qw}px;text-align:right;font-size:{tp}px;letter-spacing:0;line-height:1.2;color:{ink}", ink, g))
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs t", f"left:{m}px;bottom:{m}px;font-size:{sm}px;font-weight:700;letter-spacing:.04em", ink, g, essential=False))
    if c.get("cta"):
        b.append(el("cta", esc(c["cta"]), "abs t", f"right:{m}px;bottom:{m}px;font-size:{tp}px;font-weight:700", ink, g))
    b.append("<script>window.afterFit=()=>{const h=document.querySelector('[data-role=headline]');"
             "const r=document.createRange();r.selectNodeContents(h);const tb=r.getBoundingClientRect();"
             f"const H={H};const blockH=tb.height+{tp}*2.2;const top=(H-blockH)/2;h.style.top=(top-(tb.top-h.getBoundingClientRect().top))+'px';"
             "const a=document.querySelector('[data-role=attribution]');if(a){const r2=document.createRange();r2.selectNodeContents(h);"
             "const t2=r2.getBoundingClientRect();a.style.top=(t2.bottom+" + str(tp) + "*0.8)+'px';"
             "a.style.left='0px';a.style.width=t2.right+'px';}}</script>")
    return "", b


def L_editorial(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    ph = H * o.get("picture", 0.5 if len(c.get("body", "")) < 400 else 0.4)
    img = spec.get("image", {})
    if img.get("src"):
        fx, fy = img.get("focus", [0.5, 0.5])
        b.append(f'<img data-role="image" data-essential="0" class="abs" style="left:0;top:0;width:{W}px;height:{ph}px;object-fit:cover;object-position:{fx * 100}% {fy * 100}%" src="{data_uri(img["src"])}">')
    else:
        b.append(f'<div class="abs" style="left:0;top:0;width:{W}px;height:{ph}px;background:{mut}"></div>')
    y = ph + m * 0.35
    if c.get("caption"):
        b.append(el("caption", esc(c["caption"]), "abs t", f"left:{m}px;top:{y}px;width:{W - 2 * m}px;font-size:{round(tp * 0.72)}px;font-style:italic;color:{mut}", mut, g))
        y += tp * 1.4
    y += m * 0.4
    hh = H * 0.17
    b.append(el("headline", esc(c.get("headline")), "abs d",
                f"left:{m}px;top:{y}px;width:{W - 2 * m}px;line-height:1.02;letter-spacing:-0.02em;text-align:{o.get('align', 'center')}", ink, g,
                fit="box", mn=28, mx=int(tp * 3.2), w=W - 2 * m, h=hh))
    by = y + hh + m * 0.25
    if c.get("sub"):
        b.append(el("sub", esc(c["sub"]), "abs t", f"left:{m * 2}px;top:{by}px;width:{W - 4 * m}px;font-size:{round(tp * 0.95)}px;text-align:center;line-height:1.3", ink, g))
        by += tp * 2.9
    body = c.get("body", "")
    if body:
        n = int(o.get("columns", 3 if W >= 1400 else 2))
        bh = H - by - m * 1.6
        b.append(el("body", esc(body), "abs t",
                    f"left:{m}px;top:{by}px;width:{W - 2 * m}px;height:{bh}px;column-count:{n};column-gap:{W * 0.04}px;column-fill:auto;"
                    f"line-height:1.42;text-align:left;hyphens:auto;text-wrap:pretty", ink, g,
                    fit="box", mn=int(tp * 0.36), mx=int(tp * 0.82), w=W - 2 * m, h=bh))
    if c.get("cta"):
        b.append(el("cta", esc(c["cta"]), "abs t", f"left:{m}px;bottom:{m * 0.6}px;width:{W * 0.66}px;font-size:{round(tp * 0.82)}px;font-weight:700", ink, g))
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs d", f"right:{m}px;bottom:{m * 0.5}px;font-size:{round(tp * 1.1)}px;letter-spacing:0", ink, g, essential=False))
    css = "[data-role=body]::first-letter{font-size:3.1em;float:left;line-height:.82;margin:.06em .08em 0 0;font-family:var(--df)}"
    return css.replace("var(--df)", f"'{TYPE.get(spec.get('type', 'classic'), TYPE['classic'])['display'][0]}'"), b


def L_type_image(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    word = c.get("headline", "")
    lines = word.split("|")
    hh = H * o.get("word_height", 0.56)
    b.append(el("headline", "<br>".join(E(x) for x in lines), "abs d",
                f"left:0;top:0;width:{W}px;text-align:center;line-height:.78;color:{o.get('word_colour', ink)}", ink, g,
                fit="box", mn=40, mx=int(H * 0.9), w=W * o.get("word_width", 1.04), h=hh))
    edge = round(tp * 0.9)
    tl, tr = c.get("kicker", ""), c.get("sub", "")
    bl = " · ".join(c.get("details", [])[:2]) if c.get("details") else ""
    br = c.get("cta", "")
    for role, txt, pos in [("kicker", tl, f"left:{m * .5}px;top:{m * .5}px"), ("sub", tr, f"right:{m * .5}px;top:{m * .5}px;text-align:right"),
                           ("details", bl, f"left:{m * .5}px;bottom:{m * .5}px"), ("cta", br, f"right:{m * .5}px;bottom:{m * .5}px;text-align:right")]:
        if txt:
            b.append(el(role, E(txt), "abs t", f"{pos};font-size:{edge}px;font-weight:600;max-width:{W * 0.46}px;line-height:1.2", o.get("info_colour", ink), g))
    b.append("<script>window.afterFit=()=>{const h=document.querySelector('[data-role=headline]');"
             "const r=document.createRange();r.selectNodeContents(h);const tb=r.getBoundingClientRect();const hb=h.getBoundingClientRect();"
             f"h.style.top=(({H}-tb.height)/2-(tb.top-hb.top)+{H}*{o.get('word_shift', 0)})+'px';"
             f"h.style.left=(({W}-hb.width)/2)+'px'}}</script>")
    return "", b


def detect_face(path):
    try:
        sys.path.insert(0, HERE)
        import analyse  # noqa
        import cv2
        img = cv2.imread(path)
        fs = analyse.faces(img)
        if not fs:
            return None, img.shape[1], img.shape[0]
        f = max(fs, key=lambda d: d["area_share"])
        return f, img.shape[1], img.shape[0]
    except Exception as exc:  # pragma: no cover
        print("face detection unavailable:", exc, file=sys.stderr)
        return None, 1, 1


def L_photo_gaze(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    img = spec.get("image", {})
    src = img.get("src")
    b = []
    face, iw, ih = detect_face(src) if src else (None, 1, 1)
    flip = bool(img.get("flip"))
    if flip and face:  # mirror the photo: the face moves and looks the other way
        face = dict(face)
        face["box"] = [iw - face["box"][0] - face["box"][2]] + face["box"][1:]
        face["looks"] = {"left": "right", "right": "left"}.get(face["looks"], face["looks"])
    side = o.get("text_side") or img.get("gaze")
    note = "text side set by brief" if side else ""
    if side == "viewer":
        side = None
    if not side:
        if face and face["looks"] in ("left", "right") and img.get("gaze") != "viewer":
            side = face["looks"]
            note = f"face looks {face['looks']}: headline placed on that side (gaze cueing)"
        else:
            side = "left" if face and (face["box"][0] + face["box"][2] / 2) / iw > 0.5 else "right"
            note = "face looks at the viewer or none found: text placed on the open side; consider a photo with averted gaze"
    spec.setdefault("_notes", []).append(note)
    # cover-fit the photo, then shift so the face sits in the outer third, away from the text
    base_scale = max(W / iw, H / ih)
    scale = base_scale
    dw, dh = iw * scale, ih * scale
    if face:
        target_x = W * (0.74 if side == "left" else 0.26)
        chosen = 1.0
        for z in (1.0, 1.12, 1.25):  # zoom in a little only if that lets the face reach its place
            sc = base_scale * z
            fx = (face["box"][0] + face["box"][2] / 2) * sc
            o_ = min(0, max(W - iw * sc, target_x - fx))
            if abs(o_ + fx - target_x) < W * 0.05:
                chosen = z
                break
        scale = base_scale * chosen
        dw, dh = iw * scale, ih * scale
        fcx = (face["box"][0] + face["box"][2] / 2) * scale
        ox = min(0, max(W - dw, target_x - fcx))
        fcy = (face["box"][1] + face["box"][3] / 2) * scale
        oy = min(0, max(H - dh, H * 0.38 - fcy))
    else:
        fx, fy = img.get("focus", [0.5, 0.5])
        ox, oy = (W - dw) * fx, (H - dh) * fy
    b.append(f'<img data-role="image" data-essential="0" class="abs" style="left:{ox}px;top:{oy}px;width:{dw}px;height:{dh}px;{"transform:scaleX(-1);" if flip else ""}" src="{data_uri(src)}">')
    tw = W * (0.58 if H / W > 1.5 else 0.46)
    room = W
    if face:  # never let the text run into the face
        f0 = ox + face["box"][0] * scale
        f1 = ox + (face["box"][0] + face["box"][2]) * scale
        room = (f0 - m - W * 0.04) if side == "left" else (W - m - f1 - W * 0.04)
        if room < tw:
            tw = max(W * 0.34, room)
            spec.setdefault("_notes", []).append(f"text column narrowed to {tw / W:.0%} of width to keep clear of the face")
    stack = bool(face) and room < W * 0.26  # no real room beside the face
    if stack:  # put the words above the head instead, full width
        tw = W - 2 * m
        spec["_notes"] = [n for n in spec.get("_notes", []) if "gaze cueing" not in n and "narrowed" not in n]
        spec["_notes"].append(f"the face looks {side} but leaves no room on that side: text stacked above the head; "
                              "for gaze cueing choose a photo with space in front of the face")
    shade = o.get("shade", 0.72)
    grad_dir = "to right" if side == "left" else "to left"
    if not stack:
        b.append(f'<div class="abs" style="inset:0;background:linear-gradient({grad_dir}, rgba(0,0,0,{shade}) 0%, rgba(0,0,0,{shade * 0.55}) 38%, rgba(0,0,0,0) 62%)"></div>')
    if stack:
        b.append(f'<div class="abs" style="inset:0;background:linear-gradient(to bottom, rgba(0,0,0,{shade}) 0%, rgba(0,0,0,{shade * 0.6}) 32%, rgba(0,0,0,0) 52%)"></div>')
    tall = H / W > 1.6
    b.append(f'<div class="abs" style="inset:0;background:linear-gradient(to top, rgba(0,0,0,{shade * (0.85 if tall else 0.7)}) 0%, rgba(0,0,0,{shade * 0.5 if tall else 0}) {24 if tall else 0}%, rgba(0,0,0,0) {45 if tall else 30}%)"></div>')
    x = m if side == "left" or stack else W - m - tw
    align = "left" if side == "left" or stack else "right"
    hy = H * (0.34 if H > W else 0.22)
    if stack:
        hy = H * (0.2 if H / W > 1.6 else 0.12)
    light = o.get("text_colour", "#FFFFFF")
    foot = H * 0.21 if H / W > 1.6 else m * 1.1  # stories: keep the bottom fifth clear
    if c.get("kicker"):
        b.append(el("kicker", esc(c["kicker"]), "abs t", f"left:{x}px;top:{hy - tp * 1.9}px;width:{tw}px;text-align:{align};font-size:{tp}px;font-weight:650;letter-spacing:.08em;text-transform:uppercase;color:{light};opacity:.92", light, "#1a1a1a"))
    b.append(el("headline", esc(c.get("headline")), "abs d", f"left:{x}px;top:{hy}px;width:{tw}px;text-align:{align};line-height:.95;color:{light}", light, "#1f1f1f",
                fit="box", mn=36, mx=int(tp * 4.6), w=tw, h=(H * 0.1 if stack else H * (0.24 if H / W > 1.6 else 0.3))))
    if c.get("sub"):
        b.append(el("sub", esc(c["sub"]), "abs t", f"left:{x}px;width:{tw * 0.92}px;{'margin-left:' + str(tw * 0.08) + 'px;' if side == 'right' and not stack else ''}text-align:{align};font-size:{round(tp * 1.05)}px;color:{light}", light, "#262626"))
    if c.get("cta"):
        b.append(el("cta", f'<span style="border-bottom:{max(3, tp * 0.12)}px solid {acc};padding-bottom:{tp * 0.12}px">{esc(c["cta"])}</span>', "abs t", f"left:{x}px;bottom:{foot}px;width:{W * 0.6 if stack else tw}px;text-align:{align};font-size:{tp}px;font-weight:700;color:{light}", light, "#111111"))
    if c.get("brand"):
        bx = f"right:{m}px;text-align:right" if side == "left" or stack else f"left:{m}px"
        b.append(el("brand", esc(c["brand"]), "abs t", f"{bx};bottom:{foot}px;font-size:{sm}px;font-weight:700;color:{light};text-shadow:0 0 {tp}px rgba(0,0,0,.6)", light, "#111111", essential=False))
    b.append("<script>window.afterFit=()=>{const h=document.querySelector('[data-role=headline]');const r=document.createRange();r.selectNodeContents(h);"
             f"const tb=r.getBoundingClientRect();const s=document.querySelector('[data-role=sub]');if(s){{s.style.top=(tb.bottom+{tp}*0.9)+'px'}}"
             f"const c=document.querySelector('[data-role=cta]');if(s&&c){{for(let i=0;i<40&&s.getBoundingClientRect().bottom>c.getBoundingClientRect().top-{tp};i++){{"
             f"h.style.fontSize=(parseFloat(h.style.fontSize)*0.95)+'px';const t2=r.getBoundingClientRect();s.style.top=(t2.bottom+{tp}*0.9)+'px'}}}}"
             f"const tb2=r.getBoundingClientRect();const k=document.querySelector('[data-role=kicker]');if(k){{k.style.top=(tb2.top-k.offsetHeight-{tp}*0.6)+'px'}}}}</script>")
    return "", b


def L_split(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    img = spec.get("image", {})
    portrait = H > W
    frac = o.get("image_share", 0.5)
    if portrait:
        ib = (0, 0, W, H * frac)
        tb = (m, H * frac + m, W - 2 * m, H * (1 - frac) - 2 * m)
    else:
        ib = (W * (1 - frac), 0, W * frac, H) if o.get("image_side", "right") == "right" else (0, 0, W * frac, H)
        tx = m if o.get("image_side", "right") == "right" else W * frac + m
        tb = (tx, m, W * (1 - frac) - 2 * m, H - 2 * m)
    if img.get("src"):
        fx, fy = img.get("focus", [0.5, 0.5])
        b.append(f'<img data-role="image" data-essential="0" class="abs" style="left:{ib[0]}px;top:{ib[1]}px;width:{ib[2]}px;height:{ib[3]}px;object-fit:cover;object-position:{fx * 100}% {fy * 100}%" src="{data_uri(img["src"])}">')
    else:
        b.append(f'<div class="abs" style="left:{ib[0]}px;top:{ib[1]}px;width:{ib[2]}px;height:{ib[3]}px;background:{acc};display:flex;align-items:center;justify-content:center">'
                 f'<div style="width:{min(ib[2], ib[3]) * 0.5}px;height:{min(ib[2], ib[3]) * 0.5}px">{symbol_svg(o.get("symbol", "circle"), g, g)}</div></div>')
    x, y, w, h = tb
    if c.get("kicker"):
        b.append(el("kicker", esc(c["kicker"]), "abs t", f"left:{x}px;top:{y}px;width:{w}px;font-size:{tp}px;font-weight:650;color:{acc}", acc, g))
    b.append(el("headline", esc(c.get("headline")), "abs d", f"left:{x}px;top:{y + tp * 1.8}px;width:{w}px;line-height:.98", ink, g,
                fit="box", mn=30, mx=int(tp * 4), w=w, h=h * 0.48))
    if c.get("sub"):
        b.append(el("sub", esc(c["sub"]), "abs t", f"left:{x}px;width:{w * 0.92}px;font-size:{round(tp * 1.0)}px", ink, g))
    if c.get("details"):
        b.append(el("details", details_html(c, "<br>"), "abs t", f"left:{x}px;width:{w}px;font-size:{tp}px;font-weight:600;line-height:1.3", ink, g))
    if c.get("cta"):
        b.append(el("cta", esc(c["cta"]), "abs t", f"left:{x}px;bottom:{m}px;font-size:{tp}px;font-weight:700;padding:{tp * 0.45}px {tp * 0.9}px;background:{acc};color:{g};border-radius:{tp}px", g, acc))
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs t", f"left:{x + w}px;transform:translateX(-100%);bottom:{m + tp * 0.45}px;font-size:{sm}px;font-weight:700;white-space:nowrap", ink, g, essential=False))
    b.append("<script>window.afterFit=()=>{const r=e=>{const q=document.createRange();q.selectNodeContents(e);return q.getBoundingClientRect()};"
             "let y=r(document.querySelector('[data-role=headline]')).bottom;"
             f"for(const k of ['sub','details']){{const e=document.querySelector('[data-role='+k+']');if(e){{e.style.top=(y+{tp}*1.0)+'px';y=r(e).bottom}}}}}}</script>")
    return "", b


def L_big_number(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    num = c.get("number", "")
    nh = H * (0.5 if H > W else 0.62)
    if c.get("kicker"):
        b.append(el("kicker", esc(c["kicker"]), "abs t", f"left:{m}px;top:{m}px;width:{W - 2 * m}px;font-size:{tp}px;font-weight:650;letter-spacing:.05em;text-transform:uppercase", ink, g))
    b.append(el("number", E(num), "abs d", f"left:{m * 0.6}px;top:{H * 0.12}px;width:{W - 1.2 * m}px;line-height:.8;color:{acc};font-feature-settings:'lnum','tnum' 0", acc, g,
                fit="line", mn=60, mx=int(nh * 1.3), w=W - 1.2 * m, h=nh))
    b.append(el("headline", esc(c.get("headline")), "abs d", f"left:{m}px;width:{W * 0.78}px;line-height:1.0", ink, g,
                fit="box", mn=28, mx=int(tp * 2.6), w=W * 0.78, h=H * 0.16))
    if c.get("sub"):
        b.append(el("sub", esc(c["sub"]), "abs t", f"left:{m}px;width:{W * 0.7}px;font-size:{tp}px;color:{mut}", mut, g))
    if c.get("cta"):
        b.append(el("cta", esc(c["cta"]), "abs t", f"left:{m}px;bottom:{m}px;font-size:{tp}px;font-weight:700;border-bottom:{max(3, tp * 0.1)}px solid {acc};padding-bottom:{tp * 0.15}px", ink, g))
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs t", f"right:{m}px;bottom:{m}px;font-size:{sm}px;font-weight:700", ink, g, essential=False))
    b.append("<script>window.afterFit=()=>{const r=e=>{const q=document.createRange();q.selectNodeContents(e);return q.getBoundingClientRect()};"
             "const n=document.querySelector('[data-role=number]');const nb=r(n);"
             f"const k=document.querySelector('[data-role=kicker]');const top0=k?r(k).bottom+{tp}*0.8:{m};n.style.top=(parseFloat(n.style.top)-(nb.top-top0))+'px';"
             "let y=r(n).bottom;"
             f"for(const k of ['headline','sub']){{const e=document.querySelector('[data-role='+k+']');if(e){{e.style.top=(y+{tp}*(k==='headline'?1.1:0.7))+'px';y=r(e).bottom}}}}"
             f"const c=document.querySelector('[data-role=cta]');if(c){{const lim=c.getBoundingClientRect().top-{tp}*0.8;"
             f"for(let i=0;i<40&&y>lim;i++){{n.style.fontSize=(parseFloat(n.style.fontSize)*0.94)+'px';const nb2=r(n);y=nb2.bottom;"
             f"for(const k of ['headline','sub']){{const e=document.querySelector('[data-role='+k+']');if(e){{e.style.top=(y+{tp}*(k==='headline'?1.1:0.7))+'px';y=r(e).bottom}}}}}}}}}}</script>")
    return "", b


def L_event_stack(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    rule = max(3, round(tp * 0.09))
    if c.get("kicker"):
        b.append(el("kicker", esc(c["kicker"]), "abs t", f"left:{m}px;top:{m}px;width:{W - 2 * m}px;font-size:{tp}px;font-weight:650;letter-spacing:.04em;text-transform:uppercase;padding-bottom:{tp * 0.5}px;border-bottom:{rule}px solid {ink}", ink, g))
    sym = o.get("symbol")
    if sym:
        sz = W * 0.2
        b.append(f'<div class="abs" style="right:{m}px;top:{m + tp * 2.4}px;width:{sz}px;height:{sz}px">{symbol_svg(sym, ink, acc)}</div>')
    hw = W - 2 * m - (W * 0.22 if sym else 0)
    b.append(el("headline", esc(c.get("headline")), "abs d", f"left:{m}px;top:{m + tp * 2.6}px;width:{hw}px;line-height:.92", ink, g,
                fit="box", mn=40, mx=int(H * 0.2), w=hw, h=H * 0.4))
    if c.get("sub"):
        b.append(el("sub", esc(c["sub"]), "abs t", f"left:{m}px;width:{W * 0.72}px;font-size:{round(tp * 1.12)}px;line-height:1.3", ink, g))
    det = c.get("details", [])
    if det:
        rows = "".join(f'<div style="display:flex;justify-content:space-between;gap:{tp}px;padding:{tp * 0.55}px 0;border-top:{rule}px solid {ink}">'
                       f'<span style="font-weight:700">{E(d.split(":", 1)[0]) if ":" in d else ""}</span><span style="text-align:right">{E(d.split(":", 1)[1].strip() if ":" in d else d)}</span></div>' for d in det)
        b.append(el("details", rows, "abs t", f"left:{m}px;width:{W - 2 * m}px;font-size:{round(tp * 1.05)}px;line-height:1.2", ink, g))
    if c.get("cta"):
        b.append(el("cta", esc(c["cta"]), "abs t", f"left:{m}px;bottom:{m}px;width:{W - 2 * m}px;text-align:center;font-size:{round(tp * 1.1)}px;font-weight:700;padding:{tp * 0.6}px;background:{acc};color:{o.get('cta_ink', g)}", o.get("cta_ink", g), acc))
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs t", f"left:{m}px;bottom:{m + tp * 2.9}px;font-size:{sm}px;font-weight:700;color:{mut}", mut, g, essential=False))
    b.append("<script>window.afterFit=()=>{const r=e=>{const q=document.createRange();q.selectNodeContents(e);return q.getBoundingClientRect()};"
             "let y=r(document.querySelector('[data-role=headline]')).bottom;"
             f"const s=document.querySelector('[data-role=sub]');if(s){{s.style.top=(y+{tp}*1.1)+'px';y=r(s).bottom}}"
             f"const d=document.querySelector('[data-role=details]');if(d){{const cta=document.querySelector('[data-role=cta]');"
             f"d.style.top=(y+{tp}*2.2)+'px';const lim=[...document.querySelectorAll('[data-role=cta],[data-role=brand]')].map(e=>e.getBoundingClientRect().top).reduce((a,v)=>Math.min(a,v),{H});"
             f"if(d.getBoundingClientRect().bottom>lim-{tp}*0.8){{const hd=document.querySelector('[data-role=headline]');const s0=document.querySelector('[data-role=sub]');"
             f"for(let i=0;i<40&&d.getBoundingClientRect().bottom>lim-{tp}*0.8;i++){{hd.style.fontSize=(parseFloat(hd.style.fontSize)*0.95)+'px';"
             f"let yy=hd.getBoundingClientRect().bottom;if(s0){{s0.style.top=(yy+{tp}*1.1)+'px';yy=s0.getBoundingClientRect().bottom}}d.style.top=(yy+{tp}*1.6)+'px'}}}}}}}}</script>")
    return "", b


def L_diagonal(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    ang = o.get("angle", -math.degrees(math.atan2(H, W)) * 0.42)
    band = H * o.get("band", 0.24)
    diag = math.hypot(W, H) * 1.3
    cy = H * 0.47
    # one rotated wrapper holds the band and the line, so they can never drift apart
    inner = el("headline", esc(c.get("headline", "")).replace("<br>", " "), "d",
               f"display:inline-block;line-height:1;color:{o.get('band_ink', g)}", o.get("band_ink", g), acc,
               fit="line", mn=40, mx=int(band * 0.7), w=W * 0.8, h=band * 0.7)
    b.append(f'<div id="dg" class="abs" style="left:{(W - diag) / 2}px;top:{cy - band / 2}px;width:{diag}px;height:{band}px;'
             f'background:{acc};display:flex;align-items:center;justify-content:center">{inner}</div>')
    if c.get("kicker"):
        b.append(el("kicker", esc(c["kicker"]), "abs t", f"left:{m}px;top:{m}px;width:{W * 0.6}px;font-size:{round(tp * 1.15)}px;font-weight:700;line-height:1.15", ink, g))
    if c.get("sub"):
        b.append(el("sub", esc(c["sub"]), "abs t", f"left:{m}px;top:{H * 0.78}px;width:{W * 0.56}px;font-size:{round(tp * 1.05)}px", ink, g))
    if c.get("details"):
        b.append(el("details", details_html(c, "<br>"), "abs t", f"right:{m}px;top:{H * 0.78}px;width:{W * 0.34}px;text-align:right;font-size:{tp}px;font-weight:650;line-height:1.3", ink, g))
    if c.get("cta"):
        b.append(el("cta", esc(c["cta"]), "abs t", f"left:{m}px;bottom:{m}px;font-size:{round(tp * 1.05)}px;font-weight:750", ink, g))
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs t", f"right:{m}px;bottom:{m}px;font-size:{sm}px;font-weight:700", ink, g, essential=False))
    b.append(f"<script>window.afterFit=()=>{{const d=document.getElementById('dg');d.style.transform='rotate({ang}deg)';"
             f"}}</script>")
    return "", b


def L_mosaic(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    word = re.sub(r"[^A-Za-z0-9]", "", c.get("headline", "PLAY")).upper()[:12] or "PLAY"
    cols_ = [pal.get("accent"), pal.get("accent2", "#2F6FDB"), pal.get("accent3", "#F2B731"), ink, pal.get("muted")]
    n = len(word)
    gc = 2 if n <= 4 else 3 if n <= 9 else 4
    gr = math.ceil(n / gc)
    band = W * 0.19
    area_w, area_h = W - 2 * m - band, H - 2 * m
    gap = W * 0.012
    cw = (area_w - (gc - 1) * gap) / gc
    ch = (area_h - (gr - 1) * gap) / gr
    shapes = ["0", f"{min(cw, ch) / 2}px", f"{min(cw, ch) / 2}px 0 0 0", f"0 {min(cw, ch) / 2}px {min(cw, ch) / 2}px 0", f"{cw}px {cw}px 0 0 / {ch * 0.7}px {ch * 0.7}px 0 0"]
    for i, ch_ in enumerate(word):
        r, k = divmod(i, gc)
        col = cols_[i % len(cols_)]
        tc = g if col in (ink, pal.get("accent2"), acc) else ink
        b.append(f'<div class="abs d" style="left:{m + k * (cw + gap)}px;top:{m + r * (ch + gap)}px;width:{cw}px;height:{ch}px;background:{col};border-radius:{shapes[(i * 3) % len(shapes)]};'
                 f'display:flex;align-items:center;justify-content:center;font-size:{min(cw, ch) * 0.92}px;line-height:1;color:{tc};overflow:hidden">{E(ch_)}</div>')
    b.append(f'<div data-role="headline" data-color="{ink}" data-bg="{g}" class="abs" style="left:{m}px;top:{m}px;width:{area_w}px;height:{area_h}px;font-size:{min(cw, ch) * 0.92}px;color:transparent">{E(word)}</div>')
    side = [x for x in [c.get("kicker"), c.get("sub"), " · ".join(c.get("details", [])), c.get("cta")] if x]
    txt = "<br>".join(E(x) for x in side)
    b.append(el("details", txt, "abs t", f"left:{W - m - band + gap * 2}px;top:{m}px;height:{H - 2 * m}px;width:{band - gap * 2}px;writing-mode:vertical-rl;font-size:{round(tp * 0.9)}px;font-weight:600;line-height:1.3", ink, g))
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs t", f"right:{m}px;bottom:{m * 0.35}px;font-size:{sm}px;font-weight:700", ink, g, essential=False))
    return "", b


def L_centered_icon(c, o, W, H, m, s, tp, sm, pal, spec):
    g, ink, acc, mut = pal["ground"], pal["ink"], pal["accent"], pal["muted"]
    b = []
    sz = min(W, H) * o.get("symbol_size", 0.36)
    img = spec.get("image", {})
    top = H * (0.18 if H > W else 0.12)
    if img.get("src"):
        b.append(f'<img data-role="subject" data-essential="0" class="abs" style="left:{(W - sz) / 2}px;top:{top}px;width:{sz}px;height:{sz}px;object-fit:contain" src="{data_uri(img["src"])}">')
    else:
        b.append(f'<div data-role="subject" data-essential="0" class="abs" style="left:{(W - sz) / 2}px;top:{top}px;width:{sz}px;height:{sz}px">{symbol_svg(o.get("symbol", "sun"), ink, acc)}</div>')
    if c.get("kicker"):
        b.append(el("kicker", esc(c["kicker"]), "abs t", f"left:{m}px;top:{m}px;width:{W - 2 * m}px;text-align:center;font-size:{tp}px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:{mut}", mut, g))
    hy = top + sz + H * 0.06
    b.append(el("headline", esc(c.get("headline")), "abs d", f"left:{m * 1.4}px;top:{hy}px;width:{W - 2.8 * m}px;text-align:center;line-height:1.0", ink, g,
                fit="box", mn=30, mx=int(tp * 3.4), w=W - 2.8 * m, h=H * 0.2))
    if c.get("sub"):
        b.append(el("sub", esc(c["sub"]), "abs t", f"left:{m * 2}px;width:{W - 4 * m}px;text-align:center;font-size:{round(tp * 1.0)}px;color:{ink}", ink, g))
    if c.get("details"):
        b.append(el("details", details_html(c), "abs t", f"left:{m}px;width:{W - 2 * m}px;text-align:center;font-size:{round(tp * 0.95)}px;font-weight:600", ink, g))
    if c.get("cta"):
        b.append(el("cta", esc(c["cta"]), "abs t", f"left:{m}px;bottom:{m}px;width:{W - 2 * m}px;text-align:center;font-size:{round(tp * 0.95)}px;font-weight:700;color:{acc}", acc, g))
    if c.get("brand"):
        b.append(el("brand", esc(c["brand"]), "abs t", f"left:{m}px;bottom:{m + tp * 1.6}px;width:{W - 2 * m}px;text-align:center;font-size:{sm}px;color:{mut}", mut, g, essential=False))
    b.append("<script>window.afterFit=()=>{const r=e=>{const q=document.createRange();q.selectNodeContents(e);return q.getBoundingClientRect()};"
             "let y=r(document.querySelector('[data-role=headline]')).bottom;"
             f"for(const k of ['sub','details']){{const e=document.querySelector('[data-role='+k+']');if(e){{e.style.top=(y+{tp}*(k==='sub'?0.9:1.4))+'px';y=r(e).bottom}}}}}}</script>")
    return "", b


LAYOUTS = {
    "swiss-axis": L_swiss_axis, "small-subject": L_small_subject, "quote-field": L_quote_field,
    "editorial": L_editorial, "type-image": L_type_image, "photo-gaze": L_photo_gaze, "split": L_split,
    "big-number": L_big_number, "event-stack": L_event_stack, "diagonal": L_diagonal, "mosaic": L_mosaic,
    "centered-icon": L_centered_icon,
}


# ------------------------------------------------------------------ render
def resolve(spec):
    fmt = spec.get("format", "ig-portrait")
    if isinstance(fmt, dict):
        W, H = int(fmt["w"]), int(fmt["h"])
        fmt_name = f"{W}x{H}"
    else:
        if fmt not in FORMATS:
            sys.exit(f"Unknown format '{fmt}'. Use --list.")
        W, H = FORMATS[fmt][:2]
        fmt_name = fmt
    pal = spec.get("palette", "paper-ink")
    pal = dict(PALETTES[pal]) if isinstance(pal, str) else {**PALETTES["paper-ink"], **pal}
    typ = spec.get("type", "editorial")
    typ = TYPE[typ] if isinstance(typ, str) else typ
    return W, H, fmt_name, pal, typ


def launch_browser(p):
    try:
        return p.chromium.launch()
    except Exception:
        for exe in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"):
            if os.path.exists(exe):
                return p.chromium.launch(executable_path=exe)
        raise


STAGED_SAFE = {"story": (0.14, 0.20)}
NATIVE_SAFE = {"photo-gaze"}  # layouts that handle tall safe zones themselves


def render(spec, out_base, browser=None, scale=1.0):
    W, H, fmt_name, pal, typ = resolve(spec)
    if fmt_name in STAGED_SAFE and spec.get("layout") not in NATIVE_SAFE and not spec.get("_staged"):
        # Build the design in the safe area, then extend its edges to the full 9:16 frame.
        st, sb = STAGED_SAFE[fmt_name]
        top, bottom = round(H * st), round(H * sb)
        inner = json.loads(json.dumps(spec))
        inner["format"] = {"w": W, "h": H - top - bottom}
        inner["_staged"] = True
        png, meta = render(inner, out_base, browser=browser, scale=scale)
        from PIL import Image
        im = Image.open(png).convert("RGB")
        k = im.width / W
        full = Image.new("RGB", (im.width, round(H * k)))
        full.paste(im.crop((0, 0, im.width, 1)).resize((im.width, round(top * k))), (0, 0))
        full.paste(im, (0, round(top * k)))
        full.paste(im.crop((0, im.height - 1, im.width, im.height)).resize((im.width, full.height - round(top * k) - im.height)), (0, round(top * k) + im.height))
        full.save(png)
        for e in meta["elements"]:
            e["box"][1] += top
        meta["size"], meta["format"] = [W, H], fmt_name
        meta["notes"].append(f"built inside the {fmt_name} safe area (top {int(st * 100)}%, bottom {int(sb * 100)}%), edges extended")
        with open(out_base + ".layout.json", "w") as fh:
            json.dump(meta, fh, indent=2)
        return png, meta
    css, body = build(spec, W, H, pal, typ)
    doc = page(W, H, pal, typ, css, body, grain=spec.get("options", {}).get("grain", 0.0))
    html_path = out_base + ".html"
    with open(html_path, "w") as fh:
        fh.write(doc)
    from playwright.sync_api import sync_playwright
    own = browser is None
    ctx_mgr = sync_playwright() if own else None
    p = ctx_mgr.__enter__() if own else None
    try:
        br = launch_browser(p) if own else browser
        pg = br.new_page(viewport={"width": W, "height": H}, device_scale_factor=scale)
        pg.goto("file://" + os.path.abspath(html_path))
        pg.wait_for_selector("body[data-ready='1']", timeout=60000)
        layout = pg.evaluate("window.__layout")
        pg.screenshot(path=out_base + ".png", full_page=False)
        pg.close()
        if own:
            br.close()
    finally:
        if own:
            ctx_mgr.__exit__(None, None, None)
    arch = ARCHETYPES.get(spec.get("layout", ""), {})
    meta = {"size": [W, H], "format": fmt_name, "layout": spec.get("layout"), "palette": pal, "type": {
        "display": typ["display"][0], "text": typ["text"][0], "why": typ.get("why")},
        "archetype_why": arch.get("why"), "archetype_source": arch.get("source"),
        "goal": spec.get("goal"), "notes": spec.get("_notes", []), "elements": layout}
    with open(out_base + ".layout.json", "w") as fh:
        json.dump(meta, fh, indent=2)
    return out_base + ".png", meta


def list_all():
    print("ARCHETYPES")
    for k, v in ARCHETYPES.items():
        print(f"  {k:<14} {v['best_for']}\n  {'':<14} why: {v['why']}\n")
    print("FORMATS")
    for k, (w, h, n) in FORMATS.items():
        print(f"  {k:<14} {w}x{h}  {n}")
    print("\nPALETTES")
    for k, v in PALETTES.items():
        print(f"  {k:<16} ground {v['ground']} ink {v['ink']} accent {v['accent']}")
    print("\nTYPE PAIRINGS")
    for k, v in TYPE.items():
        print(f"  {k:<14} {v['display'][0]} + {v['text'][0]}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("brief", nargs="?")
    ap.add_argument("--out", help="output folder (default: next to the brief)")
    ap.add_argument("--format", help="override format")
    ap.add_argument("--all-formats", action="store_true", help="render every format in the brief's 'formats' list")
    ap.add_argument("--scale", type=float, default=1.0, help="device scale factor for extra-sharp exports")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    if a.list or not a.brief:
        list_all()
        return
    spec = json.load(open(a.brief))
    base_dir = a.out or os.path.dirname(os.path.abspath(a.brief))
    os.makedirs(base_dir, exist_ok=True)
    name = os.path.splitext(os.path.basename(a.brief))[0]
    fmts = spec.get("formats", [spec.get("format", "ig-portrait")]) if a.all_formats else [a.format or spec.get("format", "ig-portrait")]
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        br = launch_browser(p)
        for f in fmts:
            s2 = json.loads(json.dumps(spec))
            s2["format"] = f
            if isinstance(spec.get("options_by_format"), dict):
                extra = dict(spec["options_by_format"].get(f if isinstance(f, str) else "", {}))
                s2.setdefault("image", {}).update(extra.pop("image", {}))
                s2.setdefault("content", {}).update(extra.pop("content", {}))
                s2.setdefault("options", {}).update(extra)
            suffix = "" if len(fmts) == 1 else f"-{f if isinstance(f, str) else 'custom'}"
            png, meta = render(s2, os.path.join(base_dir, name + suffix), browser=br, scale=a.scale)
            print(png)
            for n in meta["notes"]:
                print("  note:", n)
        br.close()


if __name__ == "__main__":
    main()
