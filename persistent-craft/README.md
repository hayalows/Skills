# Persistent Craft 1.0.0

A portable execution discipline, not a native reasoning setting or autonomous scheduler.

Invoke: "Use Persistent Craft to investigate this claim until you recover the original source or establish why it cannot be verified." For builds, supply acceptance criteria; for monitoring, supply a cadence or event and end condition.

Works alongside Master Craft (routing), Personal Craft (quality), Deep Intelligence (research) and Agent Team Architect (delegation). Use one lead and avoid redundant workflows. No account IDs or secrets belong in checkpoints. Store task state privately outside this public repository.

Files: SKILL.md, references/reverse-tracing.md, references/continuity.md, templates/checkpoint.json, evaluations/scenarios.md, scripts/validate.mjs, scripts/save.mjs.

Run `node persistent-craft/scripts/validate.mjs path/to/checkpoint.json`. This checks structural completion gates only, not truth or model performance. Save checkpoints atomically with `node persistent-craft/scripts/save.mjs dest.json src.json`; it keeps a `.bak` backup. Schema version 2 templates require provenance fields (owner, revision, updatedAt), a finite budget, an authorization scope, and typed attempt and effect ledgers. Version 1 checkpoints still validate with the original rules.

## Sources and design rationale
- OpenAI Codex [persistent instructions](https://github.com/openai/codex/blob/main/codex-rs/prompts/templates/persistent_mode.md): scoped follow-up, meaningful updates and continuation.
- Anthropic [long-running agent harnesses](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents): incremental work, progress artifacts and end-to-end verification.
- Microsoft [resilient agents](https://learn.microsoft.com/en-us/azure/foundry/agents/concepts/long-running-agent-resilience): distinguish background execution from crash recovery and preserve side-effect state.
- [Durable execution](https://martinfowler.com/articles/durable-execution-agents.html): recorded steps and idempotency.

Original adaptation; no claim of native runtime equivalence. Scenario evaluations are proposed behavioral tests, not measured cross-model gains.
