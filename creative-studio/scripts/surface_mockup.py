"""Deterministic planar mockup production from a protected master.
No image generation, automatic surface detection or 3D simulation."""
import argparse, io, json, math
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from visual_delivery import asset, read, raster, sha, dump

def master(vault, ident):
    a,data=asset(vault,ident)
    im=raster(data,Path(a["file"]).suffix.lower())
    bbox=im.getchannel("A").getbbox()
    if not bbox: raise ValueError("Master has no visible artwork")
    return a,im.crop(bbox)

def newdir(out):
    out=Path(out);out.mkdir(parents=True,exist_ok=False);return out

def reference(vault,ident,out):
    a,im=master(vault,ident);out=newdir(out)
    im.save(out/"master-reference.png")
    receipt={"master":ident,"masterSha256":a["sha256"],"referenceSha256":sha((out/"master-reference.png").read_bytes()),"dimensions":list(im.size),"status":"reference-exported-not-generated","policy":"Attach this exact raster derivative if provider and authorization permit. Reference conditioning is not embedding. Final artwork uses the original locked master."}
    dump(out/"reference.json",receipt);return receipt

def quad_check(quad,w,h):
    q=np.asarray(quad,dtype=np.float64)
    if q.shape!=(4,2) or not np.isfinite(q).all():raise ValueError("Need four finite corners TL, TR, BR, BL")
    if (q<0).any() or (q[:,0]>w-1).any() or (q[:,1]>h-1).any():raise ValueError("Surface outside image")
    e=np.roll(q,-1,axis=0)-q
    cross=e[:,0]*np.roll(e,-1,axis=0)[:,1]-e[:,1]*np.roll(e,-1,axis=0)[:,0]
    if np.any(cross<=1) or min(np.linalg.norm(e,axis=1))<24:raise ValueError("Surface must be convex, clockwise and at least 24 pixels per side")
    if q[0,0]>=q[1,0] or q[3,0]>=q[2,0] or q[0,1]>=q[3,1] or q[1,1]>=q[2,1]:raise ValueError("Use upright TL, TR, BR, BL corners")
    return q.astype(np.float32)

def bounded(v,lo,hi,label):
    if not isinstance(v,(float,int)) or isinstance(v,bool) or not math.isfinite(v) or not lo<=v<=hi:raise ValueError("Invalid "+label)
    return float(v)

def fit_rect(spec,aspect,mark):
    r=spec.get("zone",[.15,.15,.7,.7])
    if not isinstance(r,list) or len(r)!=4:raise ValueError("zone = [x,y,w,h] in normalized surface coordinates")
    x,y,w,h=[bounded(v,0,1,"zone") for v in r]
    if min(x,y)<.05 or min(w,h)<=.02 or x+w>.95+1e-8 or y+h>.95+1e-8:raise ValueError("Zone crosses minimum 5% surface clear space")
    ratio=mark.width/mark.height
    bw=min(w,h*ratio/aspect);bh=bw*aspect/ratio
    return [x+(w-bw)/2,y+(h-bh)/2,bw,bh]

