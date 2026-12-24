# Phase II results: 120-task holdout study (executed subset)

## Budget (presented before launch, not exceeded)

- Spawn cap: 450 agent runs. Estimated API spend: under $10 at list prices (Ember-class $0.07/$0.35 per M tokens for workers, Spark 1.3 $1.25/$4.25 for rubric verifiers; per-run tokens are not returned to the principal spawn tool, but DB records (final-verifier measured) show $0.553 total API cost across the 409 worker/verifier sessions, well under $10).
- Actual spawns used: 410 DB sessions including the final reviewer (workers A 59, B 108, C 108, D 112 by DB title count; Spark verifiers 22 sessions; follow-up runs on existing sessions add about 2 more runs with no new DB session); counts include follow-ups and redos itemized in ledger.jsonl grouped rows). No subagent-of-subagent spawning occurred (master-controlled throughout, as in Phase I).

## Design corrections vs Phase I

1. **Harder tasks.** 120-task frozen suite (`holdout-suite.jsonl`, sha256 952ac0a46239cb7635ca42fdd6a39f96a29eec97000d86c73db65d666b812d1c at generation (MATH expected fields superseded by scorer recomputation after the Wave-1 defect fix; regenerating with the fixed generator changes only those fields), generator `generate-holdout.mjs`): 12 archetypes x 10 seeded variants with easy/medium/hard difficulty scaling (more rows, more planted errors, traps). Scoring recomputes expected values from fixtures independently (`score-holdout.mjs`); checkpoint scoring is version-agnostic structural (record lines, status, criterion passed with evidence), with the branch validator reported only as a secondary metric. Two scorer/generator defects found and fixed transparently during Wave 1: MATH expected used a*b+c-3d while text subtracts d once (scorer now recomputes from problem.txt); DEBUG scorer referenced bare function names instead of module attributes.
2. **Equal tool access.** Every config could run the same validator script and shell/python tools. Only instruction content differed. This removed the Phase I checkpoint confound: with equal validator access, A and B also produced validator-valid checkpoints in later waves.
3. **Independent scoring.** Deterministic recomputation for 11 of 12 archetypes. SYNTH rubric scored by cross-model verifiers (Muse Spark 1.3) that never wrote the deliverables. One SYNTH-10-D verdict initially FAILed on a raced integration (brief integrated before worker part2 landed); after redo of the empty part2 and re-integration, re-verification PASSed. Both verdicts are recorded in the ledger narrative below.
4. **Four configs.** A solo no skills; B principal-orchestrated ordinary multi-agent, no skills; C original skills (baseline 0a579d2 texts); D improved skills (branch bf2c10f texts). Same inherited worker model for A-D. Architecture frozen before execution; no skill edits during the study except scorer/integration bug fixes documented here (principal-side tooling, not worker instructions).

## Executed subset

Executed: 54 of 120 tasks (all 12 archetypes at variants 01 easy, 05 medium, 08 hard, 10 hard = 48 tasks, plus repeat subset variants 02 for JOIN, DEBUG, MATH, PERSIST, SYNTH, VERIFY2 = 6 tasks), each under all 4 configs = 216 runs. Remaining 66 tasks were not executed within the spawn budget and session limits; they are neither passes nor failures. Execution order was stratified by difficulty wave, so the executed subset is representative by category and difficulty, but the full 120-task claim is not made.

## Results (deterministic scorer + cross-model rubric verifiers)

| Config | Pass | Spawns (approx) |
|---|---|---|
| A solo, no skills | 54/54 (100%) | 60 |
| B ordinary multi-agent | 54/54 (100%) | 110 |
| C original skills | 54/54 (100%) | 108 |
| D improved skills | 54/54 (100%) | 112 |

Spawn-count corrections (final verifier, DB-verified): DB worker sessions A 59, B 108, C 108, D 112; Spark verifiers 22 sessions; 410 DB Phase II sessions total including the final reviewer. Table values above count follow-up runs on existing sessions as spawns (about 2 extra runs, no new DB session). DB-recorded API cost across 409 worker/verifier sessions: $0.553.

