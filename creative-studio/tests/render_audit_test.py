import tempfile,unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from render_audit import audit
class TestRender(unittest.TestCase):
    def test_pixels_and_occlusion(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);f=p/"a.svg"
            f.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#FFFFFF"/><rect id="visible" x="4" y="4" width="20" height="20" fill="#000000"/><rect id="hidden" x="40" y="10" width="30" height="30" fill="#FFFFFF"/><rect id="covered" x="100" y="10" width="20" height="20" fill="#000000"/><rect x="100" y="10" width="20" height="20" fill="#FFFFFF"/></svg>')
            r=audit(f,["visible","hidden","covered","absent"],p/"out")
            self.assertEqual(r["status"],"technical-fail")
            self.assertEqual([x["status"] for x in r["layers"]],["visible","invisible-or-occluded","invisible-or-occluded","missing"])
    def test_reject_active(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);f=p/"x.svg";f.write_text('<svg><script>x</script></svg>')
            with self.assertRaises(ValueError):audit(f,["x"],p/"out")
if __name__=="__main__":unittest.main()
