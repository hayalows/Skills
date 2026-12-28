# Independent integration review | local prototypes only

**Verdict: the advertised narrow scenario results reproduce, but the executable and formal models do not yet agree on what “finished” means. No production, universal-safety or superiority claim; no push.**

## Reproduction

Copied the two source directories to a fresh temporary workspace, ran refinement.py, trace_oracle.py and tests.py; used independent empty paths for writable stores. Preregistered protocol digest matched (34100d35b7b11566ee8096097ccfe390d70e7f844b1727763e5486e98b9ef4d5). Both formal outputs were byte-identical to the frozen evidence. The recorded strict bound is **4,292 reachable states / 16,739 enumerated transitions including no-ops**. All seven one-rule mutants produced counterexamples at distances 8, 2, 9, 8, 2, 2, 3 (order in results.json); the trace oracle independently recomputed all lengths using the same transition relation. These counts supersede preliminary figures, not an unbounded theorem.

The Python executable passed **all 9 preregistered scenarios per local store: 18/18**. Results apart from the nondeterministic race were byte-equivalent as JSON objects. The race uses two actual child processes, a multiprocessing barrier, one captured head, two separately approved disjoint effects and one lifetime slot. In both reruns Q acquired the slot; P received stale snapshot CAS, then a budget denial after fresh read. No duplicate booking. This is a single-host scheduling test; not an actual network dispatch, multi-machine race, power failure or payment.

## Findings directly established

- Owner revision explicitly changes from X to genuinely different Y. Earlier X evidence is not sufficient for Y; Y requires a new approved intent, acknowledged overlapping predecessor, separate reservation, exact synthetic witness and current review.
- A stopped reservation remains charged and unknown. Overlapping work is rejected, including work under a newer goal. Disjoint work may proceed.
- State head is rechecked under SQL BEGIN IMMEDIATE or a file lock held across replacement; stale writes are rejected even where the goal revision itself has not changed. The formal model's publication CAS is an atomic *goal-head* check, whereas the two stores have a per-accepted-command *journal-head* CAS.
- Copy-only verifier was invoked as a separate process with a trusted external historical head. Tamper and wrong anchor denied; replay reported zero current authority and left live state unchanged. The store rejects an import command. This is behavior of those interfaces under trusted callers, not an OS permission or authorization guarantee.
- The two stores share a reducer, fixtures and tests. Backend agreement is not independent validation of reducer semantics; it is a useful tie, not a win over the conventional baseline. Review evidence and effects are synthetic; there is no live provider, independent human/service reviewer, or actual external dispatch.

## Fresh negative controls preserved

Runnable control: independent_scope_controls.py; console evidence: independent_scope_controls.out. Set PYTHONPATH to the copied prototype directory and pass a new directory as argument.

1. **Unresolved-history mismatch.** X reserves A; stop makes X unknown. Owner revises to Z only on disjoint B. Z reserves, settles, and is *accepted* while X remains unknown with its slot charged. Both stores did this. Under the formal model's stated conservative policy, unresolved prior liability precludes a global seal even on a subsequent approved goal. A scoped acceptance may be desirable, but it is not run closure. Introduce separate named statuses for goal-satisfied versus globally settled, or gate seal on all unresolved entries, then test as a cross-layer conformance property.
2. **Scope of stable identity.** An approved but not yet reserved X can be redefined on a successor revision with another payload on both stores. Reuse detection is applied only to the effect ledger, not every historical approved contract. Either define identity stability as beginning at first reservation or bind the ID signature at first approval. The narrow preregistered after-reservation collision still passes.

No originals modified, nothing pushed. No current-version benchmark was executed by this reviewer; do not attribute test counts to released Agora. No evidence from this experiment alone of comparative task success, latency, availability, costs or production readiness.
