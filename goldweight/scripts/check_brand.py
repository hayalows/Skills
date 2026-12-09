#!/usr/bin/env python3
"""Goldweight brand checker: grade a brand.json before anyone sees it.

Checks the things that make a brand designed rather than generated:
  idea      one sentence, built from sourced facts, free of filler words
  symbol    a meaning you can say out loud in twelve words or fewer
  routes    three directions considered, one chosen
  colour    ratios, contrast, and distance from every measured competitor
  defaults  the five default brands (artisan, startup, monogram, luxury, generic Afro)
  type      cedi sign and local letters in the fonts that must set them
  culture   every traditional motif has an origin, a meaning and a rights status
  tests     stress sheet made, blind test run
  voice     what the brand is and is not

Usage:
  python3 scripts/check_brand.py examples/offscript/brand.json
  python3 scripts/check_brand.py brand.json --strict      # warnings fail too
  python3 scripts/check_brand.py brand.json --json out.json

Exit code 1 when any FAIL (or any WARN with --strict).
"""
import argparse
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from colour_engine import (contrast, delta_e_ok, hex_to_rgb, rgb_to_oklab, to_lch,  # noqa: E402
                           TWIN, CLOSE)

FILLER = {"quality", "innovative", "innovation", "solutions", "passion", "passionate", "excellence",
          "premium", "world-class", "best", "leading", "synergy", "seamless", "cutting-edge",
          "empower", "empowering", "unlock", "elevate", "journey", "holistic", "vibrant"}
VAGUE_MEANING = {"growth", "connection", "connections", "synergy", "excellence", "innovation",
                 "progress", "unity", "future", "dynamism", "harmony", "vision"}
GHANA_FOLKLORE = ("kente", "adinkra", "ewe kete", "goldweight", "asafo", "akuaba", "stool")
RIGHTS_OK = {"permission-granted", "original-inspired", "owner-is-custodian", "not-commercial"}


def lch(hexv):
    return to_lch(rgb_to_oklab(hex_to_rgb(hexv)))


def words(s):
    return re.findall(r"[A-Za-zÀ-ɏɐ-ʯ'-]+", s or "")


class Report:
    def __init__(self):
        self.items = []

    def add(self, level, area, msg):
        self.items.append({"level": level, "area": area, "message": msg})

    def ok(self, area, msg):
        self.add("PASS", area, msg)

    def warn(self, area, msg):
        self.add("WARN", area, msg)

    def fail(self, area, msg):
        self.add("FAIL", area, msg)


def check_idea(b, r):
    s = b.get("sentence", "")
    if not s:
        return r.fail("idea", "no one-sentence idea. Write it before anything is drawn.")
    n = len(words(s))
    (r.ok if n <= 25 else r.warn)("idea", f"sentence is {n} words (aim for 25 or fewer)")
    filler = sorted({w.lower() for w in words(s)} & FILLER)
    if filler:
        r.warn("idea", f"sentence leans on filler words: {', '.join(filler)}. Replace them with a fact only this business owns.")
    facts = b.get("facts", [])
    sourced = [f for f in facts if f.get("source")]
    if len(sourced) < 2:
        r.fail("idea", f"{len(sourced)} sourced facts. Ground the sentence in at least two facts with sources.")
    else:
        r.ok("idea", f"{len(sourced)} sourced facts behind the sentence")


def check_symbol(b, r, base):
    sym = b.get("symbol", {})
    m = sym.get("meaning", "")
    if not m:
        r.fail("symbol", "no spoken meaning for the symbol. State what it means in one short line.")
    else:
        n = len(words(m))
        (r.ok if n <= 12 else r.warn)("symbol", f"meaning is {n} words: \"{m}\"")
        vague = sorted({w.lower() for w in words(m)} & VAGUE_MEANING)
        if vague:
            r.warn("symbol", f"meaning uses abstract words ({', '.join(vague)}). If it 'represents growth and connection', go back to the sentence.")
    for key, path in (b.get("logos") or {}).items():
        if not os.path.exists(os.path.join(base, path)):
            r.fail("symbol", f"logo file missing: {key} -> {path}")
    if b.get("logos"):
        r.ok("symbol", f"{len(b['logos'])} logo files present")


def check_routes(b, r):
    d = b.get("directions", [])
    chosen = [x for x in d if x.get("chosen")]
    if len(d) < 3:
        r.warn("routes", f"{len(d)} directions recorded. Show three before committing.")
    else:
        r.ok("routes", f"{len(d)} directions considered")
    if len(chosen) != 1:
        r.fail("routes", "exactly one direction must be marked chosen")


