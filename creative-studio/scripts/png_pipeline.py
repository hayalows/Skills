"""PNG-first production bridge. Requires Pillow, CairoSVG, numpy, OpenCV, ffmpeg.
Manual surface coordinates; generation is performed by the host, not this tool.
"""
import argparse, hashlib, io, json, subprocess, shutil
from pathlib import Path
import cairosvg, cv2, numpy as np
from PIL import Image

def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def write(p,x): Path(p).write_text(json.dumps(x,indent=2)+"\n")
def load(p): return json.loads(Path(p).read_text())
def path(root,rel):
    root=Path(root).resolve(); p=(root/rel).resolve()
    if root not in p.parents: raise ValueError('path outside workspace')
    return p

def freeze(svg, vault):
    vault=Path(vault); vault.mkdir(parents=True,exist_ok=False)
    shutil.copyfile(svg,vault/'master.svg')
    # Only trusted, authored SVG inputs, not arbitrary downloaded SVG.
    image=Image.open(io.BytesIO(cairosvg.svg2png(url=str(vault/'master.svg'),output_width=2400))).convert('RGBA')
    box=image.getchannel('A').getbbox()
    if not box: raise ValueError('empty master')
    image=image.crop(box)
    files=['master.svg']
    for width in (2400,1200,600):
        im=image.resize((width,round(image.height*width/image.width)),Image.Resampling.LANCZOS)
        for name,bg in [('transparent',None),('paper','#F2ECDD'),('white','#FFFFFF')]:
            out=im if bg is None else Image.alpha_composite(Image.new('RGBA',im.size,bg),im).convert('RGB')
            rel=f'{name}-{width}.png';out.save(vault/rel);files.append(rel)
    write(vault/'lock.json',{'status':'frozen','master':'master.svg','primary':'transparent-2400.png','files':{f:sha(vault/f) for f in files}})
    return verify(vault)

def verify(vault):
    vault=Path(vault); m=load(vault/'lock.json')
    if m.get('status')!='frozen' or set(m['files'])!={'master.svg'}|{f'{k}-{w}.png' for k in ('transparent','paper','white') for w in (2400,1200,600)} or m['primary']!='transparent-2400.png': raise ValueError('invalid lock')
    for f,h in m['files'].items():
        if sha(path(vault,f))!=h: raise ValueError('asset changed: '+f)
    return m

def place(vault, scene, spec, out):
    m=verify(vault); out=Path(out); out.mkdir(parents=True,exist_ok=False)
    spec=load(spec) if not isinstance(spec,dict) else spec
    if spec.get('surface')!='planar' or spec.get('inspected') is not True: raise ValueError('inspect clean planar surface first')
    im=Image.open(scene).convert('RGB'); W,H=im.size
    if W*H>12000000: raise ValueError('scene too large')
    q=np.float32(spec['quad']); e=np.roll(q,-1,axis=0)-q
    if q.shape!=(4,2) or not np.isfinite(q).all() or (q<0).any() or (q[:,0]>=W).any() or (q[:,1]>=H).any() or np.any(e[:,0]*np.roll(e,-1,axis=0)[:,1]-e[:,1]*np.roll(e,-1,axis=0)[:,0]<=1): raise ValueError('invalid quad')
    # Quad is the intended artwork box, not the whole surface. Caller checks physical aspect and clearance.
    a=np.asarray(Image.open(Path(vault)/m['primary']).convert('RGBA'),dtype=np.float32)/255
    ah,aw=a.shape[:2];a[:,:,:3]*=a[:,:,3:4]
    P=cv2.getPerspectiveTransform(np.float32([[0,0],[aw-1,0],[aw-1,ah-1],[0,ah-1]]),q)
    if not np.isfinite(P).all() or abs(np.linalg.det(P))<1e-12: raise ValueError('bad mapping')
    layer=cv2.warpPerspective(a,P,(W,H)); al=np.clip(layer[:,:,3:4],0,1)
    if (al[:,:,0]>.8).sum()<100: raise ValueError('artwork too small')
    B=np.asarray(im,dtype=np.float32)/255;rgb=np.divide(layer[:,:,:3],al,out=np.zeros_like(layer[:,:,:3]),where=al>1e-7)
    strength=float(spec.get('shade',.25))
    if not 0<=strength<=.6: raise ValueError('shade outside bounds')
    lum=B@np.float32([.2126,.7152,.0722]); med=max(float(np.median(lum[al[:,:,0]>.8])),.06)
    rgb=np.clip(rgb*(1+strength*(np.clip(lum/med,.65,1.35)[:,:,None]-1)),0,1)
    result=np.rint(np.clip(B*(1-al)+rgb*al,0,1)*255).astype('uint8')
    result[al[:,:,0]==0]=np.asarray(im)[al[:,:,0]==0]
    Image.fromarray(result).save(out/'mockup.png'); Image.fromarray(np.rint(al[:,:,0]*255).astype('uint8')).save(out/'mask.png')
    Image.fromarray(np.rint(np.concatenate([rgb,al],axis=2)*255).astype('uint8')).save(out/'layer.png')
    receipt={'status':'technical-pass-review-pending','lockSha256':sha(Path(vault)/'lock.json'),'referenceSha256':m['files'][m['primary']],'sceneSha256':sha(scene),'spec':spec,'outputs':{f:sha(out/f) for f in ('mockup.png','mask.png','layer.png')}}
    write(out/'receipt.json',receipt);return receipt

def check_placement(vault,scene,out):
    m=verify(vault);out=Path(out);r=load(out/'receipt.json')
    if r['lockSha256']!=sha(Path(vault)/'lock.json') or r['referenceSha256']!=m['files'][m['primary']] or r['sceneSha256']!=sha(scene): raise ValueError('source changed')
    for f,h in r['outputs'].items():
        if sha(path(out,f))!=h: raise ValueError('output changed')
    return r

def motion(vault,scene,app,out):
    r=check_placement(vault,scene,app);out=Path(out);out.parent.mkdir(parents=True,exist_ok=True)
    # Camera move on the complete, already composited plate. No generative redraw.
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(Path(app)/'mockup.png'),'-vf',"scale=1920:-1,zoompan=z='1+0.0006*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=120:s=1280x720:fps=24",'-frames:v','120','-c:v','libx264','-pix_fmt','yuv420p',str(out)],check=True)
    write(out.with_suffix('.json'),{'sourceSha256':r['outputs']['mockup.png'],'videoSha256':sha(out),'frames':120,'method':'deterministic camera move; not generated video'})

def main():
    p=argparse.ArgumentParser();s=p.add_subparsers(dest='cmd',required=True)
    for name,args in [('freeze',['svg','vault']),('verify',['vault']),('place',['vault','scene','spec','out']),('check',['vault','scene','out']),('motion',['vault','scene','app','out'])]:
        a=s.add_parser(name)
        for k in args:a.add_argument(k)
    q=vars(p.parse_args());cmd=q.pop('cmd');print(json.dumps({'freeze':freeze,'verify':verify,'place':place,'check':check_placement,'motion':motion}[cmd](**q),indent=2))
if __name__=='__main__':main()
