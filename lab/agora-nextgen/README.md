# Agora 1.2.0-lab.2 — recovery foundations and evidence inspection (experimental)

**Research label only.** The current stable installed Agora remains 1.1.2. This branch offers only an inactive read-only recovery diagnostic in a prerelease package. It does not change stable main, launch a provider, authorize a live probe, or claim real provider/OS writer fencing. These experiments are source-only and prospective.

## Three bounded mechanisms

| Lab | What the executable tests exercise | What remains external |
| --- | --- | --- |
| Reconciliation R3 | One original settled physical dispatch, one exact authorized terminal return, no replay, canonical sealed binding, pending check and independent review | Trusted later head, authoritative original terminal outcome, independent enforced writer fence and durable application by the controller |
| Artifact isolation R2 | Declared whole-bundle manifest digests, immutable content-addressed objects, conflict detection, expected-generation publication, crash recovery and external anchor consistency | Actual immutable source and independent anchor custody, OS-enforced writer isolation, model admission and checking/review |
| Reservation/probe advice R1 | Scoped comparable settled charges, bounded exact arithmetic, stale snapshot/forged-field rejection, offline probe-plan syntax | Controller-owned trusted checkpoint anchor and real explicitly authorized exact host model/effort; no provider inference or budget authority |

In particular, neither a caller-supplied digest nor the direct worker's process closure proves a real external effect has ended. Do not use these labs to bypass an unresolved writer, amend protected task requirements, replay a model session, or assert completion.

## Run on disposable local fixtures

```sh
node --test lab/agora-nextgen/reconciliation/reconciliation.test.mjs
node --test lab/agora-nextgen/isolation/isolation.test.mjs
node --test lab/agora-nextgen/estimator/gate.test.mjs lab/agora-nextgen/estimator/probe-gate.test.mjs
```

Use Node 20 or 24. Tests use temporary files and synthetic session/cost evidence; they do not call hosted models. The isolation tests exercise cooperative Linux filesystem/process behaviors and do not establish hostile same-UID isolation, true parallel inference, Windows or OS power-loss guarantees.

The deliberately retained first prototype counterexamples include accessor invocation, malformed recovery history, a mixed-generation artifact bundle, internal pointer-history rollback, and a dangling blob symlink. The subsequent narrower candidates require the trust assumptions explicitly rather than promise enforcement they cannot provide. Original evidence and raw logs are preserved separately in owner-authorized project storage.

The next implementation target is a prospective, opt-in, externally fenced exact first-producer terminal handoff through the existing serial host-journal boundary. It must reuse the original protected executable check and distinct reviewer, not reconstruct a successful producer from its output. Until an actual qualified host can prove original writer termination and broker-owned head custody, transport/check writer uncertainty stays HOLD.

## Qualified laboratory evidence

On the frozen integrated lab tree, all 75 executable tests passed on Node20.20.0 and Node24.24.0 separately (0 failures, 0 skips: reconciliation 38, isolation 18, estimator/probe 19). Independently rerun suites passed on both versions; 13 supplemental independent controls passed. The exact source manifests and previous rejected variants are preserved. Experimental PASS is not a gate for production promotion: authenticated broker, actual writer-fence enforcement and integrated check/receipt/crash-atomic state remain required.

## Lab.2 additions

The broker-signature fixture tests distinct Ed25519 signers, canonical bound current-head/original-result statements and contradictory evidence. Signatures authenticate statements, not the underlying writer-termination facts; replay/head custody must be external and actually qualified. The experimental CLI `agora inspect-recovery DIRECTORY --json` reads the exact existing local v1 journal and primary checkpoint, displays only bounded locally bound source identity/cost/evidence, and remains HOLD/exit 2 even when a terminal record is visible. It cannot mutate state or journal, run checks, launch roles, clear unknown effects, or activate recovery. A real separate-owner broker and host isolation remain prerequisites to any active integration. Actual Linux Landlock probe in the test executor returned ENOSYS; no OS isolation claim.

Run additional pure broker tests with `node --test lab/agora-nextgen/broker/attestation.test.mjs` and CLI diagnostic fixture with `node --test agora/tests/recovery-inspection.test.mjs`.

Exact lab.2 combined source + research suite: 594 tests on each Node20.20.0 and Node24.24.0, 593 passed, zero failed, one inherited skip each. Independent additional inspection and broker controls 3/3 and 6/6 on their frozen source, respectively; both are scoped experimental PASS. The locally consistent v1 journal may still be forged by an adversarial same-UID writer, so the inspector explicitly reports local evidence, not authenticated origin or deadline proof. An external broker's signed nonce must be consumed transactionally under a real externally trusted head to resist replay; this lab does not do that. No active recovery or production promotion.
