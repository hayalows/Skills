#!/usr/bin/env bash
# Goldweight end-to-end test: runs every script on the OffScript example and
# checks that the failure fixtures really fail.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${GOLDWEIGHT_OUT:-examples/offscript/out}"
pass=0; fail=0
ok()  { echo "PASS  $1"; pass=$((pass+1)); }
bad() { echo "FAIL  $1"; fail=$((fail+1)); }

# 1. glyph check: Anton must set every Ghana and Nigeria letter; Instrument Serif must not
if python3 scripts/glyph_check.py assets/fonts/Anton-Regular.ttf --sets ghana,nigeria >/dev/null; then ok "Anton sets Ghana and Nigeria letters"; else bad "Anton glyph check"; fi
if python3 scripts/glyph_check.py assets/fonts/InstrumentSerif-Regular.ttf --sets ghana >/dev/null; then bad "Instrument Serif should miss the cedi and Twi letters"; else ok "Instrument Serif correctly reported missing cedi and Twi letters"; fi

# 2. colour engine: OffScript's old yellow is a twin, the new pink is distinct
python3 scripts/colour_engine.py --map assets/data/ghana-colour-map.json --candidate "#FFD63B" --candidate "#FF1A9D" \
  --ink "#141414" --paper "#FAF4E7" --svg "$OUT/colour-wheel.svg" --json "$OUT/colour.json" > "$OUT/colour.txt"
python3 - "$OUT/colour.json" <<'EOF' && ok "colour engine verdicts (yellow twin, pink distinct)" || bad "colour engine verdicts"
import json, sys
c = {x["candidate"]: x["verdict"] for x in json.load(open(sys.argv[1]))["candidates"]}
assert c["#FFD63B"].startswith("TWIN"), c
assert c["#FF1A9D"].startswith("DISTINCT"), c
EOF

# 3. stress test
python3 scripts/stress_test.py examples/offscript/logo-ink.svg --ink "#141414" --paper "#FAF4E7" --accent "#FF1A9D" --out "$OUT/stress" >/dev/null
[ -s "$OUT/stress/sheet.png" ] && ok "stress sheet rendered" || bad "stress sheet missing"

# 4. checker on the example: no FAIL
if python3 scripts/check_brand.py examples/offscript/brand.json --json "$OUT/checks.json" >/dev/null; then ok "OffScript example has no FAIL"; else bad "OffScript example has a FAIL"; fi

# 5. checker on fixtures: must fail, for the expected reasons
python3 scripts/check_brand.py tests/fixtures/generic-afro.json --json /tmp/gw_afro.json >/dev/null && bad "generic-afro fixture passed" || true
python3 - <<'EOF' && ok "generic Afro default and uncleared kente caught" || bad "generic Afro fixture reasons"
import json
items = json.load(open("/tmp/gw_afro.json"))["items"]
fails = [i for i in items if i["level"] == "FAIL"]
assert any(i["area"] == "defaults" and "generic-afro" in i["message"] for i in fails)
assert any(i["area"] == "culture" and "Act 690" in i["message"] for i in fails)
EOF
python3 scripts/check_brand.py tests/fixtures/telco-twin.json --json /tmp/gw_twin.json >/dev/null && bad "telco-twin fixture passed" || true
python3 - <<'EOF' && ok "telco twin colour caught" || bad "telco twin fixture reasons"
import json
items = json.load(open("/tmp/gw_twin.json"))["items"]
assert any(i["level"] == "FAIL" and "twin of MTN" in i["message"] for i in items)
EOF

# 6. render board and book
python3 scripts/render.py examples/offscript/brand.json --out "$OUT" --pages >/dev/null
[ -s "$OUT/board.png" ] && ok "board rendered" || bad "board missing"
[ -s "$OUT/book.pdf" ] && ok "book rendered" || bad "book missing"
n=$(ls "$OUT/pages" | wc -l | tr -d ' ')
[ "$n" -eq 16 ] && ok "16 book pages" || bad "expected 16 book pages, got $n"

echo
echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ]
