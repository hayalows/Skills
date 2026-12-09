"""Production tools for Creative Studio 4: outlines, glyph coverage, book build. Skips cleanly when optional deps are absent."""
import json, shutil, sys, tempfile, unittest
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "scripts"))


def have(mod):
    try:
        __import__(mod); return True
    except Exception:
        return False


def system_font():
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf", "/System/Library/Fonts/Supplemental/Georgia.ttf"]:
        if Path(p).exists():
            return p
    return None


class Coverage(unittest.TestCase):
    def test_needs_report_missing_glyphs(self):
        from fonts import coverage, NEEDS
        cmap = {ord(c): "x" for c in "abcɔɛ₵"}
        r = coverage(cmap, ["twi", "cedi", "naira"])
        self.assertEqual(r["twi"]["missing"], "ƆƐ")
        self.assertTrue(r["cedi"]["ok"]); self.assertFalse(r["naira"]["ok"])
        self.assertIn("ẹ", NEEDS["yoruba"])


@unittest.skipUnless(have("uharfbuzz") and have("fontTools") and system_font(), "needs uharfbuzz, fontTools and a system font")
class Outline(unittest.TestCase):
    def test_outline_writes_one_path_per_glyph(self):
        from outline import outline, to_svg
        o = outline(system_font(), "gyaade", {}, [0, -10], 200)
        self.assertEqual(len(o["glyphs"]), 6)
        self.assertGreater(o["glyphs"][2]["x"], o["glyphs"][1]["x"])
        svg = to_svg(o)
        self.assertEqual(svg.count("<path"), 6)
        self.assertIn('id="g-3-a"', svg)


@unittest.skipUnless(have("playwright") and (have("pymupdf") or have("fitz")) and have("PIL"), "needs playwright, pymupdf and pillow")
class Book(unittest.TestCase):
    def test_book_builds_pdf_pages_and_report(self):
        from book import build
        d = Path(tempfile.mkdtemp())
        try:
            (d / "b.html").write_text('<!doctype html><html><head><meta charset="utf-8"><style>@page{size:100mm 80mm;margin:0}*{margin:0}.page{width:100mm;height:80mm;page-break-after:always;font-family:serif}</style></head><body><section class="page"><h1>One</h1></section><section class="page"><h1>Two</h1></section></body></html>')
            (d / "e.json").write_text(json.dumps({"text": ["One", "Two"], "pages": 2}))
            try:
                r = build(str(d / "b.html"), str(d / "out"), 1.0, str(d / "e.json"))
            except SystemExit as e:
                self.skipTest(f"browser unavailable: {e}")
            self.assertEqual(r["pages_in_pdf"], 2)
            self.assertTrue((d / "out" / "contact.jpg").exists())
            self.assertTrue((d / "out" / "pages" / "page-02.png").exists())
            self.assertFalse([p for p in r["problems"] if "Expected" in p])
        finally:
            shutil.rmtree(d)


if __name__ == "__main__":
    unittest.main(verbosity=2)
