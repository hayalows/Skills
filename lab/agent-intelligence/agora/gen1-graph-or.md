# Agora Generation 1: Dynamic Dependency-Graph Orchestration (Graph + OR Design)

Status: design proposal, not measured results. This file defines a model and three competing scheduling policies with falsifiable predictions. No policy is claimed to win yet. Section 9 states how to test them.

## 1. Setting and assumptions

This design assumes the harness limits measured in `../limitations.md`:

- Master-controlled spawning only. The principal spawns every worker. Workers never spawn. There is no nested spawning and depth stays at 1.
- Cheap underlying model. Workers are fallible and inexpensive. Errors are common. Verification must be a separate spawn with a frozen checklist, not self-review in the same session.
- Spawn cost is observable. Per-session token usage may not be visible to the principal, so cost is counted in worker sessions, repair rounds, and wall-clock generations until the harness exposes usage. Session IDs returned by the spawn tool are the participation record.

The principal is the only scheduler. All graph rewrites, priority decisions, and budget calls happen in the principal. Workers execute one packet, return artefacts plus evidence, and stop.

## 2. Graph formalism

Let the orchestration graph be `G = (V, E)` with two edge families that must not be conflated:

- **Execution edges** (`precedes`): hard precedence. Must form a directed acyclic graph (DAG). A node runs only when all execution predecessors are done. This is the project network in Critical Path Method (CPM) and PERT terms (Kelly and Walker 1959; Malcolm et al. 1959).
- **Epistemic edges** (`supports`, `contradicts`, `informs`, `justifies`): belief relations between hypotheses, evidence, and constraints. These may contain cycles (hypothesis needs evidence, evidence interpretation needs hypothesis). Cycles here are allowed only inside the epistemic layer. They never grant execution permission by themselves.

Keeping the layers separate is the core design choice. Execution stays schedulable (a DAG). Belief stays revisable (a Truth Maintenance System in the sense of Doyle 1979: beliefs carry justifications, contradictions trigger dependency-directed revision instead of blind restart).

### 2.1 Node types

| Type | Meaning | Spawned? | Terminal? |
|---|---|---|---|
| `objective` | Root goal with frozen acceptance criteria and utility. Satisfied only via a verified `deliverable`. | No (principal-local) | No |
| `subproblem` | Decomposable unit of work. May split into child subproblems or be solved directly by one worker. | Yes, when it maps to one worker packet | No |
| `hypothesis` | Candidate explanation, plan, or approach with belief probability `p` in [0,1]. Competing hypotheses may coexist. | No (belief object; tested via `experiment`) | No |
| `evidence` | Observation with source, method, and reliability weight. Immutable once recorded. Supports or contradicts hypotheses. | No (returned by workers, recorded by principal) | No |
| `constraint` | Hard limit (budget, deadline, file contract, correctness rule) or soft preference. Gates scheduling and verification. | No | No |
| `implementation` | Artefact-producing work (code, document, config, analysis). Produces a candidate output. | Yes | No |
| `experiment` | Active measurement of a hypothesis (probe, benchmark, targeted check). Costs a spawn, returns `evidence`. | Yes | No |
| `verification` | Independent check of an `implementation` against frozen rubric and constraints. Must be a fresh session. | Yes | No |
| `contradiction` | Explicit conflict: evidence sets support incompatible beliefs under current justifications. Blocks dependent execution until resolved. | No (triggers `experiment` children) | No |
| `failed approach` | Retired hypothesis plus implementation path with recorded failure reason. Prevents identical respawns. Feeds priors. | No | Yes (retired) |
| `repair` | Corrective `implementation` spawned after a failed `verification`, with exact fixes listed. Bounded retries. | Yes | No |
| `deliverable` | Frozen output that passed `verification` and satisfies its objective. | No | Yes |

Executable types (worker packets): `subproblem` (when leaf-sized), `implementation`, `experiment`, `verification`, `repair`. All other types are principal-local state. This split matters for cost: only executable nodes consume spawns.

### 2.2 Node attributes

