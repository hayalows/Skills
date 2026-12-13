"""Verify the advisory batch interface using frozen file-level labels."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("folder")
parser.add_argument("model", choices=["e5small", "mini"])
args = parser.parse_args()
rows = json.loads((HERE.parent / "frontier/held.json").read_text())
prompts = [r["query"] for r in rows]
probes = ["Check missing glyphs in a font", "Verify the handover after a restart"]
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp) / "master-craft"
    receipt = json.loads(subprocess.check_output(
        ["node", "lab/install.mjs", tmp], cwd=HERE.parents[1]))

    def run(queries, fingerprint=receipt["fingerprint"]):
        return subprocess.run(
            [sys.executable, HERE / "offline.py", HERE / "find.py", args.folder,
             root, fingerprint, "--model", args.model], capture_output=True,
            input=json.dumps(queries), text=True)

    result = run(prompts + probes)
    result.check_returncode()
    obj = json.loads(result.stdout)
    assert obj["revision"] == receipt["revision"] and obj["model"] == args.model
    hits = obj["suggestions"]
    assert len(hits) == len(prompts) + len(probes)
    for batch in hits:
        assert len(batch) == len({h["path"] for h in batch}) == 6
        for hit in batch:
            assert hashlib.sha256((root / hit["path"]).read_bytes()).hexdigest() == hit["sha256"]
    paths = [[h["path"].removeprefix("library/") for h in batch] for batch in hits]
    assert "goldweight/scripts/glyph_check.py" in paths[-2]
    assert any(p.startswith("persistent-craft/") for p in paths[-1])
    ranks = [next((i + 1 for i, path in enumerate(batch) if path in row["paths"]), 0)
             for row, batch in zip(rows, paths)]
    metric = "standardized" if args.model == "e5small" else "reciprocal"
    observed = json.loads((HERE / f"{args.model}-held.json").read_text())["scores"][metric]
    print(args.model, "first", ranks.count(1), "within six", sum(map(bool, ranks)),
          "changed ranks from recorded run", sum(a != b for a,b in zip(ranks, observed["ranks"])))
    print("probes", paths[-2][0], paths[-1][0])
    assert run([]).returncode != 0
    wrong = run(probes, "0"*64)
    assert wrong.returncode and "Unexpected manifest fingerprint" in wrong.stderr
    (root / "library/goldweight/scripts/glyph_check.py").write_text("changed")
    altered = run(probes)
    assert altered.returncode and "Changed resource" in altered.stderr
    print("empty input, invalid digest and modified tool rejected")
