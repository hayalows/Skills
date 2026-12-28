# V2 local integration refinement
**Original V1 is retained separately.** This directory is a new candidate snapshot, not an upstream release or deploy. Independent review found local-readiness vs fully reconciled-seal mismatch and mutable pre-admission intent identity. V2 tightens both. See protocol-v2.md (frozen before execution).

## Explicit state distinctions
- `proof(s)`: a proof *binding* for the present declared goal, with all its individual required latest scope effects settled; local readiness, not global acceptance.
- `fully_reconciled(s)`: initialized run, and all its admitted lifetime effect records committed (including those of earlier and disjoint revisions). Pending and unknown records are both unresolved.
- `global_complete(s)`: not halted, fully reconciled, and accepted exact current proof; no ambiguous global-success label for a merely ready goal.
- `accept`: conservatively refuses any unresolved lifetime exposure even if local proof ready. No external reconciliation is implemented; synthetic settlement represents the witness-hook role.
- `declared_intents`: persistent map of unique owner-issued logical ID to canonical digest of stable scope/payload/id, registered at first owner declaration. Removing or superseding a goal does not release its historical ID.
- Predecessor acknowledgements (`after`) are distinct revision authority rather than operation meaning. They can be corrected before admission. Reuse/proof after admission additionally requires the recorded predecessor set, and latest effect on overlapping scope.

## Evidence
| Test set | SQLite + strong conventional manifest |
|---|---:|
| All nine existing tests, unchanged source, absolute directory | 18/18 |
| Disjoint local-ready seal blocked by old reserved or unknown X; eventual synthetic reconciliation | 2/2 |
| Previously declared, unadmitted ID payload/scope reassignment denied across omission | 2/2 |
| Superseded ID cannot mutate or be reused | 2/2 |
| Modified predecessor authority cannot reuse committed ID; empty contract denied; exact original reuse works | 2/2 |

Results: `evidence-v1-rerun-absolute/results.json` and `evidence-targeted/results.json`. Both stores agree; no architecture superiority claim.

Preserved failure: first rerun used a relative output directory (16/18, two export checks fail). Old byte-identical test runner changes cwd for standalone verifier while supplying a path relative to its former cwd; the same packet verifies via absolute path. `evidence-v1-rerun` preserves failure, and each failed export directory includes `cwd-path-diagnosis.json` capturing the actual FileNotFoundError and successful absolute-path standalone return. It is a genuine runner portability limitation, not evidence either engine can dispatch offline. Use fresh **absolute** directories for both suites.
 
## Reproduce
From this directory:
```sh
sha256sum -c protocol.sha256
PYTHONDONTWRITEBYTECODE=1 python3 tests.py /tmp/agora-integrated-v2-rerun-NEW
PYTHONDONTWRITEBYTECODE=1 python3 targeted_tests.py /tmp/agora-integrated-v2-targeted-NEW
```
`tests.py` is byte-identical to V1. Do not overwrite frozen evidence. Both checkers are deterministic on POSIX Python 3; concurrent last-slot winner nondeterministic. No provider calls, remote effects, source pushes or secrets.

Limits remain those of V1: trusted single-host caller, explicit finite synthetic scopes, no natural-language conflict inference, external authority authentication, independent real effect receipts, multi-host/transaction guarantees, spend reconciliation, throughput or power-loss testing. This is only a finite effect-semantics educational prototype. Offline verifier names a *historical* anchor and has no current authority. Verification depends on a genuinely trusted out-of-band anchor. Neither a successful run nor a checksum establishes production readiness.
