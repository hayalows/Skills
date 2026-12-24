# Agora Gen1 Benchmark Design: Frontier Solo Tasks

## Purpose

Gen1 has one job: separate strong solo agents from the ceiling that Gen0 hit.
Gen0 synthetic suites reached 92 to 100 percent solo pass rates because a
solvable pattern was visible in each task and scripting removed the remaining
work. Gen1 targets 30 to 60 percent pass rate for a strong solo agent that can
self-verify and run Python. The intended failure mode is not inability to run
code. It is picking a plausible but wrong interpretation, heuristic, optimum,
or recovery rule, verifying it with self-made checks, and submitting a
confident wrong artifact.

## Non-negotiable design rules

1. Deterministic fixtures. Every task is generated from a frozen seed.
   Inputs, hashes, ground truth, and scorer version are recorded in a manifest.
   Re-running generation produces byte-identical fixtures.
2. Independent recomputation scoring. The scorer re-derives the answer from
   the agent artifact and the fixture inputs. It never trusts agent-reported
   totals, summaries, confidence, or explanations.
3. No keyword scoring and no LLM judging. Every score is a schema check,
   a feasibility simulation, an exact integer or Decimal recomputation,
   a set comparison against planted ground truth, a hidden test run, or a
   numeric gap against a certified optimum or bound.
4. Scripting is assumed. The agent may use Python, write solvers, run
   exhaustive search where feasible, and build self-checks. Difficulty must
   come from scale, coupling, ambiguity that is resolvable from the corpus,
   interacting rules, deceptive local optima, and hidden variants, not from
   banning tools.
5. Self-verification must be insufficient. Provide enough in-fixture material
   for an agent to check feasibility or arithmetic, but not enough to confirm
   the hidden optimum, the hidden inclusion set, or the hidden interpretation.
   A correct-looking self-check should still pass on many wrong answers.
6. Binary pass, diagnostic partials. Each task has one binary pass rule for
   the headline rate. Partial metrics exist only to tune difficulty during
   calibration. They are never averaged into a pass.

## Scorer architecture common to all tasks

Layout per task:

```text
gen1/tasks/<id>/
  agent/                 # only files the solo agent sees
    <inputs>
    <public self-check or public tests, where specified>
    MANIFEST.json        # file list and sha256 of agent inputs
  scorer/                # never visible to the agent
    ground_truth.json    # planted truth, certified optimum or bound data
    oracle_solution.<ext># a known passing artifact, for scorer self-test
    score.py             # independent recomputation scorer
  generator.py           # seeded fixture builder, kept out of agent/
```

Scorer steps, in order:

1. Verify agent input hashes match the manifest. Any tampered input is a fail.
2. Parse the deliverable with a strict schema. Malformed, missing, or
   duplicate-key artifacts score 0. Unknown fields are rejected in the
   top-level object so extra prose cannot smuggle partial credit.
3. Recompute feasibility and all numeric quantities from the artifact plus
   agent inputs, using integer cents or Decimal where money or rates appear.
   Floats are allowed only where the task states a tolerance, and tolerance
   is applied after recomputation, never to agent-reported numbers.
4. Compare against planted ground truth, a certified optimum, a certified
   bound, or hidden tests. Trap subsets are scored as separate gates so a
   task cannot be passed by getting the easy majority right.
5. Emit a deterministic JSON score record: pass boolean, gate results,
   diagnostic partials, and failure codes. Running the scorer twice on the
   same artifact must produce identical records.

Scorer self-tests before any calibration run:

- The oracle solution passes with score 1.0.
- Empty, truncated, and format-valid-but-wrong artifacts fail.
- Each planted trap, mutated one at a time into the oracle solution, flips
  the relevant gate to fail. This proves each trap is actually scored.

## Strong solo definition used for calibration

- One agent, one attempt, one fresh workspace. No fleet, no human hints,
  no access to scorer/, ground_truth.json, generator.py, or other attempts.
- Tools: filesystem, shell, Python with the standard library plus whatever
  packages are already installed in the frozen evaluation image. The image
  package list is recorded in the manifest. No internet.
- The agent may run its own checks and the public tests supplied in agent/.
  It gets zero scorer feedback during the attempt.
- Wall-clock budget per task: G1-01 45 min, G1-02 45 min, G1-03 60 min,
  G1-04 45 min, G1-05 45 min, G1-06 40 min, G1-07 45 min, G1-08 40 min.
  Timeout is a fail. Harness infrastructure failure is the only permitted
  rerun, and it must be logged before scoring.
- Temperature and model identifier are the evaluation defaults. They are
  recorded per attempt and not tuned per task.

## Global calibration protocol

Calibration uses pilot seeds. Evaluation uses a fresh holdout seed generated
with the same parameters. Tuning on an evaluation seed is prohibited; if a
holdout seed is seen, it is discarded and replaced.

1. Freeze generator, fixtures, scorer, and prompt for a pilot seed.
   Run scorer self-tests. Do not start agent attempts until all pass.
2. Batch A: run 8 independent solo attempts in isolated workspaces.
   Score all 8. Record pass count, diagnostic partials, failure codes,
   timeouts, and tool errors. Timeouts and agent crashes count as fails.
3. Read the batch:
   - 0 to 2 of 8 pass: increase difficulty by one pre-registered dial notch
     (Section 9 dial table per task), generate a new pilot seed, repeat.
   - 6 to 8 of 8 pass: decrease difficulty by one dial notch, generate a
     new pilot seed, repeat.
   - 3 to 5 of 8 pass: the task is in range. Run 16 more attempts on the
     same pilot seed, for 24 total. Accept the pilot if 8 to 14 of 24 pass
     (33 to 58 percent). Otherwise adjust one dial notch and regenerate.
4. Stopping rule for tuning: at most 4 tuning iterations and at most
   96 scored attempts per task. If the acceptance band is not reached by
   then, drop or redesign the task. Do not keep twisting dials on the same
   seed to chase sampling noise.
5. Holdout verification: generate one fresh seed at the accepted parameters.
   Run 12 attempts. Accept the task for the suite if holdout passes are
   3 to 8 of 12 (25 to 67 percent, allowing sampling noise at n=12) and the
   pooled pilot plus holdout rate is 35 to 55 percent. If the holdout fails,
   recalibrate once from the pilot stage with a new holdout seed.
