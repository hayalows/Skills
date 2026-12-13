# When to wait for the next wave

Suppose a and c each take 3 units. Jobs b and d take 5 each. Only d has a prerequisite, c. With two workers and no overhead, a longest-path scheduler starts c and b, then runs d and a. Both waves take 5 units because the lead waits for everyone. Starting c and a together leaves two equally long jobs for the second wave. Total elapsed time falls from 10 to 8 with the same 16 units of work.

## Using the solver

```js
import { schedule } from './master-craft/core/scheduler.mjs'

const jobs = [3, 5, 3, 5].map((cost, i) => ({
  id: 'abcd'[i], cost, assignment: 'Check item ' + i, needs: i === 3 ? ['c'] : []
}))
const wave = schedule(jobs, { agents: 2, scheduler: 'optimal' })
console.log(wave.optimization)
// { method: 'subset-dp', elapsed: 8, effort: 16, selected: ['c', 'a'] }
```

The default remains `greedy`. Pass `scheduler: 'optimal'` in the host environment to request the search. Only `ready` is a proposal for this wave. Check the evidence and call again with verified records. The forecast assumes every job succeeds, future reviews have distinct authenticated actors, the budget renews each wave and scope stays fixed. A disputed observation, permission change or failed job can invalidate it.

With any blocked job, over 12 unfinished jobs or a numeric overflow in the estimate, the scheduler returns the greedy proposal and explains why in `optimization.reason`. The cap includes any unfinished integration job. Use integer units for exact comparisons within JavaScript's safe integer range. Decimal fractions may round at a budget boundary.

For either method, an optional `jobPermissions` object limits actions by job ID. If present, an action needs both a global permission and a matching entry under that ID. A missing key grants nothing. The same check applies when replaying evidence. The host supplies all permission data.

## Objective and constraints

For unfinished jobs S, consider each nonempty wave W drawn from jobs whose prerequisites have passed. Require at most max(1, agents) jobs, no shared exclusive action or conflicting write, and wave effort within budget. Shared reads are allowed. As in the default policy, every job in a parallel wave must cost strictly more than the per-worker overhead h.

For k jobs of cost c, duration is max(c) + (k − 1)h. Effort is sum(c) + (k − 1)h. The two estimates use the same work units. Minimize the pair in order, so lower effort breaks equal-time ties.

```text
F(∅) = (0, 0)
F(S) = min over feasible W of [(duration(W), effort(W)) + F(S without W)]
```

Every valid plan starts with one of these waves. Its suffix obeys exactly the same constraints on a smaller set because workers, locks and budget reset. Trying all first waves and using the best suffix therefore gives the minimum by induction. Remaining ties prefer the longest remaining path, then input order. The solver considers at most 3ⁿ state and wave pairs, plus precomputing feasibility for 2ⁿ subsets. Its numeric tables use O(2ⁿ) space. It does not model asynchronous dispatch, a global budget or uncertain durations.

## Reproduce

```sh
node --test lab/scheduler.test.mjs lab/optimization/*.test.mjs
node lab/optimization/compare.mjs
```

The independent test assigns four jobs to all 256 possible numbered-wave combinations. It compares the minimum time and effort against the solver on all 64 forward-edge graphs under four resource settings, including write conflicts and fractional overhead.

The comparison uses seed 271828 for 256 synthetic eight-job graphs. Each possible forward dependency has probability 1/5. Costs range from 1 to 9, worker counts from 2 to 4, overhead from 0 to 2 and per-wave budgets from 9 to 21. Jobs may read or write a shared resource. Each run records simulated passes and schedules again until all jobs finish.

| Policy | Total elapsed units | Total effort units |
| --- | ---: | ---: |
| Greedy | 8,218 | 10,610 |
| Minimum elapsed time | 7,943 | 10,637 |

The search reduced estimated time in 102 cases, tied in 154 and increased it in none. It used more effort in 23 cases. Across this sample that means 3.35% less elapsed time and 0.25% more effort. These figures describe the cost model. They exclude solver runtime and say nothing about real worker speed or quality.
