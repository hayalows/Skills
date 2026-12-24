# Improvements made (branch agent-intelligence-stress-test)

Every edit below traces to a Generation 1 audit finding, a pilot defect, or a Generation 3 review defect. No unrelated skills were modified.

## persistent-craft (checkpoint contract completed)

- `templates/checkpoint.json`: Schema version 2. Adds owner, revision, updatedAt, workspace, budget (finite maxAttempts), authScope, typed example attempts and pendingEffects entries, and monitoring fields (cadence, expiry, lastFingerprint) that the prose always required but the template lacked.
- `scripts/validate.mjs`: Accepts v1 (legacy rules) and v2. V2 enforces provenance fields, integer finite budget, workspace key present (null allowed), typed attempt entries (ISO dates, failure class enum, non-negative backoff), typed effect entries (all fields, status enum, confirmed requires evidence, duplicate opKey rejected), attempts-versus-budget cross-check, duplicate criteria IDs, non-empty stop conditions, waiting requires runtime plus future nextCheck plus unexpired expiry, strict ISO-like dates, BOM tolerance. Completion gate now also blocks prepared/sent/uncertain effects explicitly.
- `scripts/save.mjs` (new): Atomic save (temp file, best-effort fsync, rename), previous version preserved as `.bak` via rename, refuses structurally invalid checkpoints, refuses when a lease file (`<dest>.lease` with owner/expiry) is live, cleans temp files on failure.
- `references/continuity.md`: Rewritten to define the typed ledgers, save triggers, validator gate, lease rule, resume checklist, and monitoring fields implemented above.
- `SKILL.md`: Execution step now requires bump revision, save with save.mjs, and validate before claiming validity. Resume step requires revision/workspace verification and `.bak` restore on corruption. This addresses the pilot defect where Config C shipped invalid checkpoints. Honest scope: the master-controlled experiment gave only C workers template/validator access, and the earlier pilot showed A/B also reach valid checkpoints when merely told to run the validator. The evidence supports "tooling plus explicit instruction produces valid checkpoints", not a stronger internalized-skill claim.
- `README.md`: Documents save.mjs and v2 requirements.

## agent-team-architect (concurrency, precedence, timeouts, OpenCode adapter)

- `SKILL.md` section 2b (new): Concurrency cap (at most 2 concurrent, depth 1 unless packet allows), wall-clock deadlines, finite budget rule, composition precedence with master-craft (stricter repair cap wins, one-question rule wins when composed), and independence levels (self-review, correlated-review, independent).
- `references/concurrency-and-cost.md` (new): Worker packet fields, return schema (status, evidence, changedFiles, pendingEffects, nextAction), failure-to-action table, deadline and stall handling, budget rule, when-not-to-delegate rule.
- `references/platform-adapters.md`: New OpenCode section. Native subagent tool with background child sessions, built-in depth-1 limits, per-agent model selection, subagent permission action, no skill-level persistence or timeout enforcement, record session IDs as participation evidence.
- `scripts/evidence-workflow.mjs`: Optional `timeoutMs` (positive, at most 2147483647) bounds async waits for worker, verifier, critic, and authorize calls. Worker timeout fails the run. Verifier timeout yields reason `verifier timeout` and unverified status. Synchronous code cannot be interrupted in-process; documented, not hidden.
- `references/evidence-runtime.md`: Documents timeoutMs semantics and limits.
- `tests/evidence-workflow.mjs`: Two new cases (worker_timeout, verifier_timeout). Suite now 32/32 (baseline 30/30).

## ai-ops-team (live-run bugs fixed)

- `team/graph.py`: `join_facts` reads the agents' actual output keys (`web_facts`/`file_facts`, legacy fallback kept). `quality_router` requires `pass is True` (strict JSON boolean, so "false"/"0"/[0] cannot approve), escalates on non-dict JSON instead of crashing, treats missing/invalid/non-integer round as already at cap (fail-safe termination). Residual risk documented in code: a stateless router cannot stop a Checker that always emits valid round 1; hosts must cap loop visits at runner level.
- `team/agents.py` and `agents/checker.md`: Checker scorecard schema now includes required `round`.
- `main.py`: Live runs log `round_1_score` and `final_score` only when actually observed (weekly first-pass rate no longer reads fabricated zeros on live runs).
- `SKILL.md`: When-not-to-use guidance (trivial tasks, single-source path), same-model Checker labeled correlated self-check, fail-safe behavior and residual loop risk stated.

## master-craft

- `core/scheduler.mjs`: Conflict blocking scoped to affected work. Only unfinished jobs that transitively need a conflict-producing job are blocked; independent chains keep running. The global conflicts list and complete flag are unchanged. A new test covers the scoping (solo admitted, dependent blocked). Doc comment now states hosts should set finite budgets; the Infinity default remains for structural planning and tests.
- `modules/coordination/guide.md`: Independence levels defined. Wall-clock deadlines and stall handling required. Failure-to-action routing table in prose. Finite budget before parallel waves.

## personal-craft

- `references/execution-control.md`: Delegation contract added: depth 1 by default, `mayDelegate` packet field required for nested spawning, mandatory worker return schema (status, evidence, changedFiles, pendingEffects, nextAction), stricter-bound-wins precedence when skills compose.

## Fingerprints

- `lab/deep/approved.json`: Updated blob hashes for the eight edited fingerprinted files; added entries for the two new files. 298 entries.

## Master-controlled orchestration (new method, validated in baseline-results.md)

Nested spawning (lead subagents spawning children) does not occur in this harness: built-in subagents cannot spawn, and custom-agent leads spawned zero children in 8 pilot runs. The working alternative, implemented and measured here: the principal orchestrator maintains the task graph, ledger, frozen rubrics, and budget, and spawns each generation directly. Participation is proven by harness-issued session IDs plus on-disk artifacts, never by agent self-reports. `task-graph.json` is the persistent graph; `ledger.jsonl` is the execution record.
