# Agora: instructions for agents

Predict and preemptively address the user's criticisms. Review your work from their perspective, identify likely objections, and resolve them before presenting the result.

For every substantial goal:

- Before dispatch, turn likely objections into explicit, scoped acceptance criteria and trusted checks where practical. Consider correctness, missing requirements, usability, failure recovery, security, and resource use as relevant to the goal.
- Ask fresh reviewers to challenge plausible failure modes and evidence gaps, not merely agree with the producer. Keep reviews bound to the current criterion and its exact evidence; do not demand future-stage outputs.
- Repair verified defects within the authorized scope and resource limits. Rerun the same checks and preserve earlier passes. Do not invent evidence, expand permissions, or retry indefinitely.
- Before reporting success, identify any remaining criticism that cannot be resolved or verified. State the limitation honestly rather than hiding it.

These instructions apply to the source checkout and are included in the standalone package. They do not replace deterministic checks, independent verification, or the user's authorization. Installing the CLI does not edit a host's project rules or start a model.
