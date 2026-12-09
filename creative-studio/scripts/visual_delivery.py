"""Local, provider-neutral asset lock, exact flat placement, authored PDF and delivery verification.
Uses Pillow, PyMuPDF and CairoSVG. No network, image generation, auto-delegation or arbitrary external file access."""
import argparse,hashlib,io,json,math,re,shutil,unicodedata
from pathlib import Path
from PIL import Image
import fitz
import cairosvg
Image.MAX_IMAGE_PIXELS=40_000_000
def sha(data):return hashlib.sha256(data).hexdigest()
def read(root,name):
    root=Path(root).resolve()
    if not isinstance(name,str) or not name or Path(name).is_absolute():raise ValueError("relative workspace path required")
    p=(root/name).resolve()
    if not p.is_relative_to(root) or not p.is_file() or p.stat().st_size>50_000_000:raise ValueError("missing or unsafe workspace asset: "+name)
    return p.read_bytes()
def dump(path,value):Path(path).write_text(json.dumps(value,indent=2,ensure_ascii=False),encoding="utf-8")
def lock(root,spec,out):
    if not spec.get("assets"):raise ValueError("Declare actual source assets")
    out=Path(out);out.mkdir(parents=True,exist_ok=False);items={}
    for a in spec["assets"]:
        ident=a["id"]
        if not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_-]{0,63}",ident) or ident in items:raise ValueError("Invalid asset ID")
        data=read(root,a["file"]);source=a["source"]
        if not isinstance(source,dict) or not source.get("origin") or not source.get("revision"):raise ValueError("Source provenance required")
        if data.startswith(b"version https://git-lfs.github.com/spec/"):raise ValueError("LFS pointer is not original")
        if "sha256" in a and sha(data)!=a["sha256"]:raise ValueError("Original SHA256 mismatch")
        if source.get("gitBlob") and hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()!=source["gitBlob"]:raise ValueError("Git blob mismatch")
        ext=Path(a["file"]).suffix.lower()
        if ext not in [".png",".jpg",".jpeg",".svg"]:raise ValueError("Unsupported exact asset format")
        raster(data,ext)
        name=ident+ext;(out/name).write_bytes(data)
        items[ident]={"file":name,"sha256":sha(data),"source":source,"role":a.get("role","reference"),"bytes":len(data)}
    dump(out/"assets.json",{"assets":items});return items
def raster(data,ext):
    if ext==".svg":
        s=data.decode("utf-8")
        if len(data)>2_000_000 or re.search(r'<!DOCTYPE|<!ENTITY|<\s*(?:[\w.-]+:)?(?:script|foreignObject|style)\b|\bon\w+\s*=|(?:href|src)\s*=|url\s*\(',s,re.I):raise ValueError("Only passive self-contained SVG; export complex artwork with trusted renderer")
        data=cairosvg.svg2png(bytestring=data,output_width=1600)
    with Image.open(io.BytesIO(data)) as im:
        if im.width*im.height>40_000_000:raise ValueError("Oversize image")
        return im.convert("RGBA")
def asset(vault,ident):
    items=json.loads(read(vault,"assets.json"))["assets"];a=items[ident];data=read(vault,a["file"])
    if sha(data)!=a["sha256"]:raise ValueError("Locked master changed")
    return a,data
def rect(v,w,h):
    if not isinstance(v,list) or len(v)!=4 or any(not isinstance(x,(int,float)) or not math.isfinite(x) for x in v):raise ValueError("Invalid rectangle")
    x,y,bw,bh=v
    if min(x,y)<0 or min(bw,bh)<=0 or x+bw>w+.001 or y+bh>h+.001:raise ValueError("Block outside canvas")
    return fitz.Rect(x,y,x+bw,y+bh)
def place(vault,ident,root,background,box,out):
    a,data=asset(vault,ident)
    bg=raster(read(root,background),Path(background).suffix.lower());mark=raster(data,Path(a["file"]).suffix.lower())
    r=rect(box,bg.width,bg.height)
    scale=min(r.width/mark.width,r.height/mark.height)
    size=(max(1,round(mark.width*scale)),max(1,round(mark.height*scale)))
    x=round(r.x0+(r.width-size[0])/2);y=round(r.y0+(r.height-size[1])/2)
    bg.alpha_composite(mark.resize(size,Image.Resampling.LANCZOS),(x,y))
    out=Path(out)
    if out.exists():raise FileExistsError(out)
    bg.save(out)
    receipt={"master":ident,"masterSha256":a["sha256"],"outputSha256":sha(out.read_bytes()),"placement":[x,y,*size],"method":"aspect-preserving flat alpha composite","visualReview":"pending"}
    dump(str(out)+".json",receipt);return receipt
