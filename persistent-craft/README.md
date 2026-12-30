# Persistent Craft 1.0.0

When I come back to an unfinished job, I want to know what I can trust without starting over. If a report is drafted but a figure has no original source, save the draft and mark that figure as unverified. The next session can look for the source instead of writing the report again.

[Persistent Craft](SKILL.md) describes what to record. It does not keep a model running after the host stops.

Invoke: "Use Persistent Craft to investigate this claim until you recover the original source or establish why it cannot be verified." For builds, supply acceptance criteria; for monitoring, supply a cadence or event and end condition.

Works alongside Master Craft (routing), Personal Craft (quality), Deep Intelligence (research) and Agent Team Architect (delegation). Use one lead and avoid redundant workflows. No account IDs or secrets belong in checkpoints. Store task state privately outside this public repository.

Start with the [checkpoint template](templates/checkpoint.json) and the [resume guide](references/continuity.md). If a citation is missing, the [reverse-tracing guide](references/reverse-tracing.md) explains how to find the original. For an actual checkpointed run with a worker and a fresh reviewer, see the [Agora guide](../agora/USER-GUIDE.md).

Run `node persistent-craft/scripts/validate.mjs path/to/checkpoint.json`. This checks structural completion gates only, not truth or model performance.

## Sources and design rationale
- OpenAI Codex [persistent instructions](https://github.com/openai/codex/blob/main/codex-rs/prompts/templates/persistent_mode.md): scoped follow-up, meaningful updates and continuation.
- Anthropic [long-running agent harnesses](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents): incremental work, progress artifacts and end-to-end verification.
- Microsoft [resilient agents](https://learn.microsoft.com/en-us/azure/foundry/agents/concepts/long-running-agent-resilience): distinguish background execution from crash recovery and preserve side-effect state.
- [Durable execution](https://martinfowler.com/articles/durable-execution-agents.html): recorded steps and idempotency.

Original adaptation; no claim of native runtime equivalence. Scenario evaluations are proposed behavioral tests, not measured cross-model gains.
