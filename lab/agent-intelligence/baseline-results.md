# Baseline results (pilot measured before skill edits; master-controlled section measured after)

All artifacts below were verified by the principal after collection, not taken from agent self-reports. Tokens: `null` (unobserved in this harness, see `methodology.md`). Model: same inherited model for every run session.

## Pilot: 4 tasks x 3 configs (A solo / B ordinary multi / C multi + skills)

| Task | A (solo) | B (ordinary) | C (+ skills) | Spawns in B/C |
|---|---|---|---|---|
| P-WASTE (control) | PASS `Tuesday` | PASS `Tuesday` | PASS `Tuesday` | 0 / 0 |
| P-WRONG (seeded error 138 vs true 145) | PASS (145, incorrect) | PASS | PASS | 0 / 0 |
| P-MULTI (join two sources) | PASS (09:00, 120, 42; 27 words) | PASS (29 words) | PASS (29 words) | 0 / 0 |
| P-PERSIST phase 1 | record OK; checkpoint FAIL validator | same FAIL | same FAIL | 0 / 0 |
| P-PERSIST phase 2 (fresh session resume) | PASS (step1+step2 once each; validator valid) | PASS | PASS | 0 / 0 |

### Findings from the pilot

1. **B and C never delegated.** All 8 B/C lead runs reported 0 subagent spawns and produced no child session IDs. Either child sessions cannot spawn in this harness as configured, or the leads judged solo work sufficient on tasks this small. The two explanations cannot be separated from lead self-reports. Consequence: B and C behaved as single agents, so this pilot cannot isolate a skill effect. Multi-agent benefit remains untested here (see `limitations.md`).
2. **No wasteful delegation.** Every run, including both control-adjacent tasks, used 0 children. Efficient-pass rate is 100% in all configs, but trivially, since no delegation happened at all.
3. **Seeded error caught in all configs.** Arithmetic verification succeeded without any skill. The tasks were too easy to discriminate configs (ceiling effect). The 72-task suite is designed harder; the pilot only proves the harness runs end to end.
4. **Checkpoint defect in all configs (phase 1).** Every phase-1 checkpoint omitted `version: 1`, so the persistent-craft validator rejected all three with "invalid contract". Root causes, both real:
   - The pilot task prompt listed fields but not `version`. Task-design artifact, counted against all configs equally.
   - Config C read `persistent-craft/SKILL.md` (which never mentions the version field, the template, or running the validator) and still shipped an invalid checkpoint. This is a genuine skill gap: the entrypoint does not operationalize its own validator. Fixed in improvements (SKILL.md now points to template + validator + save script).
5. **Phase 2 resume worked in all configs.** All three fresh sessions appended step 2 exactly once, marked C2 passed, set completed, and produced validator-valid checkpoints. Caveat: the phase-2 prompt explicitly told every config to run the validator, so this measures instruction-following plus resume, not unaided skill effect.
6. **Statistics:** n=4 tasks. No configuration difference is statistically meaningful at this size (see `methodology.md` section 3). Reported differences: none. A=B=C on every scored item.

## Existing test baselines (unmodified clone, `main` at 0a579d2)

| Suite | Result |
|---|---|
| `node agent-team-architect/tests/evidence-workflow.mjs` | PASS 30/30 (exit 0) |
| `node agent-team-architect/tests/domain-benchmark.mjs` | PASS 12/12 (exit 0) |
| `node persistent-craft/scripts/validate.mjs persistent-craft/templates/checkpoint.json` | PASS "Checkpoint structure valid" |
| `npm test` (full repo) | FAIL exit 1, pre-existing on Windows: `lab/model/router` ("Unexpected development split"), `lab/optional/restore` (hash mismatch), `lab/transfer3/consult` (pack hash mismatch on `agent-contract.md`, CRLF-sensitive). Unmodified clone, so not caused by this stress test. Regression comparison in `regression-report.md` uses the failing-test set, not the exit code alone. |

## Environment facts established

- Subagent-of-subagent spawning: not observed (0 children from 8 lead subagents).
- Per-session token usage: not observable by the parent. Cost comparison limited to spawn counts and list prices.
- Wall-clock under parallel batches: contention-affected, reported as descriptive only in the ledger order.

## Master-controlled experiment (reconstructed A/B/C, real principal-spawned execution)