Every node carries: `id`, `type`, `state`, `predecessors`, `successors`, `duration_prior`, `cost_prior`, `belief` (for hypothesis-borne nodes), `voi_estimate` (Section 5.3), `attempts`, `session_ids`, `artefact_paths`, `justifications`.

- `state` values: `proposed`, `ready` (predecessors done, constraints satisfied), `running`, `blocked`, `done`, `failed`, `retired`, `superseded`.
- `duration_prior`: optimistic `a`, most likely `m`, pessimistic `b`, in worker generations. Expected duration uses the PERT beta approximation `(a + 4m + b) / 6`. The prior is updated after each attempt (Rule E9).
- `cost_prior`: expected spawn count (usually 1 per attempt) plus a token proxy if the harness ever exposes usage. Until then, cost comparisons use spawn counts only. Never convert turns into dollars.
- `belief`: posterior probability for the hypothesis a node serves. Updated only from recorded `evidence` with reliability weights. No belief changes without an evidence record.

### 2.3 Edge types

- `precedes`: execution precedence. Acyclicity invariant (Rule E11).
- `spawns`: `subproblem` to child `subproblem`/`hypothesis` decomposition. Reverse of refinement.
- `informs`: `evidence` to `hypothesis` belief update.
- `supports` / `contradicts`: signed epistemic links with weight.
- `constrains`: `constraint` to gated node. Hard constraints block; soft constraints penalise priority.
- `verifies`: `verification` to target `implementation`. A `deliverable` requires a passing `verifies` edge.
- `repairs`: `repair` to failed `verification` target.
- `supersedes`: replacement link from new node to old. Old node becomes `superseded`, never deleted (audit trail).

## 3. Evolution rules as evidence arrives

The graph is rewritten only by the principal, only on recorded events. Each rewrite is append-only in the ledger: event, graph diff, reason. History is never edited.

- **E1 Decomposition.** A `subproblem` splits into children when its size estimate exceeds one packet or when expected parallelism gain exceeds split cost (extra synthesis by the principal). Split decisions are recorded with the estimate used.
- **E2 Evidence arrival.** Each returned `evidence` record updates beliefs on linked hypotheses (weight by reliability), updates duration priors on the reporting node, then triggers recomputation of slack and criticality (Section 4). No rewrite happens on unrecorded worker claims.
- **E3 Contradiction creation.** When supporting and contradicting weights on the same hypothesis both exceed a threshold and neither dominates, the principal creates a `contradiction` node, blocks dependent `ready` nodes, and spawns resolution `experiment` children. This follows the TMS pattern: record justifications, detect inconsistency, revise by dependency rather than restart (Doyle 1979).
- **E4 Hypothesis branching and pruning.** If uncertainty is high and stakes are high (node lies on or near the critical path), spawn competing hypotheses in parallel via separate experiments. If a belief falls below a retire threshold after evidence, retire the hypothesis and its exclusive descendants to `failed approach`. Retired branches are never respawned identically; the ledger hash bans repeats.
- **E5 Failure handling.** A failed `implementation` or timed-out worker becomes `failed approach` with reason (wrong assumption, missing input, tool error, timeout). The principal then chooses: `repair` (same path, exact fixes), branch switch (sibling hypothesis), or escalation. Default repair cap is 2 rounds, matching existing skill practice. A third failure on the same path escalates; it does not loop.
- **E6 Verification gating.** An `implementation` becomes a `deliverable` only after a passing `verification` from a fresh session against the frozen rubric. Verification failure spawns `repair` with the exact failed criteria. Self-verification in the producing session never counts. Same-model verification is labelled correlated review, not independent review (see `../limitations.md` item 3); cross-model verifier spawns are preferred when available.
- **E7 Constraint propagation.** New or tightened constraints invalidate affected `ready` nodes and recompute feasibility. Independent chains not transitively affected keep running. This scopes blocking to affected work only.
- **E8 Merging.** Two subproblems with identical inputs, outputs, and rubric are merged into one node. Merging prevents duplicate spawns and duplicate file writes.
- **E9 Re-estimation.** After each attempt, duration priors update toward observed generations. Nodes whose slack falls below a small epsilon join the critical set and gain priority under Policy B. Priors seeded from ledger history (past attempts on similar node types) replace blind guesses after the first tasks.
- **E10 Budget guard.** No spawn occurs when the remaining budget cannot cover it or when the governing policy says marginal value is non-positive (Policy C). Budget exhaustion is a recorded stop, not a silent stall.
- **E11 Cycle and loop guard.** Any rewrite that would create a cycle in execution edges is rejected. Repeated identical repairs, repeated contradiction loops, and repeated verifier timeouts halt the affected branch and escalate. Termination must not depend on worker honesty; runner-level caps enforce it.
- **E12 Termination.** The objective is met if and only if a `deliverable` passes verification and no open `contradiction` lies on its execution ancestry. Otherwise the run ends by budget, deadline, or escalation, with state checkpointed for resume.

