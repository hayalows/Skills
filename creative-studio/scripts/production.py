#!/usr/bin/env python3
"""Persistent edition of one identity project. Run with --help for commands."""
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

from production_render import compose, cv2, encode, open_png, render_scene, renderer, svg_render

ROLES = {"primary", "symbol", "wordmark", "alternate", "mono", "reversed"}
IDENTIFIER = re.compile(r"[a-z][a-z0-9_-]{0,63}")
REVIEW_KEYS = {"identity", "layout", "material", "brief_fit"}
RECIPE_VERSION = 1
SCENE_TYPES = {".png", ".jpg", ".jpeg", ".svg"}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, allow_nan=False).encode("utf-8")


def read(root, name):
    if not isinstance(name, str) or Path(name).is_absolute() or not name:
        raise ValueError("Expected a relative project path")
    target = (root/name).resolve()
    if not target.is_relative_to(root) or not target.is_file() or target.stat().st_size > 45_000_000:
        raise ValueError(f"Missing or invalid project file {name}")
    return target.read_bytes()


def load(root, name):
    return json.loads(read(root, name))


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def text_value(value):
    return isinstance(value, str) and bool(value.strip())


def require_identifier(value):
    if not isinstance(value, str) or not IDENTIFIER.fullmatch(value):
        raise ValueError(f"Invalid identifier {value!r}")
    return value


def project_spec(root):
    project = load(root, "project.json")
    require_identifier(project["id"])
    if not all(text_value(project.get(k)) for k in ("name", "brief", "category")):
        raise ValueError("Project needs a name, brief and category")
    applications = project["applications"]
    if not isinstance(applications, list) or not 1 <= len(applications) <= 100:
        raise ValueError("Declare between 1 and 100 applications")
    requested = project.get("requested_count", len(applications))
    if type(requested) is not int or requested != len(applications):
        raise ValueError("Requested count must match declared standalone applications")
    ids = set()
    for app in applications:
        app_id = require_identifier(app["id"])
        if app_id in ids:
            raise ValueError(f"Duplicate application {app_id}")
        ids.add(app_id)
        if not text_value(app.get("title")) or not isinstance(app.get("layers"), list) or not app["layers"]:
            raise ValueError(f"Application {app_id} needs a title and master placement")
        if len(app["size"]) != 2 or any(type(n) is not int or not 128 <= n <= 4500 for n in app["size"]):
            raise ValueError(f"Invalid dimensions for {app_id}")
        if Path(app["base"]).suffix.lower() not in SCENE_TYPES:
            raise ValueError(f"Unsupported scene file for {app_id}")
    return project


def project_contract(project):
    return {"id": project["id"], "name": project["name"], "category": project["category"],
            "brief": project["brief"],
            "applications": [[app["id"], app["title"]] for app in project["applications"]]}


def source_identity(root):
    identity = load(root, "identity.json")
    if not text_value(identity.get("name")) or not text_value(identity.get("voice")):
        raise ValueError("Identity needs an exact name and brand voice")
    if not isinstance(identity.get("assets"), dict) or not ROLES <= identity["assets"].keys():
        raise ValueError("Identity requires primary, symbol, wordmark, alternate, mono and reversed assets")
    for key in ("colors", "typography"):
        values = identity.get(key)
        if not isinstance(values, dict) or not values or any(not text_value(v) for v in values.values()):
            raise ValueError(f"Identity needs {key} specifications")
    if any(not re.fullmatch(r"#[\da-fA-F]{6}", c) for c in identity["colors"].values()):
        raise ValueError("Use six-digit hexadecimal identity colours")
    for key in ("graphic_devices", "approved_copy", "usage_rules"):
        values = identity.get(key)
        if not isinstance(values, list) or not values or any(not text_value(v) for v in values):
            raise ValueError(f"Identity needs {key}")
    sources = {}
    for role, filename in identity["assets"].items():
        require_identifier(role)
        if Path(filename).suffix.lower() != ".svg":
            raise ValueError(f"{role} must be an outlined SVG")
        sources[role] = read(root, filename)
    return identity, sources