def norm(s):return " ".join(unicodedata.normalize("NFKC",s).split())
def book(root,spec,out):
    out=Path(out);out.mkdir(parents=True,exist_ok=False)
    pages=spec["pages"];required=spec["requiredVisuals"]
    if not 1<=len(pages)<=100 or not required or len(set(required))!=len(required):raise ValueError("Declare bounded pages and unique required visuals")
    assets=spec["visuals"]
    if not set(required)<=set(assets):raise ValueError("Missing required visual definitions")
    w,h=spec.get("size",[842,595])
    if not all(isinstance(x,(int,float)) and math.isfinite(x) and 200<=x<=1600 for x in (w,h)):raise ValueError("Invalid page size")
    seen=set();records=[];doc=fitz.open()
    try:
        for i,p in enumerate(pages):
            page=doc.new_page(width=w,height=h);boxes=[]
            bg=p.get("background",[1,1,1])
            if not isinstance(bg,list) or len(bg)!=3 or any(not isinstance(x,(int,float)) or not 0<=x<=1 for x in bg):raise ValueError("Invalid page background")
            page.draw_rect(page.rect,color=None,fill=bg,overlay=False)
            rec={"page":i+1,"visuals":[],"text":[]}
            for b in p["blocks"]:
                r=rect(b["rect"],w,h)
                if any((r & other).get_area()>1 for other in boxes) and not b.get("intentionalOverlap"):raise ValueError("Unapproved overlap on page "+str(i+1))
                boxes.append(r)
                if b["type"]=="image":
                    name=b["id"];file=assets[name];data=read(root,file);im=raster(data,Path(file).suffix.lower())
                    buf=io.BytesIO();im.save(buf,format="PNG")
                    xref=page.insert_image(r,stream=buf.getvalue(),keep_proportion=True)
                    seen.add(name);rec["visuals"].append({"id":name,"sourceSha256":sha(data),"xref":xref})
                elif b["type"]=="text":
                    txt=b["text"];size=b.get("size",16)
                    if not isinstance(txt,str) or not txt.strip() or len(txt)>4000 or not 8<=size<=100:raise ValueError("Invalid text block")
                    font=b.get("font","helv")
                    fontfile=None
                    if b.get("fontFile"):
                        font_data=read(root,b["fontFile"]);fontfile=str((Path(root)/b["fontFile"]).resolve())
                        if Path(fontfile).suffix.lower() not in [".ttf",".otf"]:raise ValueError("Use explicit authorized TTF or OTF")
                        font="Studio"+sha(font_data)[:12]
                    elif font not in ["helv","hebo","tiro","tibo"]:raise ValueError("Use supported built-in font or explicit authorized font file")
                    color=b.get("color",[0,0,0])
                    if len(color)!=3 or any(not isinstance(x,(int,float)) or not 0<=x<=1 for x in color):raise ValueError("Invalid text colour")
                    if page.insert_textbox(r,txt,fontsize=size,fontname=font,fontfile=fontfile,color=color)<0:raise ValueError("Text overflow page "+str(i+1))
                    rec["text"].append(txt)
                else:raise ValueError("Unknown block type")
            records.append(rec)
        if not set(required)<=seen:raise ValueError("Required visual omitted")
        doc.save(out/"brand-book.pdf",garbage=3,deflate=True)
    finally:doc.close()
    with fitz.open(out/"brand-book.pdf") as pdf:
        for p,rec in zip(pdf,records):
            text=norm(p.get_text())
            if any(norm(x) not in text for x in rec["text"]):raise ValueError("Missing extracted text page "+str(rec["page"]))
            if len(p.get_images())<len({v["xref"] for v in rec["visuals"]}):raise ValueError("Missing image objects")
            p.get_pixmap(matrix=fitz.Matrix(1.5,1.5),alpha=False).save(out/f"page-{rec['page']:02}.png")
    report={"status":"technical-pass","pdfSha256":sha((out/"brand-book.pdf").read_bytes()),"pages":records,"requiredVisuals":required,"visualReview":"pending","limitations":["Inspect each actual page, image content and readability; technical pass is not design approval."]}
    dump(out/"book-receipt.json",report);return report
def gate(out,review):
    out=Path(out);report=json.loads(read(out,"book-receipt.json"));pdf=read(out,"brand-book.pdf")
    if report["status"]!="technical-pass" or sha(pdf)!=report["pdfSha256"]:raise ValueError("PDF changed or invalid receipt")
    if review.get("pdfSha256")!=report["pdfSha256"]:raise ValueError("Stale or missing review")
    expected=set(range(1,len(report["pages"])+1));inspected=review.get("pages",[])
    with fitz.open(stream=pdf,filetype="pdf") as doc:
        if len(doc)!=len(expected):raise ValueError("PDF page count differs from receipt")
    if len(inspected)!=len(expected):raise ValueError("Require exactly one review record per page")
    if set(x["page"] for x in inspected if x.get("status")=="pass" and isinstance(x.get("observation"),str) and len(x["observation"].strip())>=12)!=expected:raise ValueError("Every page requires actual visual review")
    if review.get("reviewer") not in ["self","independent"]:raise ValueError("Identify review kind")
    return {"status":"book-delivery-checks-passed","pdfSha256":report["pdfSha256"],"pages":len(expected),"reviewKindClaimed":review["reviewer"],"limitations":["Review observations are host-supplied, not independently authenticated; separate identity assets and commercial approval remain project-specific."]}
if __name__=="__main__":
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest="cmd",required=True)
    a=sub.add_parser("lock");a.add_argument("root");a.add_argument("spec");a.add_argument("out")
    a=sub.add_parser("place");a.add_argument("vault");a.add_argument("id");a.add_argument("root");a.add_argument("background");a.add_argument("box");a.add_argument("out")
    a=sub.add_parser("book");a.add_argument("root");a.add_argument("spec");a.add_argument("out")
    a=sub.add_parser("gate");a.add_argument("out");a.add_argument("review")
    a=p.parse_args()
    try:
        if a.cmd=="lock":r=lock(a.root,json.loads(Path(a.spec).read_text()),a.out)
        elif a.cmd=="place":r=place(a.vault,a.id,a.root,a.background,json.loads(a.box),a.out)
        elif a.cmd=="book":r=book(a.root,json.loads(Path(a.spec).read_text()),a.out)
        else:r=gate(a.out,json.loads(Path(a.review).read_text()))
        print(json.dumps(r,ensure_ascii=False))
    except Exception as e:print(str(e),file=__import__("sys").stderr);raise SystemExit(1)
