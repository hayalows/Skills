import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from compose import NS, export_png, render  # noqa: E402
from measure import audit, contrast, iou  # noqa: E402


class ComposerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.svg = self.root / "art.svg"
        self.svg.write_text(
            f'<svg xmlns="{NS}" viewBox="0 0 8 8"><defs><linearGradient id="tone">'
            '<stop offset="0" stop-color="#111111"/></linearGradient></defs>'
            '<rect id="ink" width="8" height="8" fill="url(#tone)"/></svg>'
        )
        self.spec = {
            "title": "Fixture", "alt": "Small geometric proof.", "size": [300, 300],
            "background": "#FFFFFF",
            "assets": {"art": {"file":"art.svg","rights":"original","source":"test fixture","restriction":"test"}},
            "layers": [
                {"kind":"asset","id":"art-one","asset":"art","x":200,"y":10,"width":60,"height":40,"fit":"xMidYMid slice"},
                {"kind":"asset","id":"art-two","asset":"art","x":175,"y":85,"width":80,"height":50},
                {"kind":"text","id":"heading","x":25,"y":60,"size":28,"leading":34,
                 "fill":"#222222","family":"Liberation Sans, sans-serif","lines":["Design & proof","Editable text"],
                 "min_margin":20}
            ],
        }

    def test_editable_text_and_local_refs(self):
        svg = render(self.spec,self.root)
        parsed = ET.fromstring(svg)
        self.assertEqual([el.text for el in parsed.findall(f".//{{{NS}}}tspan")],
                         ["Design & proof","Editable text"])
        self.assertIn("url(#art-one--art--tone)",svg)
        self.assertIn("url(#art-two--art--tone)",svg)
        self.assertIn("url(#art-one--frame)",svg)
        ids = [el.get("id") for el in parsed.iter() if el.get("id")]
        self.assertEqual(len(ids),len(set(ids)))

    def test_uncleared_asset(self):
        self.spec["assets"]["art"]["rights"] = "reference-only"
        with self.assertRaisesRegex(ValueError,"clearance"):
            render(self.spec,self.root)

    def test_licensed_asset_requires_permission_reference(self):
        self.spec["assets"]["art"]["rights"] = "licensed-for-output"
        with self.assertRaisesRegex(ValueError,"clearance"):
            render(self.spec,self.root)

    def test_outside_artwork_path(self):
        with tempfile.TemporaryDirectory() as other_dir:
            outside = Path(other_dir) / "outside.svg"
            outside.write_text(self.svg.read_text())
            self.spec["assets"]["art"]["file"] = str(outside)
            with self.assertRaisesRegex(ValueError,"within"):
                render(self.spec,self.root)

    def test_vector_script_rejected(self):
        self.svg.write_text(f'<svg xmlns="{NS}" viewBox="0 0 8 8"><script/></svg>')
        with self.assertRaisesRegex(ValueError,"Unsupported"):
            render(self.spec,self.root)

    def test_unresolved_vector_reference(self):
        self.svg.write_text(f'<svg xmlns="{NS}" viewBox="0 0 8 8"><rect fill="url(#unknown)"/></svg>')
        with self.assertRaisesRegex(ValueError,"Unresolved"):
            render(self.spec,self.root)

    def test_duplicate_layer_rejected(self):
        self.spec["layers"][1]["id"] = "art-one"
        with self.assertRaisesRegex(ValueError,"repeated"):
            render(self.spec,self.root)

    @unittest.skipUnless(shutil.which("inkscape"), "Inkscape is required for rendered proofs.")
    def test_proof_and_text_geometry(self):
        svg = self.root/"proof.svg"
        svg.write_text(render(self.spec,self.root))
        png = svg.with_suffix(".png")
        export_png(svg,png)
        self.assertTrue(png.read_bytes().startswith(b"\x89PNG"))
        result = audit(svg,self.spec)
        self.assertTrue(result["text"][0]["required_margin_met"])
        self.assertTrue(result["text"][0]["declared_backing_target_met"])

    def test_measurement_math(self):
        self.assertAlmostEqual(contrast("#FFFFFF","#000000"),21.0)
        self.assertAlmostEqual(iou((0,0,10,10),(5,0,10,10)),1/3)


if __name__ == "__main__":
    unittest.main()
