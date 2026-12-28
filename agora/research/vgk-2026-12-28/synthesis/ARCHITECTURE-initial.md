# Agora re-architected: Verifiable Goal Kernel (VGK)
Independent design, 28 December 2026. Baseline: Agora 1.0.10, hayalows/Skills commit b6c9dff0b271379035eca55f490841add512faf8. This design is deliberately developed before comparing the other team's proposed architecture. It is an original *integration proposal*, not a claim that its individual patterns or their combination are unprecedented. No release or upstream change.

## 1. What problem are we actually solving?
The objective is not “run more LLMs until one says done.” The objective is to move a precisely authorized goal from unmet to independently accepted, while preserving useful work and negative evidence through interruptions. The central object is a **current obligation**, not an agent, chat, process, artifact, job flag or API response.

Let a goal contract G contain owner-approved requirements R, admissible effects E, budget vector B, verification policy V, integration obligations K, and explicit stopping/revision authority. A plan is a mutable *proposal about the means*, not authority to change G. An output may be excellent while G is unfinished; a run may terminate successfully while its result is incorrect. A verified result is scoped to a particular contract, evidence, validity window and trust assumptions. Open-world goals may only be “verified as of X against Y,” never universally proven merely by tests.

**Non-goals:** no absolute convergence for arbitrary goals; no guarantee of correctness with faulty or missing specifications/checkers; no exactly-once guarantee for arbitrary external providers; no unbounded spend or automatic escalation; no distributed deployment merely because a prototype used SQLite. No inference about a model's accuracy or actual costs from requested model settings or estimated reservations.

## 2. Failure analysis: do not collapse all causes into one
The original audit demonstrated good receipt binding, stale dependent receipt invalidation, conservative unknown-outcome stop, bounded attempts and restart recovery. It also found two real UX defects (stale live status interpretation; invalid cold plan left uninspectable empty metadata), fixed locally and independently regression-tested (200 pass, 1 skip). A lifecycle JSON type inconsistency and help issue are smaller DX problems. A successful command exit is not a successful goal. Native Codex launched locally but produced no observed native session; we cannot infer whether a remote service actually ran, or diagnose model failure. Prior paired actual host-relayed Sol Medium workloads both passed 717 held-out cases with equal task counts across two task families; this is a tie, not an improvement.

|Failure class|Evidence|What action is justified|
|---|---|---|
|Candidate/model output|Counterexample to current agreed predicate; truthful checker or independent reference|Repair specific defect, or try admissible alternative; preserve failed version. Do not attribute to a particular served model if identity is unobserved.|
|Goal/contract/checker|Missing requirement, incomplete coverage, correlated wrong predicate; changed owner threshold and stale semantics|Reopen requirement or verification obligation; independent differentiating test, clarification or bounded partial result; not “try another model.”|
|Host/transport|Exit, no session events, delayed or partial responses, loss of access, unsupported capability|Record observations; classify unknown outcome, reconcile or safely choose a compatible route under exact effect and data constraints. Do not infer non-execution.|
|Controller|Invalid preflight state, stale status, budget/receipt inconsistency, illegal transition|Reconcile authoritative journal; fix kernel; fail closed. Process health is diagnostic only.|
|External world|Uncertain effects, expiry, current fact changed, receiver dedup retention|Reconcile with authority, require receiver-enforced protections, seal only current required effect.|
|Operator/permission|Ambiguous cost, scope, authority, irreversible change or missing source|Block with precise question/wake condition; never smuggle new goal/approval through adaptation.|
|Benchmark/protocol|Wrong expected result, shared fixtures, missing hard cases, model identity/cost not attributable|Fix evaluator and report limits; hold-out genuinely separate new cases; avoid claims of production reliability.|

Common *design pressure* is conflating distinct truths under “running” or “done,” plus unclear trust/temporal boundary. It is not a proven single root cause for every defect: invalid preflight has an ordinary lifecycle ordering bug, while correlated acceptance has semantic coverage failure. A durable transaction alone cannot repair the latter.

