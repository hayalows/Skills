# Phase V results: AGORA Persistent controller

Date: 2026-12-24. Branch: `research/agora-persistent` (from `9070d26`).
Cumulative pilot cap $7. Phase V DB spend (titles `AgoraV%`/`AgoraP %`):
smoke+ordinary $0.0016, persistent live $0.0022. Total `Agora%` DB cost
$0.2293 including all prior phases' Agora-titled sessions. Far under cap.

## What was fixed from Phase IV

`run-agora-f.mjs` hardcoded identical signals (gain 0.1452 for every
task). Phase V replaces that with `signals.mjs` liveSignals derived from
deliverables, schema validation, check-command exit codes, dependency
and contradiction counts, per-node failed strategies, elapsed time, and
adapter-reported spend. Controller tests prove allocation changes with
state (clean -> evidence/verifier role; failed check -> repair role).

## Architecture

- `controller.mjs`: persistent observe/decide/execute/verify/checkpoint
  loop over criteria nodes; integration gate (deps done + schema valid +
  check pass) before a node can complete; failure classification and
  strategy-diverse retries with per-node attempt bounds.
- `checkpoint.mjs`: atomic tmp+rename writes, sha256 sidecar, `.bak`
  rotation, torn-write fallback, PAUSE/STOP flag files.
- `adapters.mjs`: real `opencode run --auto --format json` sessions
  (executable discovery, timeout kill, sessionID/cost parsing) and a
  deterministic fake adapter for tests.
- `agora.mjs` CLI: start/status/pause/resume/stop/inspect/report;
  profiles standard/deep/persistent/ultra/research/custom as maximum
  windows; SIGINT/SIGTERM raise STOP for graceful checkpointing.

## Demonstration evidence (A-J)

Live = real model sessions via CLI adapter. Simulated = fake adapter,
labelled as such; never presented as model evidence.

- A (multi-response completion without user "continue"): LIVE. Persistent
  controller completed a 2-criterion project (fix + report) in 2 cycles,
  2 sessions, $0.00223 DB-verified, 27s wall clock.
- B (failed agent detected and replaced): SIMULATED (unit test: adapter
  crash -> tool_failure -> new session completes) + LIVE timeout path in
  adapter (sessionTimeoutSec kill) exercised by construction, not forced
  on a live coding session. Honest gap: no live model session was made to
  fail on demand.
- C (incorrect implementation -> targeted repair -> independent retest):
  SIMULATED by schema-invalid and check-failing first attempts routing to
  repair role and passing on attempt 2 (tests). Live persistent run
  passed first attempt, so no live repair cycle occurred.
- D (restart resume): LIVE at process level with fake workers: controller
  SIGKILLed mid-node (c2 working, c1 done in checkpoint), restarted,
  completed from checkpoint. Plus unit test for working-state resume.
- E (context reconstruction via structured memory): deterministic-tier
  memory entries are injected into later prompts (buildPrompt); unit
  tests cover checkpoint/memory round-trip. No separate live ablation.
- F (dynamic allocation change): unit + integration tests (ledger role
  changes worker/evidence -> repair after live check failure).
- G (spending limit): LIVE command-level with fake adapter
  (`--budget 0.0005` -> budget-stop after first node) and unit test.
- H (cancellation): LIVE process-level: STOP flag during a slow node ->
  status cancelled at the next boundary. Semantics note: an in-flight
  model session is not hard-killed by the flag; cancellation is immediate
  at cycle boundaries and graceful on SIGINT/SIGTERM.
- I (completion terminates execution): live run stopped at 2 sessions
  exactly when criteria verified; no extra sessions spawned.
- J (honest incomplete): unit test with impossible check -> bounded
  attempts -> status incomplete with reasons; budget-stop likewise.

## Ordinary vs persistent comparison (single exploratory task)

Task: fix buggy.py (3 bugs incl. 200k performance trap) so tests pass.
Ordinary: 1 CLI session, PASS, $0.0009 DB cost, ~9s.
Persistent: 2 CLI sessions (fix + dependent report criterion),
PASS, $0.00223, 27s. Persistence added coordination overhead and no
outcome gain on a first-attempt-solvable task, as expected; its value
appears only when first attempts fail, which the fake-adapter fault
tests demonstrate deterministically but live model sessions did not
require. n=1 demonstration, not a benchmark claim.

## Tests

- controller.test.mjs: 12/12 (happy path, missing deliverable, schema
  repair routing, worker crash, budget stop, STOP, PAUSE/resume,
  torn checkpoint, impossible objective, live allocation change,
  working-state resume, dependency order).
- engine.test.mjs: 11/11. scorer-validation 17/17, property 576/576,
  checkpoint 23/23 (Phase III-B suites, rerun this phase).
- npm test: unchanged baseline (137 tests, 113 pass, 24 pre-existing
  fails) - controller tests live outside that suite's glob.

## Limitations

- Cancellation is boundary-graceful, not mid-session hard kill.
- Live repair-cycle demonstration (B/C) is simulated-only; forcing a
  real model to fail on demand was not done.
- Single-task ordinary-vs-persistent comparison is a demonstration,
  not statistical evidence.
- Windows rename semantics rely on Node fs.renameSync replace behavior;
  the .bak+hash fallback covers torn writes observed in tests.
