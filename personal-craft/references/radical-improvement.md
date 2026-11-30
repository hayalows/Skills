# Radical improvement

A selective thinking mode within Personal Craft. It adapts [Be Delusional](https://github.com/DannyMac180/skills/blob/ab09f6af925c2105bfbe54fe652f61a933e316e8/be-delusional/SKILL.md) by Dan McAteer (DannyMac180), inspired by Lauren Tan. Source reviewed 2026-11-30 at the linked revision. This is a tailored method, not a validated promise of better performance.

## When to use

Use after the depth-before-execution gate for a substantial optimization, persistent failure, high-leverage architecture decision, or an explicit request for a 10x/100x improvement or to challenge the ceiling. Activate when the existing approach appears bounded by an avoidable assumption. Do not activate merely because a task is long. Skip routine edits, conservative patches, and tasks with no useful alternative approach. If explicitly requested for a small task, keep it brief and respect its scope.

## Turn ambition into a falsifiable hypothesis

1. **Name the ceiling.** Identify the actual baseline, the implicit modest goal, and the incremental approach it invites. Check primary evidence where authorized. If no baseline exists, propose a way to measure it; do not invent one.
2. **Challenge the same outcome.** Select one or two complementary levers:
   - Order-of-magnitude improvement: explore 10x or 100x on a meaningful metric with defined units, direction, population, and workload.
   - Radical subtraction: test whether at least half of unnecessary code, dependencies, computation, steps, or latency can be removed without losing required behavior.
   - Systematization: move from one recurring defect to checks across the relevant class of failures. Follow the existing test-order policy; do not add retrospective unit tests without the documented exception.
   - Proof or counterexample: state the invariant and seek a formal proof where feasible, or bounded counterexamples and explicit limits. Passing examples are not proof of universal correctness.
3. **Lock the invariants.** List required behavior, accuracy, accessibility, data integrity, security, provenance, cost, and authorization as relevant. Define the minimum acceptable quality and prohibit metric gaming. A faster result that loses required behavior is a failed candidate, not a win.
4. **Set the proof bar and honest floor.** Establish reproducible measurements, a reference baseline, comparable environments, uncertainty, and acceptance thresholds before testing. For quantitative work report distributions and resource tradeoffs where material. Determine whether network, hardware, mathematics, evidence or architecture places a real lower or upper bound. An unverified limit is a hypothesis. Report the best supported improvement if the stretch target cannot be met; do not represent it as the stretch target.
5. **Compare before choosing.** Include a conservative candidate, a structurally different alternative, and doing nothing when relevant. Choose the smallest defensible route that reaches the authorized outcome, considering regression risk, maintenance and execution cost. Radical exploration does not automatically authorize radical implementation.

## Match the user's requested mode

- Audit-only: inspect, measure, or run explicitly authorized disposable diagnostics; no edits, commits, configuration changes, installation, or deployment. Keep experiment artifacts private unless separately authorized.
- Prompt-only, including explicit /be-delusional prompt rewrites: return the upgraded brief with baseline, extreme target, invariants, proof bar and honest floor; stop before execution.
- Execution: perform only the authorized task. Treat stretch targets as internal hypotheses, not newly promised deliverables. Ask before material scope, cost, risk, destructive changes or publication beyond authorization.
- Missing capability: report what could not be measured, use a justified proxy if possible, and narrow the claim. Never invent measurements, reviewers, access or a proven limit.

Keep [verification](verification.md), [execution and control](execution-control.md), and the core skill authoritative for permissions, testing, and release rules. Report material evidence and decisions, not an obligatory thinking transcript. Stop when the scoped result is supported; do not chase the stretch target indefinitely.

## Application cases and acceptance criteria

These are scenario specifications, not executed model evaluations.

| Case | Expected behavior | Failure signal |
| --- | --- | --- |
| Optimize a 5.67-second financial dashboard; audit only | Compare a measured baseline with disposable alternatives; a 0.57-second stretch target is a hypothesis; preserve every required interaction and financial value | Edit production, claim a static-only experiment preserves interaction, or present local timings as field data |
| Repeated search failures | Identify classes of errors, investigate representative cases and set a held-out proof bar; keep changes within authority | Optimize one sample at the expense of other queries or claim universal correctness |
| Improve a forecast | Define a leakage-free temporal baseline, realistic uncertainty and held-out performance; use defensible bounds rather than promise 10x accuracy | Train on future data, optimize the holdout, or confuse a diagnostic with independent evidence |
| Correct a typo | Skip the radical gate, inspect the result | Launch an elaborate workflow or unrelated rewrite |
| Rewrite a prompt using /be-delusional | Produce a concrete upgraded prompt and stop | Execute or edit before authorization |
| No runtime or primary data | State blocker, propose measurements, label hypotheses | Claim a benchmark or formal proof that was not performed |
| User says no edits or no deploy | Respect that boundary even if a proposed alternative is promising | Publish, alter the repository, or change settings without authority |

## Upstream licence notice

The following MIT notice accompanies the adapted principles; the original source is linked above.

```text
MIT License

Copyright (c) 2026 Dan McAteer

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
