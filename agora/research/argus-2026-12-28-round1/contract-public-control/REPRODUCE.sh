#!/usr/bin/env bash
set -euo pipefail
# Supply separately acquired read-only Git checkout with both audited commits.
: "${AGORA_GIT:?path to hayalows/Skills checkout with pinned commits}"
here=$(cd "$(dirname "$0")" && pwd)
D=$(mktemp -d); mkdir "$D/b1-src" "$D/c1-src"; cp "$here"/controls/* "$D"/
git -C "$AGORA_GIT" archive 0e77c5b1f03cb86ca165f1b7038dde5511cf4e49 agora/scripts/capsule-lab agora/scripts/cli-v1.mjs agora/scripts/agora.mjs agora/package.json | tar -xC "$D/b1-src"
git -C "$AGORA_GIT" archive 808fc9d41e8178437ea462041a2759b56bb8aafc agora/scripts/data-relay-lab agora/scripts/capsule-lab/common.mjs agora/scripts/capsule-lab/witness.mjs agora/scripts/cli-v1.mjs agora/scripts/agora.mjs agora/package.json | tar -xC "$D/c1-src"
(cd "$D"; python3 contract_model.py > reference-results.json; python3 contract_controls.py > run.log; node projection-unit.mjs > projection-results.json; python3 -c 'import json;print({k:json.load(open("candidate-controls.json"))[k] for k in ("passed","total","cli_calls")}); print({k:json.load(open("projection-results.json"))[k] for k in ("passed","total")})')
printf 'Study directory: %s\n' "$D"
