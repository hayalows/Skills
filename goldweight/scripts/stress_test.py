#!/usr/bin/env python3
"""Goldweight stress test: does the mark survive real life in Ghana?

A logo is judged on a laptop. It lives on a photocopied flyer, a sun-faded
flex banner, a WhatsApp profile circle sent over a slow network, a 16 px
browser tab, a one-colour screen print and a hand-painted shop sign. This
script simulates those conditions and puts them on one contact sheet.

Usage:
  python3 scripts/stress_test.py logo.svg --out stress/            # SVG needs Chrome or Playwright
  python3 scripts/stress_test.py logo.png --ink "#141414" --paper "#FAF4E7" --out stress/

Outputs: stress/sheet.png (contact sheet), one PNG per condition, stress/report.json.

The report's "detail kept" figure is the correlation between the original
(greyscale) and each degraded version scaled back to the same size. It is a
rough signal for comparing marks, not a perceptual model: look at the sheet.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile

try:
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageEnhance
except ImportError:  # pragma: no cover
    sys.exit("stress_test needs: pip install pillow numpy")

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "..", "assets", "fonts", "Inter-Variable.ttf")


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def find_chrome():
    for exe in ("google-chrome", "chromium", "chromium-browser", "google-chrome-stable"):
        p = shutil.which(exe)
        if p:
            return p
    return None


def render_svg(svg_path, px=1200):
    """Render an SVG to an RGBA PNG at roughly px wide, using Playwright or headless Chrome."""
    svg_abs = os.path.abspath(svg_path)
    html = (f'<html><body style="margin:0;background:transparent">'
            f'<img id="i" src="file://{svg_abs}" style="width:{px}px;height:auto;display:block"></body></html>')
    tmpd = tempfile.mkdtemp()
    hp = os.path.join(tmpd, "r.html")
    out = os.path.join(tmpd, "r.png")
    with open(hp, "w") as f:
        f.write(html)
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            try:
                b = p.chromium.launch()
            except Exception:
                exe = find_chrome()
                if not exe:
                    raise
                b = p.chromium.launch(executable_path=exe, args=["--no-sandbox", "--allow-file-access-from-files"])
            pg = b.new_page(viewport={"width": px + 20, "height": px + 20})
            pg.goto("file://" + hp)
            pg.wait_for_timeout(300)
            pg.locator("#i").screenshot(path=out, omit_background=True)
            b.close()
    except Exception as e:
        exe = find_chrome()
        if not exe:
            sys.exit(f"cannot render SVG ({e}); install Playwright or Chrome, or pass a PNG")
        subprocess.run([exe, "--headless", "--no-sandbox", "--disable-gpu", "--allow-file-access-from-files",
                        "--default-background-color=00000000", f"--window-size={px},{px}",
                        f"--screenshot={out}", "file://" + hp], check=True, capture_output=True)
    img = Image.open(out).convert("RGBA")
    bbox = img.getbbox()
    return img.crop(bbox) if bbox else img


def load_mark(path):
    if path.lower().endswith(".svg"):
        return render_svg(path)
    img = Image.open(path).convert("RGBA")
    bbox = img.getbbox()
    return img.crop(bbox) if bbox else img


def on_ground(mark, ground, box, pad=0.12):
    W, H = box
    canvas = Image.new("RGB", box, ground)
    inner = (int(W * (1 - 2 * pad)), int(H * (1 - 2 * pad)))
    m = mark.copy()
    m.thumbnail(inner, Image.LANCZOS)
    canvas.paste(m, ((W - m.width) // 2, (H - m.height) // 2), m)
    return canvas


def recolour(mark, rgb):
    alpha = mark.split()[-1]
    solid = Image.new("RGBA", mark.size, rgb + (255,))
    solid.putalpha(alpha)
    return solid


def detail_kept(original, degraded):
    a = np.asarray(ImageOps.grayscale(original).resize((256, 256), Image.LANCZOS), dtype=float)
    b = np.asarray(ImageOps.grayscale(degraded).resize((256, 256), Image.LANCZOS), dtype=float)
    a -= a.mean()
    b -= b.mean()
    den = np.sqrt((a * a).sum() * (b * b).sum())
    return float((a * b).sum() / den) if den else 0.0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("logo", help="SVG or PNG of the mark (transparent background works best)")
    ap.add_argument("--ink", default="#141414")
    ap.add_argument("--paper", default="#FFFFFF")
    ap.add_argument("--accent", default=None, help="brand accent, used for the on-accent tile")
    ap.add_argument("--out", default="stress")
    ap.add_argument("--seed", type=int, default=7)
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)
    rng = np.random.default_rng(args.seed)
    mark = load_mark(args.logo)
    ink, paper = hex_rgb(args.ink), hex_rgb(args.paper)
    base = on_ground(mark, paper, (480, 480))
    results = {}

    def save(name, img, label, ref=None):
        p = os.path.join(args.out, f"{name}.png")
        img.save(p)
        # compare with a clean version framed the same way; sign ignored so reversed marks count
        kept = abs(detail_kept(ref if ref is not None else base, img))
        results[name] = {"label": label, "file": p, "detail_kept": round(kept, 3)}
        return img

    tiles = [("original", base, "Original on paper")]

    # 1. Browser tab: 16 and 32 px, shown enlarged so you can judge them
    for s in (16, 32):
        small = on_ground(mark, paper, (s, s), pad=0.06)
        big = small.resize((480, 480), Image.NEAREST)
        ref = on_ground(mark, paper, (480, 480), pad=0.06)
        tiles.append((f"favicon_{s}", save(f"favicon_{s}", big, f"{s} px tab icon (enlarged)", ref), f"{s} px tab icon"))

    # 2. Photocopy: grey, harsh contrast, toner noise, slight blur, threshold
    g = ImageOps.grayscale(base)
    g = ImageEnhance.Contrast(g).enhance(1.8).filter(ImageFilter.GaussianBlur(1.2))
    arr = np.asarray(g, dtype=float) + rng.normal(0, 22, (480, 480))
    pc = Image.fromarray(np.where(arr > 150, 255, 25).astype("uint8")).convert("RGB")
    pc = pc.filter(ImageFilter.MedianFilter(3))
    tiles.append(("photocopy", save("photocopy", pc, "Photocopied flyer"), "Photocopied flyer"))

    # 3. Sun-faded flex banner: desaturate, lift blacks, warm cast
    fade = ImageEnhance.Color(base).enhance(0.45)
    fade = Image.blend(fade, Image.new("RGB", fade.size, (246, 236, 214)), 0.38)
    tiles.append(("sun_faded", save("sun_faded", fade, "Sun-faded banner"), "Sun-faded banner"))

    # 4. WhatsApp profile: circle crop, 640 px, heavy JPEG, viewed at 96 px
    wa = on_ground(mark, paper, (640, 640), pad=0.2)
    wa_ref = wa.resize((480, 480), Image.LANCZOS)
    buf = os.path.join(args.out, "_wa.jpg")
    wa.resize((96, 96), Image.LANCZOS).save(buf, quality=35)
    wa = Image.open(buf).convert("RGB").resize((480, 480), Image.LANCZOS)
    os.remove(buf)
    mask = Image.new("L", (480, 480), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, 479, 479), fill=255)
    circ = Image.new("RGB", (480, 480), (230, 230, 230))
    circ.paste(wa, (0, 0), mask)
    circ_ref = Image.new("RGB", (480, 480), (230, 230, 230))
    circ_ref.paste(wa_ref, (0, 0), mask)
    tiles.append(("whatsapp", save("whatsapp", circ, "WhatsApp circle, 96 px, heavy JPEG", circ_ref), "WhatsApp profile"))

    # 5. One colour (screen print, stamp, embroidery)
    one = on_ground(recolour(mark, ink), (255, 255, 255), (480, 480))
    tiles.append(("one_colour", save("one_colour", one, "One colour"), "One-colour print"))

    # 6. Reversed out of ink
    rev = on_ground(recolour(mark, paper), ink, (480, 480))
    tiles.append(("reversed", save("reversed", rev, "Reversed on ink"), "Reversed on ink"))

    # 7. On the accent, if given
    if args.accent:
        acc = on_ground(recolour(mark, ink), hex_rgb(args.accent), (480, 480))
        tiles.append(("on_accent", save("on_accent", acc, "Ink on accent"), "Ink on accent"))

    # 8. Hand-painted sign: wobble edges, brush texture on a wall colour
    hp = recolour(mark, ink)
    a = np.asarray(hp.split()[-1], dtype=float)
    a = np.asarray(Image.fromarray(a.astype("uint8")).filter(ImageFilter.GaussianBlur(2.2)), dtype=float)
    a = np.where(a + rng.normal(0, 30, a.shape) > 120, 255, 0).astype("uint8")
    hp.putalpha(Image.fromarray(a).filter(ImageFilter.MedianFilter(5)))
    wall = Image.fromarray(np.clip(rng.normal(0, 9, (480, 480, 3)) + np.array([226, 214, 190]), 0, 255).astype("uint8"))
    m2 = hp.copy()
    m2.thumbnail((365, 365), Image.LANCZOS)
    wall.paste(m2, ((480 - m2.width) // 2, (480 - m2.height) // 2), m2)
    tiles.append(("hand_painted", save("hand_painted", wall, "Hand-painted sign"), "Hand-painted sign"))

    # Contact sheet
    cols = 4
    rows = (len(tiles) + cols - 1) // cols
    cell, lab = 300, 46
    sheet = Image.new("RGB", (cols * cell + (cols + 1) * 16, rows * (cell + lab) + (rows + 1) * 16 + 60), (255, 255, 255))
    d = ImageDraw.Draw(sheet)
    try:
        f_title = ImageFont.truetype(FONT, 26)
        f_lab = ImageFont.truetype(FONT, 17)
    except Exception:
        f_title = f_lab = ImageFont.load_default()
    d.text((16, 18), "Goldweight stress test: the mark in real conditions", fill=(20, 20, 20), font=f_title)
    for i, (key, img, label) in enumerate(tiles):
        r, c = divmod(i, cols)
        x = 16 + c * (cell + 16)
        y = 76 + r * (cell + lab + 16)
        sheet.paste(img.resize((cell, cell), Image.LANCZOS), (x, y))
        d.rectangle((x, y, x + cell - 1, y + cell - 1), outline=(210, 210, 210))
        kept = results.get(key, {}).get("detail_kept")
        txt = label + (f"  ·  detail kept {kept:.2f}" if kept is not None else "")
        d.text((x, y + cell + 10), txt, fill=(40, 40, 40), font=f_lab)
    sheet_path = os.path.join(args.out, "sheet.png")
    sheet.save(sheet_path)
    with open(os.path.join(args.out, "report.json"), "w") as f:
        json.dump({"logo": args.logo, "conditions": results,
                   "note": "detail_kept is a greyscale correlation with the original; use it to compare marks, and judge by eye."},
                  f, indent=1)
    print(f"wrote {sheet_path}")
    for k, v in results.items():
        print(f"  {v['label']:40} detail kept {v['detail_kept']:.2f}")


if __name__ == "__main__":
    main()