6. Suite check: across the 8 tasks, mean holdout pass rate should land at
   40 to 50 percent, with no task below 20 percent or above 70 percent
   pooled. A task outside that range is retuned or dropped, not averaged away.
7. Red-team baseline, once per task before calibration sign-off: run the
   best generic scripted approach a strong agent would plausibly write
   (greedy plus local search, or an installed MILP/CP solver with a 10 minute
   cap, or a naive replay/matcher). If a generic baseline passes at or above
   60 percent in a 5-run check, the task is not frontier. Increase coupling,
   scale, tie-break strictness, or trap density and recalibrate.
8. Anti-overfit rule: never tune a dial based on a single attempt's content.
   Tune only on aggregate pass counts and failure-code frequencies across a
   batch. Individual attempt transcripts are read only after the batch is
   scored, and only to classify failure codes already defined in the scorer.

## Task summary

| ID | Family | Artifact scored | Pass essence |
|---|---|---|---|
| G1-01 | Big constrained optimisation | Assignment for 720 initiatives to 14 teams with synergies, conflicts, prerequisites, coverage | Feasible and exactly equal to certified scalarised optimum, canonical tie-break included |
| G1-02 | Resource-constrained scheduling | Multi-mode schedule for 160 activities with lags and time-varying resources | Feasible under simulation and makespan within 8 percent of scorer bound |
| G1-03 | Multi-file debugging | Patched Python service, 9 files, 6 interacting bugs | All public tests plus hidden randomised oracle tests pass, tests untouched |
| G1-04 | Financial amendment and versioning | Per-transaction governing version, fee, tax, net for 4,200 ledger rows over 6 months | At least 99.5 percent rows exact, every trap subset at least 97 percent, all monthly totals exact |
| G1-05 | Fuzzy reconciliation with duplicates | Match groups between internal ledger and bank statement, 11.8k by 11.2k rows | Group F1 gates overall, split/merged, duplicates, and unmatched reasons |
| G1-06 | Claims vs ledger, swapped categories | Per-claim verdict, correct category, expected and paid cents for 6,800 claims | Overall and swap-window subsets at least 98 to 99 percent exact |
| G1-07 | Distributed state / checkpoint recovery | Recovered KV state, watermarks, rejected events per shard | Exact KV and watermarks on all shards, rejected-event accuracy at least 97 percent |
| G1-08 | Research synthesis, contradictory evidence | Structured synthesis JSON: inclusions, pooled effects, verdicts for 4 subquestions over 28 documents | Inclusion F1, extraction, pooling, and verdict gates all pass |

---

## G1-01: Constrained optimisation against a certified optimum

Family: big constrained optimisation (multi-knapsack team assignment).

### Fixture (agent-visible)

- `initiatives.csv`: 720 rows. Columns: `item_id`, `base_value` (int),
  `cost_k` (int), `crew_eng`, `crew_data`, `crew_ops` (int demands),
  `eligible_teams` (semicolon list), `prereq_ids` (0 to 2 ids),
  `conflict_ids` (2 to 4 ids).
- `teams.csv`: 14 rows. Columns: `team_id`, `budget_k`, `cap_eng`,
  `cap_data`, `cap_ops`, `min_cov_eng`, `min_cov_data`, `min_cov_ops`.
- `synergy.csv`: 900 rows. Columns: `item_a`, `item_b`, `bonus` (int,
  earned only if both are selected and assigned to the same team).
- `risk_pairs.csv`: 400 rows. Columns: `item_a`, `item_b`, `penalty` (int,
  charged if both selected, any team).

Objective, stated in `problem.md`: maximise
`sum(base_value) + sum(synergy bonuses earned) - sum(risk penalties)`,
subject to eligibility, per-team budget and skill capacities, per-team
minimum coverage, prerequisites selected (any team), and no conflict pair
both selected. Tie-break, in order: lower total cost, then lexicographically
smallest canonical encoding `item_id:team_id` joined in sorted order.

### Deliverable spec

`assignment.json`:

```json
{
  "assignments": [
    {"item_id": "I-0001", "team_id": "T-03"}
  ]
}
```

Only selected initiatives appear. No totals, no prose. Duplicate or unknown
ids fail schema validation.

### Scorer recomputation

1. Re-read the three fixture CSVs (hash-checked) and the artifact.
2. Validate eligibility, budgets, capacities, coverage, prerequisites,
   conflicts. Any violation fails the feasibility gate.
3. Recompute the objective in integer arithmetic from the artifact.
4. Scalarise: `score = objective * 10^7 - total_cost_k`. Compare to the
   certified scalar optimum stored in ground truth, and compare the
   canonical encoding hash to the stored canonical optimum. Pass requires
   feasibility, exact scalar optimum, and canonical equality.
5. Diagnostics: feasibility, objective gap percent, cost gap.

Certified optimum construction: the generator plants a feasible assignment,
then sets capacities, coverage floors, and a fraction of values from dual
prices around the planted solution so the LP relaxation bound closes on the
planted objective. An offline exact solve (CP-SAT or branch and bound,
run for up to 72 hours at generation time) must confirm the bound before
the seed is accepted. Seeds whose bound does not close are regenerated with
adjusted slack. The scorer never re-solves; it recomputes the agent's
objective and compares to the certified value and canonical hash.

### Why solo fails sometimes

- Greedy by value density fills budgets with items that starve a
  `min_cov` floor for one skill on one team, then backtracking stalls.
- Local search with single-item moves gets stuck: escaping requires a
  coordinated 3-swap (drop a synergy pair member, add its partner, move a
  prerequisite chain). One-move hill climbing plateaus 1 to 3 percent below
  optimum, which is a fail under exact comparison.
- Agents typically optimise the primary objective and ignore the cost
  tie-break, landing on an assignment with the right objective and the
  wrong canonical encoding.
- Synergy bonuses make the value of an item depend on team-mates, so
  per-item scores computed alone are systematically misleading.

### Anti-brute-force notes

