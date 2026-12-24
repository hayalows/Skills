# Independent verification findings

Two Generation 3 reviewers examined the work adversarially and independently. A final Generation 4 verifier re-checked the master-controlled experiment claims. Dispositions below; every must-fix was applied and retested by the principal before this file was finalized.

## Reviewer 1: adversarial diff review (verdict: ship with fixes, do not merge as-is)

Must-fixes raised, all applied:

1. **ai-ops router approved malformed passes (`pass: "false"` -> approve).** Fixed: strict `pass is True`. Non-dict JSON (`[]`, `"hello"`, `null`, `42`) crashed with AttributeError. Fixed: escalate. Verified with stubbed-ADK harness (9/9 plus malformed cases).
2. **Validator waiting-state holes.** V2 waiting accepted missing runtime and missing/null expiry; v1 waiting accepted anything. Fixed: waiting requires a named runtime (all versions), and v2 requires future nextCheck and unexpired expiry. Also fixed in the same pass: duplicate criteria IDs, missing workspace key (null allowed), fractional budget, attempts-over-budget, confirmed effects without evidence, empty stop-condition strings, BOM rejection, lenient dates.
3. **timeoutMs overflow.** Values above 2^31-1 clamped to 1ms in Node. Fixed: validation rejects >2147483647. Documentation now states deadlines bound async waits only and cannot interrupt synchronous code; the concurrency reference no longer implies automatic runtime retries.
4. **Scheduler comment** claimed producers are blocked; producers are in `done` by construction. Comment corrected. Behavior verified across 19 topologies by the reviewer (all block correctly).
5. **Skill text overclaims** (validating guarantees the code did not enforce, a wrong "below" cross-reference). Corrected in continuity.md, evidence-runtime.md, coordination guide, ai-ops SKILL.md, and the agent-team SKILL.md precedence note.

Accepted residual risks (documented, not hidden):

- Stateless ai-ops router can still loop if a Checker always emits valid round=1. Needs a runner-level visit cap in production. Stated in graph.py comments and ai-ops SKILL.md.
- Synchronous worker code evades timeoutMs (in-process JS cannot be preempted). Documented as a trusted-adapter boundary.
- Concurrent saves without a lease file can still lose updates. save.mjs now refuses when a live lease exists and preserves `.bak` atomically, but acquiring the lease remains the caller's job.
- A verifier throwing Error("timeout") on its own is labeled "verifier timeout". Cosmetic mislabel risk accepted.

## Reviewer 2: independent claims check

- Pilot artifacts, T4 phase-2 checkpoints, ledger session IDs (all 21 Gen1/pilot sessions found in the local OpenCode DB with matching titles, agents, and model; zero child sessions in the DB, independently corroborating spawns:0): **CONFIRMED**.
- Test suites: evidence-workflow and scheduler confirmed by rerun. Baseline "30/30" was correct at baseline time; current tree is 32/32 after adding timeout cases (documented as such).
- Three named bug fixes (ai-ops round, join keys, scheduler scoping) exercised directly: **CONFIRMED fixed**.
- **REFUTED (documentation error, corrected):** benchmark-suite D/R split was claimed 48/24; independent count is 72 tasks, 43 D / 29 R. README corrected.
- Adjacent items correctly noted as partial at review time: scheduler budget default still Infinity (now documented as host policy, code default kept for planning/tests), ai-ops team_memory still has no writer (left as documented limitation; implementing an approved-write path was out of scope for the bugfix pass), live round_1_score logging unexercised without ADK/API key.
- Dangling references to not-yet-written deliverable files: resolved by writing improvements.md, verification-findings.md, regression-report.md, and limitations.md.

## Master-controlled experiment verification

- Participation proven by harness-issued session IDs from principal spawn calls (62 spawns: A 14, B 20, C 28 including 8 verifiers), cross-checked against on-disk artifacts by the principal. No claim rests on agent self-reported spawn counts.
- C verifiers (fresh spawns, frozen criteria): 8/8 PASS on first pass. No repairs were needed, so the repair loop remains unexercised in this experiment. Stated plainly: verifier agreement may reflect task easiness and same-model correlation, not detection power.
- Principal deterministic scoring adjudicated three scorer artifacts (BOM parse failure on DEP04-A, table-format variant on H1MUL-A, keyword rule on WRG05-B): all three deliverables are substantively correct. Details in baseline-results.md.
- Adjudicated outcome (two lenses, per final verifier): content-correct under disclosed adjudications in all 36 runs (ceiling effect); conjunctive graph-literal scoring including checkpoint validity: A 10/12, B 10/12, C 12/12. Checkpoint validity itself is judged by this branch's new v2 validator (C checkpoints fail the baseline v1 validator; A/B fail both), and C alone received template/validator/save access, so the discriminator proves tooling and prompt access help, not an internalized skill effect alone. Spawn counts: A 14, B 20, C 28. No statistical claim is made.

## Final verifier (Generation 4, completed)

Independent re-verification (DB session_v2/session_part queries plus artifact re-inspection):

- Spawn counts CONFIRMED via DB: all 62 MC session IDs exist with matching titles/agents/model; zero cross-config overlap; 8 verifier transcripts show PASS with criterion evidence, but no verifier output files exist in sandboxes, so verifier proof rests on DB transcripts plus independently inspected deliverables.
- Regression CONFIRMED: identical 24-failure sets baseline vs after (extract-fails rerun plus independent compare); scheduler 12/12 current vs 11/11 baseline; evidence-workflow 32 current vs 30 baseline.
- Deliverable scoring: raw scorer A 10/12, B 11/12, C 12/12; semantic adjudication confirms the three scorer artifacts (DEP04-A BOM, H1MUL-A table format, WRG05-B keyword). Docs corrected to dual-lens scoring (see above) so headlines no longer outrun caveats.
- Checkpoint causality caveat accepted and incorporated: C-only tooling access plus branch-owned validator confound the discriminator. Wording in baseline-results.md, limitations.md, and improvements.md softened accordingly.
- Overall final verdict: no fabricated sessions, verdicts, or results found. Experiment supports process claims (master-controlled orchestration executes with verifiable participation; persistent-craft v2 tooling produces valid checkpoints when used) and explicitly does not support a skill-caused collective-intelligence claim.

## Phase II final verification (completed)

Independent verifier re-ran the scorer on all 216 executed runs (PASS 216/216), inspected all 216 deliverables and 20 persist checkpoints, DB-counted spawns (410 Phase II sessions vs claimed ~412 runs, within 0.5%; per-config within 1.8%), confirmed identical 24-failure regression sets, and found only minor doc nits (persist denominator 20/20 not 12/12, Spark spawns 22 not 21 with an extra intermediate SYNTH-10-D FAIL verdict, ledger 409 vs doc-table 412 counting follow-up runs, hash not literally recorded, tokens observable at DB level, limitations.md Phase-I stale). All nits patched in phase2-results.md, limitations.md, and task-graph.json. Overall verdict: Phase II conclusions supported as written; no measurable collective-intelligence gain; multi-agent overhead about 2x spawns for identical outcomes.
