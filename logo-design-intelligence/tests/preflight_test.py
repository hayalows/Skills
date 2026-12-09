from pathlib import Path
import json, subprocess, sys, tempfile
ROOT = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d:
    for name, want in [("pass", True), ("fail", False)]:
        out = Path(d) / name
        proc = subprocess.run([sys.executable, str(ROOT/"scripts/audit_svg.py"), str(ROOT/"examples/fixtures"/(name+".svg")), "--out", str(out)], capture_output=True, text=True)
        result = json.loads((out/"audit.json").read_text())
        assert (proc.returncode == 0) == want, (name, proc.stdout, proc.stderr)
        assert (not result["flags"]) == want, result
print("Logo preflight pass and reject fixtures passed")
