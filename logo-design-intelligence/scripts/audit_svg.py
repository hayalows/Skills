#!/usr/bin/env python3
"""Narrow SVG preflight. Does not certify appearance, brand fit or legal clearance.
Usage: python audit_svg.py mark.svg --out proof-dir
Requires defusedxml, cairosvg, Pillow. Run only on trusted local vector assets.
"""
import argparse, io, json, pathlib, sys
from defusedxml import ElementTree as ET
from PIL import Image, ImageDraw
import cairosvg

SIZES = (16,24,32,48,128,256)

def audit(path, out):
    path, out = pathlib.Path(path), pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    source=path.read_bytes()
    root=ET.fromstring(source)
    flags=[]; notes=[]; observations=[]
    local=lambda s:s.rsplit('}',1)[-1]
    if local(root.tag)!='svg': flags.append('root is not svg')
    try:
        vb=[float(x) for x in root.attrib.get('viewBox','').replace(',',' ').split()]
        if len(vb)!=4 or vb[2]<=0 or vb[3]<=0: raise ValueError()
    except ValueError: flags.append('missing or invalid viewBox')
    for el in root.iter():
        tag=local(el.tag)
        if tag in ('script','foreignObject','iframe','object','embed','animate','set','animateTransform','style'):
            flags.append('unsupported active or stylesheet element: '+tag)
        if tag=='image': flags.append('embedded or referenced raster/image element; not pure vector')
        if tag in ('text','tspan'): flags.append('live text: font-dependent production asset')
        for k,v in el.attrib.items():
            a=local(k).lower(); val=v.strip().lower()
            if a.startswith('on'): flags.append('event handler: '+a)
            if a in ('href','src') and not val.startswith('#'): flags.append('nonlocal reference')
            if 'url(' in val and ('url(#' not in val or val.count('url(')!=val.count('url(#')): flags.append('possible external url')
            if '@import' in val: flags.append('stylesheet import')
    if not any(local(e.tag) in ('path','rect','circle','ellipse','polygon','polyline','line','use') for e in root.iter()):
        flags.append('no supported vector geometry detected')
    flags=sorted(set(flags))
    # Conservative preflight: avoid rendering flagged inputs, including external resource references.
    if not flags:
        sheet=Image.new('RGB',(700,450),'#e7e7e7'); d=ImageDraw.Draw(sheet)
        d.text((20,12),'Actual artwork on light / dark (not reverse variant)',fill='black')
        x=20
        for s in SIZES:
            try:
                png=cairosvg.svg2png(bytestring=source,output_width=s,output_height=s)
                im=Image.open(io.BytesIO(png)).convert('RGBA'); im.save(out/f'mark-{s}.png')
                alpha=im.getchannel('A'); box=alpha.getbbox()
                if box is None: flags.append(f'empty render at {s}px'); continue
                edge_touch=box[0]==0 or box[1]==0 or box[2]==s or box[3]==s
                if edge_touch: notes.append(f'{s}px: artwork touches raster edge; inspect clipping manually')
                observations.append({'size_px':s,'alpha_bbox':box,'touches_edge':edge_touch,'nonzero_alpha_pixels':sum(alpha.histogram()[1:])})
                if s<=128:
                    for y,bg in [(45,'white'),(200,'#161616')]:
                        tile=Image.new('RGBA',(128,128),bg); tile.alpha_composite(im,((128-s)//2,(128-s)//2)); sheet.paste(tile.convert('RGB'),(x,y))
                    d.text((x+4,340),f'{s}px',fill='black'); x+=135
            except Exception as e: flags.append(f'render failed at {s}px: {type(e).__name__}')
        sheet.save(out/'proof.png')
    result={'input':path.name,'technical_status':'fail' if flags else 'pass_narrow_preflight','flags':flags,'notes':notes,'observations':observations,'not_tested':['originality','optical judgment','true reverse variant','typographic quality','print production','minimum size acceptance','human recognition','client approval','full SVG security validation']}
    (out/'audit.json').write_text(json.dumps(result,indent=2))
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('svg'); p.add_argument('--out',required=True); a=p.parse_args()
    r=audit(a.svg,a.out); print(json.dumps(r,indent=2)); sys.exit(1 if r['flags'] else 0)