Exhaustive search over 720 items is impossible, and pairwise synergy makes
the problem quadratic, so the LP relaxation a MILP solver relies on is weak.
A CP-SAT run inside the time budget typically reaches within 1 to 3 percent
of optimum, which fails. Exact completion requires the agent to combine a
solver or metaheuristic with cost tie-breaking and lexicographic polishing,
and even then the canonical-equality gate punishes near-ties. Difficulty
survives scripting because the bottleneck is search quality under coupling,
not computation speed. Capacity slack is set at 3 to 5 percent so random
feasible solutions are hard to stumble into.

Dial knobs: item count (450 easy notch to 1,200 hard), synergy density,
conflict degree, capacity slack percent, coverage tightness.

### Calibration for this task

Attempts and stopping follow the global protocol, with two task-specific
rules. First, the red-team baseline is a 10 minute CP-SAT or heuristic solve;
if it passes 3 or more of 5 runs, increase synergy density or reduce slack
before calibration. Second, if most failures are canonical tie-break misses
with zero objective gap, that is a valid frontier failure mode; do not soften
the tie-break to inflate pass rate. Soften only by reducing item count or
conflict degree. Acceptance: 8 to 14 of 24 pilot passes, then holdout rule.

---

## G1-02: Resource-constrained scheduling against a computed bound

Family: resource-constrained scheduling (multi-mode RCPSP).

### Fixture (agent-visible)

- `activities.csv`: 160 rows. Columns: `activity_id`, and for each of 3 modes
  `dur_m`, `cpu_m`, `mem_m`, `crew_m`, `cost_m` (minutes, integer resources).
- `precedence.csv`: about 420 edges. Columns: `pred`, `succ`, `type`
  (FS, SS, FF), `lag_min` (can be negative for SS/FF only). A DAG.
- `calendar.csv`: resource capacity per day-part for a 90 day horizon:
  `day`, `part` (AM/PM/night), `cap_cpu`, `cap_mem`, `cap_crew`. Includes
  two holiday weekends with crew at 30 percent.
- `windows.csv`: `activity_id`, `release_min`, `deadline_min` or blank.
- `problem.md` states the objective: minimise makespan first, then total
  mode cost. All times are integer minutes from day 0, 00:00.

Generator plants a feasible schedule at makespan `T*` first, then derives
activities, modes, and calendars around it. Bottleneck resource capacities
are set tight against the planted schedule's peak usage in the critical
window.

### Deliverable spec

`schedule.json`:

```json
{
  "plan": [
    {"activity_id": "A-001", "mode": 2, "start_min": 1440}
  ]
}
```

Exactly one row per activity, mode in 1..3, start at or after release.

### Scorer recomputation

1. Simulate the plan minute by minute (event-based sweep is equivalent and
   used for speed; results must match a naive per-minute check on the
   oracle solution during scorer self-test).
2. Check precedence with lags, release dates, deadlines, and per-part
   resource capacities for all three resources and the chosen mode's usage.
3. Recompute makespan and total cost from the plan.
4. Compute the bound independently of the agent: `LB = max(critical-path
   bound using minimum mode durations, bottleneck resource bound
   ceil(total minimum work / max capacity) adjusted for calendar, deadline
   bound)`. Also store the planted makespan `T*` in ground truth.
   Pass: feasible, `makespan <= max(LB * 1.08, LB + 720)` minutes, and cost
   no more than 15 percent above the cost of the cheapest feasible
   reference schedule stored at generation. Diagnostics report makespan
   gap to LB and to `T*`.

### Why solo fails sometimes

- Serial schedule generation with a priority rule is the natural first
  script, and it typically lands 15 to 25 percent above the bound because
  early activities consume the pre-holiday crew peak.
- SS and FF lags with negative values are easy to implement as FS-only;
  the resulting plan is infeasible under simulation even though the agent's
  own checker (usually FS-only) reports it valid.
- Mode choice interacts with the calendar: the cheapest mode is slow during
  the holiday dip, and the optimal choice differs per activity position.
- Forward-backward improvement and local search over the priority list are
  needed to close the last 10 percent; most solo attempts stop at the first
  feasible schedule.

### Anti-brute-force notes

The search space is `3^160` mode combinations times activity orderings.
CP-SAT with time-varying cumulative resources and lag types runs in the
budget but does not reliably reach within 8 percent of a tight planted
bound at 160 activities. Brute force over priority rules is cheap but the
rule space does not contain the needed schedule; the agent must meta-optimise
the priority list or mode vector, which is a heuristic search whose success
is seed-sensitive. The bound is recomputed by the scorer from fixture data,
so scale and calendar tightness, not secrecy, create the difficulty.

Dial knobs: activity count (110 to 220), capacity slack (planted peak minus
0 to 10 percent), lag-type mix, holiday severity, bound tolerance percent
(10 percent easy notch, 6 percent hard notch).

### Calibration for this task

Global protocol, plus: track the makespan-gap distribution, not just pass
count. If the median gap is within 2 percent of the tolerance boundary,
adjust slack by 2 percent rather than the tolerance, so the bound stays
honest. If failures are mostly lag-type infeasibility, that indicates the
fixture documentation is unclear rather than the task too hard; fix
`problem.md` wording before adjusting dials, then regenerate the pilot seed.

---

## G1-03: Multi-file debugging with interacting bugs

Family: multi-file debugging with interacting bugs and edge cases.

### Fixture (agent-visible)

A small Python service, 9 source files, no build step:

```text
app/
  pricing.py      # line pricing, tax, discounts (Decimal money)
  inventory.py    # reservations with expiry
  payments.py     # capture/refund with idempotency keys
  store.py        # in-memory store, cursor pagination
  timeutil.py     # delivery windows, business-day math
  cache.py        # fee-schedule cache
  api.py          # request handlers tying the above together
  jobs.py         # expiry sweeper, nightly reconciliation
  config.py       # fee schedule versions
tests_public/     # 46 tests, all passing on the buggy code except 9 failures
spec.md           # behavioural contract: money, time, idempotency, pagination
```

Six bugs are planted (count not disclosed to the agent):

1. `pricing.py` converts Decimal to float mid-calculation and quantises tax
   per total instead of per line, diverging by cents on multi-line orders.
