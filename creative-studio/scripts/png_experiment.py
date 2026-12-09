"""Reproducible smoke test for the PNG bridge; not a photography benchmark."""
import sys, tempfile, subprocess
from pathlib import Path
from PIL import Image
import numpy as np
from png_pipeline import freeze, verify, place, check_placement, load, write
try:
    from png_finish import finish
except ImportError:
    from finish import finish

def run(root):
    root=Path(root).resolve();root.mkdir(parents=True,exist_ok=False)
    master=root/'master.svg';master.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100" viewBox="0 0 300 100"><path fill="#172E30" d="M10 10H80V90H10Z M110 10H290V35H110Z M110 65H290V90H110Z"/></svg>')
    vault=root/'vault';freeze(master,vault);verify(vault)
    scene=root/'scene.png';Image.new('RGB',(1280,720),'#E7DBBE').save(scene)
    spec={'surface':'planar','inspected':True,'quad':[[260,200],[960,240],[950,475],[250,435]],'shade':0}
    app=root/'application';place(vault,scene,spec,app);check_placement(vault,scene,app)
    a=np.asarray(Image.open(app/'mockup.png'));b=np.asarray(Image.open(scene));m=np.asarray(Image.open(app/'mask.png'))
    assert np.array_equal(a[m==0],b[m==0]);assert np.any(a[m>200]!=b[m>200])
    plan=root/'plan.json';write(plan,{'name':'Fixture','description':'Synthetic test','vault':'vault','applications':[{'scene':'scene.png','output':'application'}],'delivery':'delivery','limitation':'Synthetic fixture; no photographic generation.'})
    finish(root,plan);assert (root/'delivery/review.pdf').stat().st_size>1000
    import json
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','json',str(root/'delivery/motion.mp4')]))
    assert int(info['streams'][0]['nb_frames'])==120
    derivative=vault/'transparent-2400.png';raw=derivative.read_bytes();derivative.write_bytes(b'changed')
    try:verify(vault)
    except ValueError:pass
    else:raise AssertionError('changed derivative accepted')
    derivative.write_bytes(raw);verify(vault)
    print('PASS: frozen derivatives, placement, outside-mask invariance, PDF, 120-frame motion, mutation rejection')
if __name__=='__main__':run(sys.argv[1])
