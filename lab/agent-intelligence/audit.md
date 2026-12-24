# Audit: existing agent skills

Method: six read-only specialist audits (Generation 1, see `ledger.jsonl`), principal verification by direct read, targeted test runs, and a 12-session A/B/C pilot (`baseline-results.md`).

## 1. Scope inspected

Agent-related: `agent-team-architect` (SKILL.md, 6 references, 2 scripts, 3 tests, benchmarks), `ai-ops-team` (SKILL.md, 4 agent files, Python ADK team), `master-craft` (SKILL.md, coordination guide, quality gates, `core/` scheduler/dispatch/model-policy, `scripts/` planner), `personal-craft` (delegation policy in `references/execution-control.md`), `persistent-craft` (SKILL.md, continuity, reverse-tracing, checkpoint template, validator), `deep-intelligence` (research passes, no delegation), `model-assurance` (independent recalculation, holdout intent), plus verification roles in `security-audit` and `engineering-workshop`, and `proof-studio` as a negative example (single-agent self-critique).

## 2. Architecture map (what actually exists)

- **master-craft is a router/planner, not an executor.** Two planners (checkout `scripts/plan.mjs`, professional `core/`) produce skill selections and job graphs. A real DAG scheduler (`core/scheduler.mjs`) computes waves with slots, budget, write-overlap, dependency and reviewer-exclusion rules. `core/dispatch.mjs` runs waves only through host callbacks (`run/verify/actor`). No shipped CLI dispatches workers: "No command dispatches workers" (`master-craft/SKILL.md`).
- **agent-team-architect is an evaluation contract plus a one-worker scoring engine.** Frozen rubric before candidates, weighted scores with unknown handling, mandatory floors, at most two repair rounds. Its reference runtime executes one worker callback sequentially. It does not run a graph, enforce timeouts, persist state, or prove independence (self-disclosed in `references/evidence-runtime.md`).
- **ai-ops-team is a fixed 4-stage pipeline** (Lead, parallel Scouts, Join, Scribe, Checker loop max 2, HITL) with real Python/ADK code. No dynamic routing, no cheap-task bypass, no timeouts.
- **personal-craft is policy prose.** The only explicit concurrency cap ("at most two concurrent workers"), worker packet fields, and a two-failed-attempts escalation rule. No runtime.
- **persistent-craft is a checkpoint contract.** Template JSON plus a structural validator. No save tooling, no revision field, no lease, no typed ledgers.
- **deep-intelligence is single-agent research discipline.** Rich in-session evidence schemas, zero persistence or delegation.
- **model-assurance is quantitative assurance.** Different-method recomputation and holdout intent, but no freeze mechanism: nothing stops tuning on the holdout after inspecting segment errors.
- **security-audit has the strongest independence design** (fresh refuting verifier, record verifier, recursion on material replacements) and the strongest recovery semantics (malformed output discarded and re-run fresh, budget reserves for verification, no silent thinning). Its independence is still role/context separation, often same-model.

Composition: master-craft routes coordination work to agent-team-architect (`core/library.mjs`, `core/methods.mjs`). There is no code bridge between the two runtimes. Composition is routing metadata plus prose.

## 3. Skills vs native harness

| Capability | Skills provide | OpenCode/host provides natively |
|---|---|---|
| Skill discovery/loading | Frontmatter descriptions, routing metadata, disclosure rules | Discovery, injection, invocation |
| Spawning workers | Job specs, DAG waves, reviewer exclusion, "delegate only with real access" | The subagent tool, child session IDs, background delivery, per-session model choice, parallelism |
| Recursive delegation | Prose intent in places; master scheduler stamps "No further delegation" | Built-in `general`/`explore` subagents cannot spawn (depth 1). A lead at session top level can spawn. Subagent-of-subagent was not observed in the pilot (0 children in 8 lead runs) |
| Persistence | Checkpoint schema and contracts | Session/file storage only if the host writes it. No skill ships a durable store |
| Timeouts/cancellation | Required in design text | Not enforced by any shipped skill runtime |
| Model locking | A protocol schema (`modelGate`) needing a trusted host | Provider calls; a worker naming its model is not proof of backend |
| Deterministic scoring | Real code: scheduler wave math, evidence rubric engine, validators | Node/Python runtime to execute them |

Pilot confirmation of the depth limit: all B/C lead agents (custom `finisher`, mode `all`) reported spawning 0 subagents across 8 runs. Zero child session IDs were produced. Whether the tool was unavailable in child sessions or simply never chosen cannot be distinguished from lead self-reports alone. Either way, recursive delegation below depth 1 is unsupported in this environment as configured.

## 4. Claims vs reality

The skills are unusually honest. Examples: agent-team-architect states its runner "does not execute or authenticate LLM calls, prove independence, enforce timeouts, persist state, implement parallelism" (`references/evidence-runtime.md`). Master-craft states "No command dispatches workers" and that its checker "cannot prove that an evidence reference is genuine". Persistent-craft states "A prompt cannot create background execution".

The gap is not dishonesty. It is that load-bearing mechanisms are described in prose but absent from schemas and code:

- Resume requires verifying checkpoint "revision" (`persistent-craft/SKILL.md`), but the template has no revision field and the validator never checks one.
- Exactly-once writes require a "stable operation key", but `pendingEffects` is an untyped array with no entry schema.
- Bounded retries are mandated, but `attempts` has no schema and no limits.
- Monitoring requires cadence/expiry/fingerprint, but the template carries only `runtime` and `nextCheck`.
- Concurrent workers need "a real lease", but no lease format, TTL, or acquisition procedure exists.
- Timed-out workers: no runtime implements a wall-clock deadline. A hung worker hangs dispatch (`Promise.all` in `core/dispatch.mjs`).

