#!/usr/bin/env python3
"""Goldweight renderer: brand.json in, brand board and brand book out.

Usage:
  python3 scripts/render.py examples/offscript/brand.json --out examples/offscript/out
  python3 scripts/render.py brand.json --out out --board-only
  python3 scripts/render.py brand.json --out out --pages      # also PNG previews of every book page

Writes:
  out/board.html, out/board.png      one-image brand board (1600 px wide, 2x pixels)
  out/book.html,  out/book.pdf       16-page brand book, A4 landscape
  out/pages/page-NN.png              optional page previews
  out/tokens.css                     colour and type tokens

Needs Playwright (pip install playwright) and a Chromium. If Playwright's own
browser is missing, it falls back to an installed Google Chrome or Chromium.
Everything is drawn in HTML and SVG: no image model, every mark stays vector.
"""
import argparse
import html
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from colour_engine import contrast, delta_e_ok, hex_to_rgb, rgb_to_oklab, to_lch  # noqa: E402
import check_brand  # noqa: E402

E = html.escape


# ---------------------------------------------------------------- helpers

def abspath(base, p):
    return p if os.path.isabs(p) else os.path.normpath(os.path.join(base, p))


def file_url(p):
    return "file://" + os.path.abspath(p)


def font_faces(brand, base):
    css = []
    for role, spec in (brand.get("type") or {}).items():
        f = spec.get("file")
        if not f:
            continue
        style = spec.get("style", "normal")
        css.append(f"@font-face{{font-family:'gw-{role}';src:url('{file_url(abspath(base, f))}');"
                   f"font-style:{style};font-weight:100 900;font-display:block}}")
    inter = os.path.join(HERE, "..", "assets", "fonts", "Inter-Variable.ttf")
    css.append(f"@font-face{{font-family:'gw-ui';src:url('{file_url(inter)}');font-weight:100 900}}")
    return "\n".join(css)


def fam(role, fallback):
    return f"'gw-{role}', {fallback}"


def logo(brand, base, key, alt="logo", style=""):
    p = (brand.get("logos") or {}).get(key) or (brand.get("logos") or {}).get("primary")
    if not p:
        return f'<div style="{style};font-family:var(--display);font-size:48px">{E(brand.get("name", ""))}</div>'
    return f'<img src="{file_url(abspath(base, p))}" alt="{E(alt)}" style="{style}">'


def rgb_str(hx):
    r, g, b = (round(c * 255) for c in hex_to_rgb(hx))
    return f"{r} {g} {b}"


def highlight(sentence, part, colour):
    s = E(sentence)
    if part and part in sentence:
        p = E(part)
        return s.replace(p, f'<span style="color:{colour}">{p}</span>', 1)
    return s


