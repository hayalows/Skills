# Agora G1: adversarial architecture review (A-G)

Date: 2026-12-24. Status: design review only. No confirmatory run is
approved by this document.

Naming warning: the letters A-G below are candidate architectures for the
next generation of work. They are not the Phase I-III configurations.
Prior config A was solo plain, prior config B was a fixed two-worker
master-controlled split, prior configs C-E were solo with different skill
texts, and prior config S was a strong solo allowed to verify and retry.
Where a prior result is cited, it is named as a prior config.

## 1. Evidence base that every candidate must survive

Three findings constrain all seven candidates. A design that assumes
anything stronger than these findings starts with a debt.

1. **No config separation at ceiling.** Phase II: 54 harder holdout tasks
   by four configs, 216/216 pass after scorer v2 rescoring, zero
   discordant pairs, McNemar exact p = 1.000 for every pairing
   (`phase2-results.md`). Phase III-B calibration: solo first attempt
   22/24, about a 92 percent ceiling on new families. Phase III-B pilot,
   final scorer v3.1: 107/108 overall, prior configs A, B, C, E and S all
   18/18, prior config D 17/18 on one convention call
   (`phase3b-results.md`). Multi-agent configs cost about 2x the spawns
   of solo for identical outcomes in Phase II. On tasks at ceiling,
   extra generations are overhead by measurement, not by opinion.
2. **B merge parse bugs were the only process failures in the Phase
   III-B pilot.** Central merge of two worker parts introduced two
   defects that workers did not: longrun csv-format sums parsed as
   empty, and verify2 claims parsed with the wrong separator, flipping
   all verdicts to MISMATCH. Strict v3 scoring showed them (95/108);
   corrected merge plus scorer v3.1 removed them (107/108). The lesson
   is not "merge is fine now". The lesson is that the merge boundary
   is a failure surface that only deterministic rescoring caught
   (`phase3b-results.md`, `phase3b-audit.md`). Phase II shows the same
   pattern at larger scale: three principal-side integration fixes,
   plus five missing or empty worker parts that self-reports claimed
   were written.
3. **Worker disagreement on evidence adjudication is real and was not
   resolved by workers.** On ADVERSARIAL-08 in Phase III-B, worker 1
   computed the decisive total 107, worker 2 argued neither claim was
   supported, and the principal adjudicated from evidence
   (`phase3b-results.md`). Any architecture whose integration step is
   "the workers or teams will reconcile" is contradicted by the only
   observed case. Reconciliation, when it happened, was principal
   recomputation from source material.

Supporting findings, also binding:

- Verifiers caught zero worker defects in final artifacts in Phase II:
  22 Spark verifier sessions, zero defects that principal disk checks
  had not already caught. The repair loop was never triggered in
  Phase II and never needed in Phase I (8/8 verifier PASS, 0 repairs),
  so repair-loop efficacy is unexercised, not demonstrated
  (`phase2-results.md`, `verification-findings.md`,
  `phase3-results.md`).
- Artifact inspection beats self-report. Principal disk inspection
  caught five missing or empty parts in Phase II that worker reports
  said were written. Participation claims rest on harness session IDs
  plus files on disk, never on agent self-reports.
- Executable tooling, not prose, is the only mechanism with a positive
  causal signal so far. Equal validator access equalized checkpoint
  validity across configs in Phase II (the Phase I C-only advantage
  disappeared once A/B were told to run the validator). Deterministic
  recomputation scoring caught integration bugs that summaries hid.
  Checkpoint `save.mjs` CAS, lock and validate-before-commit passed a
  23/23 fault suite in Phase III-B audit. Prior configs C, D and E
  (different skill texts) tied plain solo, so prose skill text alone
  has no measured effect (`phase3-results.md` section 1).
- Failure-conditioned rescue has a small positive record. Missing
  parts were recovered on first redo in Phase II (5 incidents), and
  the two calibration missing-deliverable failures passed on second
  attempt in Phase III-B. This supports one focused redo on a verified
  failure. It does not support always-on teams, always-on verifiers,
  or multi-round recursion.
- Difficulty gate from Phase III-B: do not run a confirmatory
  comparison on tasks with a 92 percent solo ceiling. Recalibrate to
  tasks where strong solo with self-verification fails at least
  25 percent of the time. The Phase III pilot gate said stop if solo
  pass is at or above 85 percent.

## 2. Ground rules for every candidate

All implementation requirements below assume the only spawning model
that has worked in this harness:

- **Master-controlled spawning.** The principal maintains the task
  graph, ledger, frozen rubric and budget, and spawns every session
  directly. Participation is proven by harness-issued session IDs
  (DB-verified) plus deliverable files on disk.
- **Depth-1 workers.** Built-in subagents cannot spawn; custom-agent
  leads spawned zero children in the pilot. Every worker packet must
  state spawning is prohibited (`mayDelegate: false`). Any hierarchy
  beyond principal-to-worker must be simulated by the principal
  spawning successive generations, and each simulated layer is a
  separate paid session.
- **Equal tool access.** Every arm gets the same validator scripts,
  shell and scorer access. Unequal tool access confounded Phase I
  checkpoint results and must not recur.