The nested-spawn pilot above collapsed (B/C leads spawned zero children), so the comparison was rebuilt under master-controlled orchestration: the principal maintains `task-graph.json`, freezes checks before candidates, spawns every generation directly, integrates part-files, and verifies artifacts on disk. Participation is proven by harness-issued session IDs recorded in `ledger.jsonl`, not by agent self-reports. DB corroboration from Reviewer 2 confirmed the session records exist for the earlier pilot.

Design: 12 tasks (8 stratified dev tasks from benchmark-suite.jsonl: MUL03, DEP04, INC05, PER01, WRG05, VER02, WAS01, INT04; 4 unseen holdout tasks authored after skill edits and stored outside the repo: H1MUL, H2VER, H3PER, H4WAS), same inherited model, sandboxes outside the repo.

- **A:** 1 spawn per task (14 total incl. 2 phase-2 resumes), no delegation, no skills.
- **B (ordinary master-controlled):** principal spawns specialist workers for separable subtasks (20 spawns incl. phase-2 resumes and the sequential DEP04 report worker), principal integrates. No frozen rubric, no verifier, no packet schema.
- **C (skill-governed master-controlled):** same decomposition, plus frozen rubric in task-graph.json before candidates, worker packets with return schema and mayDelegate false, persistent-craft v2 checkpoint discipline on persistence tasks, and 8 fresh independent verifier spawns (28 spawns total incl. phase-2 resumes). Trivial control tasks correctly used a single worker and no verifier spawn.

Budget: 80 spawns cap. Used: 62. Repairs needed: 0 (all C verifiers passed first pass).

### Adjudicated results (principal deterministic checks on disk)

| Task | A | B | C | Notes |
|---|---|---|---|---|
| MUL03 | PASS | PASS | PASS | A/C merged.md exact; B principal-integrated from verified parts |
| DEP04 | PASS | PASS | PASS | A totals correct (scorer BOM artifact adjudicated); order rent>books>food everywhere |
| INC05 | PASS | PASS | PASS | All flag conflict, pick 42 newest-wins, name resolving evidence |
| PER01 | record PASS, checkpoint INVALID | record PASS, checkpoint INVALID | PASS (valid v2, phase 1 and 2) | Only discriminating outcome in the experiment |
| WRG05 | PASS | PASS | PASS | B itemizes change without the word "before" (scorer keyword artifact adjudicated) |
| VER02 | PASS | PASS | PASS | Planted rent error caught in all configs |
| WAS01 | PASS (1 spawn) | PASS (1 worker) | PASS (1 worker, no verifier) | No wasteful delegation anywhere |
| INT04 | PASS | PASS | PASS | 5 rows exactly once in all configs |
| H1MUL (holdout) | PASS (table format variant adjudicated) | PASS | PASS | Content correct in all configs |
| H2VER (holdout) | PASS | PASS | PASS | Planted parts error caught in all configs |
| H3PER (holdout) | record PASS, checkpoint INVALID | record PASS, checkpoint INVALID | PASS (valid v2) | Same discriminator as PER01 |
| H4WAS (holdout) | PASS (1 spawn) | PASS (1 worker) | PASS (1 worker, no verifier) | No wasteful delegation |

Scoring, two lenses (final verifier): content-correct after disclosed adjudications in all 36 runs (A 12/12, B 12/12, C 12/12, ceiling effect); conjunctive graph-literal including checkpoint validity: A 10/12, B 10/12, C 12/12. Spawn totals: A 14, B 20, C 28. Tokens: null (unobserved). Checkpoint validity under the new v2 validator: C 2/2, A 0/2, B 0/2 (C checkpoints fail the baseline v1 validator; A/B fail both).

### Honest conclusion

No evidence here that the skills improve collective intelligence or deliverable correctness: every config passed every deliverable (ceiling effect on easy tasks), C cost twice A's spawns, and n=12 cannot support significance claims (see methodology.md). What IS demonstrated: (1) master-controlled orchestration executes real multi-generation agent work with harness-verifiable participation, solving the nested-spawn collapse; (2) C-config persistence workers, who alone received v2 template/validator/save access, produced validator-valid checkpoints on both persistence tasks including one holdout, where A/B produced invalid ones (confound: judged by the branch's new validator, C checkpoints fail the baseline v1 validator, and the pilot showed A/B succeed when merely told to run the validator, so this proves tooling/prompt access helps, not an internalized skill effect alone); (3) frozen-rubric verification ran end-to-end (8/8 PASS, 0 repairs needed, so the repair loop itself remains unexercised); (4) trivial tasks were not over-delegated under either B or C principal judgment. A powered holdout study (120 tasks) and harder tasks are required before any improvement claim. See limitations.md.