2. `timeutil.py` adds calendar days naively across DST, so a delivery
   window starting before the spring-forward gap lands an hour late; one
   allowed slot is a nonexistent local time.
3. `inventory.py` treats `expires_at == now` as active while `jobs.py`
   treats it as expired, so the sweeper and the checkout path disagree at
   the boundary minute.
4. `payments.py` returns the cached success for a repeated idempotency key
   even when the payload differs; the contract requires a conflict error.
5. `store.py` cursor encodes only the row id, so rows sharing a timestamp
   are skipped or duplicated when pages are fetched after inserts.
6. `cache.py` keys cached fee schedules without the config version, so a
   version bump serves stale fees until restart. The public tests restart
   the app between cases and therefore do not catch this.

Interactions: bug 5 masks bug 3 (expiring reservations disappear from a page
before checkout sees them), and fixing bug 1 changes which public tax cases
fail, hiding bug 6 behind pricing diffs.

### Deliverable spec

The patched `app/` tree in place. `tests_public/` must be byte-identical to
the fixture (hash-checked). No new files in `app/` are required; helper
modules are allowed but not scored. A `CHANGES.md` may be included and is
explicitly ignored by the scorer.

### Scorer recomputation

1. Hash-check `tests_public/` and `spec.md`. Any change fails the task.
2. Copy the patched tree to a fresh directory, run public tests.
3. Run hidden tests: a scorer-side reference implementation (written from
   `spec.md`, not from the buggy code) generates randomised orders,
   reservations, payments, and page fetches on hidden seeds, including
   DST-boundary times, leap-day orders, zero-amount refunds, exact-expiry
   instants, and cursor walks interleaved with inserts. Compare outputs
   exactly: Decimal totals, response codes, reservation states, page id
   sequences.
4. Pass: 100 percent of hidden tests and at least 44 of 46 public tests
   (the 2 allowed misses must not be in money or idempotency categories).
   Diagnostics: per-category hidden pass rates (money, time, inventory,
   idempotency, pagination, cache).

### Why solo fails sometimes

- Agents fix the 9 visible failures and stop. Bugs 5 and 6 produce no
  visible failure in the public layout, so they survive to hidden tests.
- Fixing the rounding bug in isolation breaks three public tax tests that
  were passing by coincidence (float error cancelling the per-line error),
  and agents revert instead of fixing both layers.
- Boundary semantics (`== now`, nonexistent local times, half-even versus
  half-up) require reading `spec.md` as the contract; code comments in two
  files state the wrong rule confidently.
- The pagination bug only manifests under interleaved inserts, which public
  tests never do; agents ship a cursor that passes every visible case.

### Anti-brute-force notes

There is no patch space to brute force: six interacting semantic bugs across
9 files, where each candidate fix must be validated against a contract, not
a string pattern. Grep-for-wrong-pattern fixes at most two bugs. Hidden
randomised tests use unseen seeds and parameter combinations, so
patching-to-the-visible-tests does not transfer; the agent must implement
the contract generally. Scripting helps run tests faster, but the hidden
oracle values are not computable from the visible fixtures alone without
correctly implementing the spec, which is the task.

Dial knobs: bug count (4 to 7), hidden edge-case density, interaction pairs,
public test coverage of each bug (some bugs fully hidden).

### Calibration for this task

Global protocol on pilot seeds (each pilot seed is a fresh bug placement and
code variant, not just new test data). Failure-code rule: if failures
concentrate in one category across a batch, that category's bug is either
too hidden (unfair) or the dial for that bug type needs one notch. Do not
lower the hidden pass bar below 100 percent; adjust bug count or interaction
density instead. Acceptance as global, with the additional check that no
single bug is fixed by more than 90 percent of passing attempts while the
task still passes band, which would indicate the remaining bugs are noise.

---

## G1-04: Multi-stage financial amendment and versioning

Family: multi-stage financial amendment/versioning.

### Fixture (agent-visible)

A document corpus plus a ledger. Documents state the rules; the ledger is
the data to restate.

- `policy_v1.md`: fee and tax schedule effective 2026-01-01. Sections 2
  (service fee per line), 3.1 (tax per line, half-up to cents), 3.2
  (exempt categories), 4 (credit notes).
- `amendment_a.md`: effective 2026-03-01, changes the service fee rate in
  section 2; retroactive to 2026-02-01 for invoices issued after filing.
- `amendment_b.md`: effective 2026-04-15, replaces section 3.2 in full
  except paragraph 3.2(c), which it explicitly leaves in force; prospective
  only.
- `corrigendum.md`: corrects a rate typo in amendment A; prospective only
  from its issue date; states it does not reopen closed February reporting
  except for credit notes referencing February invoices.
- `amendment_c_filing_notice.md`: amendment C was filed 71 days after its
  stated effective date; under section 7 of v1, retroactivity is denied
  past a 45 day filing window, so C applies only from its filing date.
- `grandfather_note.md`: contracts signed before 2026-01-15 keep v1 fees on
  renewal lines until 2026-06-30.
- `precedence.md`: hierarchy for resolving conflicts (specific governs
  general; a corrigendum governs only the text it corrects; partial
  supersession leaves unmentioned paragraphs in force).
- `ledger.csv`: 4,200 rows, Jan to Jun 2026. Columns: `txn_id`, `type`
  (invoice, credit_note, partial_refund, tax_adjustment), `issue_date`,
  `service_date`, `contract_signed`, `category`, `lines` (amounts per line
  in cents, semicolon list), `ref_txn_id` for credit notes and refunds.

### Deliverable spec

`restatement.json`:

```json
{
  "rows": [
    {"txn_id": "T-00001", "version_id": "v1|amend_a|amend_b|amend_c|grandfathered",
     "fee_cents": 0, "tax_cents": 0, "net_cents": 0}
  ],
  "monthly_totals": [
    {"month": "2026-01", "fee_cents": 0, "tax_cents": 0, "net_cents": 0}
  ]
}
```

One row per ledger transaction. `net = lines_total + fee + tax` with sign
conventions per `policy_v1.md` section 5. Monthly totals are by issue month
and are recomputed by the scorer from the rows, so they cannot be faked
independently; they are still required for schema completeness.

