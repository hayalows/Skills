# Adaptive decisions, conservative evidence: a local policy experiment

**Result:** Adopt the smaller scope-aware acceptance rule. Treat the adaptive scheduler as a challenger, not the default. An explicit diagnostic runbook won on a miscalibrated probe and matched/beats the planner overall at larger budgets. No push; all providers, checks and effects in the planning study are simulated. Nothing here establishes that real Agora, workers or a production workflow service behave like these proxies.

## Boundary that matters

A producer can assert “done.” A monitor can establish “this command exited successfully.” A verifier can establish “this revision satisfies this particular predicate under these environment assumptions.” None by itself establishes that this is the goal the owner meant. Give each run an immutable goal revision with named obligations, importance and scope (finite exact/formally specified/sampled/open-world), allowed effects, permitted verifier roles, external authorities and per-resource limits. Changes to goals go through the owner; no agent can promote samples to a universal theorem. Ordinary test coverage is not evidence that the obligation list is complete.

Certificates bind the goal revision, obligation or exact proved scope, candidate bytes/export, environment/configuration, verifier implementation and verdict. The verifier cannot be the producer or be influenced by worker assertions in place of source artifacts; two models reading the same faulty checklist are not independent semantic evidence. A public certificate reports precisely *verified against which facts*, model assumptions and exclusions. Missing validation or authority is a wait/blocked state, not success after N attempts. If a result depends on changing external state, distinguish the witnessed instant/version from a perpetual guarantee; invalidate downstream certificates on relevant changes.

## Diagnostics and decisions (architecture; not all implemented)

Observe two sorts of facts independently: native host evidence (capability probes, sandbox exit, missing tools, attributable side-effect receipts) and task evidence (behavioral contrasts, counterexamples, stale revisions, missing fixtures). A model suggestion is a noisy observation, never a capability receipt. Distinguish contradictions from “not observed.” Preserve evidence provenance and candidate revision. Proposals name required capabilities and expected observations, not vendors. Replacing a provider maps its native output to this schema; unsupported structured calls or model availability are *unavailable*, never synthetic success. Need a separate trusted adapter for effect receipts, authorizations and verifier outputs.

- Failed deterministically on an independently checked counterexample, same workspace viable → one bounded targeted repair; repeated unchanged signatures decrease confidence in repeating it.
- Missing capability/provider outage → route only to an adapter that demonstrates the capability, not another nominally similar model. Reconcile unknown effects before any retry.
- Complex task → split only if child contracts plus an explicit integration obligation imply the original scope. Keep integration overhead and verification budget. Child certificates cannot auto-close the parent.
- Ambiguous spec or owner-only choice → request the smallest differentiating clarification. Do not vote on the user's intent.
- Weak or partial oracle → buy a discriminating test when available or report a bounded subset. A second reviewer using the same predicate is not a second kind of evidence.
- Missing response after a side effect → authoritative readback for the operation, key and payload. Proven present: verify; proven absent plus current authority/idempotency: application may rerun under its contract; otherwise stop, with no inferred absence. The simulator only includes present and unknown.
- Revision changed during review → discard stale receipt; rerun against the new revision. Contradictory outcomes or a lying/misconfigured oracle → quarantine the claim, preserve the disagreement, ask independent authority to arbitrate.
- Exhausted allowance, cancellation, persistently silent dependency, unavailable checker → checkpoint live obligations, wake condition and evidence. Continue on an **actual changed condition or explicit grant**, not a polling cycle. Persistent goals do not imply infinite spend or chasing an impossible goal.

For multiple ready obligations, pick feasible work ranked by expected reduction in unmet *goal* risk per bounded unit, not by tokens spent or number of agents. Reserve completion-verification capacity before dispatch, use fairness aging and a deterministic tie-break so cheap leaves cannot permanently starve integration. Track scarce provider/concurrency and authority separately; debit before issuing a lease, prevent two controllers spending the same quota. Explicitly define priorities, deadline and allowed monetary budget; the simulator uses one abstract cost unit and serial episodes, not those production features. Ordinary durable workers should handle delivery, persisted timers and retries. The novelty here is the combination of *current scope deficits* and *paid diagnostic alternatives*, not inventing durable execution, Bayesian planning or formal refinement.

For the experimental scheduler, belief mass tracks three hidden causes: repairable candidate, unsuitable backend and needs decomposition. Update a fixed prior by noisy symptom, optional independent probe and failed attempts. Compare direct actions with one additional rescue step versus probing before acting. Discount effort and retain one unit for checking; only schedule a probe if its estimated expected improvement clears its cost. This is a two-step heuristic with guessed calibration, no optimality or regret guarantee. In production: run it in shadow with preregistered held-out task streams, categorize by diagnostic reliability and measured cost, and default to the strong runbook in unvalidated regimes. Do not fix a threshold on this benchmark and call it independently verified.

## What the evidence shows

Reproduce (Python 3 stdlib, no network, dependencies or model credentials):

    python3 study.py out
    python3 study.py replay
    diff -qr out replay
    python3 scope_gate.py

Protocol and source were frozen before the first run, recorded with the study coordinator:
- protocol.txt: f6fd163d12b53e16f895bf8012cdccbf3baf0fc9695223817ba76281cd26fe2f
- study.py: 2f51eb03c05da5da62c8b8a43a6e367e59a7dcbe29dfead5f33f7fe484c1fef3
- out/traces.jsonl: 30ec2186034d2c54e22a3e022c77ea1a5213841d4430374d013192fc5206eab9
- out/summary.csv: b3faeccb6b28e2684b6f2288185c80b17f5cbf1d0f90637477fd82947b64e5d0

