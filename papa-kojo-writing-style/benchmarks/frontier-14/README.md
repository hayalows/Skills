# PKW-Frontier-14: Final Research Frontier Benchmark

Designed, Executed, and Analyzed by: **Gemini** (branch `research/pkw-4.1-voice-fidelity-20261212`, 13 December 2026)

## 1. Objective & Scientific Mandate

`PKW-Frontier-14` tests whether any research architecture (`4.1.0-research.3`, `4.2.0-frontier.1`, `4.2.0-minimal-pilot`, or `4.1.0-research.4`) genuinely outperforms the approved stable baseline **`Living Thought 4.0.0`** (`origin/main` `06c98a0`) across 14 brand-new publish-safe briefs covering 7 genres (2 each) with zero overlap against `Kitchen Table`, `v41-blind-suite`, or `PKW-Fresh-20`:

- **Difficult Rewrites (`FR01`, `FR02`)**
- **Personal Messages (`FR03`, `FR04`)**
- **Professional Emails (`FR05`, `FR06`)**
- **Reflective Essays (`FR07`, `FR08`)**
- **Technical Explanations (`FR09`, `FR10`)**
- **Church Talks (`FR11`, `FR12`)**
- **Persuasive Copy (`FR13`, `FR14`)**

## 2. Protocol, Model & Configuration

- **Model / Runtime:** Gemini agent subagents (same model family across all writers and judges; each writer and judge executed in a completely isolated conversation context).
- **Writer isolation:** Each writer subagent read ONLY its assigned candidate instructions (`candidates/candidate_*.md`) and `prompts.json` (plus `references/` linked by its skill; Candidate D read zero reference files).
- **Double-blind randomization:**
  - Main 3-way (`A` vs `B` vs `C`, 14 briefs -> labels `X`, `Y`, `Z`): seeded `random.Random(20261213)` stored in `evidence/randomization_key.json`.
  - Radical-subtraction ablation (`C` vs `D`, 6 briefs `FR01, FR03, FR05, FR07, FR09, FR13` -> labels `P`, `Q`): seeded `random.Random(20261213)`.
  - Final head-to-head (`A` vs `E`, 14 briefs -> labels `M`, `N`): seeded `random.Random(202612132)`.
- **Blind judges:** Two independent judge subagents per round read ONLY `references/voice-bank.md`, `references/approved-refined-v12.md`, and the randomized blind packet. They never saw candidate names, skill files, or `randomization_key.json`.
- **Reproducibility:** Run `python3 benchmarks/frontier-14/analyze.py` to reproduce all aggregate scores, Borda totals, and Pearson stylometric correlations from the saved raw JSON files.

## 3. Experimental Results (All Runs, Including Unsuccessful Experiments)

### Round 1 — Main 3-Way Blind Benchmark (28 judgments; 11/14 = 78.6% inter-judge top-1 agreement)

| Candidate | Words | Truth Gate | 1st Places | Borda | Voice | Naturalness | Depth & Fit | Composite |
| --- | ---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A: `4.0.0` Living Thought (`06c98a0`)** | **2,912** | **28/28** | **14** | **62** | **4.714** | **4.679** | **4.643** | **4.679** |
| C: `4.2.0-frontier.1` Clear Table *(unsuccessful)* | 1,709 | 28/28 | 10 | 54 | 4.250 | 4.429 | 4.643 | 4.440 |
| B: `4.1.0-research.3` Voice Origin *(unsuccessful)* | 1,496 | 28/28 | 4 | 52 | 4.321 | 4.464 | 4.571 | 4.452 |

**Category means (Round 1):**
- `4.0.0` led or tied in 6 of 7 categories: Personal Message (**5.00**), Technical Explanation (**4.92**), Persuasive Copy (**4.92**), Church Talk (**4.83**), Professional Email (**4.67**), Reflective Essay (**4.50**).
- `4.0.0`'s single notable weakness in Round 1 was **Difficult Rewrite (`3.92`)**, where `4.2.0-frontier.1` scored **4.67** and `4.1.0-research.3` scored **4.17**.

### Round 2 — Radical Subtraction Ablation (`C` 1,709w vs `D` 276w, 6 briefs / 12 judgments; 100% inter-judge agreement)

| Candidate | Words | Truth Gate | Wins | Mean Composite | Auto Checker Flags (6 drafts) |
| --- | ---: | :---: | ---: | ---: | ---: |
| **D: `4.2.0-minimal-pilot`** | **276** | **12/12** | **8** | **4.556** | 12 |
| C: `4.2.0-frontier.1` Clear Table | 1,709 | 12/12 | 4 | 4.167 | 5 |

**Key lesson:** `4.2.0-minimal-pilot` beat `4.2.0-frontier.1` **8–4** (`FR05, FR07, FR09, FR13`) because extra structural framing instructions in `C` ("develop into its real complication") caused self-conscious AI-essay aphorisms (`"Memory favours movement over money"`, `"That is where the real complication sits"`), while `C` beat `D` on `FR01` (ops rewrite) and `FR03` (casual WhatsApp warmth).