## 3. Architecture comparison
- **Static workflow/DAG:** easy to audit, strong for known deliverables, but plan selection and recovery may overfit known shape. Current strict Agora already has persistent scoped-v2 receipts, bounded transitions and downstream invalidation. It serializes a trusted shared workspace deliberately. Preserve those guarantees.
- **Event-sourced durable workflow, e.g. Temporal:** deterministic replay of decision history and retries of explicitly idempotent activities. Good substrate for controller transition durability, not a semantic goal oracle. Do not put nondeterministic model calls in the deterministic reducer.
- **Transactional manifest vs database/journal:** single locally trusted writer with atomic persistence can handle many same-host scenarios. Our strong conventional reference tied the journal; no reason to replace the storage layer just for novelty. Journal gives explicit event history and candidate projection/replay opportunity, with added migration/operating complexity.
- **Replicated state machine / distributed leases:** Raft-style established consensus can serialize authority across controllers, but local consensus cannot force a separate external service to deduplicate. Receiver-side fencing is required. Use established datastore/orchestrator if distributed need is demonstrated, not custom consensus. Local-first footprint until benefit warrants infrastructure.
- **Incremental build/dependency systems (Skyframe, CAS):** useful standard analogy for immutable artifacts and dependency invalidation. Undeclared reads invalidate reuse guarantees; real external evidence expires or has authority/time constraints separate from bytes, so a content cache alone is not sufficient.
- **Formal/contract verification:** small typed state machine, independent semantic predicates, explicit coverage, negative controls and refinement verification make claims inspectable. Formal safety of a coordinator assumes properties of trusted sources and oracles; it does not prove arbitrary users' intent or semantic correctness.
- **Adaptive search under uncertainty:** diagnose and choose information/repair/route/split/escalate/stop based on evidence, not brute force. Empirical evidence here says a strong deterministic runbook is better default than a speculative belief scheduler at larger budgets. Keep adaptive policy replaceable and initially shadow-only.

## 4. Proposed four-plane architecture
```
Owner Contract + Authorization (versioned, immutable requirements)
             |                       |
   proposal planner(s)       verifier / authority adapters
             |                       |
        admissibility + deterministic Goal Kernel
             |   atomic journal+reservations+attempts
      immutable obligation/evidence graph
             |  scoped candidate snapshots and typed receipts
     execution adapters / host capabilities / effect gateway
             |  external systems (separate consistency domain)
```

**Contract plane.** Immutable goal revision contains natural-language intent plus explicit requirement IDs and acceptance checks. Track contract approval, allowed side effects and recipients/data scope, allowed adapters/models (or model-neutral capability requirements), resource maxima, deadline and unknown/rollback policy. Formal/small finite goals can use proof/exhaustive checks; sampled/statistical goals specify sample, uncertainty, freshness and exclusions; subjective or underspecified goals require owner/human gate. Not all desired properties can be compiled to executable checks. Refinement proposals must map child requirements and a final integration check to each original mandatory obligation. Demonstrate implication when possible; otherwise retain parent verification or ask owner. Changing an obligation's truth condition, scope or budget requires explicit consent, never a planner deciding it met “enough.”

**Evidence plane.** A content-addressed immutable blob store holds declared files, inputs, checker logs, distinct scoped review returns, authority evidence and failed proposals. Durable graph maps requirements to candidate revisions, dependencies, adverse evidence and acceptance state. Receipt identity includes contract/requirement ID, revision, exact output and declared input manifests, upstream receipt digests, checker implementation/version and environment scope, checker verdict, review lineage/context and policy, external effect-intent contracts where relevant, observation source/time/validity, and trust label. Distinguish:
- bytes present vs verified relative to a test;
- correct semantic oracle vs two correlated positive opinions;
- old historical verified proof vs current applicability;
- artifact evidence vs real-world authority evidence;
- provenance hash integrity vs identity authenticity.
A changed required dependency transitively invalidates active acceptance without destroying history. A prior immutable, content-only proof can regain applicability on exact restoration if policy/version and all dependencies are still current; external time-sensitive facts require revalidation. Use a portable evidence package and independently supplied trusted current contract/head and clock, not a self-presented manifest as authority. A self-contained old package proves history only. A digest cannot prove tests implement the same semantic predicate as newly revised requirements.

**Execution kernel.** Deterministic reducer; validated commands append atomic events and update materialized state. Use local transactional storage (SQLite with tested sync/recovery settings) and one authoritative sequencer. Commit artifact bodies before graph reference; validate existing immutable content or quarantine incomplete reference. Atomically reserve resources, create typed immutable attempt and enqueue dispatch intent; no automatic duplication after crash merely because outbox is unsent-looking. External target is separate. On restart replay pure transitions but do not rerun model, validator with external effects, or external calls automatically. Perform independent checks on immutable snapshot. Preserve exact identity of attempts, role, terminal witness, dispatch intent and unknown exposures. Repair attempts create new revisions, not overwrite accepted artifact. For concurrency, require declared isolated read/write/effect footprints, resource reservation and compare-and-set/fencing on acceptance; unknown overlap is conflicting. Independent ready nodes may continue if proved disjoint. Default serial fallback in shared mutable workspace. Later replicated coordinator uses established consensus and receiver-checked fencing, with tested assumptions.

