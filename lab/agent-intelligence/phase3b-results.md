# Phase III-B results: calibration and six-configuration pilot

Date: 2026-12-24. Branch: `research/agent-intelligence-phase-3`.
Hard API cap for this phase: $7 pilot only. Measured spend below. The full
confirmatory programme proposed in Phase III ($50-$60) remains unapproved
and was not executed.

## Design executed

- Calibration: 24 new-family tasks (8 families x easy/medium/hard), solo
  attempts, sequential stopping not needed (attempt 1 plus targeted attempt 2).
- Pilot: 18 tasks (hardest variant of each of the 8 new families, plus
  `-08` variants of the 10 Phase II families) x 6 configurations =
  108 runs. A = solo plain. B = master-controlled: principal spawned 2
  workers per task (36 workers), then merged parts centrally
  (`phase3/merge-pilot-b.py`). C = solo with original skills (`0a579d2`).
  D = solo with Phase I improved skills (`bf2c10f`). E = solo with current
  branch skills. S = strong single agent allowed to verify and retry 3x
  within one session. Participation verified by harness session IDs in the
  OpenCode DB and by deliverable files on disk, not self-reports.

## Calibration results

Attempt 1 solo: 22/24 pass after the SCHED bound correction (see audit).
Failures were two missing deliverables (TEMPORAL-03, MIGRATE-02), both pass
on attempt 2. Six pass-flip rechecks: 6/6 pass. Solo first-attempt ceiling
on the new families is about 92 percent. The new families are not harder
enough for solo models that self-verify with scripts; ceiling persists.

## Pilot results

Two scorings are reported because the scorer changed after pilot artifacts
existed. Both are disclosed; neither is hidden.

Strict v3 (first scoring, including two B-config merge parse bugs later
corrected): 95/108. A 16/18, B 16/18, C 16/18, D 15/18, E 16/18, S 16/18.
Failures were scorer false rejects on correct answers (adversarial equation
totals and discussed losing claims, multidisc bold/markdown totals,
verify2 table formats), plus B merge bugs (longrun csv-format sums parsed
as empty; verify2 claims parsed with the wrong separator, flipping all
verdicts to MISMATCH), plus one genuine error (ACCESS-03-D scored the
zero-length self path alice->alice as false).

Final v3.1 (after the disclosed fixes in phase3b-audit.md, B merge
corrections, property suite extended to 576 clean cases): 107/108.
A 18/18, B 18/18, C 18/18, D 17/18, E 18/18, S 18/18. Sole failure remains
ACCESS-03-D (self-reachability convention). Raw per-run output:
`phase3/pilot-v31-scores.txt`.

Interpretation, stated plainly:

- No configuration separated from any other. A, B, C, E and S are tied at
  the ceiling; D differs by one convention call. There is no evidence in
  this pilot that original skills, improved skills, current skills, plain
  solo, strong solo, or two-worker master-controlled decomposition differ
  on these tasks.
- Recursive generation (B) showed process effects worth recording, none of
  them outcome gains: workers disagreed on ADVERSARIAL-08 (W1 computed the
  decisive total 107; W2 argued neither claim was supported) and the
  principal adjudicated from evidence; two merge parse bugs were introduced
  by the central merge step itself and caught only by the scorer. Depth
  added failure surface at the merge boundary.
- The pilot ceiling is a task-difficulty finding, not a skills finding.
  Confirmatory work needs tasks that solo-plus-script-verification fails
  materially more often, or it will again measure nothing.

## Measured cost (OpenCode DB, session_v2 cost field)

- Calibration attempt 1: 24 sessions, $0.0141.
- Calibration attempt 2: 8 sessions, $0.0050.
- Pilot as described: 126 sessions (108 runs: A18 + B36 workers + C18 + D18 +
  E18 + S18), $0.0902. The raw DB `Pilot %` query returns 143 sessions /
  $0.1050 because it also matches 15 unrelated earlier "Pilot T" sessions
  ($0.0116) and 2 stray WRONGROUTE B workers ($0.0032) from a misdirected
  launch; both are excluded here (found by the independent verifier).
- Phase III-B total before final verification: $0.1093 of the $7 cap.

DB-recorded cost for short pilot tasks is far below the Phase III proposal
basis. A confirmatory programme with longer tasks should still be staged
with DB checks per batch; a hard cap of $15 with sequential stopping is
sufficient headroom over pilot unit costs, not $50-$60, unless task length
grows by an order of magnitude. Proposal only; approval still required.

## Recommendation

1. Freeze scorer v3.1 and benchmark v2 before any confirmatory run. Any
   further scorer change requires rescoring all affected runs, as done here.
2. Do not run a confirmatory A/B/C/D/E/S comparison on tasks with a 92
   percent solo ceiling. First recalibrate upward: tasks where strong solo
   with self-verification fails at least 25 percent of the time.
3. Keep master-controlled spawning and central merge; log merge errors as
   first-class outcomes, since B introduced the only process failures here.
4. Report strict and adjudicated scores separately whenever the scorer
   changes after artifacts exist.