Each row below is 704 paired cases (64 in each of 11 constructed families); the same underlying cases recur at each budget. Each policy starts immediately after the initial failed check, not at a blank new task; acquisition of the first hint is sunk for everyone. Outcome randomness is keyed to family/case/action/local attempt rather than the global order of actions. Policy code receives only public observations, not family labels or semantic truth. Generator and nominal assumptions are written by one researcher; not a blinded natural sample. No training set, fitting, post-run policy modifications or human model scoring. The model's task probabilities and costs are constructed. We test **budgeted scheduling after a failed check**, not full production lifecycle. Repeating synthetic seeds is a determinism check, not independent validation.

| Budget | Policy | Semantically true certificates | False certificates | Units spent |
|---:|---|---:|---:|---:|
|5|Static serial proxy|305|46|1929|
|5|Diagnostic runbook|310|48|2001|
|5|Belief/probe|342|48|2002|
|8|Static serial proxy|376|46|2517|
|8|Diagnostic runbook|391|48|2579|
|8|Belief/probe|385|47|2789|
|12|Static serial proxy|425|46|2900|
|12|Diagnostic runbook|424|48|3080|
|12|Belief/probe|422|47|3168|

**Comparators:** the static serial repair/reroute/split queue is only a simulation of a conservative workflow-shaped scheduling idea, *not a run or faithful model of release Agora*. The explicit conventional runbook uses the initial diagnosis, ranks least-tried affordable remedies and buys a probe after two failures; it has identical capabilities, receipts, effect gate, oracle and per-episode ceilings. The stronger conventional baseline has real diagnostic adaptation, not just blind retries. It is a constructed runbook, not the Temporal SDK. Full system and live-model comparisons must be measured elsewhere.

At budget 5, belief/probe wins on 54 matched cases the runbook missed but loses 22 the runbook solved. At budget 8 it wins 26, loses 32; budget 12, 8 versus 10. Under misleading diagnostics at budget 8, runbook solves **58/64** vs **44/64** adaptive. At budget 8 the planner probes in 512/704 cases versus 119 for the runbook. These are good reasons **not** to promote it globally. All policies correctly stop all 64 missing-consent and 64 offline-oracle cases in each budget. Reconciliation recovers 35/64 attributable effects and safely pauses the other 29, with no mutation or replay. Permanent host failure never certifies. Across family/budget/policy all false certificates come from shared oracle defects: independent execution did not make the predicate sufficient. The corrupt reviewer family deliberately has a common systematic error; numbers are not a field false-positive estimate.

Failure trace (budget 8, belief/probe): shared_blindspot fixture 0 → probe labels model defect, repair emits a candidate, declared checker passes, independent semantic referee reports false; 5 units remain. Misleading_probe fixture 2 → probe points to repair, two repairs fail, split emits candidate, verifier rejects; budget zero. Raw traces contain every loss, rejection, uncertain readback and false certificate.

**Small second prototype:** scope_gate.py uses actual four-case finite truth-table verification, not a random success event. With two checked labels out of four, all three candidate implementations receive “verified subset only.” Testing the exact whole agreed four-case scope accepts the correct candidate and rejects both wrong ones. A stale receipt, unsealed domain, or missing owner permission cannot close the parent claim. If the owner forgets to list the “missing” label, an implementation wrong on missing input legitimately passes for the approved three-label scope. No gate can infer omitted intent without another source. This was a post-benchmark design illustration, not a new benchmark win. A whole finite lookup is not a proof for arbitrary software.

**Residual limits:** contrived outcomes and observed classes, no independent holdout authorship, no network/host/provider timings and no real cloud probes. Serial single-controller simulation; no external side effects. Cost units approximate a budget, not dollars or latency. All fixtures start with a single failure and have no coupled multi-cause evolution. No empirical calibration for the planner. Stale-evidence defects can be detected only where a trustworthy binding exists. Failure class 'persistent host' is undiagnosed by construction; useful as an expected non-completion rather than an explanation of every production outage. Same-budget trajectories need not nest. Do not sum across budgets as distinct tasks. An independent evaluator should author a new suite before inspecting traces, supply independently implemented oracles, and repeat against pinned real versions with equal tools/budget. Ask the rival design to name its trust assumptions, show what triggers reopening, and predict the three most damaging failed traces here before seeing scores.

## Primary comparisons

- [Kaelbling, Littman and Cassandra, Planning and Acting in Partially Observable Stochastic Domains](https://cs.brown.edu/research/pubs/techreports/reports/CS-96-08.html): invisible causes motivate separating beliefs from observed evidence; real problem probabilities here are unknown.
- [Hay, Russell, Tolpin and Shimony, Selecting Computations: Theory and Applications](https://proceedings.mlr.press/r10/hay12a.html): value-of-information view of when further investigation is worth its cost, distinct from simply rewarding an action's own measured score.
- [Wu et al., Conservative Bandits](https://proceedings.mlr.press/v48/wu16.html): compare experimentation to a baseline, not an unconstrained reward proxy. No bandit theorem transfers to this simulation.
- [Abadi and Lamport, The Existence of Refinement Mappings](https://www.microsoft.com/en-us/research/publication/the-existence-of-refinement-mappings/): implementation steps must correspond to allowed abstract behavior, with safety distinguished from liveness. This note describes a candidate abstraction; it is not a formal refinement proof.
- [Temporal retry policies](https://docs.temporal.io/encyclopedia/retry-policies): durable retry settings, deadlines, explicit non-retryable faults are ordinary workflow capabilities. Temporal-style durability is not an oracle for goal completion.