Checkpointing: the principal saves the graph after every wave (JSON, validated before use, previous version kept as backup). Resume starts from the checkpoint in a fresh session. This reuses the persistent-craft checkpoint discipline already validated in this lab.

## 4. Scheduling as resource-constrained optimisation

### 4.1 Formal problem

At any decision point the principal holds a ready set `R` (executable nodes whose predecessors are done). The principal chooses an ordered dispatch of at most `m` concurrent workers (spawn slots), where `m` is the concurrency cap (existing skills default to 2; treat `m` as a parameter, not a constant).

Each candidate job `j` has random duration `d_j`, cost `c_j` (spawn plus token proxy), and resource demand. Constraints:

1. Precedence: `j` starts only after all predecessors finish.
2. Capacity: at most `m` jobs run at once; cumulative resource use never exceeds the cap.
3. Budget: total spawns and repairs stay within the finite budget set before parallel waves start.
4. Gating: nodes blocked by open contradictions or violated hard constraints never enter `R`.

Objectives (multi-objective, resolved lexicographically per policy):

1. Minimise makespan `Cmax` (generations until `deliverable`).
2. Minimise total cost (spawns per success).
3. Maximise probability the deliverable passes verification, equivalently minimise wasted work on invalidated branches.

### 4.2 Why exact optimisation is off the table

The deterministic offline version of this problem is the Resource-Constrained Project Scheduling Problem (RCPSP): minimise makespan subject to precedence and renewable-resource capacities. RCPSP is NP-hard, and remains hard across broad special cases (see the complexity landscape in Ganian et al. 2020; heuristic foundations in Kolisch and Hartmann 1999, 2006). The parallel-machine special case `P | prec | Cmax` is likewise NP-hard. Our problem is harder than the textbook version in three ways:

- Durations are stochastic and initially unknown (PERT territory, not CPM certainty).
- The graph itself changes as evidence arrives (online, dynamic scheduling, not static list scheduling).
- The scheduler is a single principal with finite turns, so decision cost is real.

The practical consequence: use heuristics with known bounds, not exact solvers. Graham (1966) proved that any list schedule on `m` machines achieves makespan within `(2 - 1/m)` of optimal. That bound is weak but honest: greedy dispatch is never catastrophic, and priority choice (which list) is where policies differ. Lower bounds for any schedule: critical-path length `L` and total work divided by `m`. A policy should be judged by how close it stays to `max(L, work/m)` in practice, not by optimality claims.

### 4.3 Key quantities

- **Critical path**: longest precedence chain by expected duration. Its length `L` lower-bounds makespan. Slack of node `j` = `L` minus longest chain through `j`.
- **Upward rank (b-level)**: expected duration from `j` to the sink. Used by HEFT-style list scheduling (Topcuoglu, Hariri, and Wu 2002) to order tasks so critical work goes first and is placed on the earliest-finishing slot.
- **Width**: size of the largest antichain (max parallelism available). Width bounds useful `m`; slots beyond width idle.
- **Value of information**: EVPI (expected value of perfect information), EVSI (expected value of sample information), and ENBS = EVSI minus sampling cost (Raiffa and Schlaifer 1961; computation methods in Kunst et al. 2020). ENBS is the gate in Policy C: information is worth buying only when ENBS is positive.

