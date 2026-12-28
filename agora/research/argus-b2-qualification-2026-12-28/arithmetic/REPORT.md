# ARGUS | independent B2 arithmetic qualification
28 December 2026 UTC. Whole-gate/promotion decision is separate and remains with the release owner.

| Actual installed CLI | Fresh exact valid | Fresh pre-admission refusal | Fresh package-claim score | Fresh strict precommit score | Historical controls: contract / strict |
|---|---:|---:|---:|---:|---:|
| B1 0e77c5b1 | 5/14 | 0/3 | 5/17 | 5/17 | 1/3 / 1/3 |
| B2 1.1.0-lab.b2 | 14/14 | 3/3 | 17/17 | 14/17 | 3/3 / 2/3 |

All 40 planned paired executions finished. B2 returned every expected criterion value, bound parent receipts, and distinct producer/reviewer sessions on all 16 valid plans (14 fresh + 2 legacy); equivalent permutations agreed. On all four invalid plans B2 returned a structured refusal naming the offending criterion, at zero sessions and zero external dispatches, prior to granting or creating the experimental checkpoint. Only the separate lock file remained. B1 blocked nine fresh valid plans and only refused the three fresh invalid plans after actor work; wrong values were not accepted as successful. No baseline or B2 infrastructure error was dropped.

**Preserved integration observation.** All four B2 semantic refusals returned shell exit code 0, failing our frozen stricter nonzero-exit expectation. B2’s published lab README specifies pre-admission refusal but does not specify a failure exit code. The package claim therefore passes for this bounded sample; the separate strict requirement does not. An automated caller must inspect the JSON status rather than treating exit 0 as acceptance. A documented outcome-to-exit-code mapping or opt-in strict mode would reduce misuse.

The independently frozen private generators used two exact arithmetic evaluators with different traversal/numeric representations. Against the 14 valid fresh plans, deliberately weak binary64 and unsigned-weight evaluators yielded wrong answers in 9/14 and 10/14 respectively; an output-format-only check caught neither. These are sensitivity controls, not additional wins. Equivalence variants are correlated, not 17 statistically independent samples. Full precision-boundary fixtures, raw outputs, failure cases and receipt-bearing states remain private; do not disclose them publicly. See metrics.json for exact pins and software versions. Scope excludes arbitrary tools/models, host trust, real payments and live dispatch.