def check_colour(b, r):
    cols = b.get("colours", [])
    ink, paper, accent = b.get("ink"), b.get("paper"), b.get("accent")
    if not (ink and paper and accent):
        return r.fail("colour", "ink, paper and accent must all be set")
    total = sum(c.get("ratio", 0) for c in cols)
    (r.ok if abs(total - 100) <= 1 else r.fail)("colour", f"colour ratios add to {total}%")
    if len(cols) > 6:
        r.warn("colour", f"{len(cols)} colours. Six or fewer keeps the system usable.")
    acc_ratio = next((c.get("ratio", 0) for c in cols if c.get("hex", "").upper() == accent.upper()), None)
    if acc_ratio and acc_ratio > 25:
        r.warn("colour", f"accent covers {acc_ratio}%. A spotlight works best on a small area.")
    cip = contrast(ink, paper)
    (r.ok if cip >= 7 else (r.warn if cip >= 4.5 else r.fail))("colour", f"ink on paper {cip:.2f}:1 (7 ideal, 4.5 minimum)")
    cia = contrast(ink, accent)
    (r.ok if cia >= 4.5 else r.fail)("colour", f"ink on accent {cia:.2f}:1 (4.5 for body text)")
    cap = contrast(accent, paper)
    if cap < 3:
        r.warn("colour", f"accent on paper {cap:.2f}:1: never use accent for text on paper")
    elif cap < 4.5:
        r.ok("colour", f"accent on paper {cap:.2f}:1: large type only (24 px and up)")
    else:
        r.ok("colour", f"accent on paper {cap:.2f}:1")
    comps = (b.get("market") or {}).get("competitors", [])
    if not comps:
        return r.warn("colour", "no measured competitor colours. Run the market scan before choosing a colour.")
    best = None
    for c in comps:
        for hx in c.get("hex", []):
            d = delta_e_ok(accent, hx)
            if best is None or d < best[0]:
                best = (d, c["name"], hx)
    d, name, hx = best
    if d < TWIN:
        r.fail("colour", f"accent {accent} is a twin of {name} {hx} (deltaE_OK {d:.3f}). Move.")
    elif d < CLOSE:
        r.warn("colour", f"accent {accent} is a close relative of {name} {hx} (deltaE_OK {d:.3f}).")
    else:
        r.ok("colour", f"accent {accent} is distinct from {len(comps)} competitors (nearest {name}, deltaE_OK {d:.3f})")


def _is(hexv, hmin, hmax, cmin, cmax, lmin, lmax):
    L, C, h = lch(hexv)
    return hmin <= h <= hmax and cmin <= C <= cmax and lmin <= L <= lmax


def check_defaults(b, r):
    hexes = [c["hex"] for c in b.get("colours", []) if c.get("hex")]
    disp = (b.get("type") or {}).get("display", {})
    sym = b.get("symbol", {})
    world = b.get("world", {})
    motifs = [m.lower() for m in world.get("motifs", [])]
    cultural = (b.get("cultural") or {}).get("motifs_used", [])

    found = {}
    a = []
    if any(_is(h, 60, 100, 0.008, 0.045, 0.9, 1.0) for h in hexes): a.append("cream ground")
    if any(_is(h, 30, 62, 0.07, 0.17, 0.45, 0.72) for h in hexes): a.append("terracotta accent")
    if disp.get("classification") == "serif": a.append("serif name")
    if sym.get("kind") == "line-icon": a.append("line-drawn icon")
    found["artisan"] = a
    s = []
    if any(_is(h, 280, 320, 0.1, 0.4, 0.3, 0.8) for h in hexes) and any(_is(h, 230, 275, 0.1, 0.4, 0.3, 0.8) for h in hexes):
        s.append("purple and blue together")
    if disp.get("case") == "lower" and disp.get("shape") == "rounded": s.append("lowercase rounded name")
    if sym.get("kind") == "abstract-blob": s.append("abstract blob")
    if world.get("gradient") == "purple-blue": s.append("purple to blue gradient")
    found["startup"] = s
    m = []
    if sym.get("kind") == "monogram": m.append("single-letter mark")
    if sym.get("enclosure") in ("circle", "square"): m.append("letter in a shape")
    found["monogram"] = m
    lx = []
    if any(_is(h, 0, 360, 0, 0.03, 0, 0.2) for h in hexes): lx.append("black ground")
    if any(_is(h, 70, 100, 0.06, 0.15, 0.55, 0.8) for h in hexes): lx.append("gold")
    if disp.get("case") == "upper" and disp.get("weight", 400) <= 300: lx.append("thin capitals")
    if disp.get("tracking") == "wide": lx.append("wide letter-spacing")
    found["luxury"] = lx
    af = []
    if any(k in mm for mm in motifs for k in ("kente-stripe", "adinkra-scatter", "mudcloth-pattern", "tribal")):
        af.append("traditional pattern used as decoration")
    if sum(_is(h, 40, 75, 0.04, 0.13, 0.3, 0.6) for h in hexes) >= 2: af.append("earth browns")
    if disp.get("style_tag") in ("tribal", "african-style", "safari"): af.append("'African-style' display font")
    if sym.get("kind") in ("africa-map", "mask", "baobab", "sunset", "drum"): af.append("continent cliche in the symbol")
    if motifs and not cultural: af.append("motifs with no recorded meaning")
    found["generic-afro"] = af

    for name, feats in found.items():
        if len(feats) >= 3:
            r.fail("defaults", f"looks like the {name} default ({', '.join(feats)}). Go back to the sentence.")
        elif len(feats) == 2:
            r.warn("defaults", f"two features of the {name} default ({', '.join(feats)}). One more and it is generic.")
        else:
            r.ok("defaults", f"clear of the {name} default" + (f" (has: {feats[0]})" if feats else ""))


