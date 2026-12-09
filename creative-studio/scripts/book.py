#!/usr/bin/env python3
"""Build a brand book PDF from authored HTML, then prove it.

The HTML is the design: real fonts via @font-face, real vector marks, CSS grid.
Each page is an element with class "page". Set the page size with CSS @page.

  python book.py build book.html out/ [--scale 1.5] [--expect expected.json]
  python book.py shots page.html out/ --size 1080x1350   # screenshot each .page as PNG (social, posters)

Outputs for build: book.pdf, pages/page-NN.png rendered from the PDF itself (not from the
browser), contact.jpg (all pages at a glance), report.json (page count, embedded fonts,
fallback-font warnings, text per page, file hash). Requires Playwright with Chromium or Chrome,
PyMuPDF and Pillow.
"""
import argparse, hashlib, json, math, shutil, sys
from pathlib import Path

FALLBACK_FONTS = ("DejaVu", "Liberation", "FreeSans", "FreeSerif", "Bitstream", "Noto Sans CJK", "TimesNewRoman", "Arial", "Helvetica")


def _fitz():
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz
    return fitz


def launch(p):
    for kw in ({}, {"executable_path": shutil.which("google-chrome") or "/usr/bin/google-chrome"}, {"channel": "chrome"}):
        try:
            return p.chromium.launch(**kw)
        except Exception as e:
            last = e
    raise SystemExit(f"Could not start a browser: {last}")


def render_pdf(html, pdf):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = launch(p)
        page = b.new_page()
        page.goto(Path(html).resolve().as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(300)
        n = page.evaluate("document.querySelectorAll('.page').length")
        missing = page.evaluate("""() => [...new Set([...document.querySelectorAll('*')].map(e => getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g,'').trim()))].filter(f => f && !document.fonts.check('16px "' + f + '"'))""")
        page.pdf(path=str(pdf), prefer_css_page_size=True, print_background=True)
        b.close()
    return n, missing


def rasterize(pdf, outdir, scale):
    fitz = _fitz()
    doc = fitz.open(pdf)
    pages = []
    outdir.mkdir(parents=True, exist_ok=True)
    for i, pg in enumerate(doc):
        pix = pg.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        f = outdir / f"page-{i+1:02d}.png"
        pix.save(f)
        fonts = sorted({x[3] or f"(unnamed {x[1]} font)" for x in pg.get_fonts(full=True)})
        text = pg.get_text().strip()
        pages.append({"page": i + 1, "png": f.name, "width_pt": round(pg.rect.width, 1), "height_pt": round(pg.rect.height, 1), "fonts": fonts, "chars": len(text), "text_start": text[:80], "images": len(pg.get_images())})
    return pages


def contact_sheet(pngs, out, cols=None, thumb_w=420, gap=24, bg=(236, 233, 227)):
    from PIL import Image
    ims = [Image.open(p).convert("RGB") for p in pngs]
    if not ims:
        return
    cols = cols or min(6, max(3, math.ceil(math.sqrt(len(ims) * 1.4))))
    th = [int(im.height * thumb_w / im.width) for im in ims]
    rowh = max(th)
    rows = math.ceil(len(ims) / cols)
    sheet = Image.new("RGB", (cols * thumb_w + (cols + 1) * gap, rows * rowh + (rows + 1) * gap), bg)
    for i, im in enumerate(ims):
        t = im.resize((thumb_w, th[i]), Image.LANCZOS)
        r, c = divmod(i, cols)
        sheet.paste(t, (gap + c * (thumb_w + gap), gap + r * (rowh + gap) + (rowh - th[i]) // 2))
    sheet.save(out, quality=88)


def build(html, out, scale, expect=None):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    pdf = out / "book.pdf"
    n_html, missing = render_pdf(html, pdf)
    pages = rasterize(pdf, out / "pages", scale)
    contact_sheet([out / "pages" / p["png"] for p in pages], out / "contact.jpg")
    fonts = sorted({f for p in pages for f in p["fonts"]})
    fallback = [f for f in fonts if any(fb.lower() in f.lower() for fb in FALLBACK_FONTS)]
    report = {
        "pdf": str(pdf), "sha256": hashlib.sha256(pdf.read_bytes()).hexdigest(),
        "pages_in_html": n_html, "pages_in_pdf": len(pages), "fonts_embedded": fonts,
        "fallback_fonts": fallback, "fonts_not_ready_in_browser": missing,
        "empty_pages": [p["page"] for p in pages if p["chars"] == 0 and p["images"] == 0],
        "pages": pages, "status": "rendered; needs visual review of every page",
    }
    problems = []
    if n_html and n_html != len(pages):
        problems.append(f"HTML has {n_html} .page elements but the PDF has {len(pages)} pages: something overflows its page.")
    if fallback:
        problems.append(f"Fallback fonts embedded: {fallback}. A face failed to load or lacks a glyph.")
    if missing:
        problems.append(f"Fonts the browser could not confirm: {missing}.")
    if expect:
        exp = json.loads(Path(expect).read_text())
        doc = _fitz().open(pdf)
        full = "\n".join(pg.get_text() for pg in doc)
        for phrase in exp.get("text", []):
            if phrase not in full:
                problems.append(f"Expected text not found: {phrase!r}")
        if exp.get("pages") and exp["pages"] != len(pages):
            problems.append(f"Expected {exp['pages']} pages, found {len(pages)}.")
    report["problems"] = problems
    (out / "report.json").write_text(json.dumps(report, indent=2))
    print(json.dumps({k: report[k] for k in ("pages_in_pdf", "fonts_embedded", "problems")}, indent=2))
    return report


def shots(html, out, size):
    from playwright.sync_api import sync_playwright
    w, h = (int(x) for x in size.lower().split("x"))
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = launch(p)
        page = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=1)
        page.goto(Path(html).resolve().as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        els = page.query_selector_all(".page")
        for i, el in enumerate(els):
            el.screenshot(path=str(out / f"shot-{i+1:02d}.png"))
        b.close()
    print(f"{len(els)} shot(s) in {out}")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build"); b.add_argument("html"); b.add_argument("out"); b.add_argument("--scale", type=float, default=1.5); b.add_argument("--expect")
    s = sub.add_parser("shots"); s.add_argument("html"); s.add_argument("out"); s.add_argument("--size", default="1080x1350")
    a = ap.parse_args()
    if a.cmd == "build":
        r = build(a.html, a.out, a.scale, a.expect)
        sys.exit(1 if r["problems"] else 0)
    shots(a.html, a.out, a.size)


if __name__ == "__main__":
    main()
