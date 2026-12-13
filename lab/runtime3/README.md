# Dispatch, recovery and authority

## Scenario contract

From 5eb21fc, run `node --test lab/runtime3/*.test.mjs` in the repo with Node 22. No secrets or network. Local hosts use scratch files for durable results, persisted checkpoints and scope-denial probes. Remove the temporary directory at test exit.

A compiler can accept stale grants if a restriction is phrased as a delayed condition. A host can lose permission after a wave. A trusted ledger can be truncated, edited, mixed across runs or reused after evidence changes. A retry can lose its original failure. A host can lose connectivity while saving a completed effect. A provider can return a truthy object instead of a verified decision. Recovery can accidentally repeat actions or restore budget. JSON serialization can silently erase an input. A verifier can return fewer observations than requested.

Require zero writes for vetoed actions and uncertain resume, detection of altered observations or changed dependencies before integration, rejection of lossy job data, and reuse of unaffected results across durable recovery. Keep unconditional authorized work and the existing Node host interface working. The test verifier inspects local output. Host policy changes and process interruption use controlled callbacks. No claim about remote authorization or independent human judgement.

Additional scenarios cover reassignment of a previously authorized job ID to a different target or changed upstream content, misleading scheduler completion on a stale replay, silence from the worker verifier for one criterion and a failed journal reservation. No external effects may escape. A changed action contract requires fresh authority.

## Host integration

Use the [existing Node adapter](../execution/README.md) with plain JSON jobs. These additions apply to version 3. Hosts can still run in memory. For durable work provide the following callbacks on the same trusted host.

| Hook | Contract |
| --- | --- |
| `authorize(task, actor)` | Required for declared actions. Check current authority before each wave. Return exactly true for every task or the whole wave stops. Verify again in the tool transaction. |
| `checkpoint(snapshot)` | Atomically persist and sync private state before effects and after every wave. Return true or resolve without a value on success. Throw or return false on failure. |
| `revalidate(record, job)` | Recheck the actual artifact or source behind each previous pass at dispatch entry. Only true accepts it. Use `result.stale` to identify inputs to replan. |

```js
import {dispatch, resumeFromCheckpoint} from '../../master-craft/core/dispatch.mjs'

export async function continueWork(compiled, trustedJournal, host) {
  const saved = await trustedJournal.latest()
  const input = saved ? resumeFromCheckpoint(compiled, saved) : compiled
  return dispatch(input, {
    actor: task => host.identity(task),
    authorize: (task, actor) => host.permitsNow(task, actor),
    run: (task, actor) => host.executeWithinScope(task, actor),
    verify: (task, output, actor) => host.check(task, output, actor),
    revalidate: (record, job) => host.checkSourcesAgain(record, job),
    checkpoint: snapshot => trustedJournal.replaceDurably(snapshot)
  })
}
```

Keep a single writer per run and authenticate the latest snapshot in host storage. Keep secrets, private prompts and credentials out of receipts. A journal stores IDs, observations, scoped claims, actor identities and hashes. Its seal checks accidental corruption. Anyone who can replace a ledger can compute a new seal. Enforce access control and prevent rollback in the host. The adapter provides no isolation, cancellation or defense against a malicious host.

If a checkpoint has pending actions, the host must reconcile actual effects before proceeding. Check the target using an idempotency key where available. Never discard pending state simply to unblock a retry. A completed checkpoint preserves the remaining allowance. Reconcile unrecorded work after a crash. On any blocker stop and inspect the latest durable state. Freshly authorize a new stage when a hold clears or inputs to an approved action change. English vetoes can miss conditions or stop an innocuous request. They cannot provide consent.

Each pass needs distinct observations covering all acceptance criteria and all requested evidence items. Dispatch seals the job, revision, previous attempt and exact parent receipts. Supply a new plan with verified inputs after a change. Use the documented `replan` path for unrelated retained evidence. For a legacy preview ledger, reconcile effects and reverify results before beginning a new run. Never recompute seals to adopt an old ledger. The pure scheduler only checks structure.

## Recorded run

On 2026-12-12 at 20:11 UTC, Node 24.24.0, the patch in this directory against 5eb21fc passed all eleven named scenarios in [runtime.test.mjs](runtime.test.mjs). The first seven failed on the prior adapter. Three further failures surfaced in the intermediate implementation and were corrected. The pre-action reservation check passed on its first run. The wider command passed 35 cases with zero skipped.

```sh
node --test --test-reporter=tap lab/runtime3/*.test.mjs lab/execution/*.test.mjs lab/deep/host.test.mjs lab/core.test.mjs lab/scheduler.test.mjs
```

## Independent review follow-up

Test a stale grant against conditional consent, an explicit refusal in a separate sentence and unrestricted action requests with no live host callback. Reject all before invoking the action. Alter a planning preview and a worker's context in isolation, then check the actual host verifies the original input. Check a verifier cannot change an observation between validation and copying.

Additionally reject ambiguous checkpoint replies. A rejected persistence request must block the effect even when the transport resolves with a non-boolean failure object.


At 20:14 UTC the same command passed all 40 scenarios with zero failures after all five follow-up cases failed on the intermediate adapter. Two existing effect fixtures now supply live, target-specific approval. The original execution, verification and failure assertions still apply.