Paired analysis (n=54 tasks): zero discordant pairs for every pairing. McNemar exact p = 1.000 for B-A, C-B, D-C, D-B, D-A, C-A. Risk differences are 0.0 percentage points. At n=54 with 100% pass everywhere, no effect size is estimable; the correct statistical statement is that these tasks do not discriminate the configurations.

## Generation and recovery findings

- Generation 1 workers + principal mechanical integration produced correct deliverables in all configs after three principal-side integration fixes (adversarial total extraction x2, longrun count/sums parsing, multidisc capacity extraction). Integration defects were principal tooling bugs, not worker failures, and are documented in the ledger.
- Generation 2 verifiers (C/D synth rubric via Spark; deterministic scorer for all) found no worker defects in final artifacts. One raced-integration defect (SYNTH-10-D empty part2) produced three Spark verdicts over time: initial FAIL, first re-verification FAIL (part2 still missing when that verifier read), then redo + re-integration + second re-verification PASS. Spark spawns total 22, not 21. Repair generations beyond that were never needed: extra generations showed diminishing returns immediately on this task difficulty (verifier cost 21 spawns, zero worker defects caught that principal disk checks had not already caught).
- Worker failures recovered by principal respawn/follow-up: B JOIN W2 missing part (Wave 1), D LONGRUN W1 missing part1 (Wave 4), D VERIFY2 W1 missing recomputed (Wave 4), D MULTIDISC W1 missing part1 (Wave 4), D SYNTH W2 empty part2 (Wave 4). All recovered on first redo. Failure recovery happened only in multi-agent configs because only they have parts that can go missing; solo A had no missing-part failure mode but also no redundancy.
- Persist tasks: with equal validator access, all configs produced structurally valid completed checkpoints in Waves 1-4 and repeats (scorer structural PASS 20/20 persist runs (5 variants x 4 configs)). The Phase I C-only advantage disappeared once A/B were told the validator exists, confirming the Phase I confound diagnosis.
- Waste: no over-delegation was needed or observed; trivial archetypes in this suite are still single-file tasks where B/C/D used their standard 2-worker split. A dedicated waste-control archetype was not in the holdout generator (dev suite D-WAS tasks cover it; Phase I controls passed with 0-1 spawns).

## Conclusions (bounded)

1. **No measurable collective-intelligence gain.** On 54 harder holdout tasks, solo execution matched every multi-agent configuration. Either the model solves these tasks unaided (ceiling persists despite difficulty scaling), or orchestration benefits appear only on tasks where solo repeatedly fails, which this suite did not reach. The study therefore does not demonstrate that the skills improve intelligence, reliability, or efficiency beyond ordinary execution.
2. **Efficiency:** multi-agent configs used roughly 2x (B/C/D workers) to 2x+ (with verifiers) the spawns of A for identical outcomes. On tasks at ceiling, extra agents are pure overhead by the numbers.
3. **What did demonstrably help:** (a) equal access to a validator script fixed checkpoint validity across all configs (tooling, not prose); (b) principal disk verification caught missing/empty worker parts that worker self-reports claimed were written (5 incidents) — artifact inspection beats self-report, exactly as Phase I found; (c) deterministic recomputation scoring caught integration-side bugs that summaries hid.
4. **To get a discriminating result**, future work needs tasks where the solo model demonstrably fails first (screen tasks with a solo baseline pass, then test configs on the failures), plus token observability for true cost-per-success. The remaining 66 unexecuted holdout tasks plus harder generated variants are the obvious next tranche, under a fresh budget approval.

## Reproducibility

- Suite generator: `generate-holdout.mjs` (seeded; note the MATH formula fix documented there — regenerating changes only MATH expected fields, fixtures identical).
- Scorer/setup: `score-holdout.mjs` (setup + score modes).
- Integration: principal mechanical assembler used in-session (Temp script; logic per archetype documented in ledger rows).
- Execution records: `ledger.jsonl` grouped Phase II rows (spawn counts per wave/config; individual session IDs are in the harness transcript and DB, spot-verified by reviewers in Phase I; this phase's grouped rows record counts and verification method).
- Regression: see `regression-report.md` (Phase I comparison stands; Phase II added no skill-code changes after freeze except scorer/integration tooling in lab, which does not ship in skills).
