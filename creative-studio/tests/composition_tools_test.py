import csv, subprocess, sys, tempfile, unittest
from pathlib import Path
from xml.etree import ElementTree as ET
ROOT=Path(__file__).resolve().parents[2]
class AtlasTest(unittest.TestCase):
    def test_all_plates_render(self):
        folder=ROOT/"form-and-signal"
        with (folder/"assets/layout-atlas.tsv").open(encoding="utf-8") as f:
            rows=list(csv.DictReader(f,delimiter="\t"))
        self.assertEqual(len(rows),100)
        self.assertEqual(len({r["family"] for r in rows}),10)
        with tempfile.TemporaryDirectory() as d:
            subprocess.run([sys.executable,str(folder/"scripts/render_atlas.py"),"--out",d],check=True)
            sheets=list(Path(d).glob("*.svg"))
            self.assertEqual(len(sheets),10)
            for p in sheets: self.assertTrue(ET.parse(p).getroot().tag.endswith("svg"))
if __name__=="__main__": unittest.main()
