"""Public CLI journey. Run: python creative-studio/tests/production_e2e.py"""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image

CLI = Path(__file__).resolve().parents[1]/"scripts"/"production.py"


def call(root, command, *args, failure=None):
    result = subprocess.run([sys.executable, str(CLI), command, str(root), *map(str, args)],
                            capture_output=True, text=True, timeout=120)
    if failure:
        assert result.returncode == 1 and failure in result.stderr, result
        return None
    assert result.returncode == 0, result.stderr or result.stdout
    return json.loads(result.stdout)


def write(root, name, data):
    (root/name).write_text(json.dumps(data), encoding="utf-8")


def scene(root, name, color):
    Image.new("RGB", (400, 330), color).save(root/name)


def fixture(root):
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" width="120" height="72">'
           '<path fill="#152F46" d="M6 7h108v18H25v22h89v18H6z"/></svg>')
    (root/"mark.svg").write_text(svg)
    scene(root, "sign.png", "#D6BE8E")
    scene(root, "other.png", "#DBCFBA")
    roles = ("primary", "symbol", "wordmark", "alternate", "mono", "reversed")
    write(root, "identity.json", {"name": "Fixture", "assets": {role: "mark.svg" for role in roles},
                                 "colors": {"ink": "#152F46"}, "typography": {"copy": "System"},
                                 "graphic_devices": ["Step"], "voice": "Plain", "approved_copy": ["Fixture"],
                                 "usage_rules": ["Allow room at the edges"]})
    placement = {"asset": "primary", "quad": [[90, 85], [286, 85], [286, 203], [90, 203]]}
    project = {"id": "fixture", "name": "Fixture", "brief": "Disposable CLI scenario",
               "category": "E2E", "requested_count": 2, "applications": [
                   {"id": name, "title": name.title(), "base": f"{name}.png",
                    "size": [400, 330], "layers": [placement]} for name in ("sign", "other")
               ]}
    write(root, "project.json", project)
    return project


def assess(root, app, output, accepts=True, failure=None):
    checks = {key: {"pass": True, "observation": "Synthetic E2E record testing the review boundary"}
              for key in ("identity", "layout", "material", "brief_fit")}
    checks["layout"]["pass"] = accepts
    write(root, "test-review.json",
          {"app": app, "output": output, "verdict": "accepted" if accepts else "rejected",
           "reviewer": "synthetic test", "checks": checks})
    return call(root, "review", "test-review.json", failure=failure)


def run(root):
    project = fixture(root)
    assert call(root, "status")["state"] == "awaiting-identity"
    call(root, "build", failure="Lock the canonical identity")
    frozen = call(root, "lock")
    with Image.open(root/".kiln/master/primary.png") as proof:
        assert proof.mode == "RGBA" and proof.getchannel("A").getextrema() == (0, 255)
    first = call(root, "build", "--app", "sign")["outputs"][0]
    assert first["status"] == "rendered"
    assert call(root, "lock") == frozen
    # Reproduce interruption after the frozen package rename and before database commit.
    with sqlite3.connect(root/".kiln/state.sqlite") as connection:
        connection.execute("DELETE FROM project_lock")
    assert call(root, "lock") == frozen
    assert [row["status"] for row in call(root, "status")["applications"]] == ["review-pending", "pending"]
    call(root, "export", root/"delivery", failure="0/2")
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: call(root, "build"), range(2)))
    assert all(result["outputs"][0]["status"] == "reused" for result in results)
    assert sorted(result["outputs"][1]["status"] for result in results) == ["rendered", "reused"]
    other = results[0]["outputs"][1]
    assess(root, "sign", first["output"])
    assess(root, "other", other["output"], False)
    call(root, "export", root/"delivery", failure="1/2")
    scene(root, "other.png", "#E2BF8B")
    assert call(root, "status")["applications"][1]["status"] == "stale"
    assert call(root, "build", "--app", "sign")["outputs"][0]["status"] == "reused"
    assess(root, "other", other["output"], failure="intact current output")
    latest = call(root, "build", "--app", "other")["outputs"][0]
    assess(root, "other", latest["output"])
    out = root/"delivery"
    assert call(root, "export", out)["applications"] == 2
    assert sorted(file.name for file in (out/"applications").iterdir()) == ["01-sign.png", "02-other.png"]

    path = root/latest["path"]
    png = path.read_bytes()
    path.write_bytes(b"damaged")
    call(root, "export", root/"bad-output", failure="1/2")
    path.write_bytes(png)
    master = root/".kiln/master/primary.png"
    canonical_png = master.read_bytes()
    master.write_bytes(b"damaged")
    call(root, "export", root/"bad-master", failure="Master primary changed")
    master.write_bytes(canonical_png)
    outline = root/"mark.svg"
    original_svg = outline.read_bytes()
    outline.write_bytes(original_svg.replace(b"#152F46", b"#152F47"))
    call(root, "export", root/"bad-source", failure="Master primary changed")
    outline.write_bytes(original_svg)

    project["requested_count"] = 3
    write(root, "project.json", project)
    call(root, "export", root/"bad-count", failure="Requested count")
    project["requested_count"] = 1
    other_app = project["applications"].pop()
    write(root, "project.json", project)
    call(root, "export", root/"bad-roster", failure="roster changed")
    project["requested_count"] = 2
    project["applications"].append(other_app)
    other_app["base"] = "sign.png"
    write(root, "project.json", project)
    duplicate = call(root, "build", "--app", "other")["outputs"][0]
    assert duplicate["output"] == first["output"]
    assess(root, "other", duplicate["output"])
    call(root, "export", root/"dupe", failure="1/2 unique approved")
    print("PASS: identity lock, transparency, interruption, concurrency, rejection, stale review, "
          "standalone export, tampering, requested count, frozen roster, duplicate artwork")


if __name__ == "__main__":
    with TemporaryDirectory(prefix="kiln-e2e-") as directory:
        run(Path(directory))
