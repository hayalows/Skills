# Independent V2 integration retest

**Both identified V1 counterexamples are corrected within the prototypes' stated synthetic local scope. This is not general conformance, production clearance, or proof of improvement over current Agora or conventional alternatives. No push.**

## Reproducible rerun

Copied V2 into a new temporary directory and ran the original and targeted commands with unique absolute output paths. Both protocol digests check; original V1 tests.py is byte-identical. Result: **18/18 original scenarios across two stores, plus 8/8 targeted scenarios (26/26 combined)**. Actual multiprocessing barrier race again granted the last slot to exactly one child per store (SQLite P; manifest Q); each loser was rejected for stale journal head, then for exhausted lifetime budget on refresh.

The author's retained initial V2 rerun reports 16/18. Its two failures occur in the original read-only subprocess fixture because the relative export path becomes invalid when the subprocess changes its working directory; JSON decoding then fails. This is a real harness failure (not a successful test) and remains on record. Using absolute output paths, both read-only cases pass. No fixture changes were required for this independent rerun.

## Independently replayed corrections

Runnable controls: independent_scope_controls_v2.py; results: independent_scope_controls_v2.out. Use the V2 prototype source as PYTHONPATH, then pass a new writable directory as the sole argument.

1. X admitted on A; owner revises to Z alone on B. Settle Z, compute current local proof, attempt global accept. Independently tested for both **reserved** X and **unknown** X after stop/resume. All four cases refuse acceptance with the precise global-exposure error, leave head/state unchanged and show current local proof ready but global completion false. Supplying synthetic exact settlement of old X then permits global acceptance without extra reservation. Exported read-only state exposes separate local-ready/reconciled/globally-complete flags (also exercised by the targeted fixture). This addresses the original integration finding.
2. X declared before any reservation. Both changed payload and changed scope are refused under the same ID, without mutation, on both stores. Dropping X and later restoring the identical declaration keeps its historical identity and admits correctly. The explicit identity contract is (id, scope, payload); the prior-effect acknowledgement list is separately bound to admitted evidence and can change before first admission. The targeted tests cover superseded reuse, changed predecessor authority and empty-contract rejection too.

## Residual scope

The strict finite formal model remains the separate 4,292-state/16,739-edge (including no-ops) experiment; its policy of reconciling all historical obligations before closure now agrees with this targeted implementation behavior. There is **not** a proof that executable traces refine the entire formal transition relation. E.g. formal terminal absence with fenced late execution is separate from the executable's limited, fixture-trusted committed witness; no genuine provider recovery/dispatch is tested. A review object in the prototype is computed, not independently and cryptographically authenticated. Caller authority and single-host storage are assumed. The two implementations share the same reducer, so agreeing outcomes are a tie between persistence backends, not a benchmark win or independent semantics implementation.

V1 review, findings and controls remain unchanged. Neither prototype was pushed.
