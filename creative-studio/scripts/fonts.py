#!/usr/bin/env python3
"""Fetch licensed typefaces from the google/fonts repository and write @font-face CSS.

Only families published there under OFL, Apache or UFL are fetched. The licence file,
designer and source revision are saved next to the fonts. Read the licence before
redistributing anything.

Usage:
  python fonts.py fetch "Instrument Serif" "Bricolage Grotesque" --out fonts/
  python fonts.py info "Danfo"
  python fonts.py check "Fraunces" "Brygada 1918" fonts/ --need twi,cedi   # exit 1 if any glyph is missing
"""
import argparse, json, re, sys, urllib.parse, urllib.request
from pathlib import Path

BASE = "https://raw.githubusercontent.com/google/fonts/main"
LICENCE_FILES = {"ofl": "OFL.txt", "apache": "LICENSE.txt", "ufl": "UFL.txt"}

# Characters a brand's type must carry for each language or currency. Check before choosing a face.
NEEDS = {
    "twi": "ɔɛƆƐ", "akan": "ɔɛƆƐ", "ga": "ɔɛŋƆƐŊ", "ewe": "ɖƒɣŋɔɛʋƉƑƔŊƆƐƲ", "dagbani": "ɛɔŋɣʒƐƆŊƔƷ",
    "yoruba": "ẹọṣẸỌṢ", "igbo": "ịọụṅỊỌỤṄ", "hausa": "ɓɗƙƴƁƊƘƳ", "wolof": "ñŋÑŊ", "lingala": "ɛɔƐƆ",
    "french": "àâçéèêëîïôûùüÿœæÀÂÇÉÈÊËÎÏÔÛÙÜŒÆ", "portuguese": "ãõáàâçéêíóôúÃÕÁÀÂÇÉÊÍÓÔÚ",
    "cedi": "₵", "naira": "₦", "euro": "€", "pound": "£", "rand": "R", "shilling": "KSh", "cfa": "F",
}


def slug(family):
    return re.sub(r"[^a-z0-9]", "", family.lower())


def get(url, binary=False):
    req = urllib.request.Request(url, headers={"User-Agent": "creative-studio-fonts/1"})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
    return data if binary else data.decode("utf-8")


def locate(family):
    s = slug(family)
    for lic in ("ofl", "apache", "ufl"):
        try:
            meta = get(f"{BASE}/{lic}/{s}/METADATA.pb")
            return lic, s, meta
        except Exception:
            continue
    raise SystemExit(f"Not found in google/fonts: {family}")


def parse_meta(meta):
    files = []
    for block in re.findall(r"fonts\s*\{(.*?)\}", meta, re.S):
        f = re.search(r'filename:\s*"([^"]+)"', block)
        st = re.search(r'style:\s*"([^"]+)"', block)
        if f:
            files.append({"filename": f.group(1), "style": st.group(1) if st else "normal"})
    axes = [{"tag": t, "min": float(a), "max": float(b)} for t, a, b in re.findall(r'axes\s*\{\s*tag:\s*"(\w+)"\s*min_value:\s*([\d.]+)\s*max_value:\s*([\d.]+)', meta)]
    name = re.search(r'^name:\s*"([^"]+)"', meta, re.M)
    designer = re.search(r'^designer:\s*"([^"]+)"', meta, re.M)
    cats = re.findall(r'^category:\s*"([^"]+)"', meta, re.M)
    return {"name": name.group(1) if name else None, "designer": designer.group(1) if designer else None, "categories": cats, "files": files, "axes": axes}


def face_css(family, fname, style, axes, url):
    wght = next((a for a in axes if a["tag"] == "wght"), None)
    wdth = next((a for a in axes if a["tag"] == "wdth"), None)
    weight = f"{int(wght['min'])} {int(wght['max'])}" if wght else ("700" if re.search(r"Bold", fname) else "400")
    stretch = f"\n  font-stretch: {int(wdth['min'])}% {int(wdth['max'])}%;" if wdth else ""
    return f"@font-face {{\n  font-family: \"{family}\";\n  src: url(\"{url}\") format(\"truetype\");\n  font-weight: {weight};\n  font-style: {style};{stretch}\n  font-display: block;\n}}\n"


