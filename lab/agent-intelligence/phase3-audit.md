# Phase III independent audit of Phase I + Phase II

Method: principal reproduction plus three independent specialist audits (scoring reproduction, checkpoint runtime, reproducibility gaps) and the Phase II final verifier. All findings below were reproduced by execution, not inferred from prose.

## A. Scoring defects (all reproduced, all fixed in scorer v2)

1. **Adversarial (A):** v1 scorer checked only the first word. "Reject because 110 is less than 100" PASSed. All 10 suite variants expect Reject (evidence sums 110-129, all >100), so a constant "Reject" guess scores 100%. Fix in `phase3/score-holdout.mjs`: recompute total from evidence.txt and threshold from criteria.txt; require verdict match, total stated, and no false relation claim ("X is less than Y" evaluated numerically).
2. **Multidisc (B):** v1 used unordered substring presence. Swapped capacity/cost PASSed. Fix: labeled extraction (capacity/seats value must equal corpus seats; total must equal fee x seats recomputed from numbers.txt). Two further v2 bugs found by validation and fixed: fee-line "per seat: 12" hijacking seats regex; total regex grabbing the fee instead of the product in "7 x 9 = 63" phrasing.
3. **Verify2 (C):** v1 checked category name and value as independent whole-body substrings; swapped books/tools PASSed. Fix: per-category line association (category line must carry its own recomputed value and correct MATCH/MISMATCH token).
4. **Checkpoint revision (D):** reproduced externally and by principal: rev-0004 then rev-0002 accepted, dest downgraded, with both minimal and fully-valid v2 fixtures. Fixed in save.mjs (see runtime section).

Negative controls: `phase3/scorer-validation.mjs` — 17 checks (wrong-reasoning, swapped, unlabeled, empty, unchanged-buggy, duplicated-line submissions rejected; correctly-labeled and alternative-format submissions accepted). **17/17 pass.** False-acceptance on the crafted wrong set: 0/9. False-rejection on valid alternatives: 0/8.

## B. Checkpoint runtime audit (pre-fix vs current)

Independent audit (probe harnesses in Temp phase3-repro) found, on the Phase II save.mjs:

- Revision regression accepted sequentially (fixed by CAS, below).
- Concurrent equal-revision divergent writes: both accepted in 3/6 rounds (TOCTOU between compare and rename).
- Lease semantics fail-open: malformed/empty/garbage/uppercase lease files treated as absent; live lease blocked even its owner; save never creates a lease, so documented acquire-then-save deadlocks against itself.
- Save ran only a shape guard: checkpoints missing scope/owner/budget/criteria/ledgers landed on dest and overwrote good state (previous version only in 1-generation .bak).
- Corrupt dest was overwritten and became the .bak (destroying the last good backup).
- Claims in continuity.md about revision monotonicity, workspace mismatch rejection, and criteria-text immutability were prose-only (no code).

Fixes applied to `persistent-craft/scripts/save.mjs` (Phase III):

- Write lock (`<dest>.lock`, O_EXCL create, token-checked release in finally) held across compare/backup/rename. Fail() now throws instead of process.exit so finally always releases (a first version leaked the lock on refusal; caught by fault tests and fixed).
- Revision CAS: integer or rev-NNNN only (floats/bools/bare numeric strings rejected, aligned in validate.mjs); stale refused; equal revision allowed only for canonically identical JSON; v2 dest without parseable revision refused (v1 dest counts as 0 for migration).
- Lease strict parse: present-but-malformed lease fails closed [E_LEASE_MALFORMED]; live lease blocks everyone except src.owner [E_LEASE_HELD]; expired lease does not block.
- Validate-before-commit: temp file must pass validate.mjs before rename; invalid checkpoints never touch dest. Corrupt dest refused [E_DEST_UNPARSEABLE] with good .bak preserved; dest-is-directory distinguished [E_DEST_IS_DIRECTORY].
- Fault suite `phase3/checkpoint-fault-tests.mjs`: **21/21 pass**, including concurrent divergent writers (exactly one accepted, dest parseable, no lock leftover).

Residual risks (documented, not hidden): no directory fsync (power-loss durability unproven); .bak is single-generation; lease acquisition itself remains an operator action (create wx, save, delete) — save.mjs enforces but does not acquire session leases; workspace/criteria-text change detection on resume remains a documented agent duty, not code.

## C. Reproducibility gaps (Phase II as committed)

1. Hardcoded Windows paths in committed Phase II scorer (fixed: v2 scorer/integrator take --root / AGENT_HOLDOUT_ROOT, repo-relative defaults).
2. Integration script existed only in Temp (now committed at phase3/integrate-holdout.mjs, parameterized, fail-loud per task).
3. Phase II ledger grouped rows (408 counted) vs DB sessions (409) vs runs incl. follow-ups (412): reconciled by final verifier; Phase III ledger rows distinguish sessions vs runs and count follow-ups uniformly.
4. Scorer changed during Phase II with no version snapshots (MATH recompute, DEBUG module attributes, adversarial colon strip, BOM strip). Wave-1 runs scored under pre-fix versions would false-FAIL; final tallies uniformly post-fix. Phase III freezes scorer v2 by hash before any confirmatory run and requires rescore-all on any fix.
5. Manual adjudications (DEP04-A BOM, H1MUL-A format, WRG05-B keyword) all substantively verified by two independent reviewers; Phase I raw MC scorer was never committed, so raw-vs-adjudicated Phase I scores cannot be re-run from repo (labeled manual-only in ledger).
6. Retries vs independent runs: Phase II pass rates are post-principal-repair (5 redo incidents + follow-ups). First-attempt rates were not reported. Phase III protocol records first-attempt and final separately.

## D. Revised historical results

All 216 Phase II artifacts were rescored with scorer v2 (semantic checks): **A 54/54, B 54/54, C 54/54, D 54/54, zero failures.** The Phase II deliverables were genuinely correct; the v1 scorer defects were latent (they would have accepted wrong answers, but none of the actual submissions exploited them). Phase II conclusions therefore stand as bounded: ceiling effect, no measurable config effect, multi-agent overhead about 2x spawns. SYNTH rubric verdicts from Phase II Spark verifiers remain PASS (20 initial + SYNTH-10-D FAIL/FAIL/PASS sequence disclosed). Phase I MC results (62 runs) were not rescored here because that scorer was never committed; Phase I sandbox artifacts in Temp were verified by two reviewers at the time.

## E. Capability preservation

Save/validate changes are backward compatible for valid v2 checkpoints (template validates; fault suite passes). Targeted suites after edits: evidence-workflow 32/32, domain-benchmark 12/12, scheduler 12/12. Full-suite regression comparison stands as Phase II (identical 24 pre-existing Windows failures; build fails identically pre-existing). Fingerprints updated only for deliberately reviewed files (save.mjs, validate.mjs) via git blob hashes in lab/deep/approved.json.
