"""Render every PDF page and check actual extracted required text. Human visual inspection remains separate."""
import argparse,json,re,unicodedata
from pathlib import Path
import fitz
def norm(s):return re.sub(r"\s+"," ",unicodedata.normalize("NFKC",s)).strip()
def proof(file,expected,out):
    if not isinstance(expected.get("pages"),list) or not expected["pages"] or any(not isinstance(p,list) or not p or any(not isinstance(x,str) or not x.strip() for x in p) for p in expected["pages"]):raise ValueError("Declare required extractable text for every page")
    out=Path(out);out.mkdir(parents=True,exist_ok=False)
    report={"pages":[],"visualReview":"pending","limitations":["Text extraction and raster existence do not guarantee readable visual glyphs. Inspect every raster at full size; outlined text requires separate visual verification."]}
    with fitz.open(file) as doc:
        if len(doc)!=len(expected["pages"]) or len(doc)>100:raise ValueError("Page count mismatch or limit exceeded")
        for i,p in enumerate(doc):
            if p.rect.width*p.rect.height>2000000:raise ValueError("Oversize page")
            pix=p.get_pixmap(matrix=fitz.Matrix(1.5,1.5),alpha=False);pix.save(out/f"page-{i+1:02}.png")
            text=norm(p.get_text());missing=[x for x in expected["pages"][i] if norm(x) not in text]
            report["pages"].append({"page":i+1,"missing":missing,"replacementCharacters":text.count("\ufffd"),"raster":f"page-{i+1:02}.png"})
    report["status"]="technical-pass" if all(not p["missing"] and not p["replacementCharacters"] for p in report["pages"]) else "technical-fail"
    (out/"report.json").write_text(json.dumps(report,indent=2));return report
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("pdf");p.add_argument("expected");p.add_argument("out");a=p.parse_args()
    try:r=proof(a.pdf,json.loads(Path(a.expected).read_text()),a.out);print(json.dumps(r));raise SystemExit(0 if r["status"]=="technical-pass" else 1)
    except Exception as e:print(str(e),file=__import__("sys").stderr);raise SystemExit(2)
