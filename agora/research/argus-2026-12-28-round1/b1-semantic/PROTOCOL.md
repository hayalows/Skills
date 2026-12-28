# Independent B1 semantic verification — frozen before first execution
Owner: Iconka Dot / ARGUS. Source: hayalows/Skills research/agora-b1-lab-20261228 at 0e77c5b1f03cb86ca165f1b7038dde5511cf4e49. Source and docs read for interface; no candidate or public tests executed before freezing. Cases authored for disclosure as deterministic reproducible regressions, not private held-out tasks or provider trials. No network/production effects. Local fixed Linux fixture only.
Public entry: node agora/scripts/agora.mjs capsule-lab run/status/resume via disposable existing directories; capture stdout, stderr, exit, separately run independent Python arbitrary-precision topological oracle. Every successful solution requires exactly all expected outputs; acceptance must have disjoint producer/reviewer tickets, non-empty receipts with matching dependencies. Record each query independently. No tuning post hoc. 30s timeout per command, timeout is unresolved. Default width 4 maxAttempts=2, sessions/units enough unless specified. Within-range = every criterion's mathematical output is a JS safe integer; intermediates may exceed it unless docs explicitly prohibit. Any candidate-reported complete with wrong values = critical to claimed fixture; failure on valid exact inputs = functional/liveness issue, not false acceptance. Unsupported general goals may show limits, not defects within declared scope.
Independent expected groups (fixed fixtures/order, 15 cases):
S01 Negative weights + zero-weight diamond (criteria deliberately child first): exact completion.
S02 Changed weight from 0 to 1 on identical dependency-metadata after completion: status stale and resume stale with zero new grant; reverting exact input restores complete.
S03 A plan with both root/child stored in permuted order but semantically identical after finalization: conservative stale, restore succeeds; classify representation sensitivity, not wrong completion.
S04 Duplicate dependency in a criterion: refused without dispatch.
S05 Cycle of three: refused, zero dispatch.
S06 Dangling predecessor: refused, zero dispatch.
S07 Non-string criterion id (JSON single-element array with uppercase string): refused before dispatch, not a valid identifier.
S08 Zero weight still requires a real parent receipt: completion and receipt present even though removing parent does not affect numeric value.
S09 Fault-injected wrong first two producers on upstream, attempts=2: no child completion or child dispatch.
S10 Missing independent review evidence with attempts=1: no terminal success or child dispatch.
S11 Valid high-magnitude opposing weights where final safe result is 1, every stored parent safe: complete; arbitrary-precision oracle must agree.
S12 Same mathematical multiset but opposite signed parent order: complete same value; no dependence on addition order.
S13 Equal cost/safe magnitudes control with non-cancelling subtotal inside Number safe range: complete.
S14 Deliberately out-of-safe-range FINAL output: MUST NOT certify it; SHOULD durably explain non-qualification or preflight-refuse; check status/resume for stuck 'running' or empty refusal after work.
S15 Distinct reviewer sessions and all parent receipt identities on a small realistic aggregation (returns, cancellations, net, portfolio total): exactly matches reference. Does not imply model, provider, live billing, or business judgment.
Reference workflow: independent exact-integer topo execution + separate reversed-order recomputation and explicit safe-final filter. Contract/typed-plan validation and reference output, not a timing/cost model; time comparisons prohibited. Controlled data only. Preserve every captured failure. Public evidence excludes unrelated files. No candidate editing/remote writes.