**Adapter/effect plane.** Each adapter version has explicit capability status: unsupported, declared, conformance-tested in scope, or host-enforced with provenance. Discovery is not successful model execution. Adapter may report supported input/output forms, inspectable artifacts, durable opaque task handle, bounded polling, cancellation request vs terminal cancellation, identity/effort attestability, reported costs vs estimates, tool/data authorization and receiver deduplication scope/retention. A common interface should not flatten differences into arbitrary “run ok.” Separate channels for execution status, artifacts, external effects, resource accounting, identity, and independent validation. Pure/local repeatable computation can take another authorized adapter; unknown nonrepeatable effects cannot cross provider/authority namespace just because both advertise idempotency. Different authorized intention may have equal payload; retry of same intention has a stable logical operation ID plus exact immutable intent binding. Distinguish stable effect ID from execution attempt/lease epoch. A goal revision that changes intended effect requires a new approved effect contract, not inheritance of old unrelated receipt; unresolved prior effect must be reconciled.

## 5. Acceptance and state-machine semantics
A receipt is valid only against the current obligation revision, a current allowed verifier policy, matching frozen input/output/parent evidence and any required independent authoritative observations. Require exact type/schema, canonical encoding, issuance causality (child cannot cite not-yet-issued parent), no conflicting verdicts, fresh enough evidence where required, and role separation. In shorthand (not complete executable spec):

`Valid(r, t, H) = Bound(r,H) AND ScopeMatched(r,G) AND AllDepsValid(r,t,H) AND LocalCheckPass(r) AND IndependentReviewPass(r) AND CurrentAt(r,t) AND NotDisputed(r) AND RequiredEffectEvidence(r,t,H)`

`Complete(G,t,H) = all(required obligation r is Valid) AND Valid(final integration) AND all mandated relevant effect contracts settled AND no unresolved conflict or required evidence gap.`

H is independently trusted current contract/head. Time and source authorities must be defined by policy, not by the untrusted package. Applicability currentness is not proof of objective truth outside scope.

Illustrative typed transitions (guard checks precede transaction):
- ContractCommitted, PlanProposed, PlanAdmitted / PlanRejected
- AttemptReserved (immutable plan revision + budget debit + outbox intent), DispatchObserved, HostEventObserved
- ArtifactRecorded (staged bytes verified), CheckRecorded, ReviewRecorded, CandidateRejected
- ReceiptCommitted (exact evidence/guards), DependencyInvalidated, ContradictionRecorded, GoalSealed / GoalSealInvalidated
- EffectIntentCreated (contract, stable logical identity, destination, immutable meaning, authority), EffectOutcomeUnknown, EffectConfirmed, EffectAbsentAndFenced, ReconcileRequired
- StopRequested / StopObserved, ResourceLimitReached, AuthorityRequired, TerminalReport
All events have schema version, monotone journal sequence, unique event and attempt/obligation IDs, causal references; identical redelivery is no-op, conflicting duplicate records disagreement as unresolved. Report unknown rather than invent a server receipt. Reading status does not execute actions or mutate authoritative state.

Operational states are separate dimensions: requested/active/paused/stopped process phase; dispatch observed or unknown; evidence missing/unverified/current/historical/stale/disputed; authorization and budget remaining/exhausted; effect outcome unknown/authoritative present/fenced absence/cancelled confirmed. A UI projects these facts into an honest summary, not a magic “running” boolean.

## 6. Recovery decision table
|Crash or anomaly|Automatic action|
|---|---|
|Before local admission transaction commits|No admitted work; retry validation safely.|
|After reservation/intent before host has conclusive outcome|Charge/reservation stays; attempt known but outcome unknown. Check authoritative handle or dedup capability; otherwise reconcile.|
|Pending/partial remote return|Preserve event, do not mark complete; bound poll/cancel request; no inferred absence.|
|Returned immutable local candidate, before trusted check|Resume same candidate check if exact scope/current bytes and check safe; no duplicate producer if attributable.|
|Verifier interrupted or blocked|Preserve producer and use fresh permitted verifier subject to cap; never treat missing reviewer as candidate defect.|
|Late duplicate/stale return|Deduplicate exact event identity, retain historical out-of-scope result, never authorize new effect or current seal. Contradiction quarantines.|
|Upstream input/contract change|Invalidate affected descendant receipts; reconsider only necessary obligations, use new requirement oracle alignment.|
|Timeout on nonrepeatable external effect|No replay from local timeout, lease death, or negative point lookup. Receiver identifies same immutable logical operation and enforces dedup/expiry over all outstanding arrivals, or authoritative fence/quiescence plus absence permits repeat. Otherwise require reconciliation.|
|Provider switch|Permit only if capability + policy match, pure repeatable work or same genuine effect authority guarantee; don't equate distinct namespaces.|
|Lost/corrupt/rolled-back committed journal|Fail closed; import verified checkpoint against trusted durable head/watermark only, never silently refund slots.|
|Budget exhausted, authority needed, impossible/inconclusive verification|Stop honestly with current scope, evidence, unresolved obligations, reason, and possible next authorized condition.|

