# Phase VI results: AGORA Persistent hardening + universal adapters

Date: 2026-12-24. Branch: `research/agora-phase6` (from `ee2db26`).
Cumulative cap $7; DB `Agora%` total $0.2956 (209 sessions incl. verifier
sessions). No merge/deploy.

## Defect reproduction (independent critic, phase6-defect-repro.md)

All six external-review defects CONFIRMED at ee2db26 with live local
reproductions, including a 6.67x budget overrun and STOP ignored
mid-session. Fixes below were then implemented and regression-tested.

## Fixes implemented

1. Role connected to execution: scheduler role now selects specialist
   instructions injected into the worker prompt (`ROLES` in controller.mjs),
   platform and model per criterion/spec, and evidence context (verified
   memory facts). Ledger records role/platform/model/signals per session.
   Behavioural test: fake adapter branches on role (worker writes wrong,
   repair writes correct).
2. Parallel execution: dependency-ready nodes run in bounded-concurrency
   batches (default 1; spec `limits.concurrency`), nodes sharing a
   deliverable file are serialised, outcomes applied sequentially by the
   single checkpoint writer. Test: 2x500ms nodes finish <75% of sequential.
3. Budget reservations: estCost reserved before launch (all concurrent
   workers counted), reconciled after; unknown cost charged at the
   reservation with costKnown=false; unaffordable remaining work stops as
   budget-stop instead of spinning. Hard guarantee note: a single session
   can still exceed its reservation if actual provider cost unknown until
   events arrive; the reservation bounds launched-but-unreported spend to
   estCost per worker and stops new launches, which bounds overrun to at
   most one in-flight session's unknown excess. Provider-side hard caps
   remain the only absolute guarantee.
4. Timeout cost: timed-out sessions report costUsd null/costKnown=false
   and are charged the reservation (test asserts 0.004 charge, not 0).
5. Corrupt checkpoint: loadCheckpoint throws StateCorruptError when state
   files exist but none validate; controller refuses to start and leaves
   files untouched (test asserts sentinel content preserved). Only a
   genuine absence (ENOENT) initialises fresh state.
6. Real cancellation: STOP poller (250ms) calls cancelAllActive, killing
   adapter process trees via taskkill /T on Windows; fake workers poll a
   cancellation token. Test: mid-flight STOP -> cancelled ledger entry.
   Pause remains boundary-based; SIGINT/SIGTERM raise STOP.

Long-horizon additions: owner.json single-controller lock with heartbeat
freshness (duplicate start refused, stale takeover after crash),
working-node resume with reservation charge for the interrupted attempt,
per-cycle adaptive review entries (progress/no-progress; repeated failure
forces independent-attempt role), per-attempt timeouts
(`sessionTimeoutsSec` array).

## Universal adapter layer

`adapters.mjs` registry behind one contract (detect/run with
sessionId, costUsd-or-null, costKnown, timedOut, cancelled):

- opencode: implemented, LIVE-TESTED (all Phase V/VI live runs).
- codex: implemented (`codex exec --json`); capability-detected but
  LIVE-BLOCKED on this machine: configured model gpt-6.1-terra and guessed
  alternatives (gpt-5-codex, gpt-5.1-codex-mini) all rejected by the
  ChatGPT account catalog (model_not_found). Adapter surfaces the error;
  no silent platform transfer (fallback only if spec authorises).
- claude: implemented (`claude -p --output-format json`); LIVE-BLOCKED:
  "Not logged in" from the CLI.
- gemini: implemented (`gemini -p`); LIVE-BLOCKED: no auth env detected.
- fake: deterministic test adapter only.

Portable state: project state is versioned JSON in .agora/ (schema 2)
with no provider session internals required to resume; platform/model are
per-criterion spec fields with an `allowedPlatforms` authorisation gate.
Cross-platform continuation was therefore demonstrated only within
OpenCode (the sole authenticated platform here); Codex/Claude continuation
is implemented but awaiting authentication (see matrix).

Commands: `agora start --platform <p>`, `agora providers`, `agora models`,
`agora doctor` added. Known minor: version probe returns n/a for .cmd
shim platforms under this shell (availability still detected).

## Live experiments

Comparison (same accept tests, exploratory n=1): ordinary 1 session PASS
$0.0004 DB cost (9s); strong solo 1 session PASS $0.0038 DB (241s - provider variance is
large, timing comparisons are unreliable); persistent sequential PASS
(3 nodes x timeout-injected first attempts replaced live, $0.0322
controller-reported incl. reservation charges); persistent parallel PASS
(same pattern, concurrency 2). No superiority claimed.

Long-horizon: 4-criterion package build (core/docs/cli/report),
concurrency 2, completed in ~2.5 min wall clock, 4 sessions, $0.0087
controller-reported, tests independently PASS. The 10/30/60-minute
targets were not reached because sessions complete faster than the
targets; no artificial delays were added. Mechanics demonstrated:
parallel workers, live reservations (inspected mid-run), heartbeat,
dependency-ordered multi-cycle completion without human continuation.

Live kill/resume: controller process tree killed mid-session
(taskkill /T), restarted, stale owner detected, interrupted node retried
(attempts=2), completed, check PASS. Interrupted attempt initially
escaped local accounting; fixed to charge the reservation on resume
(code + unit test; the live artifact predates that fix, verifier-noted).

## Tests

controller 20/20 (incl. Phase VI: corrupt-state refusal, role-to-adapter
behaviour, parallel speedup, reservation blocking, timeout charging,
mid-flight cancel, duplicate controller, platform authorisation),
engine 11/11, scorer validation 17/17, property 576/576, checkpoint
23/23. npm test baseline unchanged (113 pass / 24 pre-existing fails).

## Compatibility matrix

| Capability | OpenCode | Codex | Claude Code | Gemini | Fake |
|---|---|---|---|---|---|
| Session spawn (non-interactive) | Live-tested | Implemented, blocked (model catalog) | Implemented, blocked (login) | Implemented, blocked (auth env) | Local-tested |
| Streaming JSON events | Live-tested | Implemented | Implemented | Partial (text) | n/a |
| Cost accounting | Live-tested (event costs) | Unknown->null (by design) | total_cost_usd parsed | Unknown->null | Scripted |
| Cancellation (process tree) | Live-tested (kill/resume + timeouts) | Implemented | Implemented | Implemented | Token-tested |
| Session resume/continue | Live-tested (checkpoint resume) | Implemented (exec resume) | Implemented (--continue not wired) | Unsupported | n/a |
| Cross-platform continuation | Within-opencode live | Awaiting auth | Awaiting auth | Awaiting auth | Simulated |

## Limitations

- Only OpenCode is authenticated here; cross-provider live continuation
  is unproven until Codex/Claude auth is fixed by the account holder.
- Budget guarantee is reservation-bounded, not absolute (see above).
- Timed-out CLI sessions' provider-side session IDs/costs are not
  recovered locally (charged at reservation; DB reconciliation catches
  the difference: AgoraP titles total exceeds controller-reported sums).
- Long-duration (10m+) wall-clock targets unmet due to provider speed;
  mechanics are duration-independent.