@contextmanager
def transaction(root):
    work = root/".kiln"
    work.mkdir(exist_ok=True)
    with sqlite3.connect(work/"state.sqlite", timeout=180) as connection:
        connection.execute("BEGIN IMMEDIATE")
        connection.execute("""CREATE TABLE IF NOT EXISTS candidate (
          app TEXT NOT NULL, recipe TEXT NOT NULL, output TEXT NOT NULL,
          receipt TEXT NOT NULL, PRIMARY KEY(app, recipe))""")
        connection.execute("""CREATE TABLE IF NOT EXISTS review (
          seq INTEGER PRIMARY KEY, app TEXT NOT NULL, recipe TEXT NOT NULL,
          output TEXT NOT NULL, verdict TEXT NOT NULL, notes TEXT NOT NULL)""")
        connection.execute("""CREATE TABLE IF NOT EXISTS project_lock (
          id INTEGER PRIMARY KEY CHECK(id=1), fingerprint TEXT NOT NULL)""")
        connection.execute("""CREATE TABLE IF NOT EXISTS failure (
          seq INTEGER PRIMARY KEY, app TEXT NOT NULL, observation TEXT NOT NULL,
          timestamp TEXT NOT NULL)""")
        yield connection


def freeze(root, work, project, db):
    identity, sources = source_identity(root)
    if identity["name"] != project["name"]:
        raise ValueError("Project name differs from canonical name")
    existing = db.execute("SELECT fingerprint FROM project_lock WHERE id=1").fetchone()
    if existing:
        return package(root, work, project, db)[0]
    target = work/"master"
    if target.exists():
        # A crash can occur after the atomic rename and before SQLite commits.
        orphan = load(target, "lock.json")
        metadata = {key: value for key, value in orphan.items() if key != "fingerprint"}
        fingerprint = digest(canonical(metadata))
        if orphan["fingerprint"] != fingerprint:
            raise ValueError("Interrupted master receipt does not match its contents")
        db.execute("INSERT INTO project_lock VALUES (1, ?)", (fingerprint,))
        return package(root, work, project, db)[0]
    with tempfile.TemporaryDirectory(dir=work) as tmp:
        stage = Path(tmp)/"master"
        stage.mkdir()
        assets = {}
        for role, data in sources.items():
            raster = svg_render(data, outline=True)
            if not raster.getchannel("A").getbbox() or raster.getchannel("A").getextrema()[0] == 255:
                raise ValueError(f"{role} needs visible vector artwork on transparency")
            png = encode(raster)
            (stage/f"{role}.svg").write_bytes(data)
            (stage/f"{role}.png").write_bytes(png)
            assets[role] = {"svg": digest(data), "png": digest(png)}
        receipt = {"project": project_contract(project), "identity": identity,
                   "assets": assets, "renderer": renderer()}
        fingerprint = digest(canonical(receipt))
        write_json(stage/"lock.json", dict(receipt, fingerprint=fingerprint))
        db.execute("INSERT INTO project_lock VALUES (1, ?)", (fingerprint,))
        stage.rename(target)
    return dict(receipt, fingerprint=fingerprint)


def package(root, work, project, db):
    original = db.execute("SELECT fingerprint FROM project_lock WHERE id=1").fetchone()
    if original is None:
        raise ValueError("Lock the canonical identity before rendering or reviewing")
    identity, sources = source_identity(root)
    master = work/"master"
    frozen = load(master, "lock.json")
    metadata = {k: v for k, v in frozen.items() if k != "fingerprint"}
    if original != (digest(canonical(metadata)),) or frozen["fingerprint"] != original[0]:
        raise ValueError("Frozen identity receipt changed")
    if frozen["identity"] != identity or frozen["project"] != project_contract(project):
        raise ValueError("Locked identity, brief or application roster changed; restore it or create a new project")
    assets = {}
    for role, source in sources.items():
        expected = frozen["assets"][role]
        outline = read(master, f"{role}.svg")
        png = read(master, f"{role}.png")
        if digest(outline) != expected["svg"] or digest(source) != expected["svg"] or digest(png) != expected["png"]:
            raise ValueError(f"Master {role} changed")
        assets[role] = png
    return frozen, assets


def recipe(root, app, frozen):
    files = {app["base"]}
    for layer in app["layers"]:
        if layer["asset"] not in frozen["assets"]:
            raise ValueError(f"Unknown master asset {layer['asset']}")
        files.update(layer[key] for key in ("occlusion", "displacement") if key in layer)
    inputs = {name: read(root, name) for name in sorted(files)}
    specification = {"version": RECIPE_VERSION, "app": app, "identity": frozen["fingerprint"],
                     "inputs": {name: digest(data) for name, data in inputs.items()}}
    return digest(canonical(specification)), inputs, specification


