"""Assemble verified applications and motion into one proof publication.
A technical receipt is not a visual approval. This outputs a review draft.
"""
import sys
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from PIL import Image
from png_pipeline import check_placement,verify,motion,sha,write,load,path

def finish(root,plan):
    root=Path(root).resolve();p=load(plan);v=path(root,p['vault']);m=verify(v)
    apps=[]
    for a in p['applications']:
        scene=path(root,a['scene']);out=path(root,a['output']);r=check_placement(v,scene,out)
        apps.append((scene,out,r))
    if not apps: raise ValueError('no applications')
    out=path(root,p['delivery']);out.mkdir(exist_ok=False,parents=True)
    motion(v,apps[0][0],apps[0][1],out/'motion.mp4')
    W,H=960,540;c=canvas.Canvas(str(out/'review.pdf'),pagesize=(W,H))
    def bg():
        c.setFillColor('#F2ECDD');c.rect(0,0,W,H,fill=1,stroke=0);c.setFillColor('#172E30')
    def txt(x,y,s,size=14):c.setFont('Helvetica',size);c.drawString(x,y,s)
    def img(file,x,y,w,h):
        with Image.open(file) as im: iw,ih=im.size
        ratio=min(w/iw,h/ih);c.drawImage(ImageReader(str(file)),x+(w-iw*ratio)/2,y+(h-ih*ratio)/2,iw*ratio,ih*ratio,mask='auto')
    bg();txt(44,490,'CREATIVE STUDIO / PNG-FIRST PROOF',12);img(v/m['primary'],44,238,850,180);txt(44,166,p['name']+'  /  '+p['description'],22);txt(44,52,'Fictional concept. Technical review draft; no photographic generation claim.');c.showPage()
    bg();txt(44,490,'01 / Frozen asset',23);img(v/'transparent-2400.png',45,235,870,155);txt(44,176,'2400 / 1200 / 600 px. Transparent, paper and white backgrounds.');txt(44,145,'Source and derivatives are locked before application production.');txt(44,55,'Master SHA-256: '+m['files']['master.svg'][:32]+'...',11);c.showPage()
    for i,(scene,app,r) in enumerate(apps,2):
        bg();txt(44,490,f'{i:02d} / Application proof',23);img(app/'mockup.png',44,72,872,388);txt(44,40,'Mapped locked PNG; synthetic or reference scene as recorded. Visual approval pending.',11);c.showPage()
    bg();txt(44,490,'Production receipt',23);txt(44,429,'Original master verified before every placement.');txt(44,397,'Each scene, layer, mask and finished plate is hash-linked.');txt(44,365,'Motion: five-second camera movement from the composited plate.');txt(44,333,'No generative redraw of the mark during composition or motion.');txt(44,268,'Review status: technical proof only.');txt(44,238,p['limitation'],13);c.showPage();c.save()
    write(out/'delivery.json',{'status':'review-draft','lockSha256':sha(v/'lock.json'),'applications':[r['outputs']['mockup.png'] for _,_,r in apps],'files':{f:sha(out/f) for f in ('review.pdf','motion.mp4','motion.json')}})
if __name__=='__main__':finish(sys.argv[1],sys.argv[2])
