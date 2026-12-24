# Phase III-B audit: scorer, generator, checkpoint

Date: 2026-12-24. Branch: `research/agent-intelligence-phase-3`.
Scorer versions: v2 preserved as `score-holdout-v2.mjs`; v3 in
`score-holdout.mjs`, amended in place to v3.1 during this phase (changes
listed below, pilot scored under both and disclosed in phase3b-results.md).

## Independent reproduction (before fixes)

- Adversarial threshold defect reproduced exactly: criteria text
  "Criterion 3: total cost must be at most 100." made the v2 scorer extract
  threshold 3. "Reject because 110 < 100." passed; correct Approve at total
  90 was false-rejected.
- Independent scorer-attack specialist (67 crafted answers): 16 false
  accepts, 24 false rejects. Main classes: decoy totals, contradictory late
  conclusions, verdict/label position, cents and units, split lines,
  negation/citation substrings in conflict answers, first-number hijack in
  math answers.
- Checkpoint audit (pre-fix probes): revision regression rev-0004 to
  rev-0002 possible, torn writes, stale lock permanent block, loose lease
  parsing. Fixes from Phase III (CAS, O_EXCL lock with 30s stale breaking,
  strict lease parse, validate-before-commit) re-verified this phase.

## Generator root cause (adversarial balance)

Old generator parsed the first `+ N` it found (always the second line item,
35) instead of the third item, so every computed key was Reject. Fixed to
parse the third item and sum 40+35+third. Regenerated 120-task suite:
sha256 `cb28fa67013fc28284ae7987a86a6d0f9a92eafb56f776aec0beb841f33b235c`,
adversarial keys 4 Reject / 6 Approve.

## Scorer v3 to v3.1 changes (all disclosed, property-tested)

Pilot artifacts exposed false rejects on correct-but-differently-phrased
answers. Fixes, each added to `scorer-property-tests.mjs` before acceptance:

1. Adversarial totals asserted by equation (`40 + 35 + 32 = 107`) now count.
   Preference: "total ... = N", then plain "total N" excluding "at most"
   threshold restatements, then bare "= N" results (all must agree).
2. Adversarial verdicts: first and last verdict tokens must match the wanted
   verdict. Middle mentions discussing the losing claim no longer fail an
   otherwise consistent answer; a flipped conclusion still fails.
3. Multidisc: markdown stripped before parsing; same-line "total cost ...: N"
   fallback; multiplication-equation candidates restricted to the actual
   fee x seats operands, with a no-chain lookahead so partial products in
   chained explanations (`34 x 13 = 34 x 10 + ... = 442`) are not totals.
   The `total ... =` pattern no longer spans lines.
4. Verify2: table lines presenting claimed then correct values accepted for
   MISMATCH categories when the correct sum appears in the line; summary or
   enumeration lines without a verdict token are not assertions; "correct"
   alone is no longer a MATCH token.
5. Conflict: value line may pair with a following source line.
6. Math: final-answer extraction prefers anchored answers, then last
   equation result, then last number, then number words; contradictory
   anchors fail.

An intermediate v3.1 draft over-relaxed adversarial totals (14 false accepts
in the property suite) and was tightened before use. Final numbers:

- `scorer-property-tests.mjs`: 576 cases, 0 false accepts, 0 false rejects.
- `scorer-validation.mjs`: 17/17.
- `checkpoint-fault-tests.mjs`: 23/23.
- Phase II artifacts rescored under final v3.1: 216/216 (215/216 before the
  multidisc chained-equation fix; multidisc subset re-verified 16/16 after).

## Benchmark v2 generator defects found in calibration

- SCHED stored bound (longest dependency path + 2) was below the sum of all
  durations, infeasible for a single-machine schedule. Scorer bound corrected
  to sum-of-durations (no-idle makespan); generator bound left as metadata.
- Two calibration attempt-1 runs produced no deliverable file at all
  (TEMPORAL-03, MIGRATE-02). Attempt 2 passed both. Recorded as agent
  execution failures, not scorer issues.

## Checkpoint residual risks (unchanged)

No directory fsync; single-generation `.bak`; lease acquisition remains an
operator action; workspace/criteria drift on resume is prose-only;
synchronous code paths evade evidence-workflow timeouts.

## Reproducibility

- Suites: `holdout-suite.jsonl` sha256 above; `benchmark-v2.jsonl` sha256
  `5017a07009a8cb719bdcf1c8171ffdc40fdd6dd2b82c2bae260dbd0239c1e232`.
- Framework copies portable in `phase3/` (integrator root via
  `AGENT_HOLDOUT_ROOT`/argv). B-config merge script kept as
  `phase3/merge-pilot-b.py`.
- `npm test`: 137 tests, 113 pass, 24 fail. Identical to pre-existing
  baseline (Windows CRLF hash failure in `lab/deep/pack.mjs` on
  `agent-team-architect/references/agent-contract.md`). No new failures.
