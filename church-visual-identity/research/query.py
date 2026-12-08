#!/usr/bin/env python3
"""Query the inspected Church reference ledger without network access."""
import argparse
import csv
from pathlib import Path

TABLE = Path(__file__).with_name("visual-corpus.csv")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("terms", nargs="*", help="Case-insensitive terms; all must appear.")
    parser.add_argument("--split", choices=("development", "holdout"))
    parser.add_argument("--limit", type=int, default=15)
    args = parser.parse_args()
    with TABLE.open(newline="", encoding="utf-8") as file:
        rows = csv.DictReader(file)
        matched = [
            row for row in rows if (args.split is None or row["split"] == args.split)
            and all(term.casefold() in " ".join(row.values()).casefold() for term in args.terms)
        ]
    print(f"{len(matched)} matches")
    for row in matched[:args.limit]:
        print(f"{row['id']} | {row['title']} | {row['channel']}")
        print(f"  {row['hierarchy_layout']} | {row['transferable_decision']}")
        print(f"  {row['source']}")


if __name__ == "__main__":
    main()
