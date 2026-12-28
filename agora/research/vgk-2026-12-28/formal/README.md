# Agora redesign: revision evidence and effect knowledge

This directory contains an independently authored, provider-free transition model; it does not alter Agora or invoke its CLI. **A checked abstraction, not a verified implementation.** The public status of a goal is a query over current evidence, not the last worker's status field. Evidence of semantic success and knowledge of external execution are different things: neither implies the other.

## State and commitment rules

1. Each goal exposes immutable requirement versions. For a DAG node, address review by (contract version, exact predecessor certificate identity, exact proposed artifact identity, adjudicator/session lineage). For a production system also bind criterion id, producer attempt, checker version, declared inputs, logical effect intents, and the policy admitting that reviewer. A producer cannot seal its own work. A passing reviewer may be wrong; the trusted local predicate must also hold. If a requirement isn't independently checkable, its status must say operator review needed rather than complete.
2. Treat **current** and **historical** acceptance separately. Replacing an artifact, revising its contract, or revoking an ancestor makes its current dependent receipt ineligible. Replaying an old review cannot change that. Persisting multiple messages and selecting only the exact eligible one is a useful production choice; this model explores one potentially delayed message slot and duplicate delivery with replacement. When the real system has many nodes, compute validity over the dependency closure, not just a single edge.
3. Before dispatch, durably reserve one authorization. One serialized owner, atomic append/compare-and-set; two owners cannot spend the same credit. Losing the controller, its response or a deadline does not reimburse an already booked slot. In the finite effect model the allowance is 2; this does **not** model a provider bill, authorization for third parties, or exactly-once delivery.
4. Separate an intent's current knowledge from the external world's state. The provider might have accepted, executed, cancelled, or executed while the controller was down. An authenticated/suitably trusted host terminal result tied to this logical operation can reconcile. A negative result must establish **both** no effect *and* that no queued old dispatch can subsequently execute. A read saying “not seen yet” cannot. Without those capabilities stop at unknown; don't build one delivery guarantee by assuming a different API offers it.
5. Mark goal complete only when *all* required current evidence and effect obligations hold. A successful check is semantically scoped; for example a valid saved result by itself need not imply the external task occurred. Never promise successful termination for impossible goals, permanently unavailable hosts, missing independent evidence, or exhausted budget. Preserve blocked work and its evidence; require new explicit authorization for higher limits.

## Frozen model envelope (v1)

|Scope|Assumption / bound|
|---|---|
|Evidence|One upstream A and child B; two goal epochs, two parent epochs, ordered B revisions 0,1,2. B0 and B1 are actually valid; B2 actually invalid. Both can receive a simulated positive vote; the local checker must reject B2. A's current certificate is abstracted as one sound primitive.|
|Review|One delayed/repeated message slot, two authenticated lineage classes (producer/independent). Replacing/delivering the slot may be arbitrarily delayed. No claim that same-model independent sessions eliminate correlated semantic errors. Durable inbox is redeliverable. No forgery or compromised trust root modeled.|
|Effects|One logical external operation, one controller, at most 2 dispatch authorizations, provider may complete/cancel after an asynchronous crash. Terminal observations modeled as truthful and bound to that one operation. Modelling evidence identity for many simultaneous tickets requires refinement: the one-effect abstract oracle is not an implementable query on anonymous provider counters.|
|Storage|Durable state transitions atomic, crash-stop with recovery and no rollback. Torn commits, disks with data loss, multi-owner consensus and restart fencing must be established by the implementation; they are not proved here. Receipt is a **current** cache only; the program's BFS trace preserves the history required by this experiment, not a production retention system.|
|Product|Independent components interleave without resource coupling, permitting individual component outages and all reachable pairs. The goal requires both acceptance and committed effect. The numeric dispatch cap concerns only the effect component; it does not reserve a shared producer/reviewer budget. Resource-sharing refinements must be checked separately.|
|Scope of validity|Equality of immutable revision names represents exact state; finite nonreused identifiers intentionally avoid wraparound. No causal coverage of undeclared real-world data. No compromised adjudicator, output-channel or cyber attack scenarios. No solver, protocol or commercial reliability percentage is inferred.|

## Reproduce (CPython 3.9+, no packages, network, model keys or repo changes)

    python3 -B model.py > /tmp/agora-model-result.json
    python3 -B progress.py > /tmp/agora-progress-result.json
    cmp /tmp/agora-model-result.json results.json
    cmp /tmp/agora-progress-result.json progress.json

Both models explore reachable states by deterministic BFS. The first violation in a deliberately damaged model is minimal in **number of abstract transitions**, not experimental frequency or wall time. The product runs both strict machines (possibly progressing while the other is down) and tests the conjunctive completion rule. This is not formulating an invariant, assuming that same invariant as a transition, and calling it a host theorem: raw host effect count is distinct from what the controller observes. However, the model does assume a sound primitive checker and truthful terminal observations and cannot validate those assumptions in a real adapter. Exact counts:

|Model|Strict reachable states|Enumerated transitions incl. no-ops|Coverage|
|---|---:|---:|---|
|Evidence|384|1,184|48 current receipt states; 240 stale-delivery states; 160 erroneous-artifact states|
|Effect and budget|52|99|6 resolved successes; 6 unknown-but-already-committed states; 6 depleted-without-success states|
|Combined|19,968|99,584|288 complete states; 1,056 current-child/unknown-effect states correctly not complete|

Mutation/negative controls (full schedules in results.json and progress.json):