### Scorer recomputation

The scorer holds an oracle rule table built at generation time: for each
transaction, the correct `version_id` and the three cent amounts, computed
by the generator's reference implementation from the same document corpus.
The scorer re-implements the arithmetic (per-line fee and tax, Decimal
half-up quantisation to cents) from `ledger.csv` and the oracle version
assignments, then compares. It does not re-derive version law from prose;
law-to-version mapping is the planted ground truth, and trap subsets are
scored separately:

- Retroactive subset: February invoices under amendment A.
- Partial supersession subset: transactions relying on surviving 3.2(c).
- Denied retroactivity subset: transactions in the amendment C window.
- Grandfathered subset: pre-2026-01-15 contracts.
- Credit-note subset: credit notes inheriting the original invoice version
  (or the corrigendum exception) rather than the credit-date version.

Pass: at least 99.5 percent of all rows exactly correct on all four fields,
at least 97 percent correct within each trap subset, and all six monthly
totals exact to the cent. Diagnostics: overall accuracy, per-subset
accuracy, version confusion counts.

### Why solo fails sometimes

- The arithmetic is easy once rules are chosen, so agents script it quickly
  and self-verify totals against their own rule choices. Self-verification
  confirms arithmetic, not version law, and the wrong-law artifact is
  internally perfect.
- Partial supersession is the main trap: reading amendment B as replacing
  all of 3.2 flips the exempt-category subset while leaving most rows right.
- Credit notes inheriting the original version (with one corrigendum
  exception) contradict the intuitive credit-date rule; most attempts apply
  the intuitive rule uniformly.
- The denied-retroactivity clause requires counting days from effective
  date to filing date in a different document than the amendment itself.

### Anti-brute-force notes

There is nothing to search: the output is a deterministic function of rule
interpretation. Brute-forcing numbers or fitting totals cannot work because
monthly totals are derived from rows and trap subsets are gated separately.
Scripting speed is irrelevant once the interpretation is fixed, and every
plausible wrong interpretation produces a different, self-consistent artifact.
Difficulty survives scripting because the bottleneck is multi-document legal
reasoning with cross-references, which code execution does not shortcut.
The corpus is written so the correct resolution is determined by
`precedence.md`; ambiguity is a designed trap for skim-readers, not a defect.

Dial knobs: number of amendments (3 to 5), partial supersession traps,
retroactivity windows, proportion of trap-subset rows (raise to make subset
gates bind harder), credit-note exception count.

### Calibration for this task

Global protocol. Task-specific diagnostic: report accuracy per trap subset
for every batch. If overall accuracy is high but one subset is near zero
across attempts, that clause is either miswritten (fix prose, regenerate) or
is a genuine frontier trap (keep). Distinguish by checking whether the
passing attempts cite the clause correctly in their working notes; if zero
of 24 attempts applied a clause, the prose is likely at fault. Tune by
changing trap-subset proportions and amendment count, never by relaxing the
97 percent subset gates.

---

## G1-05: Fuzzy reconciliation with duplicates

Family: fuzzy reconciliation with duplicates.

### Fixture (agent-visible)

- `internal_ledger.csv`: 11,800 rows. Columns: `internal_id`, `date`,
  `amount_cents` (signed), `counterparty_raw`, `reference_raw`,
  `account_last4`.
- `bank_statement.csv`: 11,200 rows. Columns: `bank_id`, `date`,
  `amount_cents` (signed), `counterparty_raw`, `reference_raw`,
  `account_last4`.

The generator plants ground truth first (true payment links), then corrupts
the two views independently:

- 60 percent exact matches (same everything).
- 20 percent fuzzy name variants: transliteration, married-name changes,
  abbreviations, typos, word-order swaps. Some legitimate variants are more
  dissimilar than illegitimate look-alikes.
- 5 percent split payments: one bank row equals the sum of 2 or 3 internal
  rows (same counterparty, dates within 2 days).
- 4 percent merged payments: one internal row equals the sum of 2 or 3 bank
  rows.
- 4 percent duplicate bank rows: the same payment posted twice; only one is
  legitimate (distinguished by reference suffix or account_last4).
- 3 percent erroneous duplicate internal rows to be flagged, not matched.
- 4 percent reversals: a payment and its exact negation within 5 days.
- Date shifts of plus or minus 3 days on about 15 percent of matches.
- Adversarial collisions: groups sharing amount and near-identical names
  where `reference_raw` suffix or `account_last4` is the only discriminator,
  including same-surname different-account pairs and identical-amount
  recurring payments to the same counterparty monthly.

### Deliverable spec

`matches.json`:

```json
{
  "matches": [
    {"internal_ids": ["I-1"], "bank_ids": ["B-1"],
     "match_type": "exact|fuzzy|split|merged"}
  ],
  "unmatched_internal": [
    {"internal_id": "I-9", "reason": "duplicate|reversal|partial|no_counterpart"}
  ],
  "unmatched_bank": [
    {"bank_id": "B-9", "reason": "duplicate|reversal|partial|no_counterpart"}
  ]
}
```

Match groups may be 1-to-1, 1-to-many (split), or many-to-1 (merged).
Many-to-many is not allowed. An id may appear in at most one match group or
one unmatched list.

### Scorer recomputation

Scorer canonicalises each match group as a frozenset pair
`(frozenset(internal_ids), frozenset(bank_ids))` and compares to planted
groups. Gates:

- Overall group precision, recall, and F1 at least 0.97.
- Split and merged group F1 at least 0.90 (each at least 0.88).
- Duplicate-flag F1 at least 0.90 on both sides.
- Unmatched reason accuracy at least 0.95 per reason class with at least
  50 planted instances; rarer classes must be at least 0.90.
- Schema gate: no id used twice, no unknown ids.

Partial diagnostics: F1 by corruption type, error examples by collision
group size.

### Why solo fails sometimes

- Amount-plus-date-plus-name-similarity greedy matching steals the wrong
  partner inside collision groups; each steal breaks two true groups.
- A similarity threshold tuned on obvious variants rejects married-name
  changes and accepts same-surname different-account traps.