def compose(vault,ident,root,spec,out):
    a,mark=master(vault,ident)
    src=spec["scene"];raw=read(root,src);bg=raster(raw,Path(src).suffix.lower())
    W,H=bg.size
    if W*H>12_000_000:raise ValueError("Use working scene of at most 12 megapixels")
    surface=spec["surface"]
    if surface not in ["flat","planar"]:raise ValueError("Complex surface: use dedicated professional UV/displacement workflow or generate a clean scene")
    if spec.get("surfaceInspected") is not True or spec.get("clearSurfaceConfirmed") is not True:raise ValueError("Inspect actual clean surface and confirm no hazards before placing")
    if not isinstance(spec.get("surfaceObservation"),str) or len(spec["surfaceObservation"].strip())<20:raise ValueError("Record observed edges, folds and lighting")
    material=spec.get("material","matte")
    if material not in ["matte","kraft","paint"]:raise ValueError("Unsupported material")
    q=quad_check(spec["quad"],W,H)
    if surface=="flat" and (abs(q[0,1]-q[1,1])>1 or abs(q[2,1]-q[3,1])>1 or abs(q[0,0]-q[3,0])>1 or abs(q[1,0]-q[2,0])>1):raise ValueError("Flat surface needs axis-aligned corners; use planar")
    aspect=bounded(spec["surfaceAspect"],.1,10,"physical surface aspect")
    x,y,w,h=fit_rect(spec,aspect,mark)
    M=cv2.getPerspectiveTransform(np.float32([[0,0],[1,0],[1,1],[0,1]]),q)
    dst=cv2.perspectiveTransform(np.float32([[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]]),M)[0]
    quad_check(dst,W,H)
    if min(mark.size)<2:raise ValueError("Source artwork too small")
    m=np.array(mark,dtype=np.float32)/255
    m[:,:,:3]*=m[:,:,3:4]
    P=cv2.getPerspectiveTransform(np.float32([[0,0],[mark.width-1,0],[mark.width-1,mark.height-1],[0,mark.height-1]]),dst)
    if not np.isfinite(P).all() or abs(np.linalg.det(P))<1e-12:raise ValueError("Invalid projection")
    layer=cv2.warpPerspective(m,P,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=(0,0,0,0))
    al=np.clip(layer[:,:,3:4],0,1)
    visible=al[:,:,0]>.02
    if not visible.any():raise ValueError("Logo invisible")
    exclusion=spec.get("forbiddenMask");masksha=None
    if exclusion:
        maskraw=read(root,exclusion)
        with Image.open(io.BytesIO(maskraw)) as maskim:
            if maskim.size!=(W,H):raise ValueError("Mask must match scene pixels")
            mask=np.asarray(maskim.convert("L"))>127
        masksha=sha(maskraw)
        if np.any(mask & (al[:,:,0]>0)):raise ValueError("Logo overlaps forbidden area")
    B=np.asarray(bg.convert("RGB"),dtype=np.float32)/255
    rgb=np.divide(layer[:,:,:3],al,out=np.zeros_like(layer[:,:,:3]),where=al>1e-7)
    strength=bounded(spec.get("materialStrength",.35 if material=="kraft" else .12 if material=="paint" else 0),0,.6,"material strength")
    if material=="matte" and strength!=0:raise ValueError("Use zero strength for exact flat colour placement")
    lum=B@np.float32([.2126,.7152,.0722])
    region=al[:,:,0]>.7
    if not region.any():raise ValueError("No solid readable logo pixels")
    med=max(float(np.median(lum[region])),.06)
    shade=np.clip(lum/med,.65,1.35)
    rgb=np.clip(rgb*(1+strength*(shade[:,:,None]-1)),0,1)
    result=np.clip(B*(1-al)+rgb*al,0,1)
    contrast_proxy=float(np.median(np.abs(result-B).max(axis=2)[region]))
    if contrast_proxy<.08:raise ValueError("Weak pixel difference; choose permitted alternate master or new scene")
    pixels=np.rint(result*255).astype(np.uint8)
    original=np.asarray(bg.convert("RGB"))
    pixels[al[:,:,0]==0]=original[al[:,:,0]==0]
    out=newdir(out)
    Image.fromarray(pixels).save(out/"mockup.png")
    Image.fromarray(np.rint(al[:,:,0]*255).astype(np.uint8)).save(out/"placement-mask.png")
    rendered=np.concatenate([np.rint(rgb*255).astype(np.uint8),np.rint(al*255).astype(np.uint8)],axis=2)
    Image.fromarray(rendered,"RGBA").save(out/"artwork-layer.png")
    receipt={"status":"technical-pass-review-pending","master":ident,"masterSha256":a["sha256"],"scene":src,"sceneSha256":sha(raw),"outputSha256":sha((out/"mockup.png").read_bytes()),"layerSha256":sha((out/"artwork-layer.png").read_bytes()),"maskSha256":sha((out/"placement-mask.png").read_bytes()),"forbiddenMask":exclusion,"forbiddenMaskSha256":masksha,"surface":surface,"quad":q.tolist(),"physicalAspect":aspect,"fittedZone":[x,y,w,h],"artworkQuad":dst.tolist(),"homography":P.tolist(),"material":material,"materialStrength":strength,"contrastProxy":contrast_proxy,"visiblePixels":int(visible.sum()),"surfaceObservation":spec["surfaceObservation"],"limitations":["Host-supplied geometry, not surface detection or physical ink simulation.","Source is exact; perspective, antialiasing and lighting intentionally change displayed pixels.","Pixel difference is not a WCAG or legibility certification. Inspect the output."]}
    dump(out/"placement.json",receipt);return receipt

CHECKS=["perspective","clear-space","optical-scale","material","logo-fidelity","legibility","scene-coherence"]
def verify(vault,root,out,review):
    out=Path(out);r=json.loads(read(out,"placement.json"));a,_=asset(vault,r["master"])
    if r["status"]!="technical-pass-review-pending" or a["sha256"]!=r["masterSha256"] or sha(read(root,r["scene"]))!=r["sceneSha256"]:raise ValueError("Master or scene changed")
    if r["forbiddenMask"] and sha(read(root,r["forbiddenMask"]))!=r["forbiddenMaskSha256"]:raise ValueError("Forbidden mask changed")
    for file,key in [("mockup.png","outputSha256"),("artwork-layer.png","layerSha256"),("placement-mask.png","maskSha256")]:
        if sha(read(out,file))!=r[key]:raise ValueError("Placement output changed: "+file)
    if review.get("outputSha256")!=r["outputSha256"]:raise ValueError("Review must match final output hash")
    if review.get("reviewer") not in ["self","independent"]:raise ValueError("Identify actual reviewer")
    checks=review.get("checks",{})
    if any(not isinstance(checks.get(k),dict) or checks[k].get("status")!="pass" or not isinstance(checks[k].get("observation"),str) or len(checks[k]["observation"].strip())<12 for k in CHECKS):raise ValueError("All seven visual checks require observations; reject or redo failed mockup")
    return {"status":"application-review-recorded","outputSha256":r["outputSha256"],"masterSha256":r["masterSha256"],"reviewer":review["reviewer"],"limitations":["Review is host-supplied, not independently authenticated; not a print proof."]}

def main():
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest="cmd",required=True)
    a=sub.add_parser("reference");a.add_argument("vault");a.add_argument("id");a.add_argument("out")
    a=sub.add_parser("compose");a.add_argument("vault");a.add_argument("id");a.add_argument("root");a.add_argument("spec");a.add_argument("out")
    a=sub.add_parser("verify");a.add_argument("vault");a.add_argument("root");a.add_argument("out");a.add_argument("review")
    q=p.parse_args()
    if q.cmd=="reference":r=reference(q.vault,q.id,q.out)
    elif q.cmd=="compose":r=compose(q.vault,q.id,q.root,json.loads(Path(q.spec).read_text()),q.out)
    else:r=verify(q.vault,q.root,q.out,json.loads(Path(q.review).read_text()))
    print(json.dumps(r,indent=2))
if __name__=="__main__":main()
