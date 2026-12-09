"""Compile an explicitly authored display-letter subset; no automatic font generation or redistribution.
Input paths are original outlines in font coordinates (y up). Review contour direction, spacing and specimens."""
import argparse,json,re,math,unicodedata
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.svgLib.path import parse_path
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.ttLib import TTFont
from PIL import Image,ImageDraw,ImageFont

def build(data,out):
    out=Path(out)
    if out.exists():raise FileExistsError(out)
    if data.get("schemaVersion")!=1 or not re.fullmatch(r"[A-Za-z0-9 ]{3,60}",data.get("family","")):
        raise ValueError("Invalid type brief")
    glyphs=data["glyphs"]
    if not 1<=len(glyphs)<=200:raise ValueError("Bounded authored subset only")
    pen=TTGlyphPen(None); gm={".notdef":pen.glyph()}; metrics={".notdef":(600,0)}
    cmap={};names={}
    for g in glyphs:
        c=g["char"];a=g["advance"];d=g["path"]
        if len(c)!=1 or ord(c)<32 or c in names or not isinstance(a,int) or not 100<=a<=2000:raise ValueError("Invalid glyph identity or advance")
        if (not d and c!=" ") or (d and (len(d)>20000 or not re.fullmatch(r"M[0-9eE+.,\sMLHVCSQTAZmlhvcsqtaz-]+",d))):raise ValueError("Invalid authored outline")
        n="uni%04X"%ord(c);p=TTGlyphPen(None)
        if d:parse_path(d,Cu2QuPen(p,1.0,reverse_direction=False))
        glyph=p.glyph()
        if glyph.numberOfContours:
            glyph.recalcBounds(None)
            if min(glyph.xMin,glyph.yMin)<-1000 or max(glyph.xMax,glyph.yMax)>3000:raise ValueError("Outline outside design space")
        gm[n]=glyph;metrics[n]=(a,glyph.xMin if glyph.numberOfContours else 0);cmap[ord(c)]=n;names[c]=n
    fb=FontBuilder(1000,isTTF=True);fb.setupGlyphOrder(list(gm));fb.setupCharacterMap(cmap);fb.setupGlyf(gm);fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=850,descent=-200);fb.setupNameTable({"familyName":data["family"],"styleName":"Regular","uniqueFontIdentifier":data["family"]+" Experimental","fullName":data["family"]+" Regular","psName":data["family"].replace(" ","")+"-Regular"})
    fb.setupOS2(sTypoAscender=850,sTypoDescender=-200,usWinAscent=1000,usWinDescent=250);fb.setupPost()
    pairs=data.get("kerning",[])
    if len(pairs)>1000:raise ValueError("Too many pairs")
    if len({(p["left"],p["right"]) for p in pairs})!=len(pairs):raise ValueError("Duplicate pairs")
    for p in pairs:
        if p["left"] not in names or p["right"] not in names or not isinstance(p["adjust"],int) or not -200<=p["adjust"]<=200:raise ValueError("Invalid authored kerning")
    if pairs:addOpenTypeFeaturesFromString(fb.font,"feature kern { "+" ".join("pos %s %s %d;"%(names[p["left"]],names[p["right"]],p["adjust"]) for p in pairs)+" } kern;")
    fb.save(out)
    return {"status":"experimental-display-subset","coverage":len(cmap),"kerningPairs":len(pairs),"limitations":["No professional font certification, hinting, complex script shaping or independent optical review."]}

def specimen(font,text,out):
    if not text or len(text)>100:raise ValueError("Use a bounded actual specimen")
    out=Path(out)
    if out.exists():raise FileExistsError(out)
    with TTFont(font) as f:
        missing=sorted({c for c in text if ord(c) not in f.getBestCmap()})
    if missing:raise ValueError("Missing glyphs: "+repr(missing))
    im=Image.new("RGB",(1500,600),"#EEE9DF");dr=ImageDraw.Draw(im)
    for y,size in [(165,115),(355,64),(505,32)]:
        ft=ImageFont.truetype(str(font),size);box=dr.textbbox((45,y),text,font=ft,anchor="ls")
        if box[2]>1455 or box[0]<0:raise ValueError("Specimen exceeds canvas")
        dr.text((45,y),text,font=ft,fill="#172524",anchor="ls")
    im.save(out)
    return {"status":"rendered-specimen","visualReview":"pending","missing":[]}

if __name__=="__main__":
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest="cmd",required=True)
    a=sub.add_parser("build");a.add_argument("spec");a.add_argument("out")
    a=sub.add_parser("specimen");a.add_argument("font");a.add_argument("text");a.add_argument("out")
    args=p.parse_args()
    try:print(json.dumps(build(json.loads(Path(args.spec).read_text()),args.out) if args.cmd=="build" else specimen(args.font,args.text,args.out)))
    except Exception as e:print(str(e),file=__import__("sys").stderr);raise SystemExit(1)
