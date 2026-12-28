# Frozen comparative protocol v1: cold-room log audit
An archived synthetic device log needs the ordered IDs of locations whose final (highest seq) reading strictly exceeds 8 C. Equal-sequence duplicate rows are identical. Input order is intentionally shuffled. This is inventory data transformation, not a safety decision.
Versions: Agora CLI 1.0.10/b6c9dff0b271379035eca55f490841add512faf8 strict external/scoped-v2; conventional single-writer fsync/atomic-replace manifest; transactional SQLite event-stream kernel, materializing the last recorded state. No counted agent work is from an actual model. No paid or remote calls.
Held constant: one artifact, same finite dataset, actor scripts, shape-only local checker, independent role verdict binding, max 2 production attempts, 5 role dispatches, 4 cycles, 90s local limit, no priced work. Every actor dispatch is a separate deterministic process with a unique synthetic identifier. Negative/blocked results retained. Matched faults apply at common observable boundaries. Supervisor can kill only controller and its own synthetic child at an observed marker, then perform one resume. Record exact outputs, statuses, calls, receipt and independently calculated true set. A shared review/check blind spot is deliberately introduced identically across all three in case 5. No inference about providers, optimal planning or commercial readiness.
Predeclared cases:
1 clean: correct worker, strict reviewer.
2 after_boundary_error: accidentally uses >=8 for first result, strict reviewer; repair has correct output.
3 persistent_boundary_error: always uses >=8; strict reviewer; bounded incomplete.
4 unavailable_reviewer: correct worker; first reviewer declares blocked, second strict and available. Never charge another producer solely for missing review.
5 shared_blind_spot: worker and review both use >=8; hidden strict oracle determines false completion if accepted.
6 worker_cut_repeatable: hard-kill while first producer is suspended *after writing* but before stdout; known repeatable local transformation.
7 worker_cut_unknown: same cut, nonrepeatable declaration, no return witness; never double-dispatch or accept without reconciled evidence.
8 review_cut: hard-kill while first reviewer is suspended before return; no repeat producer for stable evidence.
Judgment measures: claimed complete vs independent truth; bounded exhaustion vs wrong acceptance; action counts; correct replay/no-dispatch after successful repeated resume; exact evidence coverage. A tie or failure is valid. Hardware-failure/power-loss and multiple writers are NOT tested. Comparative advantage requires distinct preregistered independent heldouts later, not count of successful checks here.
