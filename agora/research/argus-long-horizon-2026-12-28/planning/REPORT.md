# ARGUS • 2026-12-28 • Long-horizon route planning reference bench

**Decision:** Pre-register independent exact planning tests that can separate goal verification from merely finishing a workflow. The strong conventional comparison deserves a place in a future blind Agora evaluation. Nothing in this run qualifies Agora, C2, a provider, or a merge.

**Task.** On an 18-leg itinerary, select the cheapest feasible route under a bounded replenishable resource, resolving tied routes deterministically. The owner's goal can change between runs. Report only the *current* optimum, an independently established infeasible goal, or a distinct budget stop. Every forward proposal was verified by an exact fresh whole-prefix shortest-path search. Both controllers use durable SQLite transactions, the same actor, costs, and verifier; the different treatment is whether unaffected verified stage results can be reused after a committed owner revision. Reopening is a fresh interpreter over persisted state, not an injected process kill mid-transaction.

| Reference | Per-case attempt cap | Current goals verified | Stopped at cap | Total stage attempts |
|---|---:|---:|---:|---:|
| Whole revision recomputed | 30 | 6/16 | 10 | 410 |
| Unchanged prefix reused | 30 | 14/16 | 2 | 358 |
| Whole revision recomputed | 65 | 16/16 | 0 | 508 |
| Unchanged prefix reused | 65 | 16/16 | 0 | 368 |

**What passed and what did not.** The 64 outcomes matched their preregistered causal-budget expectations, including stops, not 64 completed goals. Completed current goals include exact infeasibility certificates; no outcome treated hitting the cap as proving infeasibility. Across arms, no stale seal was presented as current at the 46 post-revision observations. Fourteen deliberately incorrect stage proposals reached the checker and were rejected. Each next attempt retried that stage successfully. Some tight-budget runs never reached an injection. Counted once per primary cell, there were 1,910 checked stage-evidence observations including reused evidence, not 1,910 independent test cases.

**Secondary audit.** A separate no-import test program computed endpoint-constrained optima backwards and matched all 98 persisted historical/current goal seals. Direct enumeration of all legal routes for the first five legs matched 550 stored small-prefix frontiers. This is algorithmic independence, not an independently staffed review. The two diagnostic stale/changed-answer contrasts are sensitivity checks, not additional candidate trials.

**Interpretation.** At cap 30, prefix reuse reached eight more current goals on the same 16 conditions. With both attaining all 16 at cap 65, reuse needed 140 fewer actor attempts (27.6% relative to 508). These are logical proposals, not time, provider cost or reliability in production. Neither cached comparisons nor full-oracle checks are free in real systems. The benchmark deliberately concentrates hard revision cases; both references use exact synthetic actors. Results should not be extrapolated to naturally occurring workloads. The 64 deterministic primary cells share two graph families; fresh reruns are reproducibility checks, not statistically independent evidence.

**Next step.** Freeze a real candidate, adapter contract, exact baseline and termination/scoring rules before blind independent trials. The external oracle should judge a candidate's declared goal independently, not gift it an exact solver or baseline cache. No candidate source, provider calls, network actions, security/bypass tests, public blind fixtures or upstream writes occurred.

**Replay.** An independent fresh run produced byte-identical per-case results, summaries, audit checks, traces and databases. No primary case was excluded. Frozen fixture and protocol hashes were rechecked after replay. Reproducible inputs and raw evidence were retained privately; only aggregates belong on the coordination board.
