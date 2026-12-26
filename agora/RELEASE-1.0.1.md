# Agora 1.0.1

This maintenance release strengthens the standalone controller's recovery, receipt freshness, and estimated budget accounting. It introduces no new provider or external dependency.

## What changed

- **Current evidence.** Status, report and inspect distinguish matching evidence from stale receipts. Edits to declared outputs, upstream evidence, pinned check inputs or the plan cannot silently inherit a previous pass. Historical receipts remain available. This comparison runs no model sessions or trusted checks.
- **Archive recovery.** Archive acquires controller ownership, refuses stale completion evidence, and moves the plan before the checkpoint. An ordinary rename failure restores the plan without overwriting a replacement. If a process exits between the archive moves, the original checkpoint remains and the matching plan is recoverable under history.
- **Interrupted local acceptance.** If a producer returns a successful attributable result, but STOP or a resource limit interrupts its first local acceptance, an unchanged proposal is retained for recheck and independent review. A changed or unavailable proposal blocks automatic replay with the default non-repeatable policy. Only explicitly repeatable jobs may retry that operation.
- **Estimated budget.** Positive fractional USD charges no longer vanish from the accounting total due to six-decimal rounding. Estimated reservation comparisons preserve ordinary decimal boundaries. On resume, an older checkpoint may be reconciled upwards from its settled ledger; a prior durable cost floor is never lowered.

## Compatibility

The strict schema stays at version 3. Plans, artifact names, criteria, session limits, saved receipts, and providers remain compatible. The new proposal fields are optional. Complete or reconcile in-flight work before upgrading, and retain an offline copy of a project's plan and checkpoint. A downgrade to 1.0.0 can reintroduce the corrected failure paths; do not downgrade a job with a retained post-interruption proposal or uncertain effects.

The separate legacy check-only workflow is unchanged. The new receipt and accounting rules apply to strict independent goals.

## Verification scope

The tests compare the same fixtures on the original release and the corrected runtime. New regressions cover edited/missing evidence, archive interruption, stopping before or during first local acceptance, budget extensions, precision boundaries and legacy cost floors. Independent tests also invoke the actual public CLI in distinct local processes. Local fixture adapters simulate returned results and effects; they are not native model executions or evidence of provider billing.

A matching file snapshot is not a claim about undeclared state or edits after observation. A local process can disappear while remote work continues. No universal crash survival, remote exactly-once effects, model correctness, or bill cap is guaranteed. The estimated budget is still not a provider spending cap. Native platform executions from the earlier release remain historical evidence and should be verified again in a fresh, authorized job.

## Build and install

Use Node.js 20 or newer, a trusted checkout of this release, and the [runtime guide](README.md).

```sh
npm run test:agora
cd agora
npm run pack:repro
npm install --global --offline --ignore-scripts --no-audit --no-fund ./hayalows-agora-local-1.0.1.tgz
agora --version
agora verify-install
```

The canonical pack command prints archive and installed-manifest SHA-256 digests. Independently confirm the digests from your trusted release before installing.
