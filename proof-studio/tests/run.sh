#!/usr/bin/env bash
# Render every example brief, then lint and analyse it. Fails on any lint FAIL.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$(mktemp -d)}"
mkdir -p "$OUT"
cd "$HERE/examples/briefs"
for brief in *.json; do
  python3 "$HERE/scripts/compose.py" "$brief" --out "$OUT" >/dev/null
  base="$OUT/${brief%.json}"
  python3 "$HERE/scripts/lint.py" "$base.layout.json" --strict >/dev/null || { echo "lint failed: $brief"; python3 "$HERE/scripts/lint.py" "$base.layout.json"; exit 1; }
  python3 "$HERE/scripts/analyse.py" "$base.png" --layout "$base.layout.json" --json "$base.analysis.json" >/dev/null
  echo "ok  $brief"
done
python3 "$HERE/scripts/overlay.py" "$OUT/01-swiss-axis-talk.png" "$OUT/overlay.png" --guides all >/dev/null
echo "all briefs rendered, linted and analysed in $OUT"
