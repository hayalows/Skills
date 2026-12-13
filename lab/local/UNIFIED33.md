# 3.3 research and release criteria

Baseline: Master Craft 3.2.0, 420ff25b96eb4e7b08fb5fbd4b90d8fc12f88ff9. Parents: PR 22 at 8a4789a and Astra's multi-goal research at 4a63d51. Tests for the new selector and installed entry were committed first at 52962bf. Integrated code: fcf214a1ae497948d1ecff060881c6714a8b43f8.

## Radical Improvement hypothesis

The six-file context limit and round-robin allocator can waste shared evidence. Preserve every nonempty goal's first result and six-file cap; preserve the original scope, existing specialist assets, model and execution safeguards. Start from the prior selector, then accept bounded swaps that improve the lexicographically sorted per-goal candidate counts, breaking ties by reciprocal ranks. This proves monotonicity for the **proxy** relative to the initial selection (up to the floating-point comparison tolerance). It is not a proof of relevance, a global optimum, a token reduction, or better finished work. Empty rows remain uncovered. With a single goal preserve the original order.

The first synthetic counterexample yields candidate counts 2,2,2 versus 3,3,4, and reciprocal utility 4.5 versus 5.25. A deterministic V8 component harness (seed 31733, LCG 1664525/1013904223, 4096 synthetic cases, 2–6 goals, 5–18 possible files, 0–6 ranked files per goal) on Dec 13 2026 reported 1077 improved, 3019 tied, zero observed regressions or first-hit/budget violations. Sum of minimum counts 7547 to 7850. Sum reciprocal utility 23243.2333 to 23356.3167. 199 ms for this run including data generation and both selectors; not an inference speed claim.

## Real tests

Run node --test lab/local/coverage33.test.mjs lab/local/unified33.test.mjs lab/local/local.test.mjs lab/local/unified.test.mjs in a clean full clone. The installed CLI tests use scratch directories, remove them after exit, test checked resource hashes, partial workflow proposals, read-only scope, wrong-index fallback and direct abstention. No provider calls or real writes.

Run node lab/local/compare33.mjs ROOT PIN [INDEX] against a verified professional installation. The historical paired retrieval benchmark compares selectors on identical ranked lists with an unchanged library and CPU model. It cannot demonstrate unseen-task generalisation. No model weights are trained or changed. Keep the 3.2 installation unchanged. Record actual results rather than assuming proxy gains improve relevance. If relevance regresses, retain round-robin as the default and make the optimiser opt-in.

Production adoption requires successful full CI on the actual candidate, independent review before merging, real installed entry tests, no material security or scope issues, evidence for any claimed ranking improvements, and a fresh verified 3.3 install and site manifest. No auto-release based on the version string alone.

## Windows replay on ICONKA (Dec 13, 2026)

Read-only run of research checkout 2d5772f against the existing verified 3.2.0 pack and MiniLM index. Raw output saved in the separate research folder. Same rankings, labels and six-slot cap for both allocators. Results:

| Dataset | Pairs | Lexical both goals (old/new) | Hybrid both goals (old/new) | Hybrid individual goals (old/new) |
|---|---:|---:|---:|---:|
| transfer3 | 35 | 18/18 | 25/25 | 58/58 |
| frontier | 38 | 11/11 | 19/19 | 55/55 |

No pair gains or losses for the swap selector relative to Astra's round robin. The earlier single-query 3.2 baseline was 19/73 joint successes across these recombined pairs; both multi-goal selectors achieve 44/73. This replay supports preserving measured retrieval quality on these exposed labels; it establishes no extra relevance gain from the optimisation itself. Hybrid batch durations 3317 and 2935 ms include ranking and comparison, not per-request latency. Lexical batch durations 1484 and 1521 ms. The local 3.2 installation was not replaced.

A V8 harness of the integrated host validation and timeout path passed 14 diagnostic checks, including wrong source digest, missing evidence, invalid goal, cycles, writes, invalid proposal, valid proposal, direct-answer abstention and fallback. A 100 ms deadline returned after 101 ms. Host callbacks were simulated, not live service authentication.

## Combined work acceptance

Run node lab/local/work33.mjs from a clean full checkout after installing fonttools (set PYTHON to the interpreter if needed). The fresh installed advisor must find exact glyph and poster checkers for two explicit goals within six candidates and bind them to trusted file digests. The host then explicitly selects those checked scripts, checks two fonts and external vs self-contained SVG fixtures, confirms the supplied file is unchanged, and revalidates the entire pack. This is a bounded actual execution check, not an autonomous general-purpose agent benchmark. CI records actual results. No production service or user data is touched.

## Windows portability finding

The fresh specialist-work fixture passed Linux CI but failed on the separate Windows research checkout at 418963c: no type.json was produced. A direct read-only reproduction against the existing 3.2 Goldweight tool showed Python's CP1252 stdout could not encode Ghanaian glyphs (UnicodeEncodeError, exit 1). The harness had mistaken that code for the intended negative glyph check. The fix explicitly selects UTF-8 mode for Python specialist/encoder launches and requires stderr-free expected exit results. No specialist source, pack approval or existing installation is modified. Repeat the Windows fixture before release.

## Independent review correction

Codex identified a state-transition defect: after the first proposal marked a goal `proposal`, subsequent alternatives lost that goal association and the host rejected the whole response. The installed-advisor-to-host regression was added first in b64b7b2. Preserve goal associations for all competing alternatives, exclude only goals with existing primary candidates, and omit empty-goal alternatives. A proposal never means that the objective has been completed.