|Change|Shortest violated trace|
|---|---:|
|Ignore requirement revision / predecessor revision / artifact revision|4 / 5 / 4|
|Allow self-review / keep child accepted on parent change|3 / 4|
|Trusted checker accepts the defective artifact (assumption sensitivity)|4|
|Forget budget on crash / book dispatch after send|3 / 2|
|Blindly retry unknown nonrepeatable effect / call unknown done|8 / 4|
|Use OR instead of AND at goal level|3|

A separate monitor focused only on actual dispatches demonstrates a physical cap overrun after 12 steps in the reset-budget variant. These are negative controls on this model, **not allegations that Agora 1.0.10 exhibits them**.

## Why there cannot be unconditional liveness

The two stored executions from the exact same submitted-and-timed-out prefix leave identical controller-visible state (unknown, one reserved, online). One remote world has no effect; the other has committed one. Without a distinguishing observation, saying “done” is false in one; blindly resubmitting can duplicate an effect in the other. Waiting is safe but may never resolve. This lower bound uses no performance assumption, and explains why a human or authoritative provider reconciliation gate is real work rather than something a smarter planner may skip.

Conditional progress was checked separately. After a stable suffix (no further crashes or revision changes), the current candidate must be actually correct; an independent matching review, passing local check, and durable recovery must all eventually be scheduled. Effects must have enough remaining authorization or already be committed/reserved in a usable state; a pending submission eventually commits, and a truthful, stable terminal host answer eventually arrives. With unlimited silent stutter excluded by weak fairness, **every** progressing order thereafter reached the requested stage on the finite model: all 224 eligible evidence states in at most 4 transitions and all 38 eligible host states in at most 6. 160 evidence and 14 host states were explicitly excluded. These are counts of abstract steps, not service-level/time guarantees; permanently wrong candidates, a stream of new goal revisions, no reviewer or permanently silent providers falsify the premises. For the independent product, if both projections meet the assumptions and are fairly scheduled, both become accepted; no compositional claim about shared caps/grants.

## Against actual Agora 1.0.10, not a straw baseline

Pinned checkout: hayalows/Skills at b6c9dff0b271379035eca55f490841add512faf8, agora/:
- [README, current receipts and interrupted non-repeatable effects](https://github.com/hayalows/Skills/blob/b6c9dff0b271379035eca55f490841add512faf8/agora/README.md#L72-L92).
- [README, external adapter/session lineage, host-journal limits](https://github.com/hayalows/Skills/blob/b6c9dff0b271379035eca55f490841add512faf8/agora/README.md#L100-L122).
- [README, predecessor correction and dependent invalidation](https://github.com/hayalows/Skills/blob/b6c9dff0b271379035eca55f490841add512faf8/agora/README.md#L125-L151).
- [1.0.10 release note: CLI option validation; no verification semantics change](https://github.com/hayalows/Skills/blob/b6c9dff0b271379035eca55f490841add512faf8/agora/RELEASE-1.0.10.md).

These documents already describe revalidation of evidence, detached-session uncertainty, qualified independent reviews, nonrefundable resource accounting, bounded cross-criterion reopening, and a narrow ticketed journal for attributable operator observations. The conceptual delta is making currentness predicates, effect knowledge and capability-dependent blocking a provider-independent **small transition/kernel specification**, and supplying exhaustive bounded schedules/negative controls. A conventional durable workflow that implements these rules can meet the same invariants. None of these counts shows a rollout beats that baseline or 1.0.10. Strongest next tests: map actual CLI statuses to the public states; replay matched, held-out restart schedules at real journal boundaries; test distinct lineage/provenance for multiple concurrent artifacts/effects, atomic budget/dispatch control, transitive invalidation and mismatch handling of each provider. Add real temporal or external criteria only with readback and explicit expiry. Stage first as shadow comparison; do not replace the current verifier on these numbers.

## Addendum: provider swapping is not automatically effect-neutral

A second experiment added **after** the first component and product runs asks when an identical key actually permits replay. Two simulated endpoints, one logical operation, a single resend, one retention-window expiry, and a full first dispatch terminal outcome whose reply was lost. There are two possible initial worlds (committed or not committed) and two kinds of endpoint relationship (disjoint dedup namespaces or a genuinely common receiver-enforced namespace); the controller knows the namespace relation, not the first outcome. A nonrepeatable operation can switch model/provider for *pure computation*, but an adapter may not migrate an effect merely because the second provider also has an idempotency header.

The passing rule requires the same key and immutable request content, same actual dedup authority, and an expiry guard at **consumption**, not just dispatch; the receiver must atomically deduplicate and commit. Same request content is an assumption (one operation in the finite machine), not checked by it. Neither a client-side timeout nor a new reservation can create or extend this provider guarantee. If capabilities are missing, return effect unknown and ask for reconciliation. A durable shared effect gateway can satisfy the same-authority requirement only if the ultimate commit also honors that guarantee; moving the split-brain boundary one layer deeper is not a solution. Actual provider APIs vary and this experiment tests no vendor product.

    python3 -B provider.py > /tmp/agora-provider-result.json
    cmp /tmp/agora-provider-result.json provider.json

Strict exploration: 33 states/35 transitions; two cross-endpoint success states *when the authority was genuinely shared*, and six correctly blocked late-arrival states. Three variants produced duplicate effects: wrong namespace (3 steps), checking time only when sending a retry (4), and granting a new retention window after the old row expired (4). Full schedules are in provider.json. This makes 14 distinct deliberately weakened/assumption-sensitivity variants across the package; the budget-only secondary monitor is not a fifteenth variant. Proposed adapter declaration: replay class, effect authority/scope, exact intent identity, retention horizon, whether the receiver rejects late execution, and evidence available for reconciliation; capability information must come from trusted integration configuration/verified contract, not worker self-report.