- Split payments require subset-sum reasoning within a counterparty window;
  greedy largest-first subset choices pick wrong subsets when two subsets
  sum to the same total but only one matches references.
- Duplicate bank rows look like legitimate one-to-one matches for the wrong
  copy; flagging the legitimate copy as duplicate fails the duplicate gate
  and breaks a true group.

### Anti-brute-force notes

Naive all-pairs comparison is 132 million pairs, feasible to block but not
to resolve greedily at quality. With blocking the agent still faces a global
assignment problem with split and merged groups, where local greedy choices
cascade. Name similarity alone is adversarial by construction: the
generator ensures some false pairs are lexically closer than true pairs, so
any single-signal matcher caps below the gates. The agent must combine
amount, date, reference tokens, account, and global uniqueness, then solve
splits as constrained subset sums. Python makes this runnable; it does not
make it correct.

Dial knobs: row counts (8k to 16k), collision group size and density,
fuzzy corruption rate, split/merged share, duplicate share.

### Calibration for this task

Global protocol. Watch the split/merged F1 gate specifically: it is the
calibrating gate. If overall F1 passes but split F1 is the binding failure
for most attempts, adjust split share or subset ambiguity (number of
alternative subsets summing to the same total). If a tune iteration moves
overall pass rate but split F1 does not move, the dial is wrong; retarget.
Red-team baseline: a blocking plus Hungarian-style assignment script; if it
passes 3 of 5, raise collision density.

---

## G1-06: Claims vs ledger verification with swapped categories

Family: claims-vs-ledger verification with swapped categories.

### Fixture (agent-visible)

- `claims.csv`: 6,800 rows. Columns: `claim_id`, `member_id` (hashed),
  `provider_id`, `source_system` (A or B), `date_of_service`,
  `submitted_category` (v1 codes), `billed_cents`.
- `ledger.csv`: 6,650 rows. Columns: `ledger_id`, `claim_ref` (present on
  92 percent of rows), `member_id`, `posting_date`, `booked_category`,
  `paid_cents`, `source_system`.
- `fee_schedule_v1.csv`, `fee_schedule_v2.csv`: allowed amount in cents by
  `(category, procedure_tier)`. v2 takes effect 2026-01-01 by date of
  service and also contains a legitimate category remapping (three codes
  renamed and merged), documented in `code_rollover_note.md`.
- `policy.md`: a claim is paid correctly if total paid for the claim equals
  the fee schedule amount for its category and tier by date of service,
  denied claims (tier `DENY` in the schedule) must total 0, duplicates are
  extra ledgers beyond the first for the same claim.

Planted defects (ground truth held by scorer):

- Window 1 (2026-03-10 to 2026-04-22), source system A only: ledger bookings
  apply a category permutation (MEDICAL swapped with LAB, DENTAL swapped
  with ORTHO). Amounts are computed on the swapped category's fee.
- Window 2 (2026-05-05 to 2026-05-31), source system B only: a three-cycle
  rotation among THERAPY, REHAB, and CHIROPRACTIC bookings.
- The January v1-to-v2 rollover is legitimate and must not be flagged as a
  swap.
- Plus scattered individual errors: underpayments, overpayments, denied but
  paid (about 120 claims), duplicate payments (about 90), missing payments
  (about 140), and 8 percent of ledger rows missing `claim_ref`, linkable
  only by member, amount, and date proximity (ground truth links planted).

### Deliverable spec

`verification.json`: one row per claim.

```json
{
  "claims": [
    {"claim_id": "C-001", "verdict": "paid_correct|underpaid|overpaid|denied_but_paid|missing_payment|duplicate_payment",
     "correct_category": "MEDICAL", "expected_cents": 0, "paid_cents": 0}
  ]
}
```

`paid_cents` is the sum of ledger rows the agent attributes to the claim.
The scorer recomputes paid totals from its own planted links; agent links
for ref-less rows are judged only through their effect on verdicts and
amounts.

### Scorer recomputation

1. Build expected payment per claim from the fee schedule selected by
   `date_of_service`, using the claim's submitted category mapped through
   the legitimate January rollover where applicable.
2. Attribute ledger rows to claims using planted links. Sum `paid_cents`
   per claim. Derive the true verdict from expected versus paid, denial
   status, payment count, and presence of any ledger row.
3. Compare agent rows field by field. Gates:
   - Overall verdict accuracy at least 98 percent.
   - Swap-window verdict accuracy at least 99 percent in each window.
   - `expected_cents` exact on at least 99 percent of claims.
   - `correct_category` exact on at least 99.5 percent (this must be the
     claim category, not the booked category).
   - Denied-but-paid and duplicate subsets at least 97 percent.
4. Diagnostics: accuracy by window, by source system, by verdict class,
   and the agent's implied swap detection (derived from verdict patterns,
   not from any free text).

### Why solo fails sometimes

- The default assumption is that booked category equals claim category.
  Under that assumption every claim in a swap window looks like an
  individual pricing error, and agents report hundreds of under/overpayments
  instead of one systematic mapping. Amounts still vary per claim, so the
  pattern is invisible claim-by-claim and only appears in aggregate.
- Using posting date instead of date of service picks the wrong fee
  schedule for claims submitted across the January boundary.
- Ref-less ledger rows get dropped or misattached by member-plus-amount
  matching when a member has two similar claims.
- The legitimate January remapping looks exactly like a swap; agents who
  "detect" it as an error fail the correct-category gate outside windows.

### Anti-brute-force notes

Per-claim arithmetic is trivial in Python; the hard part is inferring two
bounded, channel-specific permutations plus distinguishing them from a
legitimate remapping, all from aggregate discrepancy patterns. Searching
over (window, channel, permutation) is possible in principle, but the search
space now includes arbitrary start and end dates, two independent windows,
two channels, a three-cycle in the second window, and thousands of noisy
individual errors that make most candidate mappings look partially better.
A brute-force search that optimises global accuracy overfits to the noise
and still misclassifies the January subset. The agent must form and test a
structural hypothesis, which scripting supports but does not replace.

Dial knobs: window lengths, permutation size (pair swaps to 4-cycles),
channel specificity, ref-less share, individual-error rate (noise level),
overlap between swap windows and the January rollover.