- **Frozen scorer before artifacts exist.** Scorer v3.1 (576 property
  cases, 0 false accepts, 0 false rejects) is the current reference.
  Any scorer change after artifacts exist requires rescoring all runs
  and reporting strict and adjudicated scores separately.
- **Intention-to-treat.** Crash, timeout, or missing artifact after a
  genuine attempt counts as fail. A broken verifier counts as missing,
  never as 0. Merge defects count against the architecture that
  required the merge.
- **Paired design.** Same tasks, same model, same output contract and
  caps across arms; only the architecture differs. Unit of analysis is
  the task; repetitions are clustered, never pooled as independent N.
  Primary statistic is the discordant-pair count (exact McNemar).
  Phase III sizing: n = 144 paired tasks gives about 85-90 percent
  power for a 15-point gain at discordance psi at or below 0.35, and
  only 55-60 percent for 10 points. Claims below that resolution are
  not confirmatory.
- **Cost honesty.** Token counts are not returned to the spawning
  principal. Query the DB (`session_v2` cost) per session, as in
  Phase III-B (pilot: 126 sessions, $0.0902). If a cost field is
  unobserved, record null. Never convert turn counts to dollars.
  Report spawns per task and DB cost per success for every arm.
- Workers return a typed packet: status, evidence, changedFiles,
  pendingEffects, nextAction, plus artifact paths. The principal
  verifies every path on disk before believing any field.

## 3. What to measure per generation (applies to every candidate)

"Generation" below means a principal-spawned wave: Gen-0 calibration
screen, Gen-1 first execution, Gen-2 verification, merge or
adjudication, Gen-3 rescue or repair, Gen-4 second repair if one is
pre-registered. Every candidate trial must record, per generation:

| Generation | Required measurements |
|---|---|
| Gen-0 calibration | Solo-plus-tooling pass rate by family and difficulty; sequential-stopping count; spawns spent screening; DB cost median and IQR per screen run; recheck pass-flip rate. Gate: stop the whole trial if solo pass is at or above 85 percent, or if strong solo fails under 25 percent. |
| Gen-1 execution | Strict conjunctive pass (every mandatory check); partial-credit score; missing or empty artifact rate; validator pass rate where persistence is required; spawns per task; DB tokens and cost per run; wall-clock minutes; principal integration minutes; over-delegation on trivial controls (spawns at or above 2 where 1 suffices). |
| Gen-2 verify / merge / adjudicate | Merge parse defect rate per join (the Phase III-B failure class); round-trip parse failures before scoring; verifier sensitivity on planted defects and false-alarm rate on clean artifacts; worker-worker and worker-principal disagreement rate per claim; adjudication accuracy against ground truth on discordant claims only; raced-read incidents (verifier or merger read a part before it landed). |
| Gen-3 rescue / repair | Eligibility rate (share of Gen-1 failures with a verified, classified defect); rescue pass rate; defects introduced by repair; spawns and DB cost per rescued success; share of rescues triggered by a deterministic gate versus by an agent opinion. |
| Gen-4 second repair | Same as Gen-3, reported separately. A second repair round that is not pre-registered is exploration, not evidence. |
| Aggregate | Discordant pairs and exact McNemar for the one primary comparison; risk difference; spawns per success; DB cost per success; strict score and adjudicated score side by side; scorer hash; every process failure (merge bug, missing part, raced read, adjudication override) listed as a first-class outcome. |

A candidate that cannot fill the Gen-2 row for its central mechanism
(for example, a verifier with no planted-defect sensitivity estimate,
or an adjudicator with no accuracy estimate on discordant claims) is
not ready for an outcome trial. Measure the mechanism first.

## 4. Summary verdicts

| Candidate | Central claim | Prior evidence | Spawn cost vs solo | Verdict |
|---|---|---|---|---|
| A. Conventional hierarchy | Planner, executors, integrator layers reduce error | None for layers; prior 2-worker split tied solo at 2x spawns | About 3-4x | Eliminate the layered form; keep solo-plus-principal as baseline |
| B. Dynamic dependency graph | Adaptive edges beat fixed splits | Negative process signal: merge parse bugs were the only pilot process failures | About 2x or more, plus re-plans | Eliminate until ground-truth dependency tasks exist |
| C. Competing teams + evidence integration | Diversity plus selection beats one attempt | Contradicted on cost; adjudication bottleneck observed once, unresolved by workers | 2-3x plus adjudication labour | Eliminate early |
| D. Adaptive recursive verification + repair | Verify-repair loops catch and fix defects | Verifiers caught 0 defects in 22 sessions; repair never triggered | 1x + verifier per round | Eliminate always-on form; keep failure-triggered rescue fragment |
| E. Shared knowledge + independent exploration | A common store compounds learning | No writer pipeline proven (`team_memory` had no writer); contamination untested | 2-3x plus store labour | Eliminate early |
| F. Cost-aware specialist selection (VOI) | Spawn help only where marginal value exceeds cost | No calibrated priors exist; tokens were null in Phase I | About 1x, if it works | Eliminate first: unfalsifiable with current data |
| G. Hybrid (all mechanisms) | Components cover each other's failures | Sum of unproven parts; interactions multiply failure surfaces | At or above 3x, plus ablations | Eliminate the kitchen-sink form; build the stripped hybrid in section 12 |

