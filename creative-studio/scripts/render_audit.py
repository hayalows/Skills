#!/usr/bin/env python3
"""Offline differential visual proof for trusted local SVG artwork.
Required IDs are supplied by the creator, not inferred as an exhaustive design audit.
No network; no scripts; no external asset URLs. Not an aesthetic score.
"""
import argparse, io, json, re, shutil
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

def audit(path, required, out):
    if not required or len(set(required)) != len(required):
        raise ValueError("Declare unique required visual layer IDs")
    text=Path(path).read_text(encoding="utf-8")
    if len(text)>2_000_000 or re.search(r'<!DOCTYPE|<!ENTITY|<\s*(?:[\w.-]+:)?(?:script|foreignObject|style)\b|\bon\w+\s*=|(?:href|src)\s*=|url\s*\(',text,re.I):
        raise ValueError("Only self-contained, passive SVG primitives accepted")
    root=ET.fromstring(text)
    if root.tag.split("}")[-1]!="svg": raise ValueError("Expected SVG")
    ids=[e.get("id") for e in root.iter() if e.get("id")]
    if len(ids)!=len(set(ids)): raise ValueError("Duplicate IDs")
    if any(not re.fullmatch(r"[a-zA-Z][\w-]{0,63}",x) for x in required): raise ValueError("Invalid layer id")
    out=Path(out);out.mkdir(parents=True,exist_ok=False)
    with sync_playwright() as p:
        exe=shutil.which("chromium") or shutil.which("google-chrome") or shutil.which("chromium-browser")
        browser=p.chromium.launch(executable_path=exe,headless=True,args=["--no-sandbox"])
        context=browser.new_context(viewport={"width":1400,"height":1400},device_scale_factor=1,java_script_enabled=True)
        context.route("**/*",lambda route:route.abort())
        page=context.new_page()
        page.set_content('<html><body style="margin:0;background:white">'+text+'</body></html>',wait_until="load")
        page.evaluate("document.fonts.ready")
        locator=page.locator("svg").first
        locator.evaluate("(e)=>{e.style.width='1000px';e.style.height='auto';e.style.maxHeight='1200px';}")
        raw=locator.screenshot(animations="disabled")
        baseline=Image.open(io.BytesIO(raw)).convert("RGB")
        baseline.save(out/"render.png")
        result=[]
        for name in required:
            loc=page.locator("#"+name)
            if loc.count()!=1:
                result.append({"id":name,"status":"missing","changedPixels":0})
                continue
            previous=loc.evaluate("(e)=>{const old=e.getAttribute('style');e.style.setProperty('visibility','hidden','important');return old}")
            other=Image.open(io.BytesIO(locator.screenshot(animations="disabled"))).convert("RGB")
            loc.evaluate("(e,old)=>{if(old===null)e.removeAttribute('style');else e.setAttribute('style',old)}",previous)
            diff=ImageChops.difference(baseline,other)
            # Threshold excludes tiny antialiasing differences. Any nonzero layer isn't necessarily readable.
            mask=diff.convert("L").point(lambda v:255 if v>8 else 0)
            count=mask.histogram()[255]
            result.append({"id":name,"status":"visible" if count>=4 else "invisible-or-occluded","changedPixels":count})
        browser.close()
    report={"status":"technical-pass" if all(x["status"]=="visible" for x in result) else "technical-fail","layers":result,"limitations":["Only declared IDs tested; partial occlusion and typography need human inspection.","Pixel change is not legibility or aesthetic quality."]}
    (out/"report.json").write_text(json.dumps(report,indent=2))
    return report

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("svg");p.add_argument("--required",nargs="+",required=True);p.add_argument("--out",required=True);a=p.parse_args()
    try:
        result=audit(a.svg,a.required,a.out);print(json.dumps(result));raise SystemExit(0 if result["status"]=="technical-pass" else 1)
    except Exception as e:
        print(str(e));raise SystemExit(2)
