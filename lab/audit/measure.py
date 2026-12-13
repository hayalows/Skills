"""Rebuild the pre-refoundation inventory from Git. Python 3.9+, standard library."""
import csv
import json
import math
import re
import subprocess
from collections import Counter
from pathlib import Path

BASE = "06c98a0959662ed4c60ec212318b8754cef5a2fe"
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
MATT = "collections/matt-pocock-skills/"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def read(path):
    return git("show", BASE + ":" + path).decode()


def inventory():
    files = {}
    for item in git("ls-tree", "-rlz", BASE).decode().split("\0"):
        if item:
            info, path = item.split("\t", 1)
            if info.split()[1] == "blob":
                files[path] = int(info.split()[-1])
    return files


def fields(d, front, files):
    if d + "routing.json" in files:
        return json.loads(read(d + "routing.json"))
    # Only the two baseline list forms are needed here. Never a runtime policy parser.
    policy = {}
    for name in ["complements", "conflicts_with", "roles", "allowed_modes"]:
        match = re.search(r"^  " + name + r":(.*(?:\n    - .*)*)", front, re.M)
        if match:
            policy[name] = re.findall(r"[a-z][a-z0-9-]*", match[1])
    return policy


def collect(files):
    with (HERE / "decisions.tsv").open(encoding="utf8") as stream:
        notes = {key: row for key, *row in csv.reader(stream, delimiter="\t")}
    mapping = json.loads((HERE / "map.json").read_text(encoding="utf8"))
    docs, rows, edges = {}, {}, set()
    for src in sorted(files):
        if not src.endswith("/SKILL.md") or "/versions/" in src:
            continue
        d = src[:-8]
        key = d.split("/")[-2]
        assert key not in docs and (src.startswith(MATT) or key in mapping)
        decision, value, needs = notes[key]
        family = mapping.get(key, decision)
        if src.startswith(MATT):
            decision = "external/" + d.split("/")[-3]
        front, body = read(src).split("---", 2)[1:]
        assert re.search(r"^name: " + re.escape(key) + r"\s*$", front, re.M)
        docs[key] = re.findall(r"[a-z0-9]+", body.lower())
        policy = fields(d, front, files)
        edges.update((key, target) for target in policy.get("complements", []))
        agent = d + "agents/openai.yaml"
        flag = "missing"
        if agent in files:
            match = re.search(r"allow_implicit_invocation:\s*(true|false)", read(agent))
            flag = match[1] if match else "unspecified"
        rows[key] = [family, decision, value, needs, files[src],
                     sum(p.startswith(d) and "/versions/" not in p for p in files),
                     "manual" if "disable-model-invocation: true" in front else "-",
                     flag, ", ".join(policy.get("complements", [])) or "-"]
    assert set(docs) == set(notes) and set(mapping) <= set(docs)
    return rows, docs, edges


def overlap(docs):
    words = {k: Counter(w for w in seq if len(w) >= 4) for k, seq in docs.items()}
    df = Counter(w for counts in words.values() for w in counts)
    vectors = {}
    shingles = {}
    for k, counts in words.items():
        vec = {w: (1 + math.log(n)) * math.log(len(words) / df[w]) for w, n in counts.items()}
        norm = math.sqrt(math.fsum(v*v for v in vec.values()))
        vectors[k] = {w: x / norm for w, x in vec.items()}
        seq = docs[k]
        shingles[k] = set(zip(*(seq[i:] for i in range(8))))
    for key, vec in vectors.items():
        cosine, peer = max((math.fsum(x * other.get(w, 0) for w, x in vec.items()), p)
                           for p, other in vectors.items() if p != key)
        repeats = set().union(*(v & shingles[key] for p, v in shingles.items() if p != key))
        yield key, f"{peer} {cosine:.2f}", len(repeats)


def main():
    files = inventory()
    rows, docs, edges = collect(files)
    for key, peer, duplicate in overlap(docs):
        rows[key].extend([peer, duplicate])
    groups = [[k for k, v in rows.items() if v[1].startswith("external/") == external]
              for external in [False, True]]
    mirror = sorted((a, b) for a, b in edges if a < b and (b, a) in edges)
    out = ["# Baseline skill inventory", "",
           f"Generated from `{BASE}` by `python3 lab/audit/measure.py`. See [method and decisions](README.md).",
           "", f"Advisory edges ({len(edges)}) include {len(mirror)} reciprocal pairs. " +
           ", ".join(f"{a} ↔ {b}" for a, b in mirror) + ".", ""]
    for label, keys in zip(["Top-level", "Matt Pocock"], groups):
        out.extend([f"## {label} ({len(keys)} entries, {sum(rows[k][4] for k in keys):,} bytes)", "",
                    "| Entry | Family | Treatment | Distinct use | Prerequisites for full value | Bytes | Files | Frontmatter | Implicit YAML | Complements | Nearest peer | Repeated 8-grams |",
                    "|---|---|---|---|---|---:|---:|---|---|---|---|---:|"])
        for k in sorted(keys, key=lambda x: (rows[x][0], x)):
            out.append("| " + " | ".join(map(str, [k, *rows[k]])) + " |")
        out.append("")
    (HERE / "inventory.md").write_text("\n".join(out), encoding="utf8")
    print("Matt tree", sum(p.startswith(MATT) for p in files), "files",
          sum(n for p, n in files.items() if p.startswith(MATT)), "bytes")
    print("Manual flags", Counter((r[6], r[7]) for r in rows.values()))
    print("Shared sequences", sum(r[-1] > 0 for r in rows.values()), "skills")


if __name__ == "__main__":
    main()