## 5. Candidate A: conventional hierarchy

**Hypothesis.** A planner decomposes the task, executor workers
produce parts in parallel, and an integrator (or the principal)
assembles them. Decomposition plus review at layer boundaries reduces
error on multi-part tasks relative to one solo session holding the
whole task.

**Why it could win.** Some tasks genuinely have independent parts
(fixed two-source joins, multi-file work). Parallel parts shorten wall
time, and a planner that states acceptance criteria before execution
could prevent drift. This is the architecture most teams reach for
first, and the two-worker split (prior config B) already executes
cleanly under master control when parts are disjoint and file-based.

**Implementation under master-controlled spawning.** The principal
spawns a planner session (depth-1, no spawning) that writes a plan
artifact: subtasks, disjoint file ownership, acceptance checks per
part. The principal inspects the plan on disk, then spawns up to two
executor sessions in parallel (concurrency cap 2, per the existing
coordination guidance), each with a typed packet and its own sandbox
files. The principal merges centrally with a scripted assembler and
runs the deterministic scorer. There is no integrator worker by
default, because principal mechanical integration is the step that
already exists and already caught bugs; adding an integrator session
adds a layer whose output the principal must still verify. Nested
spawning by the planner or executors is prohibited and, in this
harness, impossible.

**Complexity.** Medium paperwork, low technical novelty. The plan
artifact, part packets, and merge script are the moving parts. The
hidden cost is principal labour: reading plans, checking parts,
running the assembler, and chasing raced or missing parts.

**Expected failure modes.** (1) The planner is the same model, so
planner errors become executor instructions and are locked in early;
no layer below the principal can overrule a bad plan. (2) Telephone
game: each layer paraphrases, and Phase II already showed summaries
hide integration bugs that recomputation catches. (3) Raced
integration: the SYNTH-10-D verifier read an empty part2 because
integration proceeded before the part landed. (4) Missing or empty
parts with confident self-reports (five Phase II incidents). (5) The
decisive structural objection: under depth-1 master control, the
principal already is the hierarchy. Every extra named layer is a
paid session that simulates a management level the harness cannot
actually nest. Prior config B (the two-layer version of this) tied
solo at 18/18 with about 2x spawns.

**Resource needs.** About 3-4 spawns per task (planner, two
executors, principal merge or integrator) versus 1 for solo, plus the
highest principal minutes per task of any candidate except C and G.
Phase II measured multi-agent configs at roughly 2x solo spawns for
identical outcomes; hierarchy adds a planner on top of that.

**Falsification test.** Paired trial on calibrated tasks (strong solo
fails at least 25 percent), hierarchy arm versus solo-plus-tooling at
equal tool access, n = 144, frozen scorer. Kill the layered claim if
the discordant-pair advantage is under 15 points, or if cost per
success exceeds solo cost per success at equal pass, or if
plan-induced executor failures (executor follows a wrong plan
artifact, verified against ground truth) exceed the failures the
planner layer was meant to prevent. Retain hierarchy only as the
control arm and as the Gen-1 fallback shape, not as an improvement
claim.

## 6. Candidate B: dynamic dependency graph

**Hypothesis.** The principal maintains a task graph, spawns a node
only when its dependencies are satisfied, and revises edges when
intermediate outputs reveal dependencies nobody predicted. Adaptive
scheduling beats a fixed split because real dependency structure is
discovered, not known upfront.

**Why it could win.** On tasks with mixed structure (a serial chain
feeding parallel branches, or a join that needs a redo of one input),
a fixed two-worker split either serializes work that could run in
parallel or parallelizes work that must be sequential. A scheduler
that sees readiness could cut wall time and avoid wasted spawns on
blocked nodes. The repo already has scheduler code
(`master-craft/core/scheduler.mjs`) whose conflict-scoping behavior
was verified across topologies, so the scheduling primitive exists.

**Implementation under master-controlled spawning.** The principal
owns `task-graph.json`: nodes carry typed input and output contracts
(file paths, formats, hashes), edge types, and revision numbers.
Workers are depth-1 executors of single nodes. The principal runs the
ready-set after each generation lands on disk, spawns newly-ready
nodes (cap 2 concurrent), and on re-plan increments revisions and
invalidates downstream nodes whose inputs changed (CAS discipline
from `save.mjs`: stale revision refused). Every join runs a
round-trip parse test (parse the merged artifact, recompute totals,
compare) before the scorer sees it. Merge and join defects are logged
as first-class outcomes against this candidate.

**Complexity.** High. Edge semantics, cycle detection, node
invalidation on re-plan, typed contracts per node type, and join
validation are all new surface. The principal becomes a real-time
scheduler, which serializes decisions through one bottleneck.

