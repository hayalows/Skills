# Research Notes: v4.1.0-frontier.nominee ("Living Thought + Hardened Checkers")

Date: 2026-12-12 (updated 2026-12-13)
Branch: `research/pkw-4.1-voice-fidelity-20261212`
Researched & Authored by: **Gemini** (`v4.1.0-research.2` and `v4.1.0-research.3`, checker/test fixes, `v41-blind-suite`, and `PKW-Fresh-20`)
Privacy notice: Contains only anonymized stylometric metrics, repo benchmark findings, academic references, and publish-safe synthetic test prompts. Zero raw private writing, diary excerpts, personal dates, or private links are included.

## 1. Why v4.1.0-research.2 was needed

Across the `PKW-Living-Thought-1000` diagnostic (1,000 prompts), the 24-pair `candidate-4.0.1-rc1` blind pilot, anonymized stylometry of private personal writing, and a full checker/test audit, five concrete gaps stood out in `4.0.0`:

1. **Hot-path instruction bloat:** `SKILL.md` grew to 2,912 words across 15 accretive steps (`1` through `8` plus sub-steps `2a–6a`) and 24 reference files (23,460 words), causing multi-rule omission collapse and conflicting revision-pass rules.
2. **Casual-register stiffening:** Global provenance caveats improved `sales_copy` in `4.0.1-rc1` (4-0) but regressed `whatsapp` voice (`4.75 -> 3.75`) and doubled unsupported claims in `linkedin` (`2 -> 4`).
3. **Metronomic middle and comma-heavy subordination:** Anonymized stylometry showed natural personal writing has wide sentence-length burstiness (SD ~10.3; ~31% short <=8w, ~44% medium, ~25% long 21+w) and light comma density (~24.7/1k words) driven by parataxis (`and`, `also`, `but`, `so`, `because`) with 0/1k textbook transitions (`however`, `therefore`, `moreover`). Both `4.0.0` (SD ~5.8, commas ~47.1/1k) and early 4.1 prototypes (SD ~5.9, commas ~43.3/1k) compressed prose into uniform 12–16 word sentences.
4. **Unflagged failure modes:** In the 1,000-prompt study, 83/126 `other` issues (65.9%) were contrast flips (`not X. It is Y.`), 30/48 `personal_context_gate` cases failed the single-question advisory check, and 34/73 (46.6%) truth/attribution issues triggered zero automated flags.
5. **Checker and test drift:** `tests/original_check_e2e.py`, `tests/cli_e2e.py`, and `tests/benchmark_cli_e2e.py` failed on Windows/current versions, `original_check.py` falsely flagged `approved-refined-v12.md` on `too_even` (`0.29 < 0.30`) and lacked quote stripping, `conversation_check.py` flagged `approved-refined-v12.md`'s `"Say you find..."`, `living_thought_review.py` had a `real[il]se` regex typo, and `readability_review.py` used substring matching for `--require`.

## 2. Core changes in 4.1.0-research.2

- **51% leaner `SKILL.md`:** Compressed from 2,912 words to 1,425 words ordered hard-to-easy (Effort Router -> Truth Firewall & Context Gate -> Two-Pass Composition -> Bounded 3-Pass Review).
- **Effort Router (Fast / Standard / Deep):** Keeps Chat, Comment, and Short Message light and warm without essay scaffolds or stiff caveats.
- **Connectives as factual claims:** Explicitly treats `because`, `so`, `therefore`, `after`, `which led to`, and `that means` as causal assertions that must be grounded in the brief.
- **Decoupled Two-Pass Composition:** Separates Pass 1 (Truth & Thought) from Pass 2 (Positive Voice DNA: burstiness, parataxis, modest degree words, British/Ghanaian morphology, reader-first warmth, clean endings).
- **Reconciled references & fixed checkers/tests:** Aligned `one-person-conversation.md` with the 28 Nov 2026 rc.5 correction, added publish-safe Measured Voice DNA to `voice-profile.md`, fixed all broken e2e tests and high-impact checker bugs, and added `benchmarks/v41-blind-suite/`.

