#!/usr/bin/env python3
"""Compare frozen Church layout predictions with manually read observations."""
from collections import Counter
from pathlib import Path
import hashlib
import json

HERE = Path(__file__).resolve().parent
FIELDS = ("focal","align","image_area","light_graphic")


def score(predictions, observed):
    targets = {case["id"]: case for case in observed}
    if len(targets) != len(observed) or set(targets) != {case["id"] for case in predictions}:
        raise ValueError("Holdout prediction and observation IDs must match one-to-one.")
    score_by_case = {}
    per_field = Counter()
    for case in predictions:
        actual = targets[case["id"]]
        flags = {field: case[field] == actual[field] for field in FIELDS}
        per_field.update(key for key, match in flags.items() if match)
        score_by_case[case["id"]] = flags
    return {
        "cases": score_by_case,
        "matches_by_field": {field: per_field[field] for field in FIELDS},
        "matches": sum(per_field.values()),
        "total": len(predictions)*len(FIELDS),
        "post_hoc_modal_matches": sum(Counter(c[f] for c in observed).most_common(1)[0][1] for f in FIELDS),
    }


if __name__ == "__main__":
    predictions = (HERE/"holdout-predictions.json").read_bytes()
    observed = json.loads((HERE/"holdout-observed.json").read_text())
    print(json.dumps(score(json.loads(predictions)["cases"], observed) | {
        "prediction_sha256": hashlib.sha256(predictions).hexdigest()
    },indent=2))
