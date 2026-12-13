#!/usr/bin/env python3
"""Reproducible analysis of PKW-Frontier-14 blind judging and stylometric correlations."""
import json
import math
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EVIDENCE = ROOT / "evidence"


def pearson(xs, ys):
    n = len(xs)
    if n < 3:
        return None
    mx, my = statistics.mean(xs), statistics.mean(ys)
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    dx = math.sqrt(sum((x - mx) ** 2 for x in xs))
    dy = math.sqrt(sum((y - my) ** 2 for y in ys))
    return round(num / (dx * dy), 3) if dx and dy else 0.0


def main():
    prompts = json.loads((ROOT / "prompts.json").read_text(encoding="utf-8"))["prompts"]
    key = json.loads((EVIDENCE / "randomization_key.json").read_text(encoding="utf-8"))
    auto = json.loads((EVIDENCE / "automated_metrics.json").read_text(encoding="utf-8"))
    j1 = json.loads((EVIDENCE / "judge_1_scores.json").read_text(encoding="utf-8"))
    j2 = json.loads((EVIDENCE / "judge_2_scores.json").read_text(encoding="utf-8"))
    judges = [j1, j2]

    cand_stats = {
        c: {
            "truth_pass": 0, "truth_fail": 0, "truth_failures": [],
            "first_places": 0, "second_places": 0, "third_places": 0, "borda": 0,
            "voice": [], "naturalness": [], "depth": [], "composite": [], "by_category": {},
        }
        for c in ("A", "B", "C")
    }

    exact_first_agree = 0
    draft_rows = []

    for p in prompts:
        pid = p["id"]
        cat = p["category"]
        mapping = key["main_3way"][pid]
        inv_map = {v: k for k, v in mapping.items()}

        j_winners = []
        for j in judges:
            item = j["main_3way"][pid]
            rank_cands = [mapping[lbl] for lbl in item["rank_order"]]
            j_winners.append(rank_cands[0])
            for pos, c in enumerate(rank_cands):
                if pos == 0:
                    cand_stats[c]["first_places"] += 1
                    cand_stats[c]["borda"] += 3
                elif pos == 1:
                    cand_stats[c]["second_places"] += 1
                    cand_stats[c]["borda"] += 2
                else:
                    cand_stats[c]["third_places"] += 1
                    cand_stats[c]["borda"] += 1

            for lbl, sc in item["scores"].items():
                c = mapping[lbl]
                if sc["truth_gate"] == "PASS":
                    cand_stats[c]["truth_pass"] += 1
                else:
                    cand_stats[c]["truth_fail"] += 1
                    cand_stats[c]["truth_failures"].append(
                        {"prompt": pid, "judge": j["judge_id"], "reason": sc.get("truth_failure_reason", "")}
                    )
                v, n, d = sc["voice_fidelity"], sc["naturalness"], sc["depth_and_fit"]
                comp = (v + n + d) / 3.0
                cand_stats[c]["voice"].append(v)
                cand_stats[c]["naturalness"].append(n)
                cand_stats[c]["depth"].append(d)
                cand_stats[c]["composite"].append(comp)
                cand_stats[c]["by_category"].setdefault(cat, []).append(comp)

        if j_winners[0] == j_winners[1]:
            exact_first_agree += 1

        for c in ("A", "B", "C"):
            lbl = inv_map[c]
            s1 = j1["main_3way"][pid]["scores"][lbl]
            s2 = j2["main_3way"][pid]["scores"][lbl]
            avg_comp = ((s1["voice_fidelity"] + s1["naturalness"] + s1["depth_and_fit"]) +
                        (s2["voice_fidelity"] + s2["naturalness"] + s2["depth_and_fit"])) / 6.0
            m = auto[c][pid]
            draft_rows.append({
                "candidate": c, "prompt": pid, "category": cat,
                "avg_composite": round(avg_comp, 3),
                "sentence_sd": m["sentence_sd"], "sentence_cv": m["sentence_cv"],
                "avg_sentence_words": m["avg_sentence_words"], "comma_per_1k": m["comma_per_1k"],
                "parataxis_per_1k": m["parataxis_per_1k"], "reading_ease": m["reading_ease"],
                "oc_flags_count": len(m["oc_flags"]),
            })

    ablation_summary = {"C": {"wins": 0, "truth_fail": 0, "composite": []}, "D": {"wins": 0, "truth_fail": 0, "composite": []}}
    for pid, mapping in key["ablation_CD"].items():
        for j in judges:
            item = j["ablation_PQ"][pid]
            w = mapping[item["winner"]]
            ablation_summary[w]["wins"] += 1
            for lbl, sc in item["scores"].items():
                c = mapping[lbl]
                ablation_summary[c]["composite"].append((sc["voice_fidelity"] + sc["naturalness"] + sc["depth_and_fit"]) / 3.0)
                if sc["truth_gate"] != "PASS":
                    ablation_summary[c]["truth_fail"] += 1

    features = ["sentence_sd", "sentence_cv", "avg_sentence_words", "comma_per_1k", "parataxis_per_1k", "reading_ease", "oc_flags_count"]
    correlations = {}
    for feat in features:
        valid = [(r[feat], r["avg_composite"]) for r in draft_rows if r[feat] is not None]
        correlations[feat] = pearson([x for x, _ in valid], [y for _, y in valid])

    names = {"A": "4.0.0 Living Thought", "B": "4.1.0-research.3 Voice Origin", "C": "4.2.0-frontier.1 Clear Table"}
    summary = {
        "suite": "PKW-Frontier-14",
        "main_3way_judgments_total": 28,
        "inter_judge_top1_agreement": f"{exact_first_agree}/14 ({round(100*exact_first_agree/14, 1)}%)",
        "candidates": {
            c: {
                "name": names[c],
                "truth_pass": f"{cand_stats[c]['truth_pass']}/28",
                "truth_fail": cand_stats[c]["truth_fail"],
                "truth_failures": cand_stats[c]["truth_failures"],
                "first_places": cand_stats[c]["first_places"],
                "second_places": cand_stats[c]["second_places"],
                "third_places": cand_stats[c]["third_places"],
                "borda_points": cand_stats[c]["borda"],
                "mean_voice": round(statistics.mean(cand_stats[c]["voice"]), 3),
                "mean_naturalness": round(statistics.mean(cand_stats[c]["naturalness"]), 3),
                "mean_depth": round(statistics.mean(cand_stats[c]["depth"]), 3),
                "mean_composite": round(statistics.mean(cand_stats[c]["composite"]), 3),
                "by_category_mean": {k: round(statistics.mean(v), 2) for k, v in cand_stats[c]["by_category"].items()},
            }
            for c in ("A", "B", "C")
        },
        "ablation_C_vs_D": {
            "C_wins": ablation_summary["C"]["wins"],
            "D_wins": ablation_summary["D"]["wins"],
            "C_mean_composite": round(statistics.mean(ablation_summary["C"]["composite"]), 3),
            "D_mean_composite": round(statistics.mean(ablation_summary["D"]["composite"]), 3),
            "C_truth_fails": ablation_summary["C"]["truth_fail"],
            "D_truth_fails": ablation_summary["D"]["truth_fail"],
        },
        "stylometric_correlations_with_blind_score": correlations,
    }
    (EVIDENCE / "results_summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