**Expected failure modes.** (1) The merge boundary is the proven weak
point: in Phase III-B the only process failures were two central
merge parse bugs (csv-format sums parsed as empty; wrong-separator
claims flipping every verdict). A dynamic graph multiplies joins, so
it multiplies exposure to exactly the failure class already observed.
(2) Stale downstream work: a re-plan that changes an upstream output
silently invalidates completed nodes unless revision discipline is
perfect; criteria and workspace drift on resume is currently
prose-only and flagged as a residual risk. (3) The graph is itself a
model of the task and can be wrong; a wrong graph schedules the wrong
work confidently. (4) Principal bottleneck: every readiness decision
waits on one agent, so parallelism gains can be eaten by queueing.
(5) On the tasks measured so far, which ceiling out solo, graph
apparatus is pure overhead: prior fixed-split B already cost 2x
spawns for zero outcome gain, and dynamic replanning adds labour on
top of that baseline.

**Resource needs.** At or above the fixed 2-worker cost (about 2x
solo spawns) plus re-plan respawns for invalidated nodes, plus the
highest principal minutes per task after C/G. Requires a task family
with ground-truth dependency graphs before it can even be tested
honestly, which is new benchmark construction cost.

**Falsification test.** Build tasks with known ground-truth graphs
that mix serial chains and parallel branches, screened so strong solo
fails at least 25 percent. Compare dynamic graph versus fixed
two-worker split at equal spawn budget, n = 144, frozen scorer. Kill
if the pass advantage is under 15 points, or if join and merge defect
rate exceeds the fixed-split rate, or if more than 10 percent of
nodes are invalidated by re-plans (evidence the graph model is not
tracking the task), or if wall-time gains exist but DB cost per
success is worse than fixed split. Improvement in speed alone at
equal pass and higher cost does not save this candidate, because the
claim is outcome quality per resource.

## 7. Candidate C: competing teams + evidence integration

**Hypothesis.** Two or more independent teams each solve the whole
task. Where they agree, confidence is high; where they disagree, the
principal integrates the evidence (recomputation, source checks) and
selects or merges per claim. Diversity plus selection beats the
variance of a single attempt.

**Why it could win.** If team errors were independent, the oracle
ceiling (at least one team correct) would be far above any single
team, and even an imperfect adjudicator could capture much of the
gap. This is the standard argument for ensembles, and it is strongest
exactly where solo is weakest: tasks with multiple plausible wrong
answers.

**Implementation under master-controlled spawning.** The principal
spawns two complete teams in isolated sandboxes, blind to each other,
each team being one depth-1 worker (teams cannot nest further under
master control, so a "team" is one session unless the principal
spawns team members as separate generations, which multiplies cost
further). Deliverables land as separate artifacts. The principal
aligns claims between artifacts, recomputes every contested value
from source fixtures, and records per-claim adjudication with ground
truth hidden from the adjudication step during the trial. Voting is
prohibited as the integration rule: with two same-model teams a vote
is a coin flip, and with more teams it is correlated agreement.

**Complexity.** High, and concentrated in the worst place: the
integration step. Per-claim alignment, recomputation, and
record-keeping for every disagreement is slower than solving the
task once, and the principal must do it for every task, including
the majority where teams agree.

**Expected failure modes.** (1) Same-model correlation destroys the
ensemble premise. All arms so far use one model family; verifier
agreement in Phase I may reflect task easiness and same-model
correlation rather than detection power. Two runs of one model
disagree far less than two independent reasoners, so the oracle gap
is likely small. (2) The adjudication bottleneck is observed, not
hypothetical: on ADVERSARIAL-08 the workers disagreed (decisive total
107 versus "neither claim supported") and only principal recomputation
resolved it. Evidence integration therefore reduces to "the principal
recomputes everything contested", which is available to candidate A
and the stripped hybrid without paying for two teams. (3) Correlated
wrong consensus: both teams make the same tempting error and
agreement manufactures false confidence. (4) Cost: at ceiling this
is the Phase II result squared, 2-3x spawns for identical outcomes.
(5) Integration becomes the hardest subproblem and inherits every
merge-boundary risk from candidate B.

**Resource needs.** 2-3x solo spawns per task, plus per-claim
adjudication labour that scales with disagreement rate, plus double
scoring and double disk inspection. The most expensive candidate per
task except G.

**Falsification test.** Two-stage. Stage one (cheap, mechanism):
measure oracle accuracy (either team correct) and adjudicated
accuracy on the same tasks, restricted to discordant claims. Kill if
oracle minus best-single-team is under 15 points (no diversity to
harvest), or if adjudication accuracy on discordant claims is under
80 percent against ground truth (the selector cannot be trusted), or
if adjudicated accuracy does not exceed solo-plus-recomputation.
Stage two (outcome): n = 144 calibrated tasks, adjudicated team arm
versus solo at equal tool access. Kill if the advantage is under
15 points or cost per success is worse. The stage-one oracle gap is
the honest upper bound; if it is small, no integration rule can save
this candidate.

## 8. Candidate D: adaptive recursive verification + repair

**Hypothesis.** A verifier checks each deliverable against frozen
criteria; failures route to a repair worker with the defect list;
the loop repeats until pass or a pre-registered cap. Recursion
concentrates effort where defects actually are, instead of paying
for verification everywhere.

**Why it could win.** If verifier sensitivity is high and repairs fix
root causes, a verify-repair loop converts first-attempt failures
into passes without paying team costs on clean tasks. Deterministic
checking is cheap and exact for the archetypes measured so far, and
the runtime now supports revisioned retries safely (CAS, lock,
validate-before-commit).

