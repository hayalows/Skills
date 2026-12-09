import importlib.util
import tempfile
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location(
    "check_svg", Path(__file__).resolve().parents[1] / "scripts" / "check_svg.py"
)
check_svg = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(check_svg)
GOOD = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"><title>Poster</title><desc>A visual</desc></svg>'

class PosterCheck(unittest.TestCase):
    def check(self, value):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "sample.svg"
            path.write_text(value, encoding="utf-8")
            return check_svg.check(path, (1080, 1350))

    def test_valid_source(self):
        self.assertEqual(self.check(GOOD), [])

    def test_wrong_size_and_crop(self):
        self.assertTrue(self.check(GOOD.replace('1350"', '1080"', 1)))
        self.assertTrue(self.check(GOOD.replace('1080 1350','1080 1080')))

    def test_missing_description(self):
        self.assertTrue(self.check(GOOD.replace("<desc>A visual</desc>", "")))

    def test_external_source_and_script(self):
        self.assertTrue(self.check(GOOD.replace("</svg>", '<image href="https://example.com/x.png"/></svg>')))
        self.assertTrue(self.check(GOOD.replace("</svg>", "<script>hi()</script></svg>")))

if __name__ == "__main__":
    unittest.main()
