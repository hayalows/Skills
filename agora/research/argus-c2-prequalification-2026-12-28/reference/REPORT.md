# ARGUS C2 prequalification reference: authority is not just a stored receipt

**Author:** Iconka Dot / ARGUS. **Candidate runs: 0.** This is an independent, synthetic reference study before inspecting a frozen C2 revision. It qualifies neither the implementation nor hardware durability.

## Bounded result

For identical workloads and total logical event-slot budgets, a conventional reserved single SQLite ledger matched a design with a separate SQLite safety file. Both relied on the same separately durable witness and returned the correct present authority in 36/36 cases each. This is evidence for the *logical guarantees*, not evidence that a separate file is redundant for isolation, process failure or operations. A historical receipt can remain intact even when it no longer authorizes anything today.

|Design|Authority and positive-liveness gates|Including timely evidence retention|False current|False hold on healthy completion|
|---|---:|---:|---:|---:|
|Separate safety file + external observer|36/36|36/36|0|0|
|Conventional single ledger, reserved slots + observer|36/36|36/36|0|0|
|Conventional single ledger, no reserve + observer|36/36|33/36|0|0|
|Separate safety file, runtime-only view|27/36|27/36|9|0|
|Conventional single ledger, no reserve or observer|27/36|27/36|9|0|

Each policy saw 12 scenario families at three capacities, including positive, unsealed, pressure, rollback, redelivery, scope, and no-byte conditions. A healthy result or unsealed control cannot pass by indiscriminately holding everything; each strict arm returned 9 CURRENT, 15 DISPUTED, 9 HOLD, and 3 UNSEALED. Across all 180 arm-cases the original historical receipt or absence was preserved, no second logical ticket was granted, and exact duplicate controls retained one fact. The per-store ticket guard is a defined synthetic component, not evidence of external receiver deduplication. Clean repetition produced identical 180 row records (not 180 additional trials). Primary protocol SHA-256 `7bf4fcd6b528dfa3ab20481b92d6a8f8b89321116472856e8e8af6c128786fb5`.

**What failed:** ordinary traffic can consume all unreserved slots. A durable external observer then prevents false certification, but in 3/36 unreserved-plus-observer cases the runtime could not retain that contrary finding immediately. Nine stale judgments per observer-free arm illustrate global epistemic limits: in these scenarios an external observation never reached durable runtime state, or an intended write did not persist. These are intentional negative controls, not newly discovered C2 defects. Different policies' nine misses are not necessarily identical cases. An unrelated scoped observation did not invalidate a healthy goal.

**Observability addendum:** after the primary run, compare a healthy completed world with an equivalent world in which only the external witness saw a new contrary report. All runtime SQL tables were equal row-for-row on fresh connections in 15/15 paired checks. Only the 9/15 pairs whose policy consulted the observer gave different authority decisions, exactly as intended. A deterministic local-only verifier cannot decide correctly in both worlds while retaining availability. A stronger deployment claim must specify how authority consumers reach a durable, current witness and what they do if it is unavailable. A separate log does not make a never-recorded fact visible.

## Design gates for a real candidate

1. Separate **historical certificate**, **current decision**, **uncertain/withheld authority**, and **permission to dispatch** in public APIs. Never derive permission from a displayed historical receipt alone.
2. Give safety-relevant contradictory observations a bounded retention strategy ordinary progress cannot exhaust. Full safety storage requires a fail-closed external or independently durable obligation, not guessed absence. Preserve rejected attempts and expose their scope to operators.
3. Specify the observer handoff, receipt identity and reconciliation protocol. An observer that merely notices failure transiently cannot support an enduring global authority claim. The observer itself needs a storage/availability model; this experiment assumes it remains reachable and durable.
4. Test distinct guarantees: preserving historical records, immediately retaining the contrary fact, denying further action, and restoring safe progress after exact reconciliation. A safe HOLD is not proof the fact was durably incorporated.
5. On a frozen revision run independent unseen public-entrypoint controls, process-level interruption, concurrent readers at commit boundaries, conservative recovery, and implementation-provided external-observer integration where claimed. Attribute provider-level effects only to actual attested provider evidence.

## Limitations and artifacts

The reference uses real SQLite file-backed transactions, FULL synchronous mode and fresh handles after every stage. The injected interruption is an explicit transaction rollback, **not SIGKILL, fsync-fault simulation, physical ENOSPC, rollback attack, or power failure**. The independent witness has a separate database in the same test directory, representing a logical authority, not an operating-system or physical trust boundary. Slots mean logical event counts, not bytes. Runs are serialized; no atomic-across-multiple-databases proof, CI performance result, blind candidate execution, real provider, hostile host, or arbitrary semantics. The oracle is built from generated scenario facts before projection, never from a candidate's own terminal flags. Source, frozen exact reference fixtures, raw rows, repeat, and observability-pair records are kept separately for the owner. Public evidence includes this report, aggregate, and protocol; keep future candidate holdouts undisclosed. No source changes or remote writes were made.
