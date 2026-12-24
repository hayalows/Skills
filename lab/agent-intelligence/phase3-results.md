# Phase III results: scoring integrity, runtime hardening, calibrated benchmark design, budget proposal

Branch: `research/agent-intelligence-phase-3` (from `d826241`). Phase I/II branch preserved unchanged. No confirmatory experiment was executed in Phase III; per instructions, the budget proposal is presented first (section 5) and the confirmatory study awaits explicit approval.

## 1. Executive summary (plain English)

- **Are the improved agent skills genuinely better?** Not demonstrated. On 54 harder holdout tasks every configuration (solo, ordinary multi-agent, original skills, improved skills) scored identically. The original Phase II defects were in our scorer and checkpoint tooling, not in worker answers. After fixing the scorer, the same 216 artifacts still pass stricter semantic checks, so Phase II workers were genuinely correct; the tasks were simply too easy to tell the systems apart.
- **Which mechanisms contribute most?** Executable tooling, not prose: (1) a validator script every config could run equalized checkpoint validity; (2) principal disk inspection caught 5 missing/empty worker parts that self-reports claimed were written; (3) deterministic recomputation scoring caught integration bugs summaries hid; (4) checkpoint CAS + write lock now prevent stale/concurrent overwrites in code.
- **Which mechanisms waste resources?** Extra agent generations on tasks at ceiling: verifiers (21 Spark spawns in Phase II) caught zero worker defects in final artifacts; multi-agent configs cost about 2x spawns for identical outcomes. Mandatory checker loops and always-on teams are overhead unless tasks actually fail solo first.
- **When should I use a single agent?** Default: single agent for bounded, fully-specified tasks (the overwhelming majority measured). Add agents only when a task demonstrably decomposes into independent parts, needs independent verification, or solo attempts have verifiably failed.
- **When should I use multiple agents?** Parallel independent subtasks with disjoint files, failure-conditioned rescue (Track B in the design), and cross-model verification of high-stakes deliverables.
- **How many agents are economically justified?** Two workers + principal integration captured all measured benefit (which was nil beyond solo on these tasks). Beyond 2-4 agents there is no evidence of return in any phase so far. Adaptive stopping (fresh verifier only after a stated risk) beats fixed team size.
- **How much improvement does recursion provide?** Unmeasured beyond generation 2: repair generations were never triggered in Phase II (all first-pass verifications passed). Phase III runtime now supports safe revisioned retries, so a rescue experiment can measure it properly (Track B design below).
- **Can these skills extend an inexpensive model?** Tooling helps (validators, CAS checkpoints, disk verification). Prose skills alone showed no measurable extension. The honest claim today: executable mechanisms > instructions.
- **Default configuration:** single agent + equal tool access (validator/scripts) + principal artifact inspection; escalate to 2 workers + independent verifier only on demonstrated solo failure or pre-stated risk. That is config A-plus-tooling, cheaper than every multi-agent variant tested.

## 2. Scoring integrity (deliverable 2-5)

- Reproduced all three external defects by execution (adversarial wrong-reasoning PASS, multidisc swapped PASS, verify2 swapped PASS; all 10 adversarial keys are Reject).
- Scorer v2 (`phase3/score-holdout.mjs`, portable `--root`): adversarial recomputes total/threshold and rejects false relations; multidisc binds labeled capacity/total to recomputed values; verify2 binds category-to-value per line with MATCH/MISMATCH tokens; persist scoring is version-agnostic structural with validator as secondary metric.
- Validation (`phase3/scorer-validation.mjs`): **17/17** — 9/9 wrong submissions rejected (false acceptance 0), 8/8 valid alternatives accepted (false rejection 0), including alternative-format correct answers.
- Revised historical results: Phase II artifacts rescored 216/216 PASS under v2 (synth via recorded Spark verdicts). Phase I raw scorer uncommitted; Phase I results remain as adjudicated documents.

## 3. Runtime hardening (deliverables 6-8)

`persistent-craft/scripts/save.mjs` now implements: O_EXCL write lock with token-checked release (fail paths throw, finally always releases), strict lease parsing (malformed fails closed, owner exemption, expiry respected), revision CAS (stale refused, equal-divergent refused, equal-identical allowed, v2 dest without revision refused, v1 dest counts as 0), validate-before-commit (temp must pass validate.mjs), distinct refusal codes ([E_LOCKED], [E_LEASE_HELD], [E_LEASE_MALFORMED], [E_REVISION_REGRESSION], [E_REVISION_DIVERGENT_EQUAL], [E_REVISION_FORMAT], [E_DEST_UNPARSEABLE], [E_DEST_IS_DIRECTORY], [E_INVALID]). `validate.mjs` revision rule aligned (integer >= 0 or rev-NNNN).

