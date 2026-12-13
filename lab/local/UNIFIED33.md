# 3.3 research and release criteria

Baseline: Master Craft 3.2.0, 420ff25b96eb4e7b08fb5fbd4b90d8fc12f88ff9. Parents: PR 22 at 8a4789a and Astra's multi-goal research at 4a63d51. Tests for the new selector and installed entry were committed first at 52962bf. Integrated code: fcf214a1ae497948d1ecff060881c6714a8b43f8.

## Radical Improvement hypothesis

The six-file context limit and round-robin allocator can waste shared evidence. Preserve every nonempty goal's first result and six-file cap; preserve the original scope, existing specialist assets, model and execution safeguards. Start from the prior selector, then accept bounded swaps that improve the lexicographically sorted per-goal candidate counts, breaking ties by reciprocal ranks. This proves monotonicity for the **proxy** relative to the initial selection (up to the floating-point comparison tolerance). It is not a proof of relevance, a global optimum, a token reduction, or better finished work. Empty rows remain uncovered. With a single goal preserve the original order.

The first synthetic counterexample yields candidate counts 2,2,2 versus 3,3,4, and reciprocal utility 4.5 versus 5.25. A deterministic V8 component harness (seed 31733, LCG 1664525/1013904223, 4096 synthetic cases, 2–6 goals, 5–18 possible files, 0–6 ranked files per goal) on Dec 13 2026 reported 1077 improved, 3019 tied, zero observed regressions or first-hit/budget violations. Sum of minimum counts 7547 to 7850. Sum reciprocal utility 23243.2333 to 23356.3167. 199 ms for this run including data generation and both selectors; not an inference speed claim.

## Real tests

Run node --test lab/local/coverage33.test.mjs lab/local/unified33.test.mjs lab/local/local.test.mjs lab/local/unified.test.mjs in a clean full clone. The installed CLI tests use scratch directories, remove them after exit, test checked resource hashes, partial workflow proposals, read-only scope, wrong-index fallback and direct abstention. No provider calls or real writes.

Run node lab/local/compare33.mjs ROOT PIN [INDEX] against a verified professional installation. The historical paired retrieval benchmark compares selectors on identical ranked lists with an unchanged library and CPU model. It cannot demonstrate unseen-task generalisation. No model weights are trained or changed. Keep the 3.2 installation unchanged. Record actual results rather than assuming proxy gains improve relevance. If relevance regresses, retain round-robin as the default and make the optimiser opt-in.

Production adoption requires successful full CI on the actual candidate, independent review before merging, real installed entry tests, no material security or scope issues, evidence for any claimed ranking improvements, and a fresh verified 3.3 install and site manifest. No auto-release based on the version string alone.
