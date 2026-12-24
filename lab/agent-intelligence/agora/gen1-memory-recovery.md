# Agora Gen1: Structured Collective Memory and Failure Recovery

Status: Gen1 design. Plain files only. No database required.
Scope: One task or project shared by multiple agents in parallel or in sequence.
Goal: Agents share what is known, what is only believed, what was decided, and
what already failed, without letting one agent's guess become everyone's fact.

This design adapts the classic blackboard pattern for LLM agents:

- One shared, typed, versioned board holds the evolving problem state.
- Specialist agents read slices and write entries. They do not negotiate by
  long message threads alone.
- A control step (a supervisor agent, a verifier, or deterministic rules)
  owns authoritative writes: decisions, merges, and promotions.
- Most writes are additive: claim, evidence, challenge, annotation.
  Corrections are new entries that supersede old ones. Nothing is silently
  overwritten.

## 1. Principles

1. **Separate belief from evidence.** A claim is not a fact until evidence
   of a named type supports it.
2. **Append, do not rewrite.** History stays auditable. Invalidation is a
   new record pointing at the old one.
3. **Provenance on every entry.** Who wrote it, in which session, from which
   artifact or test, with which hash.
4. **Confidence comes from evidence type, not from tone.** A confident
   paragraph is still one claim.
5. **Dependent agreement counts once.** See Section 4.6.
6. **Read the minimum slice.** No agent receives the whole board by default.
7. **No retry without a change.** Every recovery changes at least one of:
   hypothesis, input, tool, agent, scope, evidence, or decomposition.
   See Section 5.
8. **Raw observations are immutable.** Summaries and consolidated facts are
   derived records that point back to raw entries and can be dropped.

## 2. Entry types

Every entry on the board has exactly one of four types. Mixing types in one
entry is the main way false facts spread.

### 2.1 `fact` - verified fact

A statement checked against something outside the asserting agent's own
reasoning: a test run, a tool return, a file read, a build, a measurement.

Rules:

- Must cite evidence (Section 3). A fact with no evidence is demoted to a
  hypothesis when it is read.
- States the world as observed at a time and version, not forever. "Tests
  pass on commit X" is a fact. "Tests pass" is not.
- If the underlying artifact changes, the fact is a candidate for
  invalidation (Section 4.4).

### 2.2 `hypothesis` - unproven claim

A candidate explanation, plan, or prediction that has not been checked yet.

Rules:

- Cheap to write, easy to kill. Expected to be wrong often.
- Must state what would confirm it and what would refute it (`test_plan`).
  A hypothesis with no test is daydreaming, not a hypothesis.
- A hypothesis must never be quoted downstream as a fact. Readers check the
  `type` and `confidence_tier`, not the prose.

### 2.3 `decision` - committed choice

A choice made under uncertainty: scope, approach, trade-off, owner.

Rules:

- Authoritative write only (supervisor or named owner). Other agents
  propose decisions by writing a hypothesis of type `decision_proposal` or a
  comment; they do not commit.
- Records alternatives considered and why they were rejected. A decision
  with no rejected alternative hides the reasoning the team needs later.
- Records the facts and hypotheses it depended on (`depends_on`). If a
  dependency is invalidated, the decision is reopened automatically.
- A decision can be superseded by a newer decision. Both stay on record.

### 2.4 `failed_approach` - tried and disproven

An approach that was actually attempted and produced a negative result, with
the failure category (Section 5) and the evidence.

Rules:

- This is first-class memory, not a deleted log line. Its job is to stop the
  next agent, or the same agent in a later session, from repeating the
  attempt.
- Must name the change condition: what would have to differ for this
  approach to be worth trying again (different input, different tool,
  different scope). Without that, the entry blocks the approach outright.
- Distinguish "tried and failed" from "considered and skipped". Only tried
  attempts belong here. Skipped ideas stay hypotheses.

### 2.5 Supporting records (not knowledge claims)

- `observation`: a raw, uninterpreted note or tool result before
  consolidation. Immutable. Facts and hypotheses cite observations.
- `question`: an open item that blocks a fact or decision. Owns a
  `blocked_by` / `blocks` link.
- `challenge`: a contradiction or provenance objection against an entry.
  See Section 4.3.

## 3. Provenance

Every entry carries provenance. An entry without provenance is treated as
tier C0 (Section 4.1) whatever its type.