An impossibility boundary: after sending and losing acknowledgment, two externally indistinguishable histories may have committed or dropped effect. Extra agents or faster polling cannot determine which. A negative lookup can be true at read time while delayed original arrives later. Do not promise unconditional liveness. Progress is conditional on sufficient budget/time, a reachable valid witness, eventual responses and fair admissible scheduling, correct requirements and available trustworthy checkers/authority, plus reconcile capabilities. If any premise is false, preserving correct partial work and stopping is success of the controller contract, not success of the user's goal.

## 7. How adaptive planning fits without owning authority
A planner proposes action, required resources, expected evidence and why action can close an obligation. Classify diagnosis as candidate defect, missing capability, ambiguity, weak verifier, stale input, external uncertainty, controller integrity, or resource limit. Use a deterministic conservative diagnostic runbook as default. Example policy: repair a concrete counterexample once; reroute a capability failure only to supported adapter, check authority; challenge weak verifier with discriminating counterexamples; split only with coverage and explicit integration; blocked/inconclusive escalate/stop; don't keep retrying unknown effects or repeated identical failures. Reserve future review and integration capacity before production. Record hypotheses vs observations, repeated failure signatures, and aging/fairness; use measured values for future information gain experiments. Optional belief/probe policy is a challenger in shadow, never allowed to bypass kernel invariants.

## 8. Trust and scaling envelope
Initially local single-writer, trusted operator and acceptance checker, crash-stop/restart (atomic local persistence assumptions), provider may be unavailable, slow, partial, delayed, duplicated or honest-but-incomplete; no hostile same-user process isolation claim. Separate worker sandbox, immutable execution image, explicit data/secret boundary and real receiver authorization before widening to untrusted or shared accounts. Cross-machine portability needs independent root, durable authority lease/epoch and evidence access; cross-device clocks and namespaces are not interchangeable. Version old contracts/migrations without reinterpreting historical receipts. Model-neutrality is negotiated capability compatibility, not assurance that all models or providers are interchangeable. Log requested model and evidence-supported actual identity separately. Quantify reservation floor and estimated/unreported cost separately; provider-enforced caps needed for actual spending guarantee.

## 9. Candidate build/migration and verification gates
Do NOT throw away tested Agora logic. Prototype features in independent local code, retain baseline, prove refinement or counterexample per transition before changing it.
1. Local semantic contract/coverage and portable evidence verifier in shadow against recorded current receipts. Require mandatory requirements, revision-specific discriminating cases, actual independent oracle, currentness, causal and identity binding, external effects scoped separately. Benchmark negative controls and preserve false passes caused by omitted/weak intent.
2. Standardized typed lifecycle JSON and diagnostics, same semantics for CLI/host, additive compatibility. Explicitly separate read command success from current goal acceptance. Existing reviewed bug fixes evaluated separately.
3. Transaction journal option only after state/refinement parity and failure recovery comparison versus current implementation and strong atomic-manifest reference. Replay never sends actions. Kill between every relevant durable transition; test crash-safe account floor, duplicate/delayed messages, corruption, missing external witness, receipt freshness. Establish disk and concurrency assumptions; no claim that SQLite automatically handles remote effects.
4. Provider adapters with versioned conformance suites, supported native sessions if available, exact error/unknown taxonomy, bounded reconciliation, costs/identity evidence. Test on at least two real authorized hosts later; no repeated same known-no-session environment.
5. Disjoint branch parallel execution only when immutable workspaces, isolation, transactional reservations and integration checks hold. Test interrupted siblings, conflict footprints, lost/late proposals, stop semantics. Compare operator work and elapsed/cost honestly; retain serial when not justified.
6. Larger research: supervised cross-machine handoff, dynamic verified refinement (including contradiction and dependency change), and adaptive planner shadow tests only. Any control path must prove safety on broader models, demonstrate improvement on preregistered held-out tasks, and survive independent adversarial review. Use established workflow and consensus components as needed, not a bespoke universal engine.

Further evidence and experiments are in the separate empirical report. The goal is not to guarantee arbitrary success but to make every claim inspectable, every failure recoverable where possible, and every safety stop principled.
