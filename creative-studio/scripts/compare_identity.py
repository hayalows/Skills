"""Compare frozen marks and palette roles across project roots for a visual review."""
import argparse
from itertools import combinations
import json
from pathlib import Path

import numpy as np
from PIL import Image

from production import package, project_spec, transaction
from production_render import open_png


def mask(data):
    alpha = open_png(data).getchannel("A")
    if not alpha.getbbox():
        raise ValueError("Empty symbol")
    alpha = alpha.crop(alpha.getbbox())
    alpha.thumbnail((44, 44), Image.Resampling.LANCZOS)
    square = Image.new("L", (48, 48))
    square.paste(alpha, ((48-alpha.width)//2, (48-alpha.height)//2))
    return np.asarray(square) >= 128


def comparison(left, right):
    left_name, left_mask, left_colors = left
    right_name, right_mask, right_colors = right
    overlap = float(np.sum(left_mask & right_mask)/np.sum(left_mask | right_mask))
    hits = []
    for lrole, lhex in left_colors.items():
        lr = np.array([int(lhex[i:i+2], 16) for i in (1, 3, 5)], dtype=float)
        for rrole, rhex in right_colors.items():
            rr = np.array([int(rhex[i:i+2], 16) for i in (1, 3, 5)], dtype=float)
            delta = float(np.linalg.norm(lr-rr))
            if delta <= 32:
                hits.append({"left": [lrole, lhex], "right": [rrole, rhex], "rgb_distance": round(delta, 1)})
    return {"left": left_name, "right": right_name, "silhouette_overlap": round(overlap, 3),
            "near_palette_pairs": sorted(hits, key=lambda record: record["rgb_distance"])}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("roots", type=Path, nargs="+")
    args = parser.parse_args()
    if len(args.roots) < 2:
        parser.error("Supply at least two different project roots")
    signatures = []
    seen = set()
    for root in args.roots:
        root = root.resolve(strict=True)
        if root in seen:
            parser.error("Compare each workspace once")
        seen.add(root)
        with transaction(root) as db:
            master, pngs = package(root, root/".kiln", project_spec(root), db)
        info = master["identity"]
        signatures.append((info["name"], mask(pngs["symbol"]), info["colors"]))
    ranked = sorted((comparison(*pair) for pair in combinations(signatures, 2)),
                    key=lambda row: row["silhouette_overlap"], reverse=True)
    result = {"method": "Centered aspect-preserving alpha masks; RGB palette candidates within 32 channel units",
              "limitation": "Shape and RGB cues only. Judge construction motif, meaning, typography and use in context.",
              "pairs": ranked}
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
