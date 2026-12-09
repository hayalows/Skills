"""Animate authored passive SVG layers with explicit keyframes and emit real MP4/static proof."""
import argparse,copy,hashlib,json,math,re,subprocess,tempfile
from pathlib import Path
from xml.etree import ElementTree as ET
import cairosvg
NS="http://www.w3.org/2000/svg";ET.register_namespace("",NS)
def number(v,lo,hi):return isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v) and lo<=v<=hi
def motion(src,spec,out):
    raw=Path(src).read_text()
    if len(raw)>2000000 or re.search(r'<!DOCTYPE|<!ENTITY|<\s*(?:[\w.-]+:)?(?:script|foreignObject|style)\b|\bon\w+\s*=|(?:href|src)\s*=|url\s*\(',raw,re.I):raise ValueError("Passive self-contained artwork only")
    root=ET.fromstring(raw)
    if root.tag!=f"{{{NS}}}svg":raise ValueError("Expected SVG")
    d=spec["duration"];fps=spec["fps"];w=spec["width"];h=spec["height"]
    if not number(d,0.5,15) or not isinstance(fps,int) or not 12<=fps<=30 or not all(isinstance(x,int) and 64<=x<=1920 and x%2==0 for x in (w,h)) or d*fps>300:raise ValueError("Bounded motion dimensions, duration and frame budget required")
    layers={};seen=set()
    for e in root.iter():
        i=e.get("id")
        if i:
            if i in seen:raise ValueError("Duplicate SVG id")
            seen.add(i);layers[i]=e
    tracks=spec["tracks"]
    if not 1<=len(tracks)<=50 or len(set(t["id"] for t in tracks))!=len(tracks):raise ValueError("Unique motion tracks required")
    for t in tracks:
        if t["id"] not in layers or not 2<=len(t["keys"])<=30:raise ValueError("Unknown layer or missing keyframes")
        keys=t["keys"];ts=[k["at"] for k in keys]
        if ts[0]!=0 or ts[-1]!=d or any(not number(a,0,d) for a in ts) or any(a>=b for a,b in zip(ts,ts[1:])):raise ValueError("Strict key times must cover duration")
        for k in keys:
            if any(not number(k.get(a,default),lo,hi) for a,default,lo,hi in [("x",0,-4000,4000),("y",0,-4000,4000),("scale",1,.01,10),("rotate",0,-720,720),("opacity",1,0,1)]):raise ValueError("Invalid keyframe values")
    out=Path(out);out.mkdir(exist_ok=False,parents=True)
    def frame(time):
        e=copy.deepcopy(root);lookup={v.get("id"):v for v in e.iter() if v.get("id")}
        for t in tracks:
            keys=t["keys"];i=next((i for i in range(len(keys)-1) if time<=keys[i+1]["at"]),len(keys)-2)
            a,b=keys[i:i+2];f=max(0,min(1,(time-a["at"])/(b["at"]-a["at"])));f=f*f*(3-2*f)
            def v(k,default):return a.get(k,default)*(1-f)+b.get(k,default)*f
            layer=lookup[t["id"]];orig=layer.get("transform","")
            layer.set("transform",f"translate({v('x',0)} {v('y',0)}) rotate({v('rotate',0)}) scale({v('scale',1)}) "+orig)
            layer.set("opacity",str(v("opacity",1)))
        return cairosvg.svg2png(bytestring=ET.tostring(e),output_width=w,output_height=h)
    count=round(d*fps)
    first,last=frame(0),frame(d)
    with tempfile.TemporaryDirectory() as tmp:
        tmp=Path(tmp)
        for i in range(count):(tmp/f"{i:04}.png").write_bytes(frame(i*d/(count-1)))
        subprocess.run(["ffmpeg","-nostdin","-v","error","-framerate",str(fps),"-i",str(tmp/"%04d.png"),"-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",str(out/"motion.mp4")],check=True,timeout=100)
    (out/"first.png").write_bytes(first);(out/"static.png").write_bytes(last)
    probe=subprocess.run(["ffprobe","-v","error","-count_frames","-select_streams","v:0","-show_entries","stream=nb_read_frames,width,height","-of","json",str(out/"motion.mp4")],capture_output=True,text=True,check=True,timeout=15)
    stream=json.loads(probe.stdout)["streams"][0]
    if int(stream["nb_read_frames"])!=count or (stream["width"],stream["height"])!=(w,h):raise ValueError("Encoded video differs from specification")
    receipt={"status":"video-rendered","frames":count,"duration":count/fps,"distinctEndpoints":first!=last,"sha256":hashlib.sha256((out/"motion.mp4").read_bytes()).hexdigest(),"visualReview":"pending","staticFallback":"static.png","audio":"none"}
    (out/"receipt.json").write_text(json.dumps(receipt,indent=2));return receipt
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("svg");p.add_argument("spec");p.add_argument("out");a=p.parse_args()
    try:print(json.dumps(motion(a.svg,json.loads(Path(a.spec).read_text()),a.out)))
    except Exception as e:print(str(e),file=__import__("sys").stderr);raise SystemExit(1)
