#!/bin/sh
# Run from the repository root. The current harness and training set stay fixed.
set -eu
root=$(pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
baseline=19680ab4212fd445191fb360986e4b52d3577312
git clone -q --local --no-hardlinks --no-checkout . "$work/control"
(
  cd "$work/control"
  git checkout -q --detach "$baseline"
  node "$root/lab/applied/run.mjs"
) > "$work/control.txt"
node lab/applied/run.mjs > "$work/current.txt"
cat "$work/control.txt" "$work/current.txt"
# First lines are installation receipts. Compare outcomes only.
tail -n +2 "$work/control.txt" > "$work/reference"
tail -n +2 "$work/current.txt" > "$work/candidate"
diff -u "$work/reference" "$work/candidate"