## 5. Conflicts between skills (need precedence rules)

1. **Question budget.** Master-craft: ask one focused question. Agent-team-architect: ask at most five.
2. **Repair cap.** Master-craft: retry once with a changed method (2 attempts total). Agent-team-architect: at most two repair rounds after initial review (3 attempts). No precedence rule.
3. **"Independent" means three different things.** Master-craft: distinct verified worker outside all authorship (same model passes). Agent-team-architect: a mandatory gate needs a genuinely independent model (same model fails). Personal-craft: prefer a different reviewer model, fall back honestly. A distinct same-model subagent passes master-craft and fails agent-team-architect.
4. **Checkpoint defined three ways.** Persistent-craft JSON template; personal-craft prose ("decisions, changed files, evidence, unresolved issues, next step"); master-craft prose ("verified outputs, input revisions, unresolved effects and the next test"). Authorization condition also differs ("if supported" vs "only when authorized" vs resume re-check in continuity).
5. **Isolation guidance conflicts.** Personal-craft mandates a shared workspace with non-overlapping file ownership. Persistent-craft allows isolated branches. Master-craft uses canonical lock keys. No unified decision rule.
6. **Global conflict blocking vs continue-independent-work.** Master scheduler blocks every task on any claim conflict; master text also says continue independent work. These contradict.
7. **Role shape.** Master-craft: one lead, helpers only for a distinct acceptance test. Agent-team-architect: always Lead + Checker among 3-5 roles, and its frontmatter allows only lead/specialist, never supporting.

## 6. Concrete bugs found

1. **ai-ops-team live runs never escalate (round bug).** The Checker prompt schema has no `round` field (`team/agents.py` instruction), but `quality_router` reads `round` and defaults missing values to 1 (`team/graph.py`). Result: a failing draft retries forever. The dry-run hardcodes `round`, masking this.
2. **ai-ops-team join keys mismatch.** `join_facts` reads `scout_web`/`scout_files`; agents declare `output_key="web_facts"/"file_facts"`. As written the join sees empty facts.
3. **ai-ops-team live logging omits `round_1_score`**, which the weekly review counts. First-pass rate reads 0 on live runs.
4. **ai-ops-team memory is read-only in code.** `team_memory.md` is read before every run; no code path writes it after approval. The memory loop never closes.
5. **Scheduler defaults are unbounded.** `agents=0, overhead=0, budget=Infinity` unless a host sets values. A host that sets nothing gets unlimited spend.
6. **Master scheduler global conflict block.** Any claim conflict blocks all tasks, including independent chains that do not consume the conflicting claims.
7. **No OpenCode adapter exists** in either agent skill, although OpenCode is a primary runtime here. Platform adapters cover ChatGPT, Gemini/Antigravity, ADK, Codex/Cursor only.

## 7. Duplication

- Depth gate duplicated: deep-intelligence embeds personal-craft's four questions (acknowledged in its sources note).
- Checkpoint triplicated (see conflict 4).
- Delegation ownership split three ways: persistent-craft outsources to agent-team-architect; personal-craft defines its own worker cap and model tiers; master-craft adds stage-context packets. No single spawn/return contract.
- Evidence stores do not interoperate: deep-intelligence Claim/Evidence IDs, persistent-craft criteria evidence strings, personal-craft verification artifacts share no ID scheme.

## 8. What works and must be preserved

- Agent-team-architect evidence engine: 30/30 scenario tests pass, domain benchmark 12/12 (verified this session). Frozen rubric, unknown handling, mandatory floors, repair-with-recheck, best-candidate retention are real and tested.
- Master-craft scheduler: dependency gating, write-overlap admission, reviewer author-exclusion, replay protection, changed-method retry. Real code with tests.
- Persistent-craft validator gate: completed status requires all criteria passed with evidence and no pending effects. Structural only, honestly labelled.
- Security-audit refutation pattern: fresh verifier, discard-and-rerun on malformed output, budget reserves, incomplete-over-silent-pass. Best independence/recovery design in the repo.
- Personal-craft two-concurrent-worker cap and two-failed-attempts escalation trigger. Simple, countable, correct.
- The honesty discipline itself: unverified labeled unverified, same-model labeled not independent, scores withheld when evidence unknown.

## 9. Improvement priorities (evidence-ranked)

1. Fix ai-ops-team round bug, join keys, and live logging. Small, testable, currently broken.
2. Give persistent-craft the fields its prose already requires: revision, owner, updatedAt, workspace/commit, budget, authScope; typed attempts/pendingEffects; monitoring cadence/expiry/fingerprint; an atomic save script. Update validator and template together.
3. Add precedence rules where skills compose: stricter repair cap wins, master question budget wins under master-craft, independence levels labeled (self-review, correlated-review, independent).
4. Propagate the concurrency contract everywhere orchestration is defined: max 2 concurrent by default, depth 1 unless the packet explicitly allows delegation, mandatory return schema, wall-clock deadline per worker.
5. Add the missing OpenCode platform adapter.
6. Scope master scheduler conflict blocking to affected descendants only.
7. Require a finite budget (or an explicit recorded unbounded decision) before any parallel wave.
