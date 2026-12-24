# Concurrency, timeouts and cost

These rules fill gaps that stress testing found between skills. They apply when a lead delegates to real workers (subagents, threads, or host calls), not to sequential role simulation in chat mode.

## Concurrency limits

- Default: at most two concurrent workers, including reviewers. Spawn a worker only for a concrete independent task whose benefit exceeds coordination cost. This restates the personal-craft cap so every orchestration skill carries the same bound.
- Depth: workers do not spawn further workers unless the packet sets `mayDelegate: true`. Default depth is 1. A packet that allows delegation must also state the total tree cap and who owns the shared budget.
- Ownership: give each worker exclusive ownership of any files it writes. Parallel writers on overlapping files must use isolated branches or worktrees with one named merge owner. Read-only workers may share the checkout.

## Worker packet and return schema

Every spawn packet states: objective, owned files or responsibility, context (as references to files or records, not pasted dumps where a path suffices), constraints, acceptance criteria, evidence required, deadline, and stop condition.

Every worker returns: status (completed, failed, blocked, unverified), evidence references, changed files, pending effects (any external write whose outcome is uncertain), and next action. The lead verifies consequential claims against actual artifacts before accepting them. A worker report alone is never proof.

## Deadlines and stalls

- Give every worker and verifier call a wall-clock deadline. In the reference runtime pass `timeoutMs` to `runEvidenceWorkflow`. A timeout is a recorded failure (worker timeout, verifier timeout), never a silent hang.
- On timeout of side-effecting work, mark the effect uncertain and reconcile before any retry. Never blindly repeat an external write.
- If a worker makes no observable progress before its deadline, treat it as stalled: collect whatever verified partial artifact exists, reassign the remainder once with a changed method or a different worker, and record the stall in the run log.

## Failure to action table

| Failure | Action | Cap |
|---|---|---|
| Timeout, crash, malformed or empty output | Discard the output. The runtime reports the failure; the lead reassigns to a different worker or a changed method. The reference runtime never retries on its own. | 1 reassignment, then escalate |
| Score fail with actionable fixes | Same role, exact fixes from the review. Recheck all criteria plus previous passes. | Composed repair cap (see SKILL.md) |
| Missing evidence or unavailable verifier | Stop. Mark unverified. Do not repair by rewriting claims. | 0 retries |
| Safety, authority, or consent blocker | Escalate to the named approver with the exact blocked action. | 0 retries |
| Same failure twice with evidence | Escalate with reproduction, observations, and rejected hypotheses. | Stop |

## Budget rule

Before any parallel wave, set a finite budget: maximum workers, maximum calls per worker, and a stop condition. Record the decision. If the host cannot enforce a stated limit, do not claim the limit held. An explicitly unbounded run must be recorded as unbounded, with the reason, before it starts. Count retries and parallel launches against the same allowance. Coordination overhead usually grows with each added worker, so require expected saving or assurance value to exceed that overhead before spawning.

## When not to delegate

Use one agent or deterministic code when the task is a single bounded step, steps are strictly sequential, context is tightly coupled, or the deliverable is trivially checkable by the lead. Delegation earns its cost only through parallelism on independent work, stronger specialist capability, or genuinely independent review.
