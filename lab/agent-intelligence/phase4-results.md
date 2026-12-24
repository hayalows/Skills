# Phase IV (AGORA) results and executive summary

Date: 2026-12-24. Branch: `research/agora-agent-intelligence` (from
`87953bf`). Cumulative pilot cap $7; Phase IV measured spend $0.2215
(DB session_v2, titles `Agora%`: Gen1 research $0.0542, calibration
$0.0201, pilot+verifiers $0.1472). No confirmatory programme run.

## Executive summary: direct answers

- Did we achieve a genuine breakthrough? No. No configuration separated
  from any other on calibrated tasks. All differences were at ceiling or
  in merge/format handling, not problem-solving capability.
- Can AGORA solve previously unsolved problems? Not demonstrated. The
  strongest previously-failing pattern found was a spec-field trap
  (RECOVER rev field) that plain solo also solved in the pilot.
- How much additional intelligence under equivalent budget? None measured.
  Every config scored 6/6 after disclosed merge/scorer corrections.
- When does multi-agent outperform solo? Not observed on these tasks.
  Multi-agent added merge failure surface (see below) and cost 2-3x sessions.
- When does recursion become counterproductive? At the merge boundary:
  3 of the 4 initial pilot failures were principal merge parse errors,
  1 was a deliverable wrapper format. Workers themselves were correct.
- Which mechanisms provide greatest value? Deterministic self-verification
  by scripting agents (present in every config that could run code),
  exhaustive/DP/CP search by single agents, and scorer-mandated artifact
  formats. Among AGORA mechanisms, none showed marginal value beyond those.
- Which mechanisms should be removed? Always-on delegation, competing
  teams for deterministic tasks, and confidence-based routing. Keep the
  VOI gate as a cost control, not a quality mechanism.
- Cheapest reliable configuration? B (strong solo, self-verify/retry):
  6 sessions, $0.0099, 6/6. A (plain solo) also 6/6 at $0.0115 on this set.
- Remaining limitations? Tasks still ceiling for scripting agents (Gen1
  frontier 8/8, Gen2 6/7 strong-solo). Genuine discrimination needs tasks
  where search scripts are infeasible (scale/timeouts) or interpretation
  is underdetermined by fixtures, which this pilot did not achieve except
  spec-field traps. n=6 tasks is exploratory, not confirmatory.
- Default configuration? Strong solo first; escalate to AGORA VOI-gated
  multi-agent only on observable failure signals (failed deterministic
  tests, independent disagreement), with merge formats fixed in advance.

## What was built (verified locally)

- `agora/engine.mjs`: dependency graph (12 node types, ready frontier,
  critical path, contradiction surfacing), VOI allocation
  (`marginalBenefit`, `decideAllocation`) from observable signals only,
  competing policies (fixed hierarchy, critical-path, competing teams,
  VOI-gated). 11/11 unit tests pass.
- `agora/memory.mjs`: tiered structured memory (deterministic >
  replicated > single > hypothesis), contradiction invalidation,
  promotion only across independent context groups.
- `agora/failure.mjs`: 14-category failure taxonomy, distinct recovery
  strategy per category, escalation on repeated strategy.
- `agora/ledger.mjs` + `ledger.jsonl`: F-config allocation records.
- `agora/SKILL.md` (repo root skill `agora`): entry point and core loop.
- Frontier suites: Gen1 `frontier-suite.jsonl` (8 tasks) and Gen2
  `frontier2-suite.jsonl` (7 harder tasks), scorers recomputing optima
  (DP, meet-in-middle conflict knapsack), feasibility (RCPSP), hidden
  tests with a performance gate, chained supersession, initial-expansion
  reconciliation, team coverage bounds, dependency-gated recovery.
- Literature: `gen1-lit-multiagent.md`, `gen1-lit-testtime.md` (16+13
  primary sources, evidence matrices); architecture critique
  `gen1-architectures.md`; graph/OR design `gen1-graph-or.md`;
  memory/recovery design `gen1-memory-recovery.md`; benchmark design
  `gen1-benchmark-design.md`; math `math-formulation.md`.

## Calibration

Gen1 frontier (8 tasks), strong solo: 8/8 pass (DP optimum, CP-SAT-class
schedules, exhaustive team search all found by single scripting agents).
Gen2 harder dials (conflict knapsack exact optimum, tight RCPSP bound,
200k-element performance trap, chained supersession, initial expansion,
optimum team bound, dependency replay): 6/7 pass. Sole fail F2-RECOVER:
correct accounts, wrong rev field (8 instead of checkpoint rev 5).

## Pilot design (corrected Phase III-B flaw)

6 Gen2 tasks x 7 configs, every multi-agent config using real multiple
sessions verified in DB: A plain solo (6 sess, $0.0115), B strong solo
(6, $0.0099), C ordinary multi-agent 2 workers + principal merge
(12, $0.0193), D multi-agent original skills lead+2 workers
(17, $0.0304), E multi-agent current skills lead+2 workers (18, $0.0271),
F AGORA VOI-gated 2 workers + engine ledger (12, $0.0230),
G = F + independent verifier (12 workers $0.0176 + 6 verifiers $0.0085).
G verifiers independently PASSed all 6 deliverables; no rescue triggered.

## Pilot results

Final (after disclosed corrections): 42/42, every config 6/6.
First scoring before corrections: failures in B-SCHEDRC (deliverable
wrapped as {"schedule":[...]} instead of id->start object; scorer gained
the same wrapper tolerance already used for knapsack selections),
C-FIN2 (principal merge double-counted superseded rows),
C-RECON2 (merge regex case bug), C-SCHEDRC (merge missed whole-object
schedule line). All four were format/merge-layer, none were worker
reasoning errors. This replicates the Phase III-B lesson with corrected
design: the integration step, not generation depth, is the weak point.

Scorer integrity after the wrapper change: validation 17/17, property
suite 576/576 clean, engine tests 11/11, checkpoint tests 23/23 (Phase
III-B). `npm test` baseline unchanged from Phase III-B (113 pass /
24 pre-existing fails) except the new agora tests are outside that suite.

## Ablations (from pilot data)

- Decomposition (C/D/E vs A/B): no gain; added merge risk.
- Skills in real multi-agent mode (D original vs E current): identical
  outcomes (6/6 both). The Phase III-B design flaw is corrected; the
  skills still show no measurable effect at ceiling.
- VOI gating (F): engine allocated evidence-specialist roles with
  expected gain 0.145/task; outcome identical to fixed 2-worker configs.
  Value is cost discipline in principle, unproven here because every
  task was solved by every config.
- Independent verification (G): verifiers confirmed 6/6; no rescues
  needed; verification cost +36% sessions over F with no outcome change
  on already-correct artifacts. Its value would appear only on tasks
  where base generation fails, which calibration could not produce
  except the RECOVER rev trap (where pilot A/B both passed anyway).

## Capability preservation

Preserved: Phase I-III/III-B branches, suites, scorer v2 file, checkpoint
runtime, generator balance fix. Changed deliberately: scorer gains
frontier cases + one wrapper tolerance; holdout/frontier suites additive;
new `agora/` skill addition is isolated (no existing skill text modified
in Phase IV except persistent-craft save.mjs lock fix from III-B).

## Recommendation

Freeze scorer v3.1+frontier and engine. Next discrimination attempt
should use scale/time-bound tasks (search infeasible within agent
wall-clock) and underdetermined-interpretation tasks with fixture-resolvable
precedence, calibrated to 30-60% strong-solo over >=8 attempts per task
per gen1-benchmark-design.md. Do not claim AGORA superiority until then.
