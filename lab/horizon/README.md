# Protect the final check when assigning workers

A host has eight work units. Two independent sums cost three and four. Checking the combined amount costs one. With coordination cost one, the v3 greedy pair spends all eight before the last check. The new policy runs the sums serially. The installed API remains unchanged apart from the additional scheduler option.

```js
const env = {agents: 2, overhead: 1, budget: 8, scheduler: 'horizon'}
const compiled = compile('Reconcile daily receipts', intent, env)
const result = await dispatch(compiled, host)
```

Use total remaining work as the budget at each call. See [the local execution fixture](dispatch.test.mjs) for the complete host. The existing greedy default stays fast. The older optimal solver targets minimum barrier time with a renewed budget each wave. Keep it for small graphs when that is the actual constraint.

## Why reservation works

Let S be the unfinished set and B the remaining work allowance. Put aside the sum C of all remaining costs, including integration. A wave of size k spends its own task costs plus (k − 1)h overhead. After that wave, B − C decreases by exactly (k − 1)h. Limiting that charge to the current surplus keeps the next surplus nonnegative. A single ready job always fits when this condition holds and the graph is feasible. By induction, successful execution cannot strand integration through overhead alone.

For up to 64 unfinished jobs the scheduler compares rank-ordered greedy, its shorter prefixes, longest tasks first and batches near four high-priority task durations. For each possible first wave it estimates a complete continuation with reserving greedy. Choose minimum estimated elapsed time, breaking ties by lower total effort. Only issue a proposal for the first wave. Recompute from verified progress. Never take a forecast as permission or as evidence.

Under fixed costs, deterministic ranks and successful execution, choosing the greedy first wave reproduces the greedy trajectory. The best candidate therefore costs at most that much time. Reapplying the same argument to each suffix means actual modeled elapsed time is at most the initial forecast. The effort field describes one forecast and may change on replanning. This adapts one-step policy improvement to synchronous execution with a reserved work budget. No global optimality claim.

Above 64 jobs the first wave uses reservation alone. Blocked jobs, insufficient total budget or unsupported arithmetic revert to existing greedy behaviour with a reason in wave.optimization. A host requiring full completion before any action should reject that fallback. Use nonnegative budget and overhead, positive costs and integer units or exact multiples of 1/1024 with scaled totals safe as JavaScript integers. A retry, changed input, newly denied action, absent reviewer, worker failure or incorrect estimate can invalidate the forecast. Include any independent review in the graph. The scheduler cannot enforce external runtime or provider charges.

## Recorded checks

Run from the repository root with Node 22 or newer. No network, generated files, paid services or credentials. Node 24.24.0 on 2026-12-13 UTC, revision 19680ab plus this scheduler patch. [Acceptance criteria](protocol.md) preceded implementation.

```sh
node --test lab/horizon/*.test.mjs lab/scheduler.test.mjs lab/optimization/*.test.mjs lab/runtime3/*.test.mjs lab/execution/*.test.mjs
node lab/horizon/compare.mjs
node lab/horizon/compare.mjs --replicate
```

The real local reconciliation returned 40 and used eight work units. Greedy completed the two subtotals but never reached integration. Denied authority and missing tools stopped dispatch. All 41 targeted checks passed. The independent numbered-wave oracle matched elapsed time on all 192 small cases. A separate five-job counterexample shows a limit. With three slots, overhead one, costs [6,8,11,4,7], only job 1 depending on 0 and unlimited budget, horizon grouped [0,4,3] then [2,1] for 21. An optimum groups [0,3] then [2,1,4] for 20.

The benchmark simulated successful observations on 14 to 40 jobs, two to five workers, shared resource locks, four graph structures, integer overhead from one to three and varied surplus. The elapsed metric sums the longest task cost per wave plus coordination. Synthetic workloads have many deliberately tight budgets. The frequencies below cannot predict user failure rates.

| Run | v3 greedy finished | Reserving greedy finished | Horizon finished | Reserve elapsed | Horizon elapsed | Faster / tied / slower vs reserve |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Seed 791993 | 241/384 | 384/384 | 384/384 | 77,421 | 74,577 | 186 / 198 / 0 |
| Second seed 577215 | 2,500/4,096 | 4,096/4,096 | 4,096/4,096 | 829,261 | 799,562 | 2,019 / 2,077 / 0 |

Reservation alone accounted for all completion gains. On common completed cases in the first run, greedy consumed 43,025 elapsed units against 41,152. A secondary comparison with v3 optional subset DP reached 241 completions and used 42,259 against 41,139 on its own completed subset. The larger post-hoc replication used the same generator. Horizon used 1,490,433 effort units against 1,490,333 for reservation alone. Median and p95 planner times for all waves were 0.906 and 2.870 ms versus 0.560 and 1.990 ms. These are single-run local timings, excluding workers.

Rescoring each job duration at 50% to 150% of its estimate, rounded and floored at one, raised the replication elapsed total to 861,893 against 884,236. Horizon was slower on 227 graphs under this noise, and 19 in the first run. This affects elapsed time only. Work accounting still uses original costs. No inference about real agent speed, accuracy or independence follows from these simulations.