def build_candidate(root, work, db, app, frozen, assets):
    key, inputs, specification = recipe(root, app, frozen)
    app_id = app["id"]
    row = db.execute("SELECT output, receipt FROM candidate WHERE app=? AND recipe=?", (app_id, key)).fetchone()
    if row and valid_png(work, app_id, row[0]):
        return {"id": app_id, "status": "reused", **json.loads(row[1])}
    size = tuple(app["size"])
    canvas = render_scene(app["base"], inputs[app["base"]], size)
    evidence = []
    for layer in app["layers"]:
        masks = {}
        for kind in ("occlusion", "displacement"):
            if kind in layer:
                mask = open_png(inputs[layer[kind]]).convert("L")
                if mask.size != size:
                    raise ValueError(f"{kind} must have scene dimensions")
                masks[kind] = np.asarray(mask)
        role = layer["asset"]
        details = compose(canvas, open_png(assets[role]), layer, masks)
        evidence.append({"asset": role, "source": frozen["assets"][role], **details})
    png = encode(Image.fromarray(canvas))
    output = digest(png)
    directory = work/"output"/app_id
    directory.mkdir(parents=True, exist_ok=True)
    target = directory/f"{output}.png"
    with tempfile.NamedTemporaryFile(dir=directory, delete=False) as stage:
        stage.write(png)
    Path(stage.name).replace(target)
    receipt = {"output": output, "path": target.relative_to(root).as_posix(), "recipe": key,
               "dimensions": list(size), "layers": evidence, "specification": specification,
               "backend": "opencv" if cv2 is not None else "numpy", "renderer": renderer()}
    db.execute("INSERT OR REPLACE INTO candidate VALUES (?, ?, ?, ?)",
               (app_id, key, output, canonical(receipt).decode()))
    return {"id": app_id, "status": "rendered", **receipt}


def valid_png(work, app, output):
    try:
        return digest(read(work, f"output/{app}/{output}.png")) == output
    except ValueError:
        return False


def current(root, work, db, project, frozen):
    rows = []
    for app in project["applications"]:
        app_id = app["id"]
        failure = db.execute("SELECT observation FROM failure WHERE app=? ORDER BY seq DESC LIMIT 1",
                             (app_id,)).fetchone()
        try:
            key, _, _ = recipe(root, app, frozen)
        except (ValueError, KeyError, TypeError) as error:
            rows.append({"id": app_id, "status": "blocked", "reason": str(error)})
            continue
        row = db.execute("SELECT output, receipt FROM candidate WHERE app=? AND recipe=?", (app_id, key)).fetchone()
        if row is None:
            prior = db.execute("SELECT 1 FROM candidate WHERE app=?", (app_id,)).fetchone()
            rows.append({"id": app_id, "status": "stale" if prior else "pending",
                         "last_build_failure": failure[0] if failure else None})
            continue
        output, receipt = row
        review = db.execute("""SELECT verdict, notes FROM review
          WHERE app=? AND recipe=? AND output=? ORDER BY seq DESC LIMIT 1""", (app_id, key, output)).fetchone()
        status = (review[0] if review else "review-pending") if valid_png(work, app_id, output) else "damaged"
        rows.append({"id": app_id, "status": status, **json.loads(receipt),
                     "review": json.loads(review[1]) if review else None})
    accepted = [row for row in rows if row["status"] == "accepted"]
    unique = len({row["output"] for row in accepted})
    return {"project": project["name"], "expected": len(rows), "accepted": len(accepted),
            "unique_accepted": unique, "complete": unique == len(rows), "applications": rows}


def review_app(root, db, project, progress, evidence_path):
    entry = load(root, evidence_path)
    app = next((row for row in progress["applications"] if row["id"] == entry["app"]), None)
    if not app or app["status"] not in {"accepted", "rejected", "review-pending"} or app["output"] != entry.get("output"):
        raise ValueError("Review must reference intact current output bytes")
    verdict = entry.get("verdict")
    reviewer = entry.get("reviewer")
    checks = entry.get("checks")
    if verdict not in {"accepted", "rejected"} or not text_value(reviewer):
        raise ValueError("Review needs accepted/rejected verdict and an identified reviewer")
    if not isinstance(checks, dict) or set(checks) != REVIEW_KEYS:
        raise ValueError("Review requires identity, layout, material and brief_fit observations")
    for check in checks.values():
        if not isinstance(check, dict) or type(check.get("pass")) is not bool or not text_value(check.get("observation")):
            raise ValueError("Each review check needs a result and a specific observation")
    if (verdict == "accepted") != all(check["pass"] for check in checks.values()):
        raise ValueError("Review verdict must match its checks")
    entry["recorded_at"] = datetime.now(timezone.utc).isoformat()
    db.execute("INSERT INTO review(app,recipe,output,verdict,notes) VALUES (?, ?, ?, ?, ?)",
               (app["id"], app["recipe"], app["output"], verdict, canonical(entry).decode()))
    return {"project": project["name"], "app": app["id"], "status": verdict, "output": app["output"]}


