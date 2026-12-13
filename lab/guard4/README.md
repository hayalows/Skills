# Verification across wave boundaries

Run `node --test lab/guard4/*.test.mjs` in a full checkout on Node 22+. The scenarios use only disposable directories. The host writes real local files. Callback-controlled changes represent an interrupted operation, a changed source or a condition understood by a host. No network, credentials or external deliveries are needed.

Before implementation the required outcomes were:

- A worker loses acknowledgement after a local effect. The next delivery cannot run. Its predecessor must stay pending in the durable journal and a replay cannot bypass reconciliation.
- A source changes during a long chain, while saving the pre-action journal, or immediately before the final check. Reject stale results before a dependent effect or final acceptance. Preserve the evidence needed for a targeted correction. If a reservation is cancelled without running, leave no pending operation unless the journal itself fails.
- A host recognizes a condition in another language. A structured hold must override an older grant for just that operation through correction. A host-requested independent review must require a distinct actor, even without an English trigger.
- An already open installation is replaced or its manifest changes. A subsequent read must fail. A release tag check must recognize the exact commit, handle offline operation, and never accept arbitrary refs.

Follow-up checks cover a withdrawal while the reservation is being saved, detached cancellation of an action, and cancellation of delegation. A local-only host may continue safe analysis. The host must honor a full cancellation itself.

## Host changes

- Supply `intent.holds` to `compile` as an array of exact canonical action names. For example, a host can keep `write:draft` while withholding `send:recipient`. The intersection of existing grants and host permissions loses the held actions. A correction cannot lift that restriction. Start a newly authorized plan to lift a hold. Missing or ambiguous authority still means withholding grants. Free-text vetoes are an incomplete English fallback.
- Set `independentReview: true` in professional composition options when the host identifies this requirement, in any language. Supply verified worker access separately. Without a second actor, reviewed work cannot complete.
- A host using `revalidate(record, job)` should make it a repeatable read. It runs at replay and completion, before each direct consumer, and for transitive inputs before effects and integration. Shared ancestors are checked once per wave. Per-action rechecks can be expensive on long chains. Verify both the receipt and any underlying input revision still needed. Without this hook, a valid receipt alone cannot detect changed files. Closed or failing checks stop the wave and return stale IDs for replanning.
- Action reservations precede live authorization. Declined or stale work releases an unused reservation if storage succeeds. A failed action retains its reservation and stops further waves. Inspect source-of-truth results before issuing a new plan and use idempotency keys. Already started sibling operations may still finish. Durable protection requires a trusted journal, exclusive ownership and atomic host-side checks of current grants and revisions inside each transaction.
- The trusted external verifier now accepts a release ref such as `v3.0.0` as well as `main` or the named research branches. It resolves annotated tags to their target commit. A match concerns only the requested ref. A trusted fingerprint is still necessary. Use a trusted Git configuration and network. The test supplies a local Git remote via configuration and disables network protocols. Filesystem metadata invalidation between reads complements the digest check. Concurrent hostile writes and compromised host configuration remain outside the guarantee.

## Recorded comparison

On 2026-12-13 at 09:05 UTC, Node 24.24.0, all 12 cases in [flow.test.mjs](flow.test.mjs) failed on an isolated checkout of tag v3.0.0 and passed with this change. The cases target specific gaps, including new interfaces unavailable in the baseline. These figures cannot estimate general failure rates. The wider regression run passed 52 checks with zero skips.

```sh
node --test lab/guard4/*.test.mjs lab/runtime3/*.test.mjs lab/execution/*.test.mjs lab/deep/*.test.mjs lab/core.test.mjs lab/transfer3/*.test.mjs
```

To repeat the historical control, use a new temporary directory, clone with `git clone --local --no-hardlinks --branch v3.0.0 . DEST`, copy only lab/guard4 into DEST/lab/guard4, then run the 12-case command there. Remove the temporary copy afterward.

A thirteenth release-review case withdrew authority inside the evidence callback. The candidate still started an action. The final adapter checks authority after revalidation. All thirteen now pass. Run the same command above to include that correction.