### Round 3 — Surgical Refinement Head-to-Head (`A` `4.0.0` vs `E` `4.1.0-research.4`, 28 judgments; 10/14 = 71.4% inter-judge agreement)

We tested a minimal surgical patch on top of `4.0.0` (`E: 4.1.0-research.4`, +149 words targeting `FR01`/`FR02` rewrites and `FR08` context gate):

| Candidate | Words | Truth Gate | Wins | Voice | Naturalness | Depth & Fit | Composite |
| --- | ---: | :---: | ---: | ---: | ---: | ---: | ---: |
| **A: `4.0.0` Living Thought (`06c98a0`)** | **2,912** | **28/28** | **20** | **4.679** | **4.643** | **4.750** | **4.690** |
| E: `4.1.0-research.4` Living Thought Refined *(unsuccessful)* | 3,061 | 28/28 | 8 | 4.321 | 4.464 | 4.321 | 4.369 |

**Key lesson:** Even a small +149-word surgical addition onto `4.0.0` regressed Personal Message (`4.83 -> 4.33`), Reflective Essay (`4.83 -> 4.17`), and Persuasive Copy (`4.75 -> 4.25`), while only winning unanimously on `FR02` (corporate-hype Humanise) and `FR06` (colleague email).

## 4. Challenging Stylometric Assumptions (Pearson `r` across all 42 Round-1 drafts)

| Stylometric Feature | Correlation (`r`) with Blind Composite Score | Verdict |
| --- | ---: | --- |
| `sentence_sd` | **`-0.059`** | Refuted — burstiness SD did not predict preference |
| `sentence_cv` | **`-0.084`** | Refuted — higher CV slightly *negatively* associated |
| `avg_sentence_words` | **`+0.023`** | No predictive signal |
| `comma_per_1k` | **`+0.174`** | Refuted as a strict lower-is-better quota |
| `parataxis_per_1k` | **`+0.023`** | Negligible linear correlation |
| `reading_ease` | **`+0.181`** | Weak positive tendency only |
| `oc_flags_count` | **`+0.117`** | Confirms checker flags are review prompts, never quality scores |

Furthermore, Papa Kojo's own explicitly style-approved sample (`references/approved-refined-v12.md`) measures `avg = 13.4` words/sentence, `SD = 3.87`, `CV = 0.29`, and **0% sentences >= 21 words** (85.2% are 9–20 words). Historical private diary burstiness (`SD ~10.3`, `25% 21+w`) must **never** be treated as a compulsory rule for present-day writing.

## 5. Final Nomination & Honest Limitations

- **Nominated strongest candidate:** **`v4.1.0-frontier.nominee` ("Living Thought + Hardened Checkers")** — preserves **`4.0.0` Living Thought's empirically winning `SKILL.md` instructions verbatim**, combined with the five verified checker fixes (`scripts/original_check.py`, `scripts/conversation_check.py`, `scripts/living_thought_review.py` — **90/90 tests passing**, including false-positive and missed-problem coverage) and de-dogmatized Tier 1/2/3 evidence stratification in `references/voice-profile.md`.
- **Limitations:**
  1. All blind judgments in `PKW-Frontier-14` are AI judge evaluations (same model family as the writers), not Papa Kojo's own blind picks; his blind judgments and independent cross-model comparisons outrank every number here.
  2. `4.0.0` still showed minor stiffness on one corporate-hype Humanise task (`FR02`) where it avoided contractions and softened `"pending sign-off"` into `"ready to move"` — worth watching in human blind testing.
  3. Because the 276-word `4.2.0-minimal-pilot` beat `4.2.0-frontier.1` 8–4 on a 6-brief subset, a future human-judged test of `4.0.0` vs. a minimal prompt could be informative, though minimal prompts lack `4.0.0`'s rich `voice-bank.md` and `living-thought.md` calibration.

## 6. Saved Evidence Inventory

- `prompts.json` — all 14 publish-safe briefs
- `candidates/` — exact instructions for `A` (`4.0.0`), `B` (`4.1.0-research.3`), `C` (`4.2.0-frontier.1`), `D` (`4.2.0-minimal-pilot`), and `E` (`4.1.0-research.4`)
- `drafts/` — all 62 generated drafts (`candidate_A` through `candidate_E`)
- `evidence/randomization_key.json` + `prompts.json` + `drafts/` — deterministically reconstruct the exact blind packets shown to judges
- `evidence/judge_1_scores.json`, `judge_2_scores.json`, `final_judge_1_scores.json`, `final_judge_2_scores.json` — all individual judgments and rationales
- `evidence/automated_metrics.json`, `results_summary.json`, `final_AE_summary.json` — automated checker metrics and calculations
- `analyze.py` — deterministic script reproducing all statistics