```text
provenance
  session_id        session that produced the entry (stable, unique)
  agent_id          agent role or instance that wrote it
  model             model id and variant, if known
  prompt_template   prompt or instruction version, if known
  created_at        ISO 8601 UTC timestamp
  base_version      board version the writer read before writing
  inputs[]          entry ids this entry was derived from
  independence_group  group id shared by agents that saw each other's work
                      or share a prompt, model, or source (Section 4.6)
artifact (optional, for facts and failed approaches)
  path              file, URL, test run, or ticket
  sha256            hash of the artifact or its relevant content
  version           commit, build id, or document version
  locator           line, test name, span, or query that supports the claim
evidence[]
  kind              test | tool_return | file_read | build | measurement |
                    replication | assertion | reasoning
  ref               test id, command, file:line, or entry id
  result            pass | fail | observed_value | []
  independence_group  for replication evidence only
```

Rules:

- Hash the artifact, not the claim. Another agent re-reads the artifact and
  compares hashes to confirm it is looking at the same thing.
- `base_version` gives optimistic concurrency: if the board advanced since
  the writer read it, the write is stored as a proposal or merged by the
  control step, never a silent overwrite.
- Private scratch stays private. An observation enters shared scope only
  when its author promotes it. Promotion copies provenance; it does not
  launder a guess into a fact. The evidence `kind` still says `assertion`
  until something checks it.

## 4. Memory mechanics

### 4.1 Confidence tiers, calibrated by evidence type

Confidence is a tier derived from evidence, not a number the writer invents.
A writer may propose a tier; the reader or control step derives it from
`evidence[]`. Model-generated decimals are not probabilities.

| Tier | Name | Requirement | May be acted on as |
| --- | --- | --- | --- |
| C4 | Deterministically verified | A reproducible check passed: named test, build, or tool query, re-runnable from the stated artifact and hash. Evidence kind is `test`, `build`, or `tool_return` with a concrete result. | Fact. Safe to build on. If contradicted by another C4, raise a challenge; do not average. |
| C3 | Independently replicated | Two or more confirmations from different independence groups (Section 4.6), at least one outside the originating group, with no shared inputs. | Fact, with replication noted. Safe to build on; keep both citations. |
| C2 | Single-source checked | One check by an agent other than the claimant, or one tool observation with a hash-pinned artifact, not yet replicated. | Working fact. Build on it, but note it is single-source. Cheaper to re-check than to debug if wrong. |
| C1 | Single agent claim | One agent asserts it. Evidence is `assertion` or `reasoning` only. | Hypothesis only. Must be tested before use in a decision. |
| C0 | Unprovenanced or contradicted | No provenance, missing evidence, or an open unresolved challenge. | Ignore for decisions. Use only as a lead. |

Calibration notes:

- Order matters: deterministic test (C4) outranks N agreeing agents at C1.
  One thousand dependent claims are still C1 (Section 4.6).
- Replication counts only across independence groups. An agent re-running
  its own claim, or a second agent that read the first agent's claim before
  checking, is not replication.
- Tier decays with age when the underlying artifact is volatile (a running
  service, a branch tip). Decay lowers retrieval priority first; it does not
  delete evidence. See Section 4.4.
- A tier upgrade requires new evidence, recorded as a new entry or an added
  evidence link. It is never granted by editing the old entry.

### 4.2 Promotion and consolidation

Promotion moves an entry up in trust. It never changes the entry's history.

```text
hypothesis (C1) --check by other agent or tool--> fact (C2)
fact (C2)       --independent replication-------> fact (C3)
fact (C2/C3)    --deterministic re-run----------> fact (C4)
any entry       --challenge upheld--------------> superseded (Section 4.4)
```

Consolidation (run periodically, or when the board grows past a budget):

1. Read raw `observation` entries from a time window.
2. Propose consolidated facts. Each proposal must cite at least two
   independent observations, or one authoritative tool source.
3. For each proposal, choose one action against existing memory:
   `skip` (redundant), `merge` (complements an existing entry; link, do
   not rewrite), or `insert` (novel).
4. Check contradictions before inserting (Section 4.3). Never merge two
   contradictory values into a vague summary.
5. Write the consolidated entry as a derived record with `derived_from`
   links and the consolidator's identity in provenance. Raw observations
   stay untouched, so consolidation can be re-run or rolled back.

Consolidation is where corroboration becomes visible: one observation
citing many independent raw entries is stronger than any single raw entry.
The count that matters is the number of distinct, live, independent source
entries, recomputed on read, not a counter incremented at write time.