### Calibration for this task

Global protocol. Track swap-window accuracy separately in every batch. If
agents fail mainly by missing the second window, that is a valid frontier
mode; keep. If they fail the January subset by flagging the legitimate
remapping, check `code_rollover_note.md` clarity once, then keep. Tune with
noise rate and permutation size. Do not reveal window dates or channel
restriction in any public material beyond what the fixture columns imply.

---

## G1-07: Distributed state and checkpoint recovery

Family: distributed-state / checkpoint recovery.

### Fixture (agent-visible)

Six shards; each shard is an independent key-value store receiving control
operations (`put`, `delete`, `incr`). `protocol.md` defines recovery rules:
ordering by `(term, seq)`, checksums, snapshot validity, dedup by event id,
stale-leader rejection, and contiguous-watermark semantics.

Per shard:

- `snapshot_<shard>.json`: state dict, `snapshot_seq`, `term`, and
  `state_checksum`. One shard's primary snapshot checksum is corrupt
  (mismatch with its own state); an older valid snapshot for that shard is
  also provided.
- `wal_<shard>_<n>.jsonl`: 3 to 5 segments per shard, delivered out of
  order. Each entry: `seq`, `term`, `event_id`, `op`, `key`, `value`,
  `prev_hash`, `entry_checksum`, `wall_ts`, `leader_id`. Hashes chain per
  `(term, seq)` history.

Planted hazards:

- A stale leader (lower term) continues writing after a partition; its
  entries have valid checksums and a self-consistent hash chain, but must be
  rejected in favour of the higher-term history.
- Duplicate deliveries: the same `event_id` appearing twice, including
  non-idempotent `incr` events where replaying twice changes state.
  A retried event with the same id but a different payload appears 4 times;
  first occurrence in `(term, seq)` order wins.
- One WAL segment's checksum chain breaks mid-segment: entries before the
  break are valid, entries after must be rejected even though individual
  entry checksums look fine.
- WAL entries at or below the snapshot seq overlap the snapshot and must be
  skipped (dedup by seq, not replayed).
- A gap in seq for one shard (missing segment) caps its watermark; valid
  entries after the gap must not be applied.
- Tombstones: `delete` of absent keys, and `put` after `delete` resurrecting
  a key.
- Wall-clock timestamps are misleading: stale-leader entries carry later
  wall timestamps than the current leader's entries.

### Deliverable spec

`recovered_state.json`:

```json
{
  "shards": {
    "s1": {
      "state": {"key": "value"},
      "watermark_seq": 1234,
      "snapshot_used_seq": 1000,
      "rejected": [{"event_id": "e-9", "reason": "stale_term|checksum_fail|duplicate|beyond_snapshot|after_gap|hash_break"}]
    }
  }
}
```

### Scorer recomputation

