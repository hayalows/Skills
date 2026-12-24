# Limitations and future research

Phase II supersession note (Dec 2026): items 2 (token observability) and 3 (same-model verification) below describe Phase I conditions. Phase II used cross-model Spark verifiers for SYNTH rubric scoring and equal validator/tool access across configs, and DB records later showed token/cost fields are stored at session level ($0.553 total measured by the final verifier) even though spawn-tool returns do not expose them. The 4-task holdout reference in item 6 is likewise superseded by the 54-task executed subset in phase2-results.md. Remaining items still apply.

## Environment limits (measured, not assumed)

1. **No nested spawning.** Built-in OpenCode subagents (`general`, `explore`) cannot launch further subagents. Custom-agent leads spawned zero children in 8 pilot runs. Recursive orchestration therefore has to be master-controlled: the principal spawns each generation directly. Depth beyond 1 requires a harness whose child sessions expose spawn tools, which this one does not as configured.
2. **No token observability.** The parent session cannot read per-child token usage. All token and USD fields in the ledger are null. Cost comparisons use spawn counts and list prices only. A harness with session usage export would enable true cost-per-success accounting.
3. **Same-model verification.** Every verifier in this experiment ran on the same model as the workers (inherited). Verifier PASSes therefore show correlated review, not independence. Cross-model verification (different provider) is supported by the harness model parameter and was proven mechanically in earlier demos (Spark 1.3 and Wonder subagents spawned from an Ember lead), but was not used in the scored experiment to keep configs comparable. Any production claim of independent verification needs a different model or a human.
4. **Ceiling effects.** All 12 stratified tasks were easy enough that A, B, and C all produced correct deliverables. The experiment discriminated configs only on checkpoint validity (persistent tasks) and spawn counts. Harder tasks (the full 72-task suite, especially hard variants and categories not sampled here: conflict, reassign, recursive_gen, orchestrator_wrong) are needed before any capability claim.
5. **Principal leakage.** In master-controlled B and C, the same principal decomposed both. B (ordinary) benefited from principal judgment formed by the same skills. C vs B therefore isolates packets, frozen rubrics, verifier spawns, and checkpoint discipline, not decomposition wisdom. A cleaner design needs different principals or blinded decomposition, which this harness cannot enforce.
6. **Holdout size.** 4 holdout tasks. Contamination-controlled (authored after skill edits, stored outside the agent sandbox, never used for tuning) but far below the 120-task design in methodology.md. No statistical claim is possible at this size.
7. **Stateless ai-ops router.** A Checker emitting a valid round=1 forever still loops. The fix guarantees termination for missing/invalid rounds and malformed scorecards only. Runner-level loop caps are required in production.
8. **Synchronous code evades timeouts.** The evidence runtime deadline bounds async waits only. Busy-looping synchronous worker code cannot be interrupted in-process.
9. **Windows-only evidence.** Full-suite failures are Windows CRLF/hash artifacts, identical before and after. Linux CI behavior was not measured.

## What would change the conclusions

- A 120-task paired holdout run (A/B/C, same model) with token observability: powered for roughly 15-point pass-rate effects. Smaller effects need 200+ tasks.
- Cross-model verifiers for config C: tests whether verification catches errors that same-model review misses.
- Tasks above the ceiling: multi-hour, ambiguous, or adversarial tasks where solo agents plausibly fail. The current suite's hard variants are the place to start.
- A harness with nested spawning: retests whether lead-controlled recursion beats master-controlled orchestration on identical tasks.
- Repeated runs (2-3 reps) on discordant tasks only, to separate stochastic flips from systematic config effects.

## Explicit non-claims

This work does **not** demonstrate that the agent skills improve collective intelligence, task success, or cost per success. It demonstrates: (1) master-controlled orchestration executes real multi-agent work with harness-verifiable participation; (2) persistent-craft v2 tooling (template, validator, save script, explicit instruction) produces validator-valid checkpoints where unaided prompts produced invalid ones (2 of 2 persistence tasks, C only; confounded by C-only tooling access and judged by the branch's own new validator, and the pilot showed A/B also succeed when told to run the validator); (3) ai-ops-team live-run bugs are fixed with logic tests; (4) no regressions against the repo baseline on this machine.