### 4.3 Contradiction detection

A contradiction is two live entries that refer to the same subject and
attribute but assert incompatible values, or a fact and a failed approach
that cannot both be true under the same conditions.

Detection, cheapest first:

1. **Key collision.** Same `subject` + `attribute` key, different `value`,
   both live. Automatic, no model needed when entries use keys.
2. **Type collision.** A `fact` asserts X; a `failed_approach` with the same
   preconditions records that X failed. Or a hypothesis is cited downstream
   as if it were a fact (type misuse).
3. **Evidence collision.** Two C4 entries disagree, or a C4 entry contradicts
   a lower tier that decisions depend on.
4. **Semantic check.** A verifier with no write access to the claim reads
   both entries and the cited artifacts. Used only when keys do not match.
   This is the expensive tier; do not run it on every write.

Resolution rules:

- Higher tier wins for retrieval, but the loser is not deleted. It gets a
  `challenge` record explaining why it lost, and its status becomes
  `superseded`.
- Equal tier, real conflict: neither is promoted. Both stay live, both are
  flagged `contested`, and a `question` entry owns the resolution. Decisions
  must not depend on contested entries until resolved.
- Never resolve by majority vote among dependent agents (Section 4.6).
- A contradiction found late invalidates dependents (Section 4.4), it does
  not just demote the losing entry.

### 4.4 Invalidation

Invalidation is marking an entry no longer usable, with a reason. The entry
stays on the board.

Statuses: `live`, `contested`, `superseded`, `invalidated`, `expired`.

Triggers:

- The cited artifact hash no longer matches (file, build, or branch moved).
- A dependency in `depends_on` is invalidated. Cascades transitively to
  decisions and facts derived from it.
- A newer entry supersedes it (same key, higher tier, or newer C4).
- Its `fresh_until` passes and the subject is volatile.
- A challenge is upheld.

Propagation:

```text
entry E invalidated
  -> every entry with E in depends_on: status = invalidated (reason: dep E)
  -> every decision depending on E: reopened (status back to proposed,
     new question entry created)
  -> agents holding E in context: notified via their next board read
     (Section 4.5); in-flight work citing E must re-check before committing
```