## 5. Three competing scheduling policies

All three policies share Sections 2 to 4. They differ only in dispatch order and spawn gating. Each is stated as a principal loop fragment so it can be implemented and compared on identical tasks.

### 5.1 Policy A: Fixed Hierarchy (FH)

**Rule.** The principal decomposes the objective fully up front into a frozen DAG (subproblems to leaf packets), freezes rubrics, then dispatches wave by wave in topological levels. Within a level, ready nodes run in list order up to `m` slots. Graph rewrites are limited to repairs (Rule E5) and verification gating (Rule E6). Evidence updates beliefs for the record but does not reorder or prune the frozen plan.

This is static list scheduling with a fixed priority list, the scheduling analogue of a one-shot PERT plan with no replanning.

**Complexity.** Planning `O(V + E)`. Dispatch `O(V log V)` for sorting, `O(1)` replanning. Principal turns minimal: decomposition once, then wave control. The saving is decision cost. The price is rigidity.

**Strengths.** Predictable spawn count and cost. Fully auditable plan before any spawn. Best fit when decomposition is certain and verification criteria are frozen, which suits a cheap model: workers execute leaves, they do not judge structure.

**Weaknesses.** Cannot prune branches that evidence has already invalidated, so spawns are wasted downstream of dead hypotheses. Cannot accelerate a branch that turns out longer than expected, so makespan silently stretches. Estimates made before any evidence are exactly where a cheap model is weakest.

### 5.2 Policy B: Critical-Path-First Adaptive (CPFA)

**Rule.** After every completion, failure, or evidence event, the principal recomputes expected durations (Rule E9), longest paths, slack, and upward ranks over the live graph. Ready nodes are dispatched greedily by rank descending (slack ascending) to idle slots, HEFT/list-scheduling style. Rewrites (split, prune, insert verification or repair) are allowed between waves. Priority is time-driven: critical work first, always.

**Complexity.** `O(V + E)` per event, `O(k(V + E))` total for `k` events. For graphs of tens to low hundreds of nodes this is trivial compute for the principal. The bottleneck is estimate quality, not arithmetic. Stochastic variants (Monte Carlo slack over duration samples) multiply cost by sample count and are unnecessary until priors are calibrated.

**Strengths.** Protects makespan: idle slots are filled with the work that most constrains finish time. Adapts to slow branches by promoting them and demoting slack-rich work. Prunes the schedule (if not the budget) when branches die.

