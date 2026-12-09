#!/usr/bin/env python3
"""Check whether font files can set African languages and currency signs.

A brand that cannot print "GH₵ 50", "Ɛyɛ" or "Ọjọ́" correctly is not ready for
Ghana, Nigeria or the wider continent. This script reads each font's character
map and reports, per language set, which characters are missing.

Usage:
  python3 scripts/glyph_check.py FONT [FONT ...]
  python3 scripts/glyph_check.py FONT --sets ghana          # only Ghana sets
  python3 scripts/glyph_check.py FONT --text "GH₵ 50 · Ɛyɛ"  # exact copy check
  python3 scripts/glyph_check.py FONT --json out.json

Reads .ttf, .otf, .woff and .woff2 (woff2 needs: pip install brotli).
Coverage is a character-map check only. A glyph can exist and still be badly
drawn; always look at a printed sample before you commit.
"""
import argparse
import json
import os
import sys
import unicodedata

try:
    from fontTools.ttLib import TTFont
except ImportError:  # pragma: no cover
    sys.exit("glyph_check needs fontTools: pip install fonttools brotli")

# Character sets. Upper and lower case both matter: signs and headlines use caps.
# Combining marks are listed separately because many fonts lack precomposed
# tone-marked letters and rely on combining diacritics instead.
SETS = {
    "currency-west-africa": {
        "label": "Cedi and naira signs",
        "chars": "₵₦",
        "region": "ghana nigeria",
    },
    "akan-twi-fante": {
        "label": "Akan (Twi, Fante)",
        "chars": "ƐɛƆɔ",
        "region": "ghana",
    },
    "ga": {
        "label": "Ga",
        "chars": "ƐɛƆɔŊŋ",
        "region": "ghana",
    },
    "ewe": {
        "label": "Ewe",
        "chars": "ƉɖƐɛƑƒƔɣŊŋƆɔƲʋ",
        "combining": "̀́̃",
        "region": "ghana togo",
    },
    "dagbani": {
        "label": "Dagbani",
        "chars": "ƐɛƔɣŊŋƆɔƷʒ",
        "region": "ghana",
    },
    "hausa": {
        "label": "Hausa (Boko)",
        "chars": "ƁɓƊɗƘƙƳƴʼ",
        "region": "nigeria niger ghana",
    },
    "yoruba": {
        "label": "Yoruba",
        "chars": "ẸẹỌọṢṣ",
        "combining": "̣̀́",
        "region": "nigeria benin",
    },
    "igbo": {
        "label": "Igbo",
        "chars": "ỊịỌọỤụṄṅ",
        "region": "nigeria",
    },
    "wolof": {
        "label": "Wolof",
        "chars": "ÑñŊŋÉéËëÓóÀà",
        "region": "senegal gambia",
    },
    "geez": {
        "label": "Ge'ez script (Amharic, Tigrinya): sample",
        "chars": "ሀለሐመሠረሰአከወዐዘየደገጠጰጸፀፈፐ",
        "region": "ethiopia eritrea",
    },
    "tifinagh": {
        "label": "Tifinagh (Amazigh): sample",
        "chars": "ⴰⴱⴳⴷⴹⴻⴼⴽⵀⵃⵄⵅⵇⵉⵊⵍⵎⵏⵓⵔⵕⵖⵙⵚⵛⵜⵟⵡⵢⵣⵥ",
        "region": "north africa",
    },
    "nko": {
        "label": "N'Ko: sample",
        "chars": "ߊߋߌߍߎߏߐߒߓߔߕߖߗߘߙߚߛߜߝߞߟߠߡߢߣߤߥߦߧ",
        "region": "west africa",
    },
    "adlam": {
        "label": "Adlam (Fulani): sample",
        "chars": "𞤀𞤁𞤂𞤃𞤄𞤅𞤆𞤇𞤈𞤉𞤊𞤋𞤌𞤍𞤎𞤏𞤐𞤑𞤒𞤓𞤔𞤕𞤖𞤗𞤘𞤙𞤚𞤛𞤜𞤝𞤞𞤟𞤠𞤡",
        "region": "west africa",
    },
    "vai": {
        "label": "Vai: sample",
        "chars": "ꔀꔁꔂꔃꔄꔅꔆꔇꔈꔉ",
        "region": "liberia sierra leone",
    },
    "arabic-ajami": {
        "label": "Arabic script (incl. Ajami): sample",
        "chars": "ابتثجحخدذرزسشصضطظعغفقكلمنهوي",
        "region": "north africa sahel",
    },
}

