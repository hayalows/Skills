# AGORA competing architectures (Phase IV)

Each architecture: hypothesis, why it could win, requirements, complexity,
failure modes, resources, falsification. Gen1 critic review:
gen1-architectures.md (recommended elimination order F, C, E, always-on D,
dynamic B, layered A, kitchen-sink G; keep a stripped hybrid).

## A. Conventional hierarchical delegation
Lead decomposes, workers execute fixed subtasks, lead integrates.
Hypothesis: decomposition alone helps. Falsified if it ties solo at equal
budget (Phase III-B B-config pattern: gains offset by merge errors).

## B. Dynamic dependency-aware agent graph
Policies in engine.mjs `criticalPathFirst`: spawn along the ready frontier.
Hypothesis: parallelism on independent nodes cuts wall time and exposes
early failures. Falsified if makespan/quality does not beat A at equal cost.

## C. Independent competing teams + evidence integration
Two full independent attempts, adjudicator picks by deterministic evidence.
Hypothesis: independent errors decorrelate, adjudication by recomputation
picks the right one. Falsified if both teams make the same error (correlated
failure) more often than adjudication saves.

## D. Adaptive recursive verification + targeted repair
Verify deterministically; repair only failing parts with failure-class
routing (failure.mjs). Hypothesis: most gains come from catching real
errors, not from more generation. Falsified if verification pass rate does
not predict final correctness, or repair rounds mostly churn.

## E. Shared structured knowledge + independent exploration
Workers share the memory store (memory.mjs tiers) but explore independently.
Hypothesis: shared verified facts prune dead ends without correlating
exploration. Falsified if shared context measurably correlates errors
(same wrong answer from both workers more often than independent baselines).

## F. Cost-aware specialist selection (VOI-gated) [AGORA core]
Spawn only when marginal benefit > cost (engine.mjs `decideAllocation`).
Hypothesis: most tasks need 1 agent; extra agents only where observable
error signals are high. Falsified if VOI-gated ties fixed teams at higher
cost, or its stop rule leaves caught-by-verifier failures unrepaired.

## G. AGORA + measured independent verification
F plus an independent verifier session per run whose disagreement triggers
a rescue generation. Hypothesis: rescue-on-disagreement recovers failures
that solo self-checks miss. Falsified if rescues do not flip more fails to
passes than they flip passes to fails, per dollar.

## Eliminated by prior evidence (not retested without new justification)

- Always-on layered hierarchies and kitchen-sink hybrids: Phase III-B showed
  added generations bought merge risk, not outcomes, at ceiling.
- Self-reported confidence routing: uncalibrated; engine uses observable
  signals only (failed tests, disagreement, unresolved constraints).

## Pilot mapping

Phase IV pilot configs: A solo plain, B strong solo (self-verify/retry),
C ordinary multi-agent (2 workers, principal merge), D multi-agent with
original skills (lead + 2 workers, all real sessions), E multi-agent with
current skills (lead + 2 workers), F AGORA VOI-gated (engine-decided
workers, principal merge, ledger recorded), G = F + independent verifier
with disagreements triggering one routed rescue.
