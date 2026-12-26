# Agora 1.0.2

A maintenance release for durable producer and independent-review recovery in strict mode. The standalone package and provider contract stay the same.

## What changed

- A successful producer's final return is recorded first. A distinct watermarked checkpoint then records its attributable pre-check snapshot, including the original output digest, full declared review inputs, trusted pins and specification. If a controller process dies during first local acceptance, restart can check the same evidence and request independent review without repeating production.
- An interrupted reviewer no longer silently turns changed evidence into a new production attempt under the default non-repeatable policy. A matching proposal can be checked again, or the exact reviewed input can be restored. If the evidence cannot be reconciled, the run stops. A job explicitly declared repeatable can still repair.
- A fresh independent reviewer's final scoped PASS is retained only when its exact isolated copy and current inputs match, its verdict is bound to the criterion and input digest, its session is distinct and attributable, and its producer lineage is known. If the controller dies after that durable record but before local acceptance finishes, restart repeats the local trusted check on the same evidence. It may use that actual returned independent review rather than launch a redundant reviewer.

A recovered receipt is still the result of an actual attributable independent reviewer and a passing trusted check. Missing, unbound, negative, ambiguous, malformed or altered evidence does not become a pass. If the operator supplies an unchanged but failing local check, no receipt is issued and no duplicate producer is authorized by that interruption.

## Cutoffs and limitations

Recovering a durable reviewer consumes no new session; it can therefore finish at the already-consumed session ceiling. The original launch and its provider-reported or estimated charge remain recorded. The elapsed-time and estimated-spend gates still apply. A lower budget can block the recovered outcome until the operator explicitly reauthorizes enough resources. The estimated-spend guard is not a provider billing cap.

Older checkpoints without the pre-check snapshot or scoped verdict remain compatible and conservative. An old or incomplete producer return can still require reconciliation. An old reviewer return without the required durable verdict still needs a fresh distinct reviewer, subject to the remaining limits. A torn checkpoint that predates its durable watermark cannot silently resume. Retain the job's plan and control directory; reconcile in-flight effects before downgrading or starting a replacement job.

These changes concern local controller recovery, not universal crash survival or exactly-once remote side effects. A provider or other remote system may continue after local interruption. Never blindly repeat a payment, email or deployment. Trusted checks must be safe to rerun. The evidence snapshot covers declared files and trusted inputs, not every possible environmental fact or later change.

## Evidence and reproduction

Against the published 1.0.1 tree, the 17 new process-interruption fixture cases passed 9 and failed 8. The candidate passed all 17. The tests use controlled local process death and simulated effects. Separate CLI checks exercise simultaneous resumes, a two-session cutoff, exact and lower budget boundaries, missing evidence, incorrect bindings and unsuccessful local checks. They do not launch a native model provider or establish real provider charges.

From a trusted release checkout, use Node.js 20 or later:

```sh
npm run test:agora
cd agora
npm run pack:repro
npm install --global --offline --ignore-scripts --no-audit --no-fund ./hayalows-agora-local-1.0.2.tgz
agora --version
agora verify-install
```

The reproducible pack command prints the canonical archive and installed-manifest SHA-256. Confirm them against the trusted release and see the [runtime guide](README.md) before running a new job.
