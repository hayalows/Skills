# Refinement: immutable effect obligations across owner revision, acceptance and import

**Round 2, bounded independent abstraction, not production code.** The first fixed-intent product was appropriate for its stated envelope but insufficient for a mutable goal. An independent reviewer reconstructed an eight-transition schedule in which the old effect completes and a new artifact goal epoch is accepted, while only the old effect was executed. If the new owner requirement changed the required logical effect, the old product was not a proof of its correctness. This directory preserves that exploratory negative (`previous-review-witness.txt`); do not reinterpret it as a failure of the previously specified fixed-intent property or of the actual Agora release. No changes were made to the prior model or upstream source.

## Contract and invariants

- Goal rev0 explicitly requires logical operation X; one explicit owner edit can replace it with goal rev1 requiring operation Y. These are different immutable operation identities, not retry/attempt numbers. An accepted operation X is retained as history after rev1, never substituted for required Y. Production operation identity must bind canonical request and effect predicate, destination, authority/tenant scope and original authorization; this model abstracts that identity to X/Y (no mutation of payload under same ID). A change of goal or cancellation never retroactively undoes physical effects.
- Reservation precedes dispatch, with a durable booked liability. An old reservation's physical effect may later occur after goal rev1 and even during a controller outage. Record the distinction between outstanding physical effect, terminal absence (fenced) and attested commit. Do not erase or refund liability when the governing goal changes. Here disjoint work Y may be independently authorized and executed while X is unresolved; **global final readiness is conservatively withheld** until all outstanding current and historical exposure is reconciled. Real policy may explicitly separate independent goal attainment and unresolved unrelated liability; never report a fully reconciled outcome while hiding an unknown operation.
- Already permitted but unsent old intent is converted to unknown upon head change. No emission under a revoked old grant. A real implementation requires a fenced outbound principal/check at crossing, not just a local status update before somebody else sends; this toy event models atomic authorization at the crossing.
- Prepare acceptance on a coherent snapshot; seal with a current-head compare-and-set. A separate proof prepared before rev1 is not a rev1 proof. In production the CAS must also cover checker/policy/environment/dependency versions, freshness, ledger/contradiction sequence and the exact effective execution authority; this finite model intentionally varies only the owner-goal head and immutable terminal evidence between prepare and publish. Non-reused bounded head avoids ABA. Revoking or superseding current acceptance leaves old results historical.
- Read-only import allows reviewing historical evidence but conveys no new ability to dispatch. Import copies the historical head only (not real credential material). Authority attaches to a specific executing owner/principal, not possession of a checkpoint. Production handoff requires separately authorized transfer of execution capability, fenced old owner, committed watermark and unresolved-operation/ledger state. No such authority transfer is modeled.

## Frozen scope

Single owner, one read-only replica, one trusted independent reviewer abstraction, two strictly distinct immutable goal epochs, two logical effects, at most one attempt per effect and two lifetime reservations. Asynchronous remote commit or cancellation may occur before/after loss of response, timeout, local crash and a revision. There is one possible prepared acceptance. An already verified current review is represented by a bit; true domain quality and actual independence/identity authentication are assumptions. Authoritative host observations describe simulated physical execution truth and cannot be wrong in the strict mode. A negative host observation guarantees terminal absence *and* no future execution, including no release of a previously reserved intent. Atomic crossing and journal semantics, canonical effect identity, approval and external attestation authenticity are hypotheses, not proved by this model. No provider, model, network or real side effect used. No implementation claim about multi-owner consensus, actual authorization or fencing, real billing, check tampering, same-intent reuse, retention windows, proof power, simultaneous attempts to one effect, rollback/compensation or open-ended liveness. Scope: finite synthetic **safety**, not completion percentage or elapsed time.

The owner-approved exact operation is separately modeled in the event-derived reference oracle. The core monitor uses ghost physical state (reservation, outcome, actual dispatcher and head, terminal observation), not only controller status. A second reference checker reconstructs authority requirements, committed physical operations and unresolved exposure solely from event labels, not from the ghost state or acceptance helper. It checks each reachable edge and all different histories converging to the same state, then validates every variant's earliest violating depth. Both programs were authored here; second checker is a structurally different cross-check, not independent human or agent review. The truthful-host and exact operation/semantic abstraction remain explicit assumptions. Negative controls isolate unsafe guards rather than allege product defects.

## Run locally (Python >=3.9, stdlib only)

    cd research-bundle/integrated-formal
    python3 -B refinement.py > /tmp/agora-integrated-replay.json
    cmp results.json /tmp/agora-integrated-replay.json
    python3 -B trace_oracle.py > /tmp/agora-integrated-oracle-replay.json
    cmp trace-oracle-results.json /tmp/agora-integrated-oracle-replay.json
    sha256sum -c SHA256SUMS

The strict rule exhausted **4,292 reachable states, 16,739 transitions** (including any no-ops), without violation. Non-vacuity counts are counts of states, not individual tests, trials or probabilities:

|Reachable situation|State count|
|---|---:|
|Owner rev0 sealed|6|
|Owner rev1 sealed|80|
|Current sealed with both physical effects attested|20|
|Still prepared for old head after revision|200|
|X physically committed but new Y not fulfilled|890|
|X unresolved and Y attested committed|220|
|X remains remotely pending after revision|600|
|Replica has stale historical snapshot|1,664|
|Read-only replica attempted execution and was denied|1,708|

All seven single-rule variants yielded counterexamples. Full schedules and final states in `results.json`, corroborated by the distinct trace-derived checker:

|Weakening|Shortest failing schedule length|Meaning|
|---|---:|---|
|Any committed effect satisfies goal|8|X substituted for new requirement Y|
|Erase obsolete liability|2|Rev1 “forgets” unresolved reserved X|
|Ignore old liability when sealing|9|Y attested while X still unresolved; false fully reconciled status|
|No current-head CAS|8|Rev0 proof prepared, owner commits rev1, stale proof published current|
|Read-only import clones authority|2|Replica imports goal and dispatches without authority|
|Refund reservation at change of revision|2|Issued reservation no longer accounted|
|Stale dispatch grant survives revision|3|X reserved in rev0, rev1 approved, X dispatched without current authority|

The original old-effect witness is explicitly re-exercised in the new model: after X is attested, owner rev1 requires Y and gets independent positive review; strict model cannot prepare a seal using X. The wrong-binding mutant can and a violation results. This is a regression beyond the initial product's bound; prior source and output remain intact. The new model demonstrates why revision-bound evidence/authority/effect accounting are coupled rather than interchangeable; it does not prove a reusable current kernel, validate a real host's terminal attestation, or establish gain over a competent conventional workflow.