Fault suite (`phase3/checkpoint-fault-tests.mjs`): **21/21 pass**, including concurrent divergent writers (exactly one accepted) and invalid-checkpoint refusal with dest unchanged.

Capability matrix (honest boundaries):

| Capability | Code | Prose/agent duty | Native host |
|---|---|---|---|
| Atomic checkpoint replace + backup | save.mjs | | |
| Revision CAS, stale-write refusal | save.mjs | bump revision each save | |
| Concurrent writer serialization | save.mjs lock | lease acquisition is operator action | |
| Structural validation | validate.mjs | run it before claiming valid | |
| Workspace/criteria-text drift on resume | | agent must check (documented) | |
| Timeout enforcement (async awaits) | evidence-workflow timeoutMs | set timeoutMs | sync code cannot be interrupted |
| Nested spawning | | | unsupported for built-in subagents; master-controlled only |
| Token accounting | DB records exist | | spawn returns do not expose tokens |

## 4. Calibrated benchmark design (deliverables 9-10)

Design (from specialist agent, summarized; full protocol in session record): 18 families (multi-file debugging, constraint scheduling, financial audit, data reconciliation, optimization-with-verifier, fabricated-citation research, long-horizon stateful, balanced adversarial, checkpoint corruption recovery, ambiguous spec, regression-trap feature, temporal/versioned reasoning, confounded analysis, fair allocation, long-document consistency, access review, adaptive querying, schema migration). Pools: dev 72 (burned by design), calibration 180 candidates screened solo with sequential Beta stopping (hard cap 450 solo spawns), confirmatory Track A 144 fresh sealed tasks at calibrated lever settings (routine 10% / moderate 25% / difficult 35% / very difficult 20% / frontier 10%; expected solo pass about 48%), Track B up to 72 calibration tasks screened 0/2-0/3 (failure-conditioned rescue, never pooled with A). Configs A-E plus strong-single S at equal token budget. Primary: D vs B on Track A, exact McNemar; n=144 gives about 85-90% power for 15pp at discordance psi <= 0.35, only 55-60% for 10pp (10pp needs about 270 tasks; out of scope unless reserve tranche triggers by pre-registered pilot rule).

## 5. Budget proposal (approval required before confirmatory spend)

Assumptions (planning estimates, to be replaced by pilot medians): Ember worker spawn 22k in / 5k out tokens = $0.0033; strong-single session 120k/15k = $0.0137; Spark verifier 18k/1.5k = $0.0289. Phase II DB-measured average was far lower ($0.553 / 409 sessions) because its tasks were tiny; Phase III tasks are larger, hence the conservative per-spawn figures.

- **Economical pilot (recommended next):** calibration screening (cap 450 solo spawns, sequential stopping, expected fewer) + 54 fresh tasks x 6 configs. About 740 sessions, **about $7**. Purpose: ceiling check (stop if solo pass >= 85%), discordance and token-median estimation. Pilot tasks burn to dev afterward; no efficacy claim.
- **Full confirmatory:** Track A 144 + Track B 72 tasks x 6 configs, rep 1 plus conditional rep 2 on discordant + 20% audit sample. About 4,100 sessions, **about $38-40**, hard cap proposed at $60. Programme total with calibration and pilot: about $50, about 5,600 sessions. The real constraint is principal integration labour and session count, not dollars.

No Phase III confirmatory execution was performed. Freeze condition for launch: scorer v2 hash frozen (this commit), skill texts frozen at bf2c10f (D) vs 0a579d2 (C), generator seeds sealed outside agent reach, pilot gate applied first.

## 6. Regression and preservation

Targeted suites after runtime changes: evidence-workflow 32/32, domain-benchmark 12/12, scheduler 12/12, template validates, scorer-validation 17/17, checkpoint faults 21/21. Full `npm test` comparison stands from Phase II (identical 24 pre-existing Windows failures; build fails identically pre-existing). Fingerprints updated only for deliberately changed save.mjs/validate.mjs via git blob hashes.

## 7. Limitations and next steps

- Tasks still may ceiling out; calibration is designed to detect that before confirmatory spend (pilot gate).
- Principal-as-integrator/verifier remains same-model and unblinded; cross-model Spark rubric scoring mitigates only semantic families.
- Token metering exists in DB but not in spawn returns; cost analysis should query DB per session in the pilot to replace estimates.
- Remaining 66 Phase II holdout tasks and the new 18-family pools are unexecuted; executing them is the proposed pilot, pending approval.
