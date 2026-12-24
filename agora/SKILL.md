---
name: agora
description: Adaptive Graph Orchestration and Recursive Agents. Use when a substantial task should be decomposed into a dependency graph, executed by real spawned specialist agents under master control, with cost-aware allocation, structured collective memory, failure recovery routing, and independent verification. Triggers on agora, recursive orchestration, adaptive agent allocation, value-of-information agent recruitment, "work recursively until verified".
---

# AGORA

Read the [standalone runtime guide](README.md). Use the installed `agora` command in a trusted workspace or `node` with the absolute path to this skill's `scripts/agora.mjs` in a full source checkout. For offline installation, pack the self-contained tarball as documented. A copied SKILL.md alone cannot execute a job.

Select the one host the user authorized: Codex, OpenCode, Claude Code, Gemini or a trusted external executable. Other coding hosts and MasterCraft are not required. Run `agora doctor <host> --json` to discover that host; it is not a live-model test. Translate the user's goal into reviewed artifacts, protected checks, and an explicit session limit. Prefer `init` for proposals, `run` only after authorization; do not invent permissions or use a different provider on failure. If strict-mode evidence is incomplete, state the unresolved gate. Legacy check-only mode is not independent verification.

`agora init "goal" --platform codex --artifact output.json --protect check.mjs --max-sessions 6 --check node check.mjs` is an example, not a universal test. Choose appropriate artifacts, checks, and your account's authorized model. Stop between jobs if no actionable success criterion exists. On interrupted work, keep the default `stop-on-unknown` unless a retry is actually repeatable/idempotent. Never automatically repeat purchases, messages or other nonrepeatable effects. Do not recursively invoke the controller inside a worker. If this host cannot execute commands, report that limitation. Use `status` and `resume` for an existing goal.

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

## RC2 review and recovery contract

Use scoped-v2 for new strict tasks. A fresh review must bind the exact criterion and digest; unavailable evidence is blocked rather than a defect. Future dependent outputs are not requirements of the current stage. Do not automatically rerun a producer after an interrupted reviewer, or replay a backup that lost a recorded dispatch or settled charge. Existing RC1 checkpoints retain clearly labeled legacy receipt status. Use `agora verify-install [manifest-sha256]` for checked package identity, not provider identity.