**Weaknesses.** Time-greedy means cost-blind: it will race down a critical path even when the path rests on a shaky hypothesis, burning spawns at full parallelism. Performance depends entirely on duration priors; with no history, a cheap model misranks the critical path and the policy degrades toward arbitrary list order (still within Graham's bound, but with no advantage). Replanning also costs principal turns on every event.

### 5.3 Policy C: Cost-Aware VOI-Gated (VOI)

**Rule.** Each candidate spawn `j` is scored before dispatch. Let EVSI(`j`) be the expected reduction in decision loss from the evidence `j` would return, over current beliefs. Net benefit ENBS(`j`) = EVSI(`j`) minus sampling cost `c_j`. Dispatch only candidates with ENBS > 0, in descending ENBS-per-cost order, up to `m` slots. If no candidate clears the gate, the principal does local work (synthesis, belief update, checkpoint) or stops. Contradiction-resolution experiments and verifications of near-final implementations are exempt from gating only when a hard deadline forces it; the exemption is recorded.

Beliefs live on hypotheses (Section 2.1). Experiments are information purchases. Implementation spawns are commitments that spend information. This mirrors Bayesian experimental design and bandit practice: hypotheses are arms, experiments are pulls, and UCB or Thompson-style allocation balances trying uncertain arms against exploiting known-good ones (Auer, Cesa-Bianchi, and Fischer 2002). VOI makes the tradeoff explicit in cost units instead of a fixed exploration fraction.

**Complexity.** Exact EVSI is intractable for general graphs. Practical estimators sample outcomes: `O(S * H)` per candidate for `S` samples over `H` hypotheses, plus belief maintenance. At `V` near 100 with coarse sampling this stays feasible for the principal, but estimator variance, not FLOPs, is the binding constraint. Priors must come from somewhere: ledger history (past experiments, failed approaches) supplies hit rates per node type. Cold-start tasks have weak priors and therefore noisy gates.

**Strengths.** Fewest wasted spawns by construction. Prunes low-value branches before paying for them. Explicitly handles control tasks where one worker suffices (the waste pattern in this lab's suite) and high-uncertainty tasks where the first experiment should decide between rival hypotheses before any implementation spend.

**Weaknesses.** Highest principal overhead per decision. Needs calibrated beliefs a cheap model does not have on first contact. Mis-set thresholds cause under-spawning stalls (gate never opens) or gate collapse (everything passes, policy becomes CPFA with extra paperwork). Hardest policy to debug because failures can hide in the estimator, not the schedule.

### 5.4 Side-by-side

| Dimension | A: Fixed Hierarchy | B: Critical-Path-First | C: VOI-Gated |
|---|---|---|---|
| Replanning | None (repairs only) | Every event | Every dispatch decision |
| Priority signal | Frozen topological level | Upward rank / slack | ENBS per unit cost |
| Spawn gate | Budget only | Budget only | ENBS > 0 required |
| Planning cost | `O(V+E)` once | `O(k(V+E))` total | `O(k * S * H)` plus beliefs |
| Best when | Decomposition certain, criteria frozen | Parallel chains, skewed durations | High uncertainty, waste-sensitive |
| Fails when | Evidence invalidates branches | Priors poor; wrong path is critical | Priors poor; thresholds mis-set |
| Principal turns | Lowest | Medium | Highest |
| Predicted spawns/success | Highest under uncertainty | Medium | Lowest |

## 6. Cheap-model and master-control adaptations

These constraints apply to all three policies and are part of the design, not afterthoughts:

- **Small packets, frozen rubrics.** Decomposition and acceptance criteria are fixed by the principal before workers run. Cheap workers fill packets; they do not redefine success. Verification is checklist comparison plus recomputation, which a cheap model can do reliably, instead of open judgement.
- **Independent verification spawns.** Every `deliverable` path includes a fresh-session `verification`. Same-model verification is reported as correlated review. Where the harness allows a different model for verifiers, use it for final deliverables.
- **Bounded repair.** Max 2 repair rounds per implementation, then branch switch or escalation (Rule E5). Unbounded repair loops are the known failure mode of stateless routers in this lab.
- **Concurrency cap.** Default `m = 2`. Raise `m` only when graph width supports it and the budget covers the extra parallel spawns. Parallelism beyond width buys nothing.
- **Principal bottleneck accounting.** Every replanning policy spends principal turns. Ledger fields must record principal decisions per wave alongside spawns, so policy overhead is measured, not hidden. A policy that saves two worker spawns but costs ten principal turns may lose overall.
- **Cost honesty.** Until token usage is exposed per session, compare policies on spawns per success, repairs per success, generations to deliverable, and pass rate. Do not invent dollar figures.

## 7. Principal loop sketch

The three policies plug into one loop. Only the dispatch function differs.

```
loop:
  ingest worker returns (artefacts + evidence records) -> ledger append
  update beliefs, duration priors (E2, E9)
  check contradictions, failures, verifications (E3, E5, E6)
  propose rewrites: split / prune / merge / repair (E1, E4, E5, E8)
  reject cyclic or identical-loop rewrites (E11)
  compute ready set R under precedence, constraints, budget (E7, E10)
  dispatch = POLICY(A|B|C).choose(R, slots=m)   # only differing step
  spawn workers with packets (mayDelegate=false), record session IDs
  checkpoint graph; validate before resume
until objective met (E12) or budget/deadline/escalation stop
```

Workers return the existing lab schema: status, evidence, changedFiles, pendingEffects, nextAction. The principal never trusts self-reported spawn counts; session IDs plus on-disk artefacts are the record.

## 8. Literature grounding

Each design choice traces to an established result. No new theory is claimed.

| Design element | Grounding | Use here |
|---|---|---|
| Project network, longest path, slack | CPM (Kelly and Walker 1959); PERT (Malcolm et al. 1959) | Execution DAG, critical path, PERT duration prior `(a+4m+b)/6` |
| Stochastic durations | PERT beta approximation; stochastic RCPSP literature | Duration priors updated by Rule E9; Monte Carlo slack as extension |
| RCPSP hardness | Ganian et al. 2020 complexity landscape; Kolisch and Hartmann 1999, 2006 heuristics review | Exact optimisation rejected; heuristic dispatch with bounds |
| List scheduling bound | Graham 1966, `(2 - 1/m)` makespan approximation | Honest worst-case floor for all policies; policies compete on priority rule |
| Upward-rank priority | HEFT (Topcuoglu, Hariri, and Wu 2002) | Policy B ranking; earliest-finish slot choice |
| Belief revision under contradiction | TMS (Doyle 1979): justifications, dependency-directed backtracking | Epistemic layer, Rules E3 and E4; execution DAG kept acyclic |
| Value of information | Raiffa and Schlaifer 1961 (EVPI/EVSI); Kunst et al. 2020 (efficient EVSI computation) | Policy C gate: ENBS > 0 before spending a spawn |
| Exploration vs exploitation | UCB (Auer, Cesa-Bianchi, and Fischer 2002); Thompson sampling (Thompson 1933) | VOI allocation framing for rival hypotheses; bandit budget for experiments |

## 9. Falsifiable predictions

Test protocol for all predictions: same tasks, same model, same budgets, same frozen rubrics. Only the dispatch function (Section 7) differs. Metrics from the ledger: pass/fail per task, spawns per success, repairs per success, generations (waves) to deliverable, principal decisions per wave, stall/timeout rate. A prediction is falsified when its stated threshold fails on the preregistered task set. Pilot sizes in this lab cannot support fine-grained claims; treat thresholds as directional tests until a powered holdout exists (see `../methodology.md`).

**Fixed Hierarchy predictions:**

- **F1 (low-uncertainty parity).** On tasks where decomposition is certain and evidence cannot invalidate branches, FH makespan is within 10% of CPFA makespan, with fewer principal decisions. Falsified if CPFA beats FH makespan by more than 25% on this subset.
- **F2 (waste under uncertainty).** On high-uncertainty tasks (rival hypotheses, contradictory sources), FH spawns at least 30% more worker sessions per success than VOI. Falsified if the gap is under 10%.
- **F3 (variance signature).** FH shows the lowest variance in spawn count across repetitions but the highest rate of work produced on later-invalidated branches ( rewrites discarded). Falsified if another policy has both lower variance and lower invalidated-work rate.

**Critical-Path-First predictions:**

- **C1 (makespan win).** When graph width is at least 3 and durations are skewed, CPFA reduces generations-to-deliverable by at least 20% versus FH at equal pass rate. Falsified if the reduction is under 5%.
- **C2 (cost premium).** CPFA spawns 15% to 40% more sessions per success than VOI at equal pass rate, because it races critical paths without a value gate. Falsified if CPFA cost is at or below VOI cost at equal pass rate.
- **C3 (prior dependence).** Without duration history (first-run tasks, cheap-model guesses), CPFA makespan advantage over FH falls below 5%; with ledger-calibrated priors the advantage returns above 15%. Falsified if CPFA wins equally with and without priors.

**VOI-Gated predictions:**

- **V1 (fewest spawns).** VOI uses at least 25% fewer spawns per success than FH on control/waste-type tasks and on high-uncertainty tasks, with pass rate within 5 points of the best policy. Falsified if spawn saving is under 10% or pass rate drops more than 5 points.
- **V2 (overhead and latency cost).** VOI has the highest principal decisions per wave and loses makespan to CPFA by at least 15% on urgent low-uncertainty tasks. Falsified if VOI matches CPFA makespan there without extra principal turns.
- **V3 (calibration dependence).** VOI stall rate (gate never opens, budget expires undecided) exceeds CPFA stall rate when priors are uncalibrated, and falls to parity after priors are recalibrated from a completed task batch. Falsified if stall rates are equal in both conditions.

**Cross-policy predictions:**

- **X1 (verification necessity).** Removing independent verification spawns raises deliverable pass rate on deterministic checks in the short run (fewer steps) but lowers it on held-out recomputation checks, for all three policies. Falsified if unverified deliverables match verified ones on held-out checks.
- **X2 (parallelism limit).** Raising `m` above graph width yields no makespan gain for any policy and only adds cost. Falsified if makespan improves with `m` beyond width.
- **X3 (repair cap).** Allowing more than 2 repair rounds per implementation does not raise pass rate but raises spawns per success. Falsified if a third round converts failures to passes at a rate above 20% without proportional cost.

## 10. Risks and open questions

- **Estimate quality dominates policy choice.** All three policies degrade gracefully to Graham-bound list scheduling when estimates are noise, but ranking then carries no signal. Ledger-calibrated priors per node type are the highest-value investment before any policy comparison.
- **Principal as single point of failure.** Master-controlled scheduling concentrates decomposition, estimation, and gating in one session. Context limits and turn costs cap graph size. Graphs beyond a few hundred nodes will need persisted summaries, not full-graph reasoning each wave.
- **Correlated verification.** Same-model verifiers share blind spots with workers. Cross-model verification for final deliverables is the mitigation; same-model checks remain useful as cheap filters.
- **VOI estimator trust.** Policy C failures hide inside belief and EVSI estimates. Every gated decision must log the estimate and inputs so a bad gate is auditable after the fact.
- **Graph bloat.** Retired branches, contradictions, and superseded nodes accumulate. Periodic compaction (archive retired subgraphs, keep hashes) is required for long runs.
- **Open question: hybrid dispatch.** A plausible production rule is VOI gating for `experiment` spawns plus CPFA ordering for `implementation` spawns once beliefs settle. This hybrid is not one of the three test policies; test the pure policies first, then test the hybrid against the winner.

## References

- Auer, P., Cesa-Bianchi, N., and Fischer, P. (2002). Finite-time analysis of the multiarmed bandit problem. Machine Learning.
- Doyle, J. (1979). A truth maintenance system. Artificial Intelligence.
- Ganian, R. et al. (2020). The complexity landscape of resource-constrained scheduling. IJCAI.
- Graham, R. L. (1966). Bounds for certain multiprocessing anomalies. Bell System Technical Journal.
- Kelly, J. E. and Walker, M. R. (1959). Critical path methods. Operations Research.
- Kolisch, R. and Hartmann, S. (1999). Heuristic algorithms for solving the resource-constrained project scheduling problem. Technical report; extended review 2006.
- Kunst, N. et al. (2020). Computing the expected value of sample information efficiently. Medical Decision Making.
- Malcolm, D. G., Roseboom, J. H., Clark, C. E., and Fazar, W. (1959). Application of a technique for research and development program evaluation. Operations Research.
- Raiffa, H. and Schlaifer, R. (1961). Applied statistical decision theory. Harvard Business School Press.
- Thompson, W. R. (1933). On the likelihood that one class of events will occur. Biometrika.
- Topcuoglu, H., Hariri, S., and Wu, M.-Y. (2002). Performance-effective and low-complexity task scheduling for heterogeneous computing (HEFT). IEEE Transactions on Parallel and Distributed Systems.

One-line summary: Master-controlled dynamic DAG orchestration with twelve node types and evidence-driven rewrites, where fixed hierarchy, critical-path-first, and VOI-gated dispatch compete as testable heuristics for an NP-hard stochastic scheduling problem.