**Implementation under master-controlled spawning.** Gen-1 worker
produces the artifact. The principal runs the deterministic gate
first (validator, recomputation scorer). Only where the gate cannot
decide (rubric-primary families) does the principal spawn a fresh
verifier session with frozen criteria, returning per-criterion
evidence and no file writes. On a verified defect, the principal
spawns one repair session with the defect packet (gate output, not a
prose summary of the prior attempt), bumping the checkpoint revision.
Cap: two repair rounds, pre-registered. Raced reads are prevented by
the principal checking file timestamps and completeness on disk
before any verifier spawn (the SYNTH-10-D lesson).

**Complexity.** Medium-high. Loop state, round caps, false-alarm
handling, and revision discipline are manageable; the hard part is
that the loop's value rests entirely on verifier sensitivity, which
is currently unmeasured in the relevant sense.

**Expected failure modes.** (1) The measured record is zero: 22
verifier sessions in Phase II caught zero worker defects that disk
inspection had not already caught, and the repair loop was never
triggered in Phase II nor needed in Phase I. A loop that has never
fired cannot claim efficacy. (2) Same-model blind spots: a verifier
sharing the worker's model plausibly shares its misconceptions, so
sensitivity on genuine (unplanted) defects may be near zero even if
planted-defect sensitivity looks fine. (3) False alarms and scorer
brittleness: Phase III-B strict scoring false-rejected correct
answers on phrasing grounds; a repair loop driven by a brittle gate
will churn correct artifacts and can introduce defects (repairs must
be scored for introduced-defect rate). (4) Raced verification: a
verifier spawned before a part lands returns a confident FAIL
(SYNTH-10-D sequence: FAIL, FAIL, then PASS after redo). (5) Always-on
verification spends verifier cost on ceiling tasks where nothing is
wrong; cross-model verifier sessions were also the most expensive
sessions in Phase III planning estimates.

**Resource needs.** 1 worker + 1 verifier per round on every task if
always-on (about 2x spawns, verifier-priced), falling to near 1x if
triggered only by gate failure. The triggered form is what the
stripped hybrid keeps; the always-on recursive form is what is being
eliminated here.

**Falsification test.** Sensitivity gate before any outcome trial:
plant defects of the observed classes (wrong totals, swapped
categories, missing parts, invalid checkpoints) into otherwise-clean
artifacts, plus clean controls. Kill the always-on form if verifier
sensitivity is under 70 percent at a false-alarm rate under 10
percent, or if repair introduces at least as many defects as it
fixes. Outcome trial then compares loop-versus-solo-self-verify
(prior config S tied the ceiling at 18/18, so solo self-verification
with scripts is the bar, not plain solo) on calibrated tasks,
n = 144. Kill if the loop advantage is under 15 points or cost per
success is worse. Note the asymmetry: failure-triggered rescue on a
deterministic gate failure is a different, already-supported
mechanism (section 12) and is not falsified by this test.

## 9. Candidate E: shared knowledge + independent exploration

**Hypothesis.** Explorers work independently but write validated
findings to a shared store; later workers read the store and build on
accumulated knowledge instead of rediscovering it. Sharing compounds,
independence protects diversity.

**Why it could win.** On long-horizon or multi-session tasks, facts
learned in hour one (schema quirks, dead ends, verified values) are
expensive to relearn. A checkpointed, validated store could raise
every subsequent worker, and persistence tooling (`save.mjs` CAS plus
`validate.mjs`) already exists and passed fault tests.

**Implementation under master-controlled spawning.** Workers are
depth-1 and never write the shared store directly. A worker writes a
proposal file in its sandbox; the principal validates it (structure,
provenance, revision), then publishes it to the store via `save.mjs`
(single-writer, CAS, `.bak` preserved). Explorers receive a read-only
snapshot naming the store revision they saw, so independence claims
are auditable. Every store entry carries source session ID, evidence
pointer, revision, and expiry or freshness condition. Reads are
logged per worker packet.

**Complexity.** High. Schema design, provenance, staleness rules,
concurrent-proposal handling, and expiry are all governance problems
that code alone does not settle. The principal is the single writer,
which makes the store a principal bottleneck and a single point of
contamination.

**Expected failure modes.** (1) No proven writer pipeline: the prior
`ai-ops-team` `team_memory` still had no writer at verification time
(`verification-findings.md`), so the publish path proposed here has
never run end to end. (2) Contamination destroys the independence the
design advertises: one wrong shared entry propagates correlated error
to every later worker, and agreement between workers stops being
evidence of correctness. (3) Phantom entries: workers claimed five
parts were written in Phase II that did not exist on disk; a store
fed by self-report would publish fiction with provenance attached.
Disk verification of every proposal is mandatory, which is most of
the work the store was meant to save. (4) Staleness and drift:
workspace and criteria-text drift on resume is prose-only, a stated
residual risk; a shared store ages the same way. (5) Evaluation
validity: if trial arms share a store, arms are no longer
independent and paired comparisons are compromised.

**Resource needs.** 2-3 explorer spawns per task plus principal
validation and publishing labour per entry; storage and compute are
trivial. The cost driver is governance labour, which does not appear
in spawn counts and must be timed.

