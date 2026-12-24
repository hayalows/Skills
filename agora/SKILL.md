---
name: agora
description: Adaptive Graph Orchestration and Recursive Agents. Use when a substantial task should be decomposed into a dependency graph, executed by real spawned specialist agents under master control, with cost-aware allocation, structured collective memory, failure recovery routing, and independent verification. Triggers on agora, recursive orchestration, adaptive agent allocation, value-of-information agent recruitment, "work recursively until verified".
---

# AGORA

For persistent work, read the [runtime guide](../lab/agent-intelligence/agora-persistent/README.md). Use the installed agora command or run node with the absolute path to this skill's scripts/agora.mjs in a trusted target workspace. Keep the repository together. A copied SKILL.md alone cannot run jobs.

When the user authorises execution, select an authorised CLI and an objective check tied to the goal. Use run "goal" --platform codex --check node --test only when that test suite covers the goal. Substitute the actual platform and check. Use init for plan-only work. For existing projects, inspect status and resume the saved plan. Never run inside another AGORA worker. If the host lacks shell access, report that limitation. Do not claim completion from a worker summary.

## Core loop

For autonomous Codex execution, inspect `agora models codex` and choose an authorized model explicitly with `--model`. The bundled desktop CLI takes precedence over PATH unless AGORA_CODEX_EXE is set. A dependent criterion can request `"role":"verifier"` for a fresh independent session. Validate the resulting files and session IDs in the ledger.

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