def pattern_svg(kind, ink, accent, w=600, h=200, cell=40):
    """Brand-world surface built from the symbol idea. 'flipped-f': a field of upright f with one stepped out."""
    if kind != "flipped-f":
        return ""
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" '
           f'aria-label="Pattern: rows of the letter f, one flipped out of line">']
    rows, cols = h // cell, w // cell
    target = {(1, cols // 2 + 1), (3 % max(rows, 1), 3)}
    for r in range(rows):
        for c in range(cols):
            x, y = c * cell + cell / 2, r * cell + cell * 0.78
            if (r, c) in target:
                out.append(f'<text x="{x}" y="{y - cell * 0.28}" font-family="gw-display, Impact" font-size="{cell * 0.8}" '
                           f'text-anchor="middle" fill="{accent}" transform="rotate(168 {x} {y - cell * 0.5})">f</text>')
            else:
                out.append(f'<text x="{x}" y="{y}" font-family="gw-display, Impact" font-size="{cell * 0.8}" '
                           f'text-anchor="middle" fill="{ink}" opacity="0.88">f</text>')
    out.append("</svg>")
    return "".join(out)


BASE_CSS = """
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--body);-webkit-font-smoothing:antialiased}
.lab{font-family:var(--ui);font-size:13px;letter-spacing:.14em;text-transform:uppercase}
.disp{font-family:var(--display);font-weight:400;text-transform:uppercase;line-height:1}
.acc{font-family:var(--accentf);font-style:italic}
.box{border:2px solid var(--ink);box-shadow:6px 6px 0 var(--ink)}
.sticker{display:inline-block;border:2px solid var(--ink);box-shadow:6px 6px 0 var(--ink);padding:12px 24px}
"""


def root_vars(brand):
    t = brand.get("type") or {}
    return (f":root{{--ink:{brand['ink']};--paper:{brand['paper']};--accent:{brand['accent']};"
            f"--display:{fam('display', 'Impact, sans-serif') if 'display' in t else 'Impact, sans-serif'};"
            f"--accentf:{fam('accent', 'gw-ui, Georgia, serif') if 'accent' in t else 'Georgia, serif'};"
            f"--body:{fam('body', 'gw-ui, Arial, sans-serif') if 'body' in t else 'gw-ui, Arial, sans-serif'};"
            f"--ui:'gw-ui', Arial, sans-serif}}")


# ---------------------------------------------------------------- applications

def app_html(a, brand, base, scale=1.0):
    k = a.get("kind")
    ink, acc, paper = brand["ink"], brand["accent"], brand["paper"]
    s = scale
    if k == "poster":
        return (f'<div style="width:{300*s}px;height:{375*s}px;background:{acc};border:2px solid {ink};box-shadow:{8*s}px {8*s}px 0 {ink};'
                f'padding:{26*s}px;display:flex;flex-direction:column;justify-content:space-between">'
                f'{logo(brand, base, "on_accent", style=f"width:{86*s}px")}'
                f'<div><div class="lab" style="font-size:{12*s}px;margin-bottom:{8*s}px">{E(a.get("kicker", ""))}</div>'
                f'<div class="disp" style="font-size:{62*s}px;line-height:.95">{E(a.get("headline", ""))}</div>'
                f'<div style="font-size:{13*s}px;margin-top:{10*s}px">{E(a.get("detail", ""))}</div></div></div>')
    if k == "badge":
        return (f'<div style="width:{320*s}px;background:#fff;border:2px solid {ink};box-shadow:{8*s}px {8*s}px 0 {ink}">'
                f'<div class="disp" style="background:{ink};color:{paper};padding:{14*s}px {20*s}px;font-size:{30*s}px">{E(a.get("headline", ""))}</div>'
                f'<div style="padding:{22*s}px {20*s}px"><div class="lab" style="font-size:{12*s}px">{E(a.get("detail", ""))}</div>'
                f'<div style="border-bottom:2px solid {ink};height:{40*s}px"></div>'
                f'<div class="acc" style="font-size:{22*s}px;margin-top:{10*s}px">{E((brand.get("voice") or {}).get("lines", [""])[0])}</div></div></div>')
    if k == "story":
        return (f'<div style="width:{220*s}px;height:{391*s}px;background:{ink};color:{paper};border:2px solid {ink};box-shadow:{8*s}px {8*s}px 0 {acc};'
                f'padding:{22*s}px;display:flex;flex-direction:column;justify-content:space-between">'
                f'<div class="lab" style="font-size:{11*s}px">{E(a.get("kicker", ""))}</div>'
                f'<div class="disp" style="font-size:{40*s}px">{E(a.get("headline", ""))}</div>'
                f'<div class="acc" style="font-size:{19*s}px">{E(a.get("detail", ""))}</div>'
                f'<div style="background:{acc};color:{ink};text-align:center;padding:{10*s}px;font-weight:700;font-size:{13*s}px;text-transform:uppercase">Open the board</div></div>')
    if k == "ticket":
        return (f'<div style="width:{360*s}px;height:{150*s}px;display:flex;border:2px solid {ink};box-shadow:{8*s}px {8*s}px 0 {ink};background:{paper}">'
                f'<div style="flex:1;padding:{16*s}px {18*s}px;display:flex;flex-direction:column;justify-content:space-between">'
                f'<div class="disp" style="font-size:{30*s}px">{E(a.get("headline", ""))}</div>'
                f'<div style="font-size:{12*s}px">{E(a.get("detail", ""))}</div></div>'
                f'<div style="width:{150*s}px;background:{acc};border-left:2px dashed {ink};display:flex;align-items:center;justify-content:center;padding:0 {8*s}px">'
                f'<div class="disp" style="font-size:{21*s}px;white-space:nowrap">{E(a.get("price", ""))}</div></div></div>')
    if k == "wristband":
        return (f'<div style="width:{360*s}px;height:{44*s}px;background:{acc};border:2px solid {ink};display:flex;align-items:center;gap:{14*s}px;padding:0 {16*s}px">'
                f'<span class="disp" style="font-size:{22*s}px">{E(a.get("headline", ""))}</span>'
                f'<span style="flex:1;height:2px;background:{ink}"></span>{logo(brand, base, "on_accent", style=f"height:{30*s}px")}</div>')
    if k == "whatsapp":
        return (f'<div style="display:flex;align-items:center;gap:{14*s}px;background:#fff;border:2px solid {ink};padding:{12*s}px {16*s}px;width:{360*s}px">'
                f'<div style="width:{64*s}px;height:{64*s}px;border-radius:50%;background:{paper};border:1px solid #ccc;display:flex;align-items:center;justify-content:center;overflow:hidden">'
                f'{logo(brand, base, "primary", style=f"width:{44*s}px")}</div>'
                f'<div><div style="font-weight:700;font-size:{16*s}px">{E(brand.get("name", ""))}</div>'
                f'<div style="font-size:{13*s}px;color:#555">{E(brand.get("tagline", ""))}</div></div></div>')
    return ""


# ---------------------------------------------------------------- board

def board_html(brand, base):
    ink, acc, paper = brand["ink"], brand["accent"], brand["paper"]
    t = brand.get("type") or {}
    cols = brand.get("colours", [])
    world = brand.get("world") or {}
    sym = brand.get("symbol") or {}
    apps = brand.get("applications", [])
    rot = [-4, 3, -2, 4, -3, 2]
    stick = []
    for i, s in enumerate(world.get("stickers", [])[:6]):
        styles = [f"background:{acc};color:{ink}", f"background:{ink};color:{paper};box-shadow:6px 6px 0 {acc}",
                  "background:#fff;border-style:dashed;box-shadow:none"]
        st = styles[i % 3]
        cls = "disp" if s[:1].isupper() else "acc"
        size = 38 if cls == "disp" else 40
        stick.append(f'<span class="sticker {cls}" style="{st};transform:rotate({rot[i % 6]}deg);font-size:{size}px">{E(s)}</span>')
    swatch = "".join(f'<div style="flex:{c.get("ratio", 10)};background:{c["hex"]}"></div>' for c in cols)
    rows = "".join(f'<div style="display:flex;justify-content:space-between"><span><b>{E(c["name"])}</b> · {c.get("ratio", "")}% · {E(c.get("role", ""))}</span>'
                   f'<span>{c["hex"]}</span></div>' for c in cols)
    tspec = []
    if "display" in t:
        sample = (brand.get("applications") or [{}])[0].get("headline") or brand.get("name", "Aa")
        tspec.append(f'<div class="disp" style="font-size:60px">{E(sample)}</div>'
                     f'<div class="lab" style="letter-spacing:0;text-transform:none;font-size:14px">{E(t["display"]["family"])} · {E(t["display"].get("use", ""))}</div>')
    if "accent" in t:
        tspec.append(f'<div class="acc" style="font-size:38px;line-height:1.1">{E(brand.get("tagline", ""))}</div>'
                     f'<div class="lab" style="letter-spacing:0;text-transform:none;font-size:14px">{E(t["accent"]["family"])} · {E(t["accent"].get("use", ""))}</div>')
    if "body" in t:
        tspec.append(f'<div style="font-size:18px;line-height:1.5">{E(t["body"].get("use", ""))} GH₵ 50 · Ɛyɛ dɛ</div>'
                     f'<div class="lab" style="letter-spacing:0;text-transform:none;font-size:14px">{E(t["body"]["family"])} · body and labels</div>')
    use = "".join(f'<div>{app_html(a, brand, base, 0.85)}</div>' for a in apps[:3])
    use2 = "".join(f'<div>{app_html(a, brand, base, 0.85)}</div>' for a in apps[3:6])
    rules = "".join(f'<p style="margin:0;font-size:16px;line-height:1.5">{i + 1}. {E(x)}</p>' for i, x in enumerate(world.get("rules", [])))
    pat = pattern_svg(world.get("pattern"), ink, acc, w=520, h=160)
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{E(brand['name'])} brand board</title>
<style>{font_faces(brand, base)}{root_vars(brand)}{BASE_CSS}</style></head><body>
<div id="board" style="width:1600px;background:{paper}">
<section style="background:{ink};color:{paper};padding:64px 72px;display:flex;gap:64px;align-items:center">
 <div style="flex:1;display:flex;flex-direction:column;gap:22px">
  <div class="lab">{E(brand['name'])} · brand board · {E(brand.get('status', ''))} · the idea</div>
  <h1 class="disp" style="margin:0;font-size:76px;line-height:1.02">{highlight(brand.get('sentence', ''), brand.get('sentence_highlight'), acc)}</h1>
  <div class="acc" style="font-size:30px">{E(brand.get('tagline', ''))}</div>
 </div>
 {logo(brand, base, 'accent', style='width:290px;flex-shrink:0')}
</section>
<section style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:2px solid {ink}">
 <div style="padding:46px 52px;border-right:2px solid {ink};display:flex;flex-direction:column;gap:18px">
  <div class="lab">01 · The symbol</div>
  <div class="box" style="background:#fff;padding:30px;display:flex;justify-content:center">{logo(brand, base, 'primary', style='width:190px')}</div>
  <div class="disp" style="font-size:30px;line-height:1.1">{E(sym.get('meaning', ''))}</div>
  <p style="margin:0;font-size:16px;line-height:1.5">{E(sym.get('story', ''))}</p>
 </div>
 <div style="padding:46px 52px;border-right:2px solid {ink};display:flex;flex-direction:column;gap:18px">
  <div class="lab">02 · The colour</div>
  <div class="box" style="display:flex;height:140px">{swatch}</div>
  <div style="display:flex;flex-direction:column;gap:9px;font-size:16px">{rows}</div>
  <p style="margin:0;font-size:14px;line-height:1.5">{E(brand.get('colour_reason', ''))}</p>
 </div>
 <div style="padding:46px 52px;display:flex;flex-direction:column;gap:12px">
  <div class="lab">03 · The type</div>{''.join(tspec)}
 </div>
</section>
<section style="padding:46px 72px;border-bottom:2px solid {ink};display:flex;flex-direction:column;gap:26px">
 <div class="lab">04 · The brand world: {E(world.get('idea', ''))}</div>
 <div style="display:flex;flex-wrap:wrap;gap:26px;align-items:center">{''.join(stick)}</div>
 <div style="display:flex;gap:40px;align-items:center">
  <div class="box" style="background:#fff;line-height:0">{pat}</div>
  <p style="margin:0;font-size:16px;line-height:1.5;max-width:640px">{E(world.get('pattern_note', ''))}</p>
 </div>
</section>
<section style="padding:46px 72px 60px;display:flex;flex-direction:column;gap:26px">
 <div class="lab">05 · The brand in use</div>
 <div style="display:flex;gap:44px;align-items:flex-start">{use}
  <div style="flex:1;display:flex;flex-direction:column;gap:14px"><div class="disp" style="font-size:28px">Rules</div>{rules}</div>
 </div>
 <div style="display:flex;gap:44px;align-items:center;flex-wrap:wrap">{use2}</div>
</section>
</div></body></html>"""


# ---------------------------------------------------------------- book

def page(n, title, body, brand, dark=False, label=True):
    bg = brand["ink"] if dark else brand["paper"]
    fg = brand["paper"] if dark else brand["ink"]
    head = (f'<div style="display:flex;justify-content:space-between" class="lab"><span>{E(brand["name"])} brand book</span>'
            f'<span>{n:02d} · {E(title)}</span></div>') if label else ""
    return (f'<section class="pg" style="background:{bg};color:{fg}">{head}'
            f'<div style="flex:1;display:flex;flex-direction:column;justify-content:center">{body}</div></section>')


def book_html(brand, base, report):
    ink, acc, paper = brand["ink"], brand["accent"], brand["paper"]
    t = brand.get("type") or {}
    sym = brand.get("symbol") or {}
    world = brand.get("world") or {}
    voice = brand.get("voice") or {}
    pages = []
    n = 1
    # 1 cover
    pages.append(f'<section class="pg" style="background:{acc};color:{ink};justify-content:space-between">'
                 f'<div class="lab">Brand book · {E(brand.get("status", ""))} · {E(brand.get("date", ""))}</div>'
                 f'<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:40px">'
                 f'<div class="disp" style="font-size:96px;max-width:640px">{E(brand["name"])}</div>'
                 f'{logo(brand, base, "on_accent", style="width:260px")}</div>'
                 f'<div class="acc" style="font-size:30px">{E(brand.get("tagline", ""))}</div></section>')
    n += 1
    # 2 idea
    facts = "".join(f'<li style="margin-bottom:8px">{E(f["fact"])} <span style="opacity:.6">({E(f.get("source", ""))})</span></li>'
                    for f in brand.get("facts", []))
    pages.append(page(n, "The idea", f'<div class="disp" style="font-size:58px;line-height:1.05;max-width:1000px">'
                      f'{highlight(brand.get("sentence", ""), brand.get("sentence_highlight"), acc)}</div>'
                      f'<div class="lab" style="margin:36px 0 12px">Built only from these facts</div>'
                      f'<ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.45;max-width:1000px">{facts}</ul>', brand, dark=True))
    n += 1
    # 3 directions
    dirs = "".join(f'<div style="flex:1;border:2px solid {ink};padding:22px;background:{acc if d.get("chosen") else "#fff"};'
                   f'box-shadow:{"8px 8px 0 " + ink if d.get("chosen") else "none"}">'
                   f'<div class="lab">{"Chosen" if d.get("chosen") else "Considered"}</div>'
                   f'<div class="disp" style="font-size:32px;margin:10px 0">{E(d["name"])}</div>'
                   f'<p style="margin:0;font-size:15px;line-height:1.5">{E(d.get("idea", ""))}</p></div>'
                   for d in brand.get("directions", []))
    pages.append(page(n, "Three directions", f'<div style="display:flex;gap:26px">{dirs}</div>'
                      f'<p style="font-size:16px;line-height:1.5;max-width:900px;margin-top:30px">{E(brand.get("direction_reason", ""))}</p>', brand))
    n += 1
    # 4 symbol
    pages.append(page(n, "The symbol", f'<div style="display:flex;gap:60px;align-items:center">'
                      f'<div class="box" style="background:#fff;padding:50px">{logo(brand, base, "primary", style="width:300px")}</div>'
                      f'<div style="flex:1"><div class="disp" style="font-size:46px;line-height:1.05">{E(sym.get("meaning", ""))}</div>'
                      f'<p style="font-size:17px;line-height:1.55;margin-top:22px">{E(sym.get("story", ""))}</p></div></div>', brand))
    n += 1
    # 5 construction
    grid = (f'background-image:linear-gradient({acc}55 1px,transparent 1px),linear-gradient(90deg,{acc}55 1px,transparent 1px);'
            f'background-size:24px 24px')
    pages.append(page(n, "Space and size", f'<div style="display:flex;gap:60px;align-items:center">'
                      f'<div style="position:relative;padding:60px;border:2px dashed {acc};{grid};background-color:#fff">'
                      f'{logo(brand, base, "primary", style="width:280px;display:block")}</div>'
                      f'<div style="flex:1;font-size:17px;line-height:1.6"><div class="lab">Clear space</div><p>{E(sym.get("clear_space", ""))}</p>'
                      f'<div class="lab">Minimum size</div><p>{E(sym.get("min_size", ""))}</p>'
                      f'<div class="lab">Small sizes</div><p>{E(sym.get("small_mark_proposal", ""))}</p></div></div>', brand))
    n += 1
    # 6 versions
    vers = [("Primary", "primary", paper, "#fff"), ("Reversed", "on_dark", ink, ink), ("On spotlight", "on_accent", acc, acc)]
    vh = "".join(f'<div style="flex:1;display:flex;flex-direction:column;gap:10px"><div style="height:250px;background:{bg};border:2px solid {ink};'
                 f'display:flex;align-items:center;justify-content:center">{logo(brand, base, key, style="width:170px")}</div>'
                 f'<div class="lab">{lab}</div></div>' for lab, key, _, bg in vers)
    donts = ["Never redraw, stretch or re-letter the mark.", "Never straighten the stepped-out letter.",
             "Never put pink text on paper below 24 px.", "Never add effects: no glow, gradient or bevel."]
    pages.append(page(n, "Versions", f'<div style="display:flex;gap:26px">{vh}</div>'
                      f'<div style="display:flex;gap:26px;margin-top:30px;font-size:15px">' +
                      "".join(f'<div style="flex:1;border-top:2px solid {ink};padding-top:10px">✕ {E(d)}</div>' for d in donts) +
                      '</div>', brand))
    n += 1
    # 7 colour
    cards = "".join(f'<div style="flex:{max(c.get("ratio", 10), 12)};display:flex;flex-direction:column;gap:8px">'
                    f'<div style="height:200px;background:{c["hex"]};border:2px solid {ink}"></div>'
                    f'<div class="disp" style="font-size:24px">{E(c["name"])}</div>'
                    f'<div style="font-size:14px;line-height:1.5">{c["hex"]} · RGB {rgb_str(c["hex"])}<br>{c.get("ratio", "")}% · {E(c.get("role", ""))}</div></div>'
                    for c in brand.get("colours", []))
    pairs = [("Ink on paper", ink, paper), ("Ink on spotlight", ink, acc), ("Spotlight on paper", acc, paper), ("Paper on ink", paper, ink)]
    ct = "".join(f'<div style="flex:1;background:{bg};color:{fg};border:2px solid {ink};padding:12px 14px;font-size:14px">'
                 f'<b>{E(name)}</b><br>{contrast(fg, bg):.2f}:1 · {"body text" if contrast(fg, bg) >= 4.5 else ("large text only" if contrast(fg, bg) >= 3 else "not for text")}</div>'
                 for name, fg, bg in pairs)
    pages.append(page(n, "Colour", f'<div style="display:flex;gap:22px;align-items:flex-end">{cards}</div>'
                      f'<div style="display:flex;gap:14px;margin-top:26px">{ct}</div>', brand))
    n += 1
    # 8 market
    comps = (brand.get("market") or {}).get("competitors", [])
    flat = []
    for c in comps:
        for hx in c.get("hex", []):
            L, C, h = to_lch(rgb_to_oklab(hex_to_rgb(hx)))
            flat.append((h if C >= 0.05 else 999, hx, c["name"], delta_e_ok(acc, hx)))
    flat.sort()
    strip = "".join(f'<div title="{E(nm)}" style="flex:1;height:110px;background:{hx};border-right:1px solid #fff"></div>' for _, hx, nm, _ in flat)
    near = sorted(flat, key=lambda x: x[3])[:3]
    prev = (brand.get("market") or {}).get("previous_accent")
    prev_txt = ""
    if prev:
        pn = min(((delta_e_ok(prev, hx), nm) for _, hx, nm, _ in flat), default=(0, ""))
        prev_txt = (f'<div style="display:flex;gap:14px;align-items:center"><div style="width:70px;height:70px;background:{prev};border:2px solid {ink}"></div>'
                    f'<div style="font-size:15px">Previous colour {prev}: nearest {E(pn[1])} at deltaE_OK {pn[0]:.3f}</div></div>')
    pages.append(page(n, "The market", f'<div class="lab" style="margin-bottom:10px">{len(flat)} measured competitor colours, sorted by hue</div>'
                      f'<div style="display:flex;border:2px solid {ink}">{strip}</div>'
                      f'<div style="display:flex;gap:40px;margin-top:30px;align-items:flex-start">'
                      f'<div style="display:flex;gap:14px;align-items:center"><div style="width:70px;height:70px;background:{acc};border:2px solid {ink}"></div>'
                      f'<div style="font-size:15px;line-height:1.5"><b>Our spotlight {acc}</b><br>' +
                      "<br>".join(f'{d:.3f} from {E(nm)} {hx}' for _, hx, nm, d in near) + '</div></div>' + prev_txt + '</div>'
                      f'<p style="font-size:15px;line-height:1.55;max-width:1000px;margin-top:24px">{E(brand.get("colour_reason", ""))}</p>', brand))
    n += 1
    # 9 type
    try:
        from glyph_check import SETS, GROUPS, load_cmap, check
        need = []
        for mk in brand.get("markets", []):
            need += GROUPS.get(mk, [])
        need = list(dict.fromkeys(need))
    except Exception:
        need = []
    trows = []
    for role, spec in t.items():
        cls = {"display": "disp", "accent": "acc"}.get(role, "")
        sample = {"display": "MAKE YOUR CASE. GH₵ 50", "accent": "Beyond the usual.", "body": "Doors open at seven. GH₵ 50 at the door."}.get(role, "Aa")
        cov = ""
        if need and spec.get("file"):
            p = abspath(base, spec["file"])
            if os.path.exists(p):
                _, cmap = load_cmap(p)
                bad = [SETS[k]["label"] for k in need if check(cmap, SETS[k]["chars"])]
                cov = ("Sets every Ghana letter and sign checked." if not bad else
                       f"Cannot set: {', '.join(bad)}. Use {spec.get('fallback', 'a fallback font')}.")
        trows.append(f'<div style="display:flex;gap:36px;align-items:baseline;border-top:2px solid {ink};padding:18px 0">'
                     f'<div style="width:220px"><div class="lab">{E(role)}</div><div style="font-size:18px;font-weight:700">{E(spec.get("family", ""))}</div>'
                     f'<div style="font-size:13px;line-height:1.45;margin-top:6px">{E(spec.get("use", ""))}</div></div>'
                     f'<div style="flex:1"><div class="{cls}" style="font-size:{46 if role == "display" else 34}px;line-height:1.1">{E(sample)}</div>'
                     f'<div style="font-size:13px;margin-top:8px;opacity:.8">{E(cov)}</div></div></div>')
    pages.append(page(n, "Type", "".join(trows), brand))
    n += 1
    # 10 voice
    pages.append(page(n, "Voice", f'<div style="display:flex;gap:50px">'
                      f'<div style="flex:1"><div class="lab">We are</div>' + "".join(f'<div class="disp" style="font-size:34px;margin:10px 0">{E(x)}</div>' for x in voice.get("is", [])) +
                      f'</div><div style="flex:1"><div class="lab">We are not</div>' + "".join(f'<div class="acc" style="font-size:32px;margin:10px 0;text-decoration:line-through">{E(x)}</div>' for x in voice.get("is_not", [])) +
                      f'</div></div><div style="display:flex;flex-wrap:wrap;gap:14px;margin-top:34px">' +
                      "".join(f'<span class="sticker disp" style="background:{acc};font-size:24px">{E(x)}</span>' for x in voice.get("lines", [])) + '</div>', brand, dark=False))
    n += 1
    # 11 world
    pat = pattern_svg(world.get("pattern"), ink, acc, w=1000, h=240, cell=48)
    pages.append(page(n, "Brand world", f'<div class="disp" style="font-size:44px;margin-bottom:22px">{E(world.get("idea", ""))}</div>'
                      f'<div class="box" style="background:#fff;line-height:0;align-self:flex-start">{pat}</div>'
                      f'<p style="font-size:16px;line-height:1.55;max-width:900px;margin-top:22px">{E(world.get("pattern_note", ""))}</p>'
                      + "".join(f'<p style="margin:4px 0;font-size:16px">{i + 1}. {E(r)}</p>' for i, r in enumerate(world.get("rules", []))), brand))
    n += 1
    # 12, 13 in use
    apps = brand.get("applications", [])
    pages.append(page(n, "In use", f'<div style="display:flex;gap:44px;align-items:flex-start;justify-content:center">' +
                      "".join(app_html(a, brand, base, 1.0) for a in apps[:3]) + '</div>', brand))
    n += 1
    pages.append(page(n, "In use in Ghana", f'<div style="display:flex;flex-direction:column;gap:34px;align-items:flex-start">' +
                      "".join(app_html(a, brand, base, 1.25) for a in apps[3:6]) + '</div>'
                      '<p style="font-size:14px;line-height:1.5;max-width:900px;margin-top:26px">Ticket prices are set in the display face because it carries the cedi sign. '
                      'Placeholders in brackets are filled by the owner: nothing here is an invented price or number.</p>', brand))
    n += 1
    # 14 stress
    sheet = (brand.get("tests") or {}).get("stress_sheet")
    sheet_img = (f'<img src="{file_url(abspath(base, sheet))}" style="height:560px;align-self:center;border:2px solid {ink}">'
                 if sheet and os.path.exists(abspath(base, sheet)) else '<p>No stress sheet yet. Run scripts/stress_test.py.</p>')
    pages.append(page(n, "Stress test", sheet_img, brand, label=True))
    n += 1
    # 15 culture
    cul = brand.get("cultural") or {}
    mot = cul.get("motifs_used", [])
    mrows = "".join(f'<div style="border-top:2px solid {ink};padding:12px 0;font-size:15px"><b>{E(m.get("name", ""))}</b> · {E(m.get("origin", ""))} · '
                    f'{E(m.get("meaning", ""))} · status: {E(m.get("status", ""))}</div>' for m in mot)
    pages.append(page(n, "Culture and rights", f'<div class="disp" style="font-size:40px;margin-bottom:18px">{"Traditional motifs used" if mot else "No traditional motif used"}</div>'
                      f'{mrows}<p style="font-size:16px;line-height:1.55;max-width:950px">{E(cul.get("note", ""))}</p>'
                      '<p style="font-size:14px;line-height:1.55;max-width:950px;opacity:.85">In Ghana, the Copyright Act 2005 (Act 690) vests folklore, '
                      'including kente and adinkra designs, in the President on behalf of the people. The National Folklore Board says commercial and branding use '
                      'needs its permission. Any future use of a traditional motif goes through that check first (see references/culture-and-rights.md).</p>', brand))
    n += 1
    # 16 checklist
    rows = "".join(f'<div style="display:flex;gap:14px;font-size:13px;line-height:1.35;padding:4px 0;border-bottom:1px solid {ink}22">'
                   f'<b style="width:46px;color:{"#0A7D32" if i["level"] == "PASS" else ("#A35A00" if i["level"] == "WARN" else "#B00020")}">{i["level"]}</b>'
                   f'<span style="width:70px">{E(i["area"])}</span><span style="flex:1">{E(i["message"])}</span></div>' for i in report)
    pages.append(page(n, "Checks", f'<div class="lab" style="margin-bottom:10px">scripts/check_brand.py, run when this book was rendered</div>'
                      f'<div style="columns:2;column-gap:40px">{rows}</div>', brand))

    css = (font_faces(brand, base) + root_vars(brand) + BASE_CSS +
           "@page{size:297mm 210mm;margin:0}"
           ".pg{width:297mm;height:210mm;padding:16mm 18mm;display:flex;flex-direction:column;gap:8mm;page-break-after:always;overflow:hidden}")
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{E(brand["name"])} brand book</title>'
            f'<style>{css}</style></head><body>{"".join(pages)}</body></html>')


def tokens_css(brand):
    lines = [":root {"]
    for c in brand.get("colours", []):
        key = c["name"].lower().replace(" ", "-")
        lines.append(f"  --{key}: {c['hex']};")
    lines += [f"  --ink: {brand['ink']};", f"  --paper: {brand['paper']};", f"  --accent: {brand['accent']};"]
    for role, spec in (brand.get("type") or {}).items():
        lines.append(f"  --font-{role}: '{spec.get('family', '')}';")
    lines.append("}")
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------- browser

def launch(p):
    try:
        return p.chromium.launch()
    except Exception:
        for exe in ("google-chrome", "chromium", "chromium-browser", "google-chrome-stable"):
            path = shutil.which(exe)
            if path:
                return p.chromium.launch(executable_path=path, args=["--no-sandbox", "--allow-file-access-from-files"])
        raise


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("brand")
    ap.add_argument("--out", default="out")
    ap.add_argument("--board-only", action="store_true")
    ap.add_argument("--pages", action="store_true", help="also write PNG previews of each book page")
    args = ap.parse_args()
    with open(args.brand, encoding="utf-8") as f:
        brand = json.load(f)
    base = os.path.dirname(os.path.abspath(args.brand))
    out = os.path.abspath(args.out)
    os.makedirs(out, exist_ok=True)

    report = check_brand.evaluate(brand, base)
    with open(os.path.join(out, "tokens.css"), "w") as f:
        f.write(tokens_css(brand))
    bh = board_html(brand, base)
    with open(os.path.join(out, "board.html"), "w", encoding="utf-8") as f:
        f.write(bh)
    if not args.board_only:
        with open(os.path.join(out, "book.html"), "w", encoding="utf-8") as f:
            f.write(book_html(brand, base, report))

    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = launch(p)
        pg = b.new_page(viewport={"width": 1600, "height": 1000}, device_scale_factor=2)
        pg.goto(file_url(os.path.join(out, "board.html")))
        pg.evaluate("document.fonts.ready")
        pg.wait_for_timeout(400)
        pg.locator("#board").screenshot(path=os.path.join(out, "board.png"))
        print("wrote", os.path.join(out, "board.png"))
        if not args.board_only:
            bp = b.new_page(viewport={"width": 1123, "height": 794})
            bp.goto(file_url(os.path.join(out, "book.html")))
            bp.evaluate("document.fonts.ready")
            bp.wait_for_timeout(400)
            bp.pdf(path=os.path.join(out, "book.pdf"), width="297mm", height="210mm", print_background=True)
            print("wrote", os.path.join(out, "book.pdf"))
            if args.pages:
                os.makedirs(os.path.join(out, "pages"), exist_ok=True)
                secs = bp.locator("section.pg")
                for i in range(secs.count()):
                    secs.nth(i).screenshot(path=os.path.join(out, "pages", f"page-{i + 1:02d}.png"))
                print("wrote", secs.count(), "page previews")
        b.close()
    fails = sum(1 for i in report if i["level"] == "FAIL")
    warns = sum(1 for i in report if i["level"] == "WARN")
    print(f"checks: {len(report) - fails - warns} pass, {warns} warn, {fails} fail (see the last book page)")


if __name__ == "__main__":
    main()
