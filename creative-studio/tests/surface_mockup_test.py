import tempfile,unittest,sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from visual_delivery import lock,sha
from surface_mockup import reference,compose,verify,CHECKS

class SurfaceTest(unittest.TestCase):
    def setUp(self):
        self.t=tempfile.TemporaryDirectory();self.p=Path(self.t.name);p=self.p
        self.raw=b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"><path fill="#173eaa" d="M0 0H80V80H0Z M110 10H240V30H110Z M110 50H220V70H110Z"/></svg>'
        (p/"mark.svg").write_bytes(self.raw)
        lock(p,{"assets":[{"id":"master","file":"mark.svg","source":{"origin":"synthetic test","revision":"1"}}]},p/"vault")
        yy,xx=np.indices((360,480));v=(8*np.sin(xx/8)+6*np.sin(yy/12)).astype(int)
        bg=np.clip(np.array([205,164,113])[None,None,:]+v[:,:,None],0,255).astype(np.uint8)
        Image.fromarray(bg).save(p/"scene.png")
        self.spec={"scene":"scene.png","surface":"planar","quad":[[65,50],[420,78],[395,310],[80,290]],"surfaceAspect":1.4,"zone":[.15,.25,.7,.5],"material":"kraft","surfaceInspected":True,"clearSurfaceConfirmed":True,"surfaceObservation":"Synthetic planar fixture with a textured matte face."}
    def tearDown(self):self.t.cleanup()
    def run_comp(self,spec=None,name="out"):
        return compose(self.p/"vault","master",self.p,spec or self.spec,self.p/name)
    def test_reference_and_perspective(self):
        p=self.p;r=reference(p/"vault","master",p/"ref")
        self.assertEqual(r["masterSha256"],sha(self.raw))
        self.assertEqual((p/"vault/master.svg").read_bytes(),self.raw)
        r=self.run_comp();self.assertEqual(r["masterSha256"],sha(self.raw))
        self.assertGreater(r["visiblePixels"],1000)
        self.assertNotEqual(r["artworkQuad"][0][1],r["artworkQuad"][1][1])
        m=np.asarray(Image.open(p/"out/placement-mask.png"))
        a=np.asarray(Image.open(p/"out/mockup.png"));b=np.asarray(Image.open(p/"scene.png"))
        self.assertLessEqual(np.abs(a.astype(int)-b.astype(int))[m==0].max(),1)
        self.assertEqual((p/"vault/master.svg").read_bytes(),self.raw)
    def test_unsafe_surface_rejected(self):
        for change in [{"surface":"fabric"},{"surfaceInspected":False},{"clearSurfaceConfirmed":False},{"zone":[0,0,.9,.9]},{"quad":[[65,50],[395,310],[420,78],[80,290]]},{"surfaceAspect":0}]:
            with self.assertRaises(ValueError):self.run_comp({**self.spec,**change})
        Image.new("L",(480,360),255).save(self.p/"forbidden.png")
        with self.assertRaises(ValueError):self.run_comp({**self.spec,"forbiddenMask":"forbidden.png"})
    def test_material_and_review(self):
        p=self.p;r=self.run_comp();plain=self.run_comp({**self.spec,"material":"matte","materialStrength":0},"plain")
        self.assertNotEqual(r["outputSha256"],plain["outputSha256"])
        review={"reviewer":"self","outputSha256":r["outputSha256"],"checks":{}}
        with self.assertRaises(ValueError):verify(p/"vault",p,p/"out",review)
        review["checks"]={k:{"status":"pass","observation":"Synthetic fixture for review schema test, not visual approval."} for k in CHECKS}
        self.assertEqual(verify(p/"vault",p,p/"out",review)["status"],"application-review-recorded")
        (p/"out/mockup.png").write_bytes(b"tampered")
        with self.assertRaises(ValueError):verify(p/"vault",p,p/"out",review)
    def test_master_change_rejected(self):
        (self.p/"vault/master.svg").write_bytes(b"changed")
        with self.assertRaises(ValueError):self.run_comp()

if __name__=="__main__":unittest.main(verbosity=2)
