import json, tempfile, unittest, subprocess, sys, shutil
from pathlib import Path
import fitz
from fontTools.ttLib import TTFont
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
def run(script,*args):
    return subprocess.run([sys.executable,str(ROOT/"scripts"/script),*map(str,args)],capture_output=True,text=True,timeout=120)
class ProductionTest(unittest.TestCase):
    def test_typeface_subset(self):
        with tempfile.TemporaryDirectory() as d:
            d=Path(d); font=d/"proof.ttf"
            r=run("type_lab.py","build",ROOT/"examples/lettering.json",font);self.assertEqual(r.returncode,0,r.stderr)
            with TTFont(font) as f:
                self.assertTrue(all(ord(c) in f.getBestCmap() for c in "AVOƆƐGH₵ "))
                self.assertIn("GPOS",f)
            self.assertEqual(run("type_lab.py","specimen",font,"AVO ƆƐ GH₵",d/"proof.png").returncode,0)
            self.assertGreater((d/"proof.png").stat().st_size,1000)
            self.assertNotEqual(run("type_lab.py","specimen",font,"MISSING",d/"bad.png").returncode,0)
            data=json.loads((ROOT/"examples/lettering.json").read_text());data["glyphs"][0]["advance"]=-1
            bad=d/"bad.json";bad.write_text(json.dumps(data))
            self.assertNotEqual(run("type_lab.py","build",bad,d/"bad.ttf").returncode,0)
    def test_motion_output_and_validation(self):
        with tempfile.TemporaryDirectory() as d:
            d=Path(d);svg=d/"scene.svg"
            svg.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#E6DEC9"/><rect id="mark" x="120" y="90" width="80" height="60" fill="#172524"/></svg>')
            spec={"duration":1,"fps":12,"width":320,"height":240,"tracks":[{"id":"mark","keys":[{"at":0,"x":-100,"opacity":0},{"at":0.5,"x":0,"opacity":1},{"at":1,"x":0,"opacity":1}]}]}
            p=d/"motion.json";p.write_text(json.dumps(spec));out=d/"out"
            r=run("motion_lab.py",svg,p,out);self.assertEqual(r.returncode,0,r.stderr)
            self.assertGreater((out/"motion.mp4").stat().st_size,1000)
            info=json.loads((out/"receipt.json").read_text());self.assertEqual(info["frames"],12)
            self.assertTrue(info["distinctEndpoints"]);self.assertTrue((out/"static.png").is_file())
            spec["tracks"][0]["id"]="absent";p.write_text(json.dumps(spec));self.assertNotEqual(run("motion_lab.py",svg,p,d/"bad").returncode,0)
    def test_pdf_proof_text_and_render(self):
        with tempfile.TemporaryDirectory() as d:
            d=Path(d);f=d/"book.pdf"
            doc=fitz.open();page=doc.new_page();page.insert_text((30,50),"A real headline");doc.save(f);doc.close()
            spec=d/"expected.json";spec.write_text(json.dumps({"pages":[["A real headline"]]}))
            r=run("pdf_proof.py",f,spec,d/"proof");self.assertEqual(r.returncode,0,r.stderr)
            self.assertTrue((d/"proof/page-01.png").is_file())
            self.assertEqual(json.loads((d/"proof/report.json").read_text())["visualReview"],"pending")
            spec.write_text(json.dumps({"pages":[["Missing required copy"]]}))
            self.assertNotEqual(run("pdf_proof.py",f,spec,d/"bad").returncode,0)
if __name__=="__main__":unittest.main()