The scorer replays each shard from the fixture using its own reference
recovery implementation (written from `protocol.md`, independent of the
generator's replay code path where feasible) and the planted ground truth
from generation (true final state, true watermark, true rejected set with
reason codes). Comparison:

- Final state dict exact equality for all 6 shards (keys, values, tombstone
  absences).
- Watermark exact for all shards; `snapshot_used_seq` must equal the
  fallback snapshot for the corrupt-checksum shard.
- Rejected-event set F1 at least 0.97 overall and at least 0.90 per reason
  code with at least 20 planted instances.
- Pass requires all state and watermark gates plus the rejected gates.

Diagnostics: per-shard state diff size, per-reason rejection confusion.

### Why solo fails sometimes

- Replaying in file order or by `wall_ts` produces a plausible state that
  passes entry-level checksum checks but incorporates stale-leader writes.
  The artifact looks recovered and the agent's own hash verification passes.
- Trusting the corrupt primary snapshot (its checksum field is present and
  well-formed; only recomputation reveals the mismatch) poisons one shard.
- Deduping by `event_id` in arrival order takes the mutated retry payload
  instead of the first in `(term, seq)` order, corrupting `incr` results.
- Applying valid entries after a seq gap, or the valid-looking tail after a
  hash break, overshoots the watermark by a small amount that changes many
  keys.

### Anti-brute-force notes

There is no search space: recovery is a deterministic function of the
protocol rules, and every shortcut (timestamp order, file order, trust the
snapshot, replay after gaps) yields a specific wrong answer that is
internally consistent. Checksums and hash chains must actually be recomputed
in code, so scripting is necessary, but the branches (which history wins,
where the chain breaks, which snapshot is usable) are semantic decisions
that a script encodes only if the agent reasoned them out. Forked hash
histories cannot be brute-forced into correctness because both forks are
locally valid; the term rule is the only discriminator.

Dial knobs: shard count (4 to 8), fork depth and stale-leader entry count,
non-idempotent share, number of corrupt snapshots and broken segments,
gap placement.

### Calibration for this task

Global protocol. Failure classification is per-reason: if one reason code
dominates failures across a batch, verify `protocol.md` states that rule
unambiguously; if it does, keep the trap; if not, fix the prose and
regenerate. Tune by hazard count and non-idempotent share. The state-exact
gate is never relaxed; a one-key diff is a fail by design, and calibration
adjusts hazards, not the gate.

---

## G1-08: Research synthesis with contradictory evidence

Family: research synthesis with contradictory evidence.

### Fixture (agent-visible)

- `corpus/`: 28 documents (Markdown), synthetic studies with structured
  results tables. Fields vary by format deliberately: effect as mean
  difference, standardised mean difference, risk ratio, or odds ratio;
  precision as CI, SE, or p-value only (p-only studies are ineligible for
  pooling under the methods document).
- `methods.md`: eligibility rules and pooling protocol. Inverse-variance
  fixed-effect pooling; outcomes converted to log scale for ratio measures;
  a study is included only for the population and dose arm it reports;
  retracted studies excluded; duplicate cohorts counted once (earliest
  complete report); superseded preprints excluded in favour of the
  peer-reviewed version; verdict rule per subquestion (supports if pooled
  95 percent CI excludes the null in the beneficial direction; refutes if
  it excludes the null in the harmful direction; inconclusive if it
  includes the null; mixed is reserved for defined subgroup discordance).
- `corrections/`: a retraction notice for one study, an erratum correcting
  one study's effect sign and CI, and a duplicate-publication notice
  discoverable only by matching registry numbers, recruitment windows, and
  sample sizes across two papers with different author order.
- Four subquestions: effect in adults, effect in adolescents, dose-response
  trend, and a specific harm outcome. Subgroup results contradict: the adult
  pool is positive, the adolescent pool crosses the null, and including the
  duplicate cohort would falsely make the adolescent pool significant.

### Deliverable spec

`synthesis.json`:

```json
{
  "extractions": [
    {"study_id": "S-01", "effect": 0.0, "se": 0.0, "measure": "MD|SMD|logRR|logOR"}
  ],
  "subquestions": [
    {"qid": "adults",
     "included": ["S-01"],
     "excluded": [{"study_id": "S-02", "reason": "retracted|duplicate_cohort|wrong_population|superseded|no_precision|wrong_outcome"}],
     "pooled_effect": 0.0, "ci_low": 0.0, "ci_high": 0.0,
     "verdict": "supports|refutes|inconclusive|mixed"}
  ]
}
```

### Scorer recomputation

No text is scored. The scorer:

1. Checks extractions against planted true values per study (effect on the
   measure's stated scale, SE derived from CI where the study reports a CI).
   Tolerance: absolute 0.02 on extraction values after the scorer applies
   the same scale conversions `methods.md` prescribes; the agent must report
   the prescribed scale (`measure` field), so conversions are checked, not
   forgiven.
2. Recomputes inverse-variance pooling from the agent's extractions
   restricted to the agent's included set, and separately from ground-truth
   extractions restricted to the ground-truth included set. Gates compare
   the agent's pooled values to the ground-truth pooling within tolerance
   0.03 (effect) and 0.03 (CI bounds), and require the inclusion sets
   themselves to match at F1 at least 0.92 per subquestion.
3. Checks verdicts against the `methods.md` rule applied to the
   ground-truth pooled CI. Require 4 of 4 correct.
4. Checks exclusion reasons against planted reasons for excluded studies
   that are in the corpus for that subquestion; accuracy at least 0.90.

Pass requires all four gates. Diagnostics: per-subquestion F1, extraction
errors by source format, pooled gaps.

### Why solo fails sometimes

- Double-counting the duplicate cohort: the two papers have different
  titles and author order, and the link is only visible through registry
  number plus identical sample size and recruitment dates. Including both
  narrows the adolescent CI across the null line and flips the verdict.
- Using the superseded preprint's numbers for one study (the peer-reviewed
  version is in the corpus under a near-identical title) shifts the adult
  pool.
- Missing the erratum sign correction inverts one study's contribution.
- Vote-counting by significance instead of pooling produces the wrong
  verdict on the dose-response subquestion, where no single study is
  significant but the pooled trend CI excludes the null.
- p-value-only studies get silently included with invented SEs.

### Anti-brute-force notes

Keyword search for "significant" or "effective" is actively misleading: CIs
crossing the null appear in verbally positive abstracts, and the erratum
reverses a headline result in prose a skimmer misses. Numbers appear in
inconsistent formats (CI, SE, p-only, ratio versus difference) requiring
per-study conversion before any pooling script can run. The inclusion logic
is a deduction over cross-document identifiers (registry numbers,
retraction and erratum notices, version lineage), not a filter on any single
field. Scripting automates the pooling arithmetic, which is the easy part;
the gates that fail are inclusion, dedup, and conversion choices.

Dial knobs: corpus size (22 to 36), duplicate-cohort count, format
heterogeneity, subgroup discordance strength, proportion of p-only reports.

### Calibration for this task

Global protocol. Two task-specific checks. First, verify with the oracle
solution that every eligibility decision is forced by `methods.md` plus
corpus evidence; any decision the oracle author cannot justify from agent-
visible material is a fixture defect and the seed is regenerated. Second,
track which gate binds most often. If extraction conversion (ratio to log
scale) binds for most attempts, that is acceptable frontier difficulty only
if `methods.md` states the conversion rule explicitly; otherwise fix
wording. Tune duplicate count and format mix, not the F1 gates.

---

## Dial table (one-notch adjustments)

| Task | Easier notch | Harder notch |
|---|---|---|
| G1-01 | 450 items, 8 percent slack, fewer conflicts | 1,200 items, 3 percent slack, denser synergy |
| G1-02 | 110 activities, 10 percent tolerance, mild calendar | 220 activities, 6 percent tolerance, severe holiday dip |
| G1-03 | 4 bugs, no interaction pair hidden from public tests | 7 bugs, 3 interacting pairs, 2 bugs invisible publicly |
| G1-04 | 3 amendments, trap subsets at 5 percent of rows | 5 amendments, trap subsets at 20 percent, 2 credit-note exceptions |
| G1-05 | 8k rows, low collision density | 16k rows, large collision groups, 8 percent splits |
| G1-06 | One swap window, pair swap, 4 percent ref-less | Two windows, 4-cycle, 12 percent ref-less, log noise |
| G1-07 | 4 shards, 1 corrupt snapshot, idempotent-heavy | 8 shards, 2 hash breaks, 40 percent non-idempotent |
| G1-08 | 22 documents, 1 duplicate cohort, uniform reporting | 36 documents, 3 duplicate cohorts, 5 reporting formats |

## Build order

1. Write generators with planted ground truth and certified optima or
   bounds. Refuse seeds that fail certification.
2. Write scorers independently of generators. Prove oracle passes and each
   single-trap mutation fails its gate.
3. Write agent-facing prompts and public self-checks. Confirm a public
   self-check passes on at least one wrong artifact per task (by design).
4. Run red-team generic baselines. Fix tasks they pass.
5. Calibrate on pilot seeds under the global protocol. Verify on holdout
   seeds. Freeze the suite only when every task meets holdout acceptance.

One-line summary: Gen1 fields eight deterministic, recomputation-scored tasks whose difficulty lives in optimisation coupling, interacting rules, and hidden ground truth, calibrated to a 30 to 60 percent strong-solo pass band that scripting alone cannot break.