def fetch(families, out):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    css, manifest = [], []
    for fam in families:
        lic, s, meta = locate(fam)
        info = parse_meta(meta)
        famdir = out / s; famdir.mkdir(exist_ok=True)
        lic_text = get(f"{BASE}/{lic}/{s}/{LICENCE_FILES[lic]}")
        (famdir / LICENCE_FILES[lic]).write_text(lic_text)
        for f in info["files"]:
            data = get(f"{BASE}/{lic}/{s}/{urllib.parse.quote(f['filename'])}", binary=True)
            (famdir / f["filename"]).write_bytes(data)
            css.append(face_css(info["name"] or fam, f["filename"], f["style"], info["axes"], f"{s}/{f['filename']}"))
        manifest.append({"family": info["name"] or fam, "licence": lic.upper(), "designer": info["designer"], "categories": info["categories"], "axes": info["axes"], "files": [f["filename"] for f in info["files"]], "source": f"https://github.com/google/fonts/tree/main/{lic}/{s}"})
        print(f"fetched {info['name']} ({lic.upper()}) by {info['designer']}: {len(info['files'])} file(s)")
    (out / "fonts.css").write_text("".join(css))
    prev = []
    mpath = out / "fonts.json"
    if mpath.exists():
        prev = [m for m in json.loads(mpath.read_text()) if m["family"] not in {x["family"] for x in manifest}]
    mpath.write_text(json.dumps(prev + manifest, indent=2))
    # Rebuild CSS for all families in the folder so repeated fetches accumulate.
    allcss = []
    for m in prev + manifest:
        lic, s = m["licence"].lower(), slug(m["family"])
        for fn in m["files"]:
            style = "italic" if "Italic" in fn else "normal"
            allcss.append(face_css(m["family"], fn, style, m["axes"], f"{s}/{fn}"))
    (out / "fonts.css").write_text("".join(allcss))
    return manifest


def coverage(cmap, needs):
    report = {}
    for n in needs:
        chars = NEEDS.get(n.lower(), n)
        missing = [c for c in chars if ord(c) not in cmap]
        report[n] = {"ok": not missing, "missing": "".join(missing)}
    return report


def check(targets, needs):
    from fontTools.ttLib import TTFont
    from io import BytesIO
    results = {}
    for t in targets:
        p = Path(t)
        files = sorted(p.rglob("*.ttf")) + sorted(p.rglob("*.otf")) if p.is_dir() else ([p] if p.exists() else [])
        if files:
            for f in files:
                results[f.name] = coverage(TTFont(f).getBestCmap(), needs)
        else:
            lic, s, meta = locate(t)
            info = parse_meta(meta)
            data = get(f"{BASE}/{lic}/{s}/{urllib.parse.quote(info['files'][0]['filename'])}", binary=True)
            results[info["name"] or t] = coverage(TTFont(BytesIO(data)).getBestCmap(), needs)
    for name, rep in results.items():
        bad = {k: v["missing"] for k, v in rep.items() if not v["ok"]}
        print(f"{'OK ' if not bad else 'MISSING'} {name}" + ("" if not bad else f"  {bad}"))
    return results


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    f = sub.add_parser("fetch"); f.add_argument("families", nargs="+"); f.add_argument("--out", default="fonts")
    i = sub.add_parser("info"); i.add_argument("family")
    c = sub.add_parser("check"); c.add_argument("targets", nargs="+", help="family names, font files or folders"); c.add_argument("--need", required=True, help="comma list, e.g. twi,cedi or yoruba,naira")
    a = p.parse_args()
    if a.cmd == "fetch":
        fetch(a.families, a.out)
    elif a.cmd == "check":
        res = check(a.targets, [x.strip() for x in a.need.split(",") if x.strip()])
        sys.exit(0 if all(v["ok"] for r in res.values() for v in r.values()) else 1)
    else:
        lic, s, meta = locate(a.family)
        print(json.dumps({"licence": lic.upper(), **parse_meta(meta)}, indent=2))


if __name__ == "__main__":
    main()
