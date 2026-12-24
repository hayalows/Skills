# Continuity and recovery

State transitions: active -> waiting / blocked / completed / cancelled; waiting or blocked -> active only after relevant change and authorization check. Terminal work requires a new objective to restart. Keep one owner per task; concurrent workers need a real lease or isolated branches and explicit merge ownership.

## Checkpoint fields (schema version 2)

Copy `templates/checkpoint.json`. Required provenance fields: `owner` (single responsible agent), `revision` (monotonic value you bump on every save, for example rev-0001, rev-0002), `updatedAt` (ISO date), `workspace` (path, branch, or commit the checkpoint is bound to, or null), `budget` (finite limits, at minimum `maxAttempts`), and `authScope` (which actions are authorized). Never store credentials in any field.

On resume, reject or flag a checkpoint whose revision did not change across saves that claim progress, whose workspace no longer matches the current workspace (without an explicit override note), or whose criteria text changed since the last verified save. Criterion text is part of the contract. Changing it requires a new objective or re-authorization, not a silent edit.

Save triggers: after each external write, before entering waiting or blocked, and before ending a session. Save with `scripts/save.mjs` for atomic replacement with a `.bak` backup. Hand-editing the destination file directly risks a torn write on crash. Validate with `scripts/validate.mjs` before claiming a checkpoint is valid or a criterion is passed.

## Effect ledger

Every external write gets one `pendingEffects` entry before it is sent:

- `opKey`: stable unique key for this operation. Duplicates are invalid.
- `intent`, `target`, `auth`, `expectedPrior`: what will happen, where, under what authorization, and what state the target should be in first.
- `status`: prepared -> sent -> confirmed, or uncertain after a timeout, or failed.
- `evidence`: references proving the outcome.

After a timeout, mark the entry uncertain. Inspect the target or use provider-supported idempotency before retrying. Never blindly repeat a payment, email, deployment, or destructive action. A completed checkpoint must have no entry still in prepared, sent, or uncertain state. Checkpoint storage alone is not transactional or exactly-once execution.

## Attempts ledger

Record every failed attempt in `attempts`: `ts`, `action`, `failureClass` (transient, access, missing-data, invalid-assumption, budget-exhausted), and `backoffMs` when you back off. Retry only transient failures, with bounded backoff, inside `budget.maxAttempts`. Other failure classes require a strategy change, not a blind retry. Respect access denials.

## Concurrent writers and leases

One owner writes the checkpoint at a time. If two workers must share one objective, use a lease file next to the checkpoint (`<name>.lease`) containing owner and expiry time. Acquire only if absent or expired. Release by deleting it when done. If a lease is held by another live owner, do not write the checkpoint. Work in an isolated branch instead and merge through the named owner.

## Resume checklist

Verify scope, revision sequence, workspace binding, pending effects, acceptance tests, and remaining budget. Reuse verified artifacts. Recheck stale or changed evidence: evidence entries carry no automatic freshness, so recheck anything a later step depends on. Reconcile uncertain effects before any retry. If the checkpoint is corrupt, restore the `.bak` file saved by `save.mjs` and re-verify criteria against artifacts before continuing.

Monitoring: record `runtime`, `cadence`, `nextCheck`, `expiry`, and `lastFingerprint`. Waiting status requires a runtime, a future `nextCheck`, and an unexpired `expiry`. Prefer native events. Back off transient errors within provider limits. Notify only when the fingerprint of the situation changes, or on a genuine blocker. Never claim a scheduler is running unless creation succeeded.