Invalidation must be narrow: invalidate exactly the entries whose evidence
changed, not the whole board. Broad invalidation ("clear memory and
restart") destroys the failed-approach record and guarantees repeats.

### 4.5 Selective context distribution

Agents get slices, not the board. Rebuilding one giant shared context is
the failure this design exists to avoid.

Each agent reads with a scope filter:

```json
{
  "scopes": ["run:task-123", "team:payments"],
  "types": ["fact", "decision", "failed_approach"],
  "min_tier": "C2",
  "keys": ["auth.session_ttl", "billing.retry_policy"],
  "exclude_status": ["invalidated", "superseded"]
}
```

Distribution rules:

- **Default private.** Scratch work is agent-private. Promotion to shared
  scope is an explicit act that copies provenance.
- **Role views.** A coder gets facts, decisions, and failed approaches for
  its keys. A verifier gets claims plus their evidence, but not the
  claimant's reasoning thread (that thread is a dependency source).
- **Failed approaches always ship with the slice.** Cheap to include, and
  they are the entries most likely to save a wasted attempt. A slice that
  contains a plan but omits the record that the plan already failed is a
  distribution bug.
- **Hypotheses ship labeled.** Include them when the task is exploring, with
  tier and test plan attached. Exclude C1 hypotheses from implementation
  slices by default.
- **Budget and ranking.** When a slice exceeds budget, rank by tier, then
  recency, then direct key match, and truncate from the bottom. State in
  the delivery note what was truncated. Silent truncation hides missing
  context.
- **Freshness at read time.** The reader re-checks status and tier at read
  time, not at write time. A fact that was C2 when written and has since
  been invalidated must not reach a new agent as live.

### 4.6 Anti-correlated-error rules

Agreement is evidence only when the agreeing parties are independent.
Correlated errors are the main way a fleet talks itself into a wrong fact.

An **independence group** is a set of agents that share any of:

- the same session lineage (one agent's output was another's input),
- the same prompt template or instructions for the claim in question,
- the same model producing the claim (a different model is weaker
  independence than isolated human-style checks, but still one group per
  model family as a conservative default),
- the same cited source or artifact read.

Rules:

1. **Count groups, not agents.** Five agents in one independence group
   agreeing is one claim at C1. Two groups agreeing, with no shared inputs,
   is replication toward C3.
2. **Blind before shared.** A replication check is valid only if the checker
   did not read the original claim or its reasoning before checking. It may
   read the question and the artifact. Sequencing matters: distribute the
   check before distributing the claim.
3. **Derivation is not corroboration.** An entry derived from another entry
   (`depends_on`) cannot corroborate it, however many levels down the chain.
4. **Shared memory can poison.** An agent that read a C1 claim from the
   board and repeats it has added zero evidence. Its entry must cite the
   original claim as input, which puts it in the same independence group,
   which makes rule 1 apply automatically.
5. **At least one reader cannot write the claim.** For high-stakes facts, a
   verifier that samples entries, re-fetches artifacts, and challenges
   them, but cannot author the entries it checks, breaks the echo loop.
6. **Dissent is recorded, not averaged.** A minority report is stored as a
   challenge with its evidence. Majority vote among dependent agents does
   not close a contradiction (Section 4.3).

Worked example: Agent A (group g1) claims "endpoint retries 3 times" from
reading code: C1. Agents B and C read A's claim, agree, and restate it.
All three are in g1. Tier stays C1. Agent D, blind to A's claim, runs the
endpoint against a fault injector and observes 3 retries: independent,
different group (g2), evidence kind `tool_return` with artifact hash. Now
there are two groups. If D's run is a named, re-runnable test, the claim is
C4 regardless of B and C. If D only observed once, it is C3-pending: two
groups, one observation each.

## 5. Failure taxonomy and recovery

Recovery rule for every category: **name the change vector before retrying.**
A retry that changes nothing (same input, same prompt, same agent, same
scope) is only valid for F01 transient faults, and even there the change is
timing, backoff, or path. Every other retry must change at least one of:
hypothesis, input data, tool or method, agent or model, scope or
decomposition, evidence required, or the memory entry being relied on.

Each failure writes a `failed_approach` (or a failure record, Section 6.3)
with the category id, the change vector used, and the result. The next
attempt must cite that record.

| ID | Category | Signals | Recovery strategy (distinct) | Retry rule |
| --- | --- | --- | --- | --- |
| F01 | Transient infrastructure fault | Timeout, 5xx, flake with no code change, passes on re-run unchanged | Back off with jitter, then switch path: alternate endpoint, tool, or mirror. Record the fault window. | Same input allowed once, after backoff or path change. Two transient failures in a row stop being F01; reclassify. |
| F02 | Deterministic logic or test failure | Same input, same failure, every run. Red test, reproducible error | Stop. Form a hypothesis about the fault, add or locate a failing test that isolates it, fix the cause. Re-running the same code is not a strategy. | No retry of the same code. Retry only after a code or test change, citing the new hypothesis. |
| F03 | Missing or ambiguous requirement | Agents diverge on what "done" means; reviewer cannot judge; questions multiply | Escalate the specific ambiguity as a `question` entry with options and a default. Proceed on the default only if the decision record says so. | Do not guess twice. One clarification round per ambiguity; then decide and record. |
| F04 | False premise in memory | A relied-on fact is disproven; downstream work built on it collapses | Invalidate the fact and cascade to dependents (Section 4.4). Re-derive from artifacts. Audit other entries from the same source. | No retry on the invalidated premise. New attempts cite the invalidation record. |
| F05 | Inter-agent contradiction | Two live entries, same key, incompatible values (Section 4.3) | Freeze promotion. Assign a blind verifier from a different independence group to re-check the artifact. Resolve by evidence tier, loser superseded. | Neither side retries until the challenge closes. |
| F06 | Stale or superseded context | Hash mismatch; artifact changed under the agent; fact expired | Re-read the current artifact, re-derive only the affected entries, leave unaffected entries live. | Retry reads fresh inputs. Old inputs are evidence of history, not of the present. |
| F07 | Wrong decomposition or scope error | Work completes but does not address the task; scope keeps growing; owners conflict | Re-decompose. Split or merge tasks, reassign owners, record the new decomposition as a decision superseding the old one. | Do not re-run the old decomposition with more effort. |
| F08 | Permission, credential, or policy block | 403, missing secret, tool unavailable, policy refusal | Stop and route to the owner who can grant access or change policy. Agent works on unblocked slices meanwhile. | No retry until the block is lifted by its owner. Credential guessing is not recovery. |
| F09 | Context loss or overflow | Agent repeats done work, forgets constraints, contradicts earlier verified entries | Rebuild context from the board slice (Section 4.5): facts, decisions, failed approaches for its keys. Shrink scope; do not reload history. | Retry from board state, not from the lost transcript. |
| F10 | Correlated error / groupthink | Many agents agree quickly, citations trace back to one claim, no independent check | Break the group. Blind re-check by a fresh agent or different model with no access to the claim (Section 4.6). Record dissent. | Agreement does not count as recovery. Only cross-group evidence does. |
| F11 | Partial or corrupt output | Artifact exists but is truncated, malformed, or silently incomplete; downstream check catches it | Quarantine the artifact. Reproduce or re-derive from sources; validate shape and completeness before promotion. Prefer regeneration over patching corrupt output. | Regeneration allowed with a changed method or narrower scope. Patching corruption in place needs a stated reason. |
| F12 | Environment or upstream drift | Dependency, API, or data changed; previously passing checks now fail with no local change | Pin and diff: identify what changed upstream, update the artifact hash, re-run the deterministic checks (tier C4) against the new environment. | Retry against the new pinned version only. Old-version evidence is expired, not wrong. |

Escalation: a failure that recurs after its category recovery has been
applied twice is reclassified, usually to F04, F05, or F07, and escalated to
the supervisor with the failure records attached. Repeating the same
recovery is the same error as repeating the same attempt.

### 5.1 Worked examples

- **F02, not F01.** A build fails identically three times. Classifying it as
  transient and retrying burns budget and teaches the board nothing. The
  recovery is a failing test plus a hypothesis, then a fix.
- **F10 disguised as consensus.** Four agents agree on an API shape. All
  four read the same generated doc. The doc is one source (one group).
  Recovery is a blind check against the real endpoint, not a fifth agent
  reading the doc.
- **F06 narrowed.** One file changed; its hash no longer matches two facts.
  Invalidate those two facts and their dependents only. The rest of the
  board, including failed approaches, stays live.

## 6. Plain-file implementation

### 6.1 Layout

```text
.agora/
  board.jsonl            append-only entry log, one JSON object per line
  index.json             derived: key -> live entry ids, subject -> entries
  failures.jsonl         append-only failure records (Section 6.3)
  views/
    coder.json           derived slice for the coder role (Section 4.5)
    verifier.json        derived slice for the verifier role
  artifacts/             pinned copies or hashes of cited artifacts, if small
```

Rules:

- `board.jsonl` is append-only. Writers append; nobody edits a line.
  Status changes are new lines or new entries that supersede. Reads fold
  the log in order and apply supersession.
- `index.json` and `views/` are derived and disposable. Delete and rebuild
  them from the log at any time. They are caches, not truth.
- Concurrent writers: appends are serialized by the file system or by a
  single-writer control step for authoritative entries. On conflict, keep
  both entries and let the challenge mechanism sort it out. Never drop a
  write silently.
- One entry per line keeps the log diffable and greppable with plain tools.

### 6.2 Entry schema (sketch)

```json
{
  "schema": "agora.entry/1",
  "id": "e_2026-…_a3f9",
  "type": "fact | hypothesis | decision | failed_approach | observation | question | challenge",
  "status": "live | contested | superseded | invalidated | expired",
  "scope": "run:task-123",
  "subject": "billing.retry_policy",
  "attribute": "max_retries",
  "key": "billing.retry_policy.max_retries",
  "value": 3,
  "statement": "Checkout retries a failed charge up to 3 times (commit …).",
  "confidence_tier": "C4",
  "derived_from": ["e_…_obs1"],
  "depends_on": ["e_…_fact_commit"],
  "supersedes": null,
  "superseded_by": null,
  "provenance": {
    "session_id": "ses_…",
    "agent_id": "coder-1",
    "model": "provider/model",
    "created_at": "2026-12-24T10:00:00Z",
    "base_version": 41,
    "independence_group": "g1"
  },
  "artifact": {
    "path": "src/billing/charge.ts",
    "sha256": "…",
    "version": "commit abc123",
    "locator": "chargeWithRetry, lines 88-104"
  },
  "evidence": [
    {
      "kind": "test",
      "ref": "billing.retry.test.ts#retries_three_times_then_fails",
      "result": "pass",
      "independence_group": "g2"
    }
  ],
  "test_plan": "Run the named test on commit abc123; expect 3 attempts.",
  "conditions": { "env": "staging", "fresh_until": null },
  "failure_ref": null
}
```

Field notes:

- `key` is `subject.attribute`. Contradiction detection (Section 4.3) uses
  it. Entries without a stable key are checked semantically, at higher cost.
- `value` is structured when the claim is structured. Free text goes in
  `statement`. Do not hide the value only in prose.
- `test_plan` is required on hypotheses, optional elsewhere.
- `failure_ref` is set on `failed_approach` entries to the failure record.

Type-specific minimums:

| Type | Required beyond the sketch |
| --- | --- |
| `fact` | `evidence` with kind `test`, `build`, `tool_return`, or `file_read`; `artifact` with hash when the claim is about a file or build |
| `hypothesis` | `test_plan` stating what confirms and what refutes |
| `decision` | `depends_on`, alternatives considered, rejected alternatives with reasons |
| `failed_approach` | `failure_ref`, change condition for retry, evidence of the negative result |
| `challenge` | `targets` (entry ids), reason, evidence if any; author must not be the claimant's independence group for a C3+ resolution |
| `question` | `blocks` (entry or decision ids), options considered |

### 6.3 Failure record schema

```json
{
  "schema": "agora.failure/1",
  "id": "f_…",
  "entry_ref": "e_…",
  "category": "F02",
  "session_id": "ses_…",
  "agent_id": "coder-1",
  "observed_at": "2026-12-24T10:05:00Z",
  "symptom": "Test billing.retry.test.ts fails: expected 3 attempts, got 1.",
  "change_vector": {
    "hypothesis": "Retry counter resets on timeout branch.",
    "changed": ["hypothesis", "test"],
    "unchanged_justification": null
  },
  "recovery": "Isolating test added; fix applied to timeout branch.",
  "result": "pass | fail | reclassified:F04",
  "artifact": { "path": "…", "sha256": "…", "version": "…" }
}
```

A failure record with `changed: []` and no justification is invalid except
for F01. The control step rejects it back to the author.

### 6.4 Read and write protocol

Write:

1. Read the current slice and note `base_version`.
2. Compose the entry, including provenance and evidence.
3. Claim the lowest tier the evidence supports (Section 4.1).
4. Append to `board.jsonl`. If `base_version` is stale, append anyway as a
   proposal; do not overwrite.
5. Run key-based contradiction check. On collision, attach a `challenge`
   or mark both entries contested.

Read:

1. Fold the log, apply supersession and invalidation.
2. Filter by scope, type, tier, key, and status (Section 4.5).
3. Re-derive tiers from evidence at read time.
4. Deliver the slice with a note of what was truncated.

## 7. Operating checklist

Before writing an entry:

- [ ] Type is one of fact, hypothesis, decision, failed approach.
- [ ] Provenance complete: session, agent, artifact hash if applicable.
- [ ] Tier claimed matches evidence kind. Assertion is C1.
- [ ] Hypothesis has a test plan. Failed approach has a change condition.
- [ ] Independence group set honestly (shared inputs mean same group).

Before trusting an entry:

- [ ] Tier re-derived from evidence, not taken from the writer's prose.
- [ ] Artifact hash still matches.
- [ ] No open challenge, not contested, dependencies still live.
- [ ] Corroboration, if any, comes from a different independence group.

Before any retry:

- [ ] Failure category named (F01 to F12).
- [ ] Change vector written down. Empty change vector only for F01.
- [ ] Prior failed approach for this key read and cited.

## 8. Explicit non-goals for Gen1

- No vector database, embedding search, or learned memory controller.
  Key-based and grep-based retrieval is enough at Gen1 scale.
- No automatic tier upgrades by a model. Upgrades need evidence records.
- No deletion of history. Pruning applies to derived views and expired
  retrieval priority, not to the append-only log.
- No majority-vote truth. Dependent agreement is one claim (Section 4.6).

## 9. Grounding

This design follows the blackboard pattern (typed shared state, specialist
knowledge sources, a control layer, append-only entries with provenance)
and current governed shared-memory practice: scoped retrieval, temporal
supersession, provenance tracking, and consolidation that counts distinct
independent sources rather than raw agreement. See the Lu and Sasaki
blackboard multi-agent work (arXiv:2507.01701) for the base architecture,
and use `derived_from` / proof-count style consolidation so that agreement
across independent agents becomes evidence instead of duplicated rows.