## 3. Blind evaluation evidence (12–13 Dec 2026)

1. **Author 5-round blind test (`v41-blind-suite` sample):** `4.1.0-research.2` won **3–2** over `4.0.0`, sweeping Comment, LinkedIn Post, and Long-Form Explainer (3–0) while `4.0.0` won WhatsApp Chat and Team Email (2–0).
2. **6-agent independent blind benchmark (`PKW-Fresh-20`, 20 prompts / 40 drafts):** 4 isolated writer agents + 2 blind judge agents scored `4.1.0-research.2` **14–6** over `4.0.0` (mean voice **4.50 vs 4.20**, Truth Gate **20/20 vs 18/20** — `4.0.0` failed `F17` causal creep and `F19` placeholder omission). Automated stylometry confirmed long-form comma density moved from **44.6/1k** (`4.0.0`) to **22.2/1k** (`4.1`, right on the ~24.7/1k target) and burstiness SD rose **+34%** (`5.21 -> 6.98`).
3. **Refinements folded into `4.1.0-research.3`:** Added grounded 1-to-1 emotional warmth guidance for Chat (avoiding clipped declines and clinical therapy-speak), varied non-causal update phrasing (avoiding repetitive time-fronted openers), and warm single-question Context Gate phrasing, plus added `benchmarks/fresh-blind-20/`. Pending final blind author sign-off before any merge to `main`.

## 4. Final Research Frontier Audit & Honest Nomination (13 Dec 2026, Gemini)

To avoid defending `v4.1.0-research.3` uncritically, we ran `PKW-Frontier-14` (`benchmarks/frontier-14/`): 14 brand-new briefs across 7 genres (Difficult Rewrites, Personal Messages, Professional Emails, Reflective Essays, Technical Explanations, Church Talks, Persuasive Copy) with isolated writer subagents, seeded randomization, and two independent blind judges per round.

- **Round 1 (Main 3-way, 28 judgments, 78.6% inter-judge top-1 agreement):** **`4.0.0` Living Thought won decisively** (14 first places, 62 Borda, 4.679 composite, 28/28 Truth Gate) over both `4.2.0-frontier.1` Clear Table (10 first places, 54 Borda, 4.440) and `4.1.0-research.3` Voice Origin (4 first places, 52 Borda, 4.452).
- **Round 2 (Radical-subtraction ablation, 6 briefs / 12 judgments, 100% agreement):** A 276-word minimal pilot (`4.2.0-minimal-pilot`) beat the 1,709-word `4.2.0-frontier.1` **8–4** (`4.556 vs 4.167`), showing that extra framing rules can stiffen prose into AI-essay aphorisms.
- **Round 3 (Surgical patch H2H, 28 judgments, 71.4% agreement):** Even a +149-word surgical edit on top of `4.0.0` (`4.1.0-research.4`) lost to unmodified `4.0.0` **8–20** (`4.369 vs 4.690`).
- **Stylometric assumptions refuted:** Across all 42 Round-1 drafts, `sentence_sd` (`r = -0.059`), `sentence_cv` (`r = -0.084`), `avg_sentence_words` (`r = +0.023`), and `comma_per_1k` (`r = +0.174`) did not predict blind quality, and `approved-refined-v12.md` itself has `SD = 3.87` with `0%` 21+ word sentences.
- **Checker hardening (verified gain):** Fixed all five defect classes across `original_check.py`, `conversation_check.py`, and `living_thought_review.py`, raising automated coverage from 84 to **90/90 passing tests** (`tests/test_frontier_checkers.py`).
- **Nominated candidate:** `v4.1.0-frontier.nominee` preserves `4.0.0` Living Thought's empirically winning `SKILL.md` workflow verbatim, paired with the hardened 90-test checker suite, de-dogmatized Tier 1/2/3 evidence stratification in `references/voice-profile.md`, and complete reproducible evidence in `benchmarks/frontier-14/`. Pending Papa Kojo's blind judgment and independent cross-model comparison before any merge to `main`.