GROUPS = {
    "ghana": ["currency-west-africa", "akan-twi-fante", "ga", "ewe", "dagbani", "hausa"],
    "nigeria": ["currency-west-africa", "hausa", "yoruba", "igbo"],
    "west-africa-latin": ["currency-west-africa", "akan-twi-fante", "ga", "ewe", "dagbani",
                           "hausa", "yoruba", "igbo", "wolof"],
    "scripts": ["geez", "tifinagh", "nko", "adlam", "vai", "arabic-ajami"],
    "all": list(SETS.keys()),
}


def load_cmap(path):
    font = TTFont(path, lazy=True)
    cmap = font.getBestCmap() or {}
    name = os.path.basename(path)
    try:
        fam = font["name"].getDebugName(1) or name
    except Exception:
        fam = name
    return fam, set(cmap.keys())


def check(cmap, chars):
    return [c for c in chars if ord(c) not in cmap]


def describe(c):
    try:
        return f"{c} U+{ord(c):04X} {unicodedata.name(c)}"
    except ValueError:
        return f"U+{ord(c):04X}"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("fonts", nargs="+")
    ap.add_argument("--sets", default="west-africa-latin",
                    help="comma list of set names or groups: " + ", ".join(GROUPS) + " (default west-africa-latin)")
    ap.add_argument("--text", help="exact copy to check, e.g. a headline or price")
    ap.add_argument("--json", help="write results to this JSON file")
    ap.add_argument("--verbose", action="store_true", help="name every missing character")
    args = ap.parse_args()

    wanted = []
    for token in args.sets.split(","):
        token = token.strip()
        if token in GROUPS:
            wanted += GROUPS[token]
        elif token in SETS:
            wanted.append(token)
        else:
            sys.exit(f"unknown set or group: {token}")
    wanted = list(dict.fromkeys(wanted))

    results = []
    for path in args.fonts:
        try:
            fam, cmap = load_cmap(path)
        except Exception as e:  # unreadable file
            print(f"!! {path}: {e}")
            results.append({"font": path, "error": str(e)})
            continue
        row = {"font": path, "family": fam, "sets": {}}
        print(f"\n{fam}  ({os.path.basename(path)})")
        for key in wanted:
            spec = SETS[key]
            miss = check(cmap, spec["chars"])
            miss_comb = check(cmap, spec.get("combining", ""))
            ok = not miss and not miss_comb
            row["sets"][key] = {"ok": ok, "missing": miss, "missing_combining": miss_comb}
            mark = "PASS" if ok else ("PART" if len(miss) < len(spec["chars"]) else "FAIL")
            extra = ""
            if miss:
                extra = f"  missing {len(miss)}/{len(spec['chars'])}: {''.join(miss)[:40]}"
            if miss_comb:
                extra += f"  missing combining marks: {' '.join(f'U+{ord(c):04X}' for c in miss_comb)}"
            print(f"  {mark:4}  {spec['label']}{extra}")
            if args.verbose and miss:
                for c in miss:
                    print("        " + describe(c))
        if args.text:
            miss = sorted(set(check(cmap, [c for c in args.text if not c.isspace()])))
            row["text"] = {"text": args.text, "missing": miss}
            print(f"  {'PASS' if not miss else 'FAIL'}  copy check: {args.text!r}" +
                  (f"  missing: {' '.join(describe(c) for c in miss)}" if miss else ""))
        results.append(row)

    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(results, f, ensure_ascii=False, indent=2)
        print(f"\nwrote {args.json}")
    failed = any(("error" in r) or any(not s["ok"] for s in r.get("sets", {}).values()) or
                 (r.get("text") and r["text"]["missing"]) for r in results)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