def check_type(b, r, base):
    t = b.get("type") or {}
    markets = b.get("markets", [])
    if not t:
        return r.fail("type", "no type roles set")
    try:
        from glyph_check import SETS, GROUPS, load_cmap, check
    except Exception as e:
        return r.warn("type", f"glyph check unavailable: {e}")
    need = []
    for mk in markets:
        need += GROUPS.get(mk, [mk] if mk in SETS else [])
    need = list(dict.fromkeys(need))
    if not need:
        return r.warn("type", "no markets set, so no language check ran. Add e.g. \"markets\": [\"ghana\"].")
    for role, spec in t.items():
        f = spec.get("file")
        if not f:
            r.warn("type", f"{role}: no font file given, cannot check letters")
            continue
        path = f if os.path.isabs(f) else os.path.join(base, f)
        if not os.path.exists(path):
            r.fail("type", f"{role}: font file missing: {f}")
            continue
        fam, cmap = load_cmap(path)
        gaps = {k: check(cmap, SETS[k]["chars"]) for k in need}
        gaps = {k: v for k, v in gaps.items() if v}
        if not gaps:
            r.ok("type", f"{role} ({spec.get('family', fam)}) sets every {', '.join(markets)} letter and sign checked")
        else:
            summary = "; ".join(f"{SETS[k]['label']}: {''.join(v)}" for k, v in gaps.items())
            fb = spec.get("fallback")
            level = r.warn if (role != "body" or fb) else r.fail
            level("type", f"{role} ({spec.get('family', fam)}) lacks {summary}" +
                  (f". Fallback for local-language copy: {fb}" if fb else ". Name a fallback font that has them."))


def check_culture(b, r):
    c = b.get("cultural") or {}
    used = c.get("motifs_used", [])
    if not used:
        return r.ok("culture", "no traditional motif used" + (f" ({c.get('note')})" if c.get("note") else ""))
    for m in used:
        name = m.get("name", "?")
        missing = [k for k in ("origin", "meaning", "status") if not m.get(k)]
        if missing:
            r.fail("culture", f"motif '{name}' lacks: {', '.join(missing)}")
            continue
        ghana = any(k in (name + " " + m.get("origin", "")).lower() for k in GHANA_FOLKLORE) or "ghana" in m.get("origin", "").lower()
        if m["status"] in RIGHTS_OK:
            r.ok("culture", f"motif '{name}': {m['status']}")
        elif ghana:
            r.fail("culture", f"motif '{name}' is Ghanaian folklore (Act 690). Commercial branding needs National Folklore Board permission, "
                              f"or redraw from the meaning as an original. Status now: {m['status']}")
        else:
            r.warn("culture", f"motif '{name}' status '{m['status']}'. Check local law and the source community.")
        if m.get("sacred"):
            r.warn("culture", f"motif '{name}' is marked sacred or restricted. Do not use it as decoration.")


def check_tests(b, r, base):
    t = b.get("tests") or {}
    s = t.get("stress_sheet")
    if s and os.path.exists(os.path.join(base, s)):
        r.ok("tests", "stress sheet present")
    else:
        r.warn("tests", "no stress sheet. Run scripts/stress_test.py on the logo.")
    bt = t.get("blind") or {}
    if bt.get("status") == "done" and bt.get("answers"):
        r.ok("tests", f"blind test done with {len(bt['answers'])} answers")
    else:
        r.warn("tests", "blind test not run yet. Show the board to a fresh reader (see references/blind-test.md).")


def check_voice(b, r):
    v = b.get("voice") or {}
    if v.get("is") and v.get("is_not"):
        r.ok("voice", f"voice set: {len(v['is'])} traits, {len(v['is_not'])} boundaries")
    else:
        r.warn("voice", "voice needs both 'is' and 'is_not'")


def evaluate(brand, base):
    r = Report()
    check_idea(brand, r)
    check_symbol(brand, r, base)
    check_routes(brand, r)
    check_colour(brand, r)
    check_defaults(brand, r)
    check_type(brand, r, base)
    check_culture(brand, r)
    check_tests(brand, r, base)
    check_voice(brand, r)
    return r.items


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("brand")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--json")
    args = ap.parse_args()
    with open(args.brand, encoding="utf-8") as f:
        brand = json.load(f)
    base = os.path.dirname(os.path.abspath(args.brand))
    items = evaluate(brand, base)
    for it in items:
        print(f"{it['level']:4}  {it['area']:8}  {it['message']}")
    counts = {lv: sum(1 for i in items if i["level"] == lv) for lv in ("PASS", "WARN", "FAIL")}
    print(f"\n{counts['PASS']} pass, {counts['WARN']} warn, {counts['FAIL']} fail")
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump({"items": items, "counts": counts}, f, ensure_ascii=False, indent=1)
    if counts["FAIL"] or (args.strict and counts["WARN"]):
        sys.exit(1)


if __name__ == "__main__":
    main()
