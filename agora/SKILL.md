---
name: agora
description: Adaptive Graph Orchestration and Recursive Agents. Use when a substantial task should be decomposed into a dependency graph, executed by real spawned specialist agents under master control, with cost-aware allocation, structured collective memory, failure recovery routing, and independent verification. Triggers on agora, recursive orchestration, adaptive agent allocation, value-of-information agent recruitment, "work recursively until verified".
---

# AGORA

Adaptive Graph Orchestration and Recursive Agents (research branch
`research/agora-agent-intelligence`). Executable engine in
`lab/agent-intelligence/agora/` (`engine.mjs`, `memory.mjs`, `failure.mjs`,
`ledger.mjs`). This skill grants no tools or permissions.

## Core loop

1. Build the dependency graph (objective, subproblems, evidence,
   constraints, deliverable). Run `AgoraGraph.criticalPath()`.
2. Before spawning anyone, run `decideAllocation(signals)` with observable
   signals only (failed deterministic tests, independent disagreement,
   unresolved contradictions, verified flag, remaining budget). Spawn only
   positive-marginal-value roles.
3. Execute with real independent sessions under master control. Record
   every session in the ledger (`appendLedger`) with config, task,
   generation, and cost.
4. Record claims in structured memory with evidence tiers. Deterministic
   checks outrank agent agreement. Agreement inside one shared-context
   group counts once.
5. On failure, classify it (`classifyFailure`) and route to the matching
   recovery strategy. Never retry the same approach unchanged; escalate
   on repetition (`recoveryPlan`).
6. Stop when independently verified, when marginal benefit is not worth
   cost, or when budget is exhausted. Report partial results honestly.

## Evidence discipline

- Participation is proven by harness session IDs and deliverable files,
  never by agent self-report.
- First-attempt success and after-repair success are reported separately.
- A breakthrough is claimed only with paired evidence at equal budget,
  independently replicated. See `lab/agent-intelligence/agora/` results.