def export(root, work, frozen, status, destination):
    if not status["complete"]:
        raise ValueError(f"Delivery gate: {status['unique_accepted']}/{status['expected']} unique approved applications")
    out = destination.resolve()
    if out.exists():
        raise ValueError("Export destination already exists")
    if out.is_relative_to(work):
        raise ValueError("Export outside the working state directory")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        stage = Path(temp)/"delivery"
        scenes = stage/"applications"
        scenes.mkdir(parents=True)
        for seq, row in enumerate(status["applications"], 1):
            data = read(root, row["path"])
            if digest(data) != row["output"]:
                raise ValueError(f"Rendered output changed during export: {row['id']}")
            (scenes/f"{seq:02d}-{row['id']}.png").write_bytes(data)
        master = stage/"identity"
        master.mkdir()
        for role, hashes in frozen["assets"].items():
            for ext, expected in hashes.items():
                name = f"{role}.{ext}"
                data = read(work/"master", name)
                if digest(data) != expected:
                    raise ValueError("Canonical asset changed during export")
                (master/name).write_bytes(data)
        write_json(master/"lock.json", frozen)
        write_json(stage/"receipt.json", status)
        for name in ("design.md", "brief.md", "research.md", "directions.md"):
            if (root/name).is_file():
                (stage/name).write_bytes(read(root, name))
        stage.rename(out)
    return {"status": "exported", "applications": status["expected"], "path": str(out)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("capabilities")
    for command in ("lock", "build", "status", "review", "export"):
        action = sub.add_parser(command)
        action.add_argument("root", type=Path)
        if command == "build":
            action.add_argument("--app", action="append", default=[])
        elif command == "review":
            action.add_argument("evidence", help="Project-relative review JSON")
        elif command == "export":
            action.add_argument("destination", type=Path)
    args = parser.parse_args()
    if args.command == "capabilities":
        return {"svg": renderer(), "warp": "opencv" if cv2 is not None else "numpy",
                "pillow": Image.__version__, "numpy": np.__version__,
                "opencv": cv2.__version__ if cv2 is not None else None,
                "ffmpeg": bool(shutil.which("ffmpeg"))}
    root = args.root.resolve(strict=True)
    project = project_spec(root)
    work = root/".kiln"
    if args.command == "build":
        chosen = set(args.app)
        if chosen - {app["id"] for app in project["applications"]}:
            raise ValueError("Unknown application")
        outputs = []
        for app in project["applications"]:
            if chosen and app["id"] not in chosen:
                continue
            # Commit each result so an interrupted batch can resume from the last item.
            with transaction(root) as db:
                frozen, assets = package(root, work, project, db)
                try:
                    outputs.append(build_candidate(root, work, db, app, frozen, assets))
                except (ValueError, OSError, KeyError, TypeError, subprocess.SubprocessError,
                        np.linalg.LinAlgError) as error:
                    outputs.append({"id": app["id"], "status": "failed", "reason": str(error)})
                    db.execute("INSERT INTO failure(app,observation,timestamp) VALUES (?, ?, ?)",
                               (app["id"], str(error), datetime.now(timezone.utc).isoformat()))
        return {"project": project["name"], "outputs": outputs}
    with transaction(root) as db:
        if args.command == "lock":
            return freeze(root, work, project, db)
        if args.command == "status" and db.execute("SELECT 1 FROM project_lock").fetchone() is None:
            return {"project": project["name"], "state": "awaiting-identity", "complete": False,
                    "expected": len(project["applications"]), "accepted": 0, "unique_accepted": 0,
                    "applications": [{"id": app["id"], "status": "pending"}
                                     for app in project["applications"]]}
        frozen, assets = package(root, work, project, db)
        progress = current(root, work, db, project, frozen)
        if args.command == "review":
            return review_app(root, db, project, progress, args.evidence)
        if args.command == "export":
            return export(root, work, frozen, progress, args.destination)
        return progress


if __name__ == "__main__":
    try:
        result = main()
        print(json.dumps(result, ensure_ascii=False, indent=2))
        if any(row["status"] == "failed" for row in result.get("outputs", [])):
            sys.exit(1)
    except (ValueError, OSError, TypeError, KeyError, sqlite3.Error, subprocess.SubprocessError) as error:
        print(f"Kiln production: {error}", file=sys.stderr)
        sys.exit(1)
