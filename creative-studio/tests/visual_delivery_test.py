import json,tempfile,unittest,sys,hashlib
from pathlib import Path
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from visual_delivery import lock,place,book,gate,sha
class TestDelivery(unittest.TestCase):
    def test_real_asset_and_book(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);Image.new("RGBA",(20,10),(30,80,150,255)).save(p/"logo.png");Image.new("RGB",(100,100),"white").save(p/"scene.png")
            raw=(p/"logo.png").read_bytes()
            spec={"assets":[{"id":"master","file":"logo.png","role":"logo","source":{"origin":"synthetic fixture","revision":"1","gitBlob":hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()}}]}
            lock(p,spec,p/"vault");self.assertEqual((p/"vault/master.png").read_bytes(),raw)
            r=place(p/"vault","master",p,"scene.png",[10,20,20,10],p/"placed.png")
            self.assertEqual(r["masterSha256"],sha(raw));self.assertEqual(Image.open(p/"placed.png").getpixel((15,24)),(30,80,150,255))
            s={"size":[400,300],"requiredVisuals":["original","application"],"visuals":{"original":"logo.png","application":"placed.png"},"pages":[{"blocks":[{"type":"image","id":"original","rect":[20,20,150,100]},{"type":"text","text":"The original master","rect":[20,150,350,70]}]},{"blocks":[{"type":"image","id":"application","rect":[0,0,200,200]},{"type":"text","text":"Exact placement","rect":[220,20,160,60]}]}]}
            r=book(p,s,p/"book");self.assertTrue((p/"book/brand-book.pdf").is_file());self.assertEqual(len(r["pages"]),2)
            with self.assertRaises(ValueError):gate(p/"book",{"pdfSha256":r["pdfSha256"],"reviewer":"self","pages":[]})
            review={"pdfSha256":r["pdfSha256"],"reviewer":"self","pages":[{"page":n,"status":"pass","observation":"Synthetic receipt for gate regression only."} for n in [1,2]]}
            self.assertEqual(gate(p/"book",review)["status"],"book-delivery-checks-passed")
            (p/"vault/master.png").write_bytes(b"changed")
            with self.assertRaises(ValueError):place(p/"vault","master",p,"scene.png",[10,20,20,10],p/"bad.png")
            s["requiredVisuals"].append("missing")
            with self.assertRaises(ValueError):book(p,s,p/"badbook")
    def test_incorrect_source_and_unsafe_path(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);Image.new("RGB",(10,10),"white").save(p/"logo.png")
            a={"id":"logo","file":"logo.png","source":{"origin":"fixture","revision":"1","gitBlob":"0"*40}}
            with self.assertRaises(ValueError):lock(p,{"assets":[a]},p/"bad")
            a["file"]="../logo.png"
            with self.assertRaises(ValueError):lock(p,{"assets":[a]},p/"bad2")
    def test_overflow_and_omitted_asset(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);Image.new("RGB",(10,10),"white").save(p/"x.png")
            s={"requiredVisuals":["x"],"visuals":{"x":"x.png"},"pages":[{"blocks":[{"type":"text","rect":[0,0,100,100],"text":"Hello"}]}]}
            with self.assertRaises(ValueError):book(p,s,p/"noimage")
            s["pages"][0]["blocks"][0]["text"]="a very long line of text "*100
            with self.assertRaises(ValueError):book(p,s,p/"overflow")
            s["pages"][0]["blocks"][0]["text"]="Hello"
            s["pages"][0]["blocks"].append({"type":"image","id":"x","rect":[0,0,100,100]})
            with self.assertRaises(ValueError):book(p,s,p/"overlap")
if __name__=="__main__":unittest.main()