**Falsification test.** Long-horizon tasks with reusable verified
facts, run in shared versus no-share arms at equal spawn budget, with
planted stale and planted false entries in the shared arm. Kill if
the shared arm's advantage is under 15 points, or if poisoned entries
propagate (later workers repeat the planted falsehood) at a rate
above the no-share control, or if entry precision (published entries
that are correct) is under 90 percent, or if workers use expired
entries in more than 5 percent of reads. Measure reuse precision and
recall explicitly: a store that is correct but never used, or used
but often wrong, both fail.

## 10. Candidate F: cost-aware specialist selection (VOI)

**Hypothesis.** For each task, estimate the value of spawning a
specialist (security review, statistics, migration, and similar) as
the probability the specialist changes the outcome, times the gain,
minus spawn cost. Spawn only when net value is positive. Targeted
help beats always-on teams on cost per success, and beats solo on
the failure classes specialists actually fix.

**Why it could win.** This is the only candidate whose selling point
is efficiency rather than raw pass rate, and the measurement record
supports efficiency as the real problem: every config tied at
ceiling while multi-agent arms cost about 2x. A router that correctly
says "solo, with scripts" on 90 percent of tasks and "add a
specialist" on the rest could match team outcomes at near-solo cost.

**Implementation under master-controlled spawning.** The principal
holds a specialist roster (each a depth-1 worker type with a narrow
packet template), per-specialist DB cost medians from prior batches,
and a frozen decision rule: predicted failure class, predicted fix
probability, cost threshold. The rule must be fixed before the trial
and logged per task (predicted VOI, decision, actual DB cost). To
estimate causal VOI at all, the trial must randomize the threshold:
some tasks above the threshold get no specialist, so the specialist
effect is identified rather than assumed. Calibration screening
(sequential solo attempts, Phase III proposed a cap of 450 solo
spawns with Beta stopping) supplies failure-class base rates.

**Complexity.** High statistically, low mechanically. Spawning a
specialist is trivial; knowing when it helps is a calibrated
prediction problem requiring failure corpora we do not have: tokens
were unobserved (null) throughout Phase I, Phase II failure count was
zero by construction at ceiling, and Phase III-B produced exactly
one genuine substantive failure across 108 pilot runs.

**Expected failure modes.** (1) Garbage priors: with no measured
P(fail by class) and no measured P(specialist fixes class), VOI is a
number invented by the router prompt, and the trial measures the
prompt author's intuitions. (2) Collapse to solo: at a 92 percent
solo ceiling, honest VOI is negative for nearly every task, so the
architecture correctly reduces to candidate A and any gain is
confined to a rare failure subset that a feasible n cannot power
(144 tasks at psi 0.35 resolves 15 points, not 2). (3) Specialist
prompts are same-model prose; prior configs C/D/E (skill-text
variants) tied plain solo, so a "specialist" may be a relabelled
prior config with no measured delta. (4) Router gaming and spend
drift: thresholds tuned on dev outcomes leak into holdout behaviour
unless the generator seeds and rule stay sealed. (5) Counterfactual
unobservability: per-task VOI can never be verified directly; only
the randomized-threshold design identifies it, and that design is
exactly the expensive part.

**Resource needs.** About 1x spawns on most tasks if the router is
honest, 2x on the flagged subset, plus the calibration screen (cap
450 solo spawns in the Phase III proposal) and DB cost accounting
per batch. Cheapest candidate at runtime, most expensive to
calibrate honestly.

**Falsification test.** Calibration gate first: on solo-fail-screened
tasks (0/2 or 0/3 on first attempts, the Phase III Track B design),
measure specialist rescue rate versus generic-redo rescue rate on
matched failures. Kill if the specialist advantage is under 15
points, or if the router's failure prediction has AUC under 0.65 for
Gen-1 gate failure. Outcome claim is efficiency: kill if cost per
success is not below solo-plus-generic-rescue at equal pass within a
pre-registered 5-point non-inferiority margin. Until the calibration
gate passes, VOI numbers in any proposal are speculative and this
candidate should not consume trial budget.

## 11. Candidate G: hybrid (all mechanisms)

**Hypothesis.** Combine the graph scheduler, competing teams,
recursive verification, shared knowledge, and VOI routing so each
mechanism covers another's failure: the graph schedules, teams
diversify, verifiers catch, the store remembers, and VOI spends only
where it pays.

**Why it could win.** In principle composition dominates: no single
mechanism has to be right everywhere. Adaptive allocation could, in
theory, deliver team-level quality at near-solo cost on easy tasks.

**Implementation under master-controlled spawning.** Everything in
sections 5-10 at once, all simulated by principal generations:
principal-maintained graph and store, VOI router deciding spawns,
team workers, verifier workers, repair workers, all depth-1, all
logged. Honest evaluation additionally requires ablation arms (each
component removed in turn) or no result can be attributed.

**Complexity.** Very high, multiplicative rather than additive. Each
mechanism has a Gen-2 measurement burden (join defect rate, verifier
sensitivity, adjudication accuracy, store precision, VOI AUC), and
the hybrid must fill every row of section 3 for every component on
every task.

