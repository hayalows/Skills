# Operational benchmarks (synthetic data, offline oracles)

These two tasks test whether a model can deliver a reusable program for a realistic operational job. Neither is a live business record. The benchmark itself makes no API calls, uses no model credentials, and consumes no provider credit. A real model run is a separate invocation that uses the host's authorized account and limits. Do not count a simulated adapter as actual model execution.

| Case | Job | What a plausible but wrong answer misses |
| --- | --- | --- |
| `ledger` | Reconcile shuffled event admissions, ticket stock and money across two events, two payment environments and three tiers. | Identity is scoped, transmission duplicates differ from repeated admissions, revoked tickets can have scans, partial refunds are not equivalent to one ticket price, an expiry exactly at the cut-off is not active. |
| `rollout` | Plan an eight-job production rollout with precedence, release times, non-overlap, freeze windows, changeover time, due weights and tie-breaking. | A greedy answer may be feasible but not optimal. Setup shares the same blocked intervals as actual work; equal-value optima must be distinguished. |

## Run

Requires Node.js 20+. From this directory:

```sh
node --test benchmark.test.mjs
node benchmark.mjs prepare ledger 61129 /absolute/path/to/empty-ledger-job
node benchmark.mjs prepare rollout 39073 /absolute/path/to/empty-rollout-job
```

Give the worker only the task directory. Its public specification, dataset, and required output format are in `TASK.md` and `input.json`. It must supply both `result.json` and `solve.mjs`. Have Agora launch a builder and an independent verifier through the authorized host or bridge. Keep checks and assessment outside workers' write permission. The worker may run its own tests. It should not be shown the oracle or expected output; use separate sandbox mounts/ownership to enforce read isolation when that matters. Full filesystem access cannot be described as a blind setting.

```sh
node benchmark.mjs check ledger 61129 /absolute/path/to/empty-ledger-job
node benchmark.mjs check rollout 39073 /absolute/path/to/empty-rollout-job
```

`check` fails nonzero if the issued task/input were modified or any field of the answer differs. It requires a regular bounded solver file but **does not execute its contents**, so this check alone does not establish generalization. Independently inspect the worker's program, then place it in a disposable, unprivileged, offline workspace with no secrets or repository write access. Prepare new fixtures with unseen seeds, copy in the same reviewed solver with no edits, invoke `node solve.mjs input.json result.json` under a wall-clock limit, then run the external checker against every fixture. Do not publish held-out seeds to the worker before its solution is frozen. The ledger oracle derives expectations from the latent order model; the test suite cross-checks them against an independent replay of shuffled input. The rollout oracle enumerates permissible topological orders; the tests cross-check with full permutation enumeration and minute-based simulation.

## Report

Record model/version and independently corroborated session IDs (when available), provider/host, who actually dispatched each session, first-pass vs post-repair results, deterministic check outcomes, held-out cases passed/attempted, elapsed wall time, and known vs unknown cost. Keep those measurements separate from deterministic harness time. Record fixture tree/source revision and solver hashes if publishing results. Separate a capability test of the engine/bridge from proof of unattended execution in a native Codex, OpenCode, Claude Code, or other CLI; never infer one from the other. Provider availability, security isolation, billing caps, and OS support are separate release gates. A result can be incomplete if the permitted provider is unavailable.

The adjacent persistent-controller suite exercises stop/limits, process interruption, resume and verification; run it too. The scripted process replay supplied here specifically exercises a rejected plausible accounting answer, interrupted repair, immutable evidence, eventual correction and replay without repeated work. It is not model evidence.

