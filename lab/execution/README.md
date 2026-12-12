# Executing a compiled plan

Run `node --test lab/execution/*.test.mjs` at the repository root. The [local fixture](dispatch.test.mjs) starts two Node worker threads. Each waits for the other at a shared barrier, sums its own input and writes a separate temporary file. The host checks the bytes and records a SHA-256 digest before review and integration. The barrier demonstrates concurrent execution. It measures no speedup. The review uses a fixture identity and code in the host process, so it provides no evidence of independent human or model judgement.

## Host contract

Import `compile` and `replan` from [plan.mjs](../../master-craft/core/plan.mjs) and `dispatch` and `artifactEvidence` from [dispatch.mjs](../../master-craft/core/dispatch.mjs). Supply plain JSON job data and a pinned nonempty string revision.

```js
const compiled = compile(objective, intent, env, verifiedRecords)
const result = await dispatch(compiled, {actor, run, verify})
```

1. `actor(task)` returns an authenticated identity. Reserve distinct actors within a wave and respect `task.excludeActor` for review. A missing or repeated identity stops that wave before work starts. For `task.localOnly`, use the lead locally.
2. `run(task, actor)` executes only the assigned operation. Enforce tool and action restrictions in the host. Pass the worker only the needed inputs. Keep credentials and policy out of prompts. Return untrusted output.
3. `verify(task, output, actor)` independently checks the result and returns `{status, evidence, claims?}`. Use `pass` with a distinct observation string per acceptance criterion in order, or `fail` with a concrete reason. Optional claims map scoped keys to normalized strings. The adapter checks structure and counts. The host checks truth and coverage. Never relay a worker's own verdict.
4. Read `result.records`, `waves`, `spent`, `wave`, `blocker` and `complete`. The scheduler uses a per-wave allowance. Dispatch deducts each wave from one invocation's budget. Supply the remaining budget on resume. Resolve conflicts at their sources. A thrown worker or verifier error records a failure without exposing its message.

Use `await artifactEvidence(root, relativePath, bytes => check(bytes))` on a stable, host-controlled directory. The optional check must return true. The receipt names the resolved file, byte count and digest. A digest alone identifies content. The helper reads the whole file and cannot secure a directory being concurrently modified by an adversary.

## Authority and recovery

Each action must occur in the job's actions, host-confirmed `intent.grants` and available `env.permissions`. An optional `env.jobPermissions` object narrows this further by job ID. Missing keys deny all actions when that object is present. Use target-specific action names and canonical read/write keys. English vetoes are conservative and incomplete. The host must interpret the request and withhold grants when scope is unclear.

Keep the trusted ledger separate from worker outputs. The adapter checks revision and contract hashes on replay. These hashes do not authenticate a ledger. Persist progress and reconcile external effects after interruptions before resuming. The adapter provides no crash recovery, process isolation or timeouts. Implement those controls in the host.

For corrections, update `intent.inputVersions` with version strings keyed by declared `reads`. Call `replan(compiled, updatedIntent, result.records, changedJobIds, revision)`. Include changed job IDs for observations the versions cannot track. The result retains unaffected records, invalidates dependents including review, and stops if invalidation would replay a recorded effect. Start a fresh plan for a new revision or broader authority.