**Expected failure modes.** (1) Failure surfaces compose: merge bugs
(candidate B), unresolved adjudication (C), zero-catch verifiers (D),
store contamination (E) and invented VOI priors (F) do not cancel;
they interact, and the Phase III-B pilot showed even the simplest
two-worker merge introducing the only process failures. (2) Attribution
collapse: a win or loss cannot be assigned to a component without
ablations, so the hybrid is unfalsifiable as a single trial design.
(3) Principal overload: the principal is graph scheduler, store
publisher, VOI router, adjudicator and merger simultaneously; the
observed bottlenecks (raced parts, principal-side integration fixes)
scale with exactly this load. (4) Cost compounding: at or above 3x
spawns plus ablation arms, the design exceeds any plausible budget
before it can reach n = 144. (5) Every component's prior is negative
or empty (section 4), so the hybrid inherits five unproven claims
instead of testing one.

**Resource needs.** At or above 3x solo spawns per task in the full
arm, times ablation arms, plus maximal principal labour. Not
executable within the Phase III-B demonstrated unit costs at
confirmatory n without a dedicated budget decision.

**Falsification test.** Ablation ladder: full hybrid versus the best
stripped ablation (section 12) at equal spawn budget on calibrated
tasks, n = 144. Kill the full hybrid if it does not beat the stripped
design by at least 15 points, or if interaction defects (merge,
adjudication, contamination incidents attributable to combined
mechanisms) exceed the gains. A hybrid that wins only against solo,
but not against its own stripped ablation, has proven that the cheap
parts work and the expensive parts do not.

## 12. Elimination order

Eliminate in this order, cheapest and most decisive kill first. Each
step must pass its mechanism gate (section 3) before consuming
outcome-trial budget. Elimination means: strike as a candidate
improvement architecture. It does not remove baseline controls.

1. **F (VOI specialist selection).** Desk kill with current data: no
   calibrated P(fail by class), no P(specialist fixes), no per-class
   cost distribution. VOI cannot be computed, only asserted. Revives
   only after a Track-B-style screened-failure corpus shows specialist
   rescue beating generic redo by at least 15 points.
2. **C (competing teams + evidence integration).** Stage-one oracle
   test is cheap and decisive: if same-model teams disagree rarely
   and adjudication on discordant claims is the whole bottleneck (as
   ADVERSARIAL-08 suggests), there is nothing to harvest. Also the
   most expensive per task. Revives only if oracle minus best single
   exceeds 15 points and discordant-claim adjudication accuracy
   against ground truth exceeds 80 percent in a mechanism study.
3. **E (shared knowledge + independent exploration).** The writer
   pipeline has never run (`team_memory` had no writer), and shared
   arms compromise trial independence. A poisoned-entry mechanism
   study is cheap; run that before any outcome trial. Revives only
   if planted false entries do not propagate and entry precision
   exceeds 90 percent.
4. **D in always-on recursive form.** Verifiers caught zero defects
   in 22 sessions and the repair loop has never fired. Require the
   planted-defect sensitivity gate (at least 70 percent sensitivity
   at under 10 percent false alarms) before any outcome spend. The
   failure-triggered rescue fragment survives into section 13; the
   always-on loop does not.
5. **B (dynamic dependency graph).** Requires new ground-truth
   dependency benchmark construction, and its central risk (join and
   merge defects) is the one process failure class already observed.
   Test only after tasks exist where strong solo fails at least
   25 percent and the true graph is known. Revives only if it beats
   fixed split at equal budget without raising join defect rate.
6. **A in layered form.** Under depth-1 master control the principal
   already is the hierarchy; extra planner or integrator sessions
   are simulated layers with measured 2x-class overhead and no
   outcome gain in prior config B. Strike the improvement claim;
   retain solo execution by the principal as the baseline every arm
   must beat.
7. **G (kitchen-sink hybrid).** Unfalsifiable without ablations and
   unaffordable with them. Strike the composite; replace with the
   single stripped hybrid below, built only from fragments with
   prior evidence, and subject that hybrid to the ablation ladder
   in section 11 before any component is readmitted.

## 13. The one recommended hybrid: solo-first, gated rescue (H)

Design rule: every included mechanism has at least one prior
observation in its favour, named below. Everything else is excluded
even if it sounds plausible, because plausible-but-unmeasured
mechanisms are what sections 5-11 eliminated.

| Included mechanism | Prior evidence |
|---|---|
| Solo first attempt with equal tool access (validators, scripts, shell) and scripted self-check | Prior config S tied the ceiling at 18/18 in Phase III-B; equal validator access equalized checkpoint validity in Phase II |
| Principal disk inspection and harness session-ID verification; never trust self-reports or summaries | Caught 5 missing or empty parts in Phase II that reports claimed were written |
| Deterministic recomputation gate with a frozen, property-tested scorer (v3.1: 576 cases, 0 false accepts, 0 false rejects); strict and adjudicated scores reported separately | Caught integration bugs summaries hid (Phases II and III-B); scorer fixes were property-tested before acceptance |
| Validator plus CAS checkpoint tooling (`validate.mjs`, `save.mjs`) whenever persistence is required | Fault suite 23/23; valid checkpoints once A/B received equal tool access |
| One failure-conditioned rescue generation: a fresh session receives the deterministic gate's defect packet (not a prose summary) and retries within the same caps | Missing parts recovered on first redo (5 incidents, Phase II); two calibration missing deliverables passed on attempt 2 (Phase III-B) |
| Principal adjudication from evidence on disagreement: recompute contested values from source fixtures; no voting, no worker consensus | ADVERSARIAL-08 resolved only this way (workers disagreed; principal adjudicated from evidence) |
| Central merge only when a task is pre-classified as decomposable into disjoint file parts (maximum two workers), with typed part contracts, a round-trip parse test before scoring, and merge defects logged against the design | Two-worker split executed cleanly on outcomes in Phase II, while its merge bugs in Phase III-B were caught by deterministic rescoring; the round-trip test is the direct countermeasure |
| Difficulty gate before any efficacy claim: screen with solo-plus-tooling, sequential stopping, stop if solo pass is at or above 85 percent; confirmatory tasks need strong-solo failure at or above 25 percent | Phase III pilot gate; Phase III-B recommendation after a 92 percent solo ceiling |

Explicitly excluded: competing teams as a default (candidate C),
always-on verifier agents (candidate D form; deterministic gates
replace them where possible), worker-writable shared store (E),
VOI-based routing (F; the rescue trigger is a deterministic gate
failure, not a predicted value), dynamic graph re-planning (B; the
split decision is fixed at packet time, maximum two parts), planner
or integrator sessions (A layers), and prose skill text as a
mechanism (prior configs C/D/E tied plain solo; tooling equalization
is included instead).

### H execution flow

- **Gen-0 (screen, calibration only).** Solo-plus-tooling attempts on
  the calibration pool with sequential stopping. Proceed only if
  strong solo fails at least 25 percent of the screened pool. Burned
  pilot tasks become dev tasks; nothing from Gen-0 enters the
  confirmatory pool.
- **Gen-1 (solo attempt).** One fresh depth-1 session, full equal
  tool access, scripted self-check required in the return packet
  (checker output, not prose assurance). Artifact paths verified on
  disk by the principal.
- **Gen-2 (principal gate).** Disk existence and non-emptiness;
  validator run if persistence is required; deterministic recomputation
  against fixtures. Outcomes are classified: pass, missing or empty,
  format or parse, validator, or substantive deterministic failure.
  Pass ends the task. Any other outcome is a verified failure with a
  defect packet.
- **Gen-3 (single rescue).** Exactly one fresh session receives the
  defect packet and the same tool access, with the repair cap fixed
  in advance. If the Gen-1 failure class is pre-classified
  decomposable (disjoint files, stated in the packet before Gen-1),
  the rescue may use at most two workers with typed contracts and a
  principal round-trip parse test before scoring. If rescue and
  Gen-1 artifacts disagree on a claim, the principal adjudicates by
  recomputation from source fixtures and logs the claim, the pick,
  and (in trials) correctness against ground truth. No second rescue
  round is permitted in a confirmatory trial; a failed rescue is a
  reported failure.
- **Accounting.** Every generation logs spawns, DB cost, principal
  minutes, and its section-3 row. Merge defects, missing parts,
  adjudication overrides and raced reads are first-class outcomes in
  the results table, not footnotes.

### H falsification rule

Pre-register before Gen-0: primary comparison H versus solo-plus-
tooling with generic second attempt (the strongest cheap control),
n = 144 calibrated tasks (strong solo fails at least 25 percent),
frozen scorer v3.1 or its property-tested successor, intention-to-
treat scoring. H is falsified if its discordant-pair advantage is
under 15 points, or if cost per success (DB dollars and spawns) is
worse than the control at equal pass, or if rescue introduces more
defects than it fixes, or if merge or adjudication incidents occur
at a rate that accounts for the entire advantage. A ceiling result
in Gen-0 (solo pass at or above 85 percent) falsifies the trial, not
H, and must be reported as a benchmark failure rather than
relabelled as a null effect.

## 14. What would change this recommendation

- A screened-failure corpus (Track B style) in which a named
  mechanism rescues failures at a rate at least 15 points above
  generic redo. That readmits that mechanism alone, through the
  ablation ladder, not the full candidate it came from.
- A planted-defect study showing verifier sensitivity at or above
  70 percent with false alarms under 10 percent, using a verifier
  that does not share the worker's blind spots. That readmits a
  triggered verifier for rubric-primary families only.
- A benchmark family where strong solo (with scripts and self-check)
  fails at least 25 percent and errors are demonstrably independent
  across same-model attempts. That is the only setting where
  competing teams (C) or a dynamic graph (B) have headroom to prove
  anything, and the Gen-0 gate is how we will know we are in it.
- Cross-model workers. Every correlation caveat above assumes one
  model family. A genuinely different second model changes the
  independence arithmetic for C and D and would require re-measuring
  adjudication accuracy and verifier sensitivity from scratch.

One-line summary: At a measured solo ceiling, every added generation so far bought cost and merge risk instead of outcomes, so eliminate F, C, E, always-on D, dynamic B, layered A and kitchen-sink G in that order and test only the solo-first, deterministically gated, single-rescue hybrid H that the prior evidence actually supports.
