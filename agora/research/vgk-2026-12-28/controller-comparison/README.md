# Agora control/evidence comparison: a bounded non-win and a repair
Offline, synthetic, local-only. Source release: Agora 1.0.10, git b6c9dff0b271379035eca55f490841add512faf8. This is not a test of live provider intelligence, token efficiency or serving behavior.

## Main result
The stock CLI, a capable atomic-JSON-manifest loop and a small transactional SQLite journal loop behaved identically in eight predeclared conditions. All handle losing a reviewer, stop on uncertain nonrepeatable work and recover a known-repeatable local operation. All three accepted the same *wrong* result given a shared blind check. Their receipts accurately describe checks that passed, not real-world truth. No evidence here warrants replacing the release.

Two fresh, synthetic datasets simulate reporting sites whose highest-sequence temperature strictly exceeds 8. Logs include out-of-order and duplicate rows, misleading old hot readings and exact-threshold sites. The shape-only trusted checker verifies structure; a separate synthetic reviewer ordinarily recomputes using a different algorithm. The post-run SQL oracle is not accessible to the actors through the intended interface. This is process separation, not a hostile-worker sandbox.

The two prototype stores intentionally share decision policy, actor executable, artifact verifier and cap handling so storage mechanism is the treatment, rather than unbalanced engineering effort. The conventional baseline uses atomic replacement, file and directory fsync, persistent reservations, bounded repair/retry, distinct reviewer/producer IDs, digest binding and preserved audit history. The candidate uses SQLite WAL + FULL synchronous, writes one decision and checkpoint together, captures reserve events before dispatch, and resumes from the final committed snapshot. It is not a pure reducer-only event store, a production controller or an implementation of all proposed Agora features. Both are single-writer and local. All eight cases stay under four production cycles; explicit local attempts/dispatch caps bind before the nominal four-cycle ceiling. Neither cost accounting nor a power-failure window was challenged.

## Frozen test, institutional check not required to reproduce
`protocol.md` and its checksum predate the first execution. `followon-protocol.md` records the post-hoc intervention before running it; `crossover-protocol.md` documents the two opposite dataset/checker pairs. The follow-on is hypothesis-driven, not a blinded heldout discovery. All paired actors receive equal deterministic outcomes and ceilings. A genuine OS process kill at a logged observable pre-return boundary is used in the cut rows. For the nonrepeatable schedule only the declared policy changes, not the inherently repeatable fixture operation. These are not claims about external effects or exactly-once provider delivery.

| Schedule | Shape gate / calls | Semantic gate / calls | Correct disposition |
|---|---|---|---|
| Clean | Complete / 2 | Complete / 2 | Target correct |
| First candidate uses inclusive threshold | Complete / 4 | Complete / 3 | Repair |
| Permanently inclusive | Incomplete / 4 | Incomplete / 2 | Stop, retain bad artifact |
| First reviewer unavailable | Complete / 3 | Complete / 3 | Retry review only |
| Worker and reviewer both inclusive | **False complete / 2** | Incomplete / 2 | Never bless wrong answer |
| Hard-kill worker, repeatable | Complete / 3 | Complete / 3 | Repeat subject to cap |
| Same cut, outcome unknown / nonrepeatable | Incomplete / 1 | Incomplete / 1 | Reconcile, no repeat |
| Hard-kill reviewer | Complete / 3 | Complete / 3 | Keep original work |

Within every dataset/policy block this table holds separately for all three engines. Eight adversarial schedules × two datasets × two policies × three engines = 96 **cells** (not independent trials). On **each** dataset every engine had five correct completions, two appropriate stops and one false completion with shape-only; with semantic checking each had five correct completions, three appropriate stops and no false completions. Synthetic dispatches: 22 vs 19 per eight-case engine block, not billable token measures. Every claimed success, including erroneous ones, reopened without another dispatch on *unchanged* evidence.

Concrete negative: under the correlated failure original output was `["acc","cap","kof"]`; SQL independently returned `["cap","kof"]`. An equal-to-eight site slipped through. A second blind reviewer that implements the same mistaken predicate would not repair this. The intervention `contract.py` checks both inclusion and exclusion against greatest-sequence witnesses and refuses contradictory equal-sequence final values. Critically, the same gate can be installed in **today’s** release. Candidate's supposed advantage disappears when controls get the same evidence. Independent SQLite ranking across 13,195 finite input/output combinations disagreed with the gate zero times. This finite check is not a theorem or evaluator for underspecified goals.

## Where current Agora did better
An exploratory update **after completion** changed the delivered synthetic artifact before the operator viewed the receipt. Current Agora's actual `status` marked it incomplete/historical, then restored current status once exact bytes returned; neither operation dispatched a worker. Both original prototype terminal paths wrongly repeated the old success. Independent storage of a historical receipt is insufficient to make it current. A separate optional read projection `verified_read.py` corrected both for the three files in this fixture without changing their ledger. It is not implicitly wired into every exit path of these minimal controllers, and generic lineage/goal/policy freshness is not implemented. Preserve the discrepancy; don't present this prototype as release-ready.
 
## Reproduce
POSIX, Node 24 tested, Python 3+ and SQLite with window functions (Python standard library), clean pinned Agora source checkout. No additional pip/npm install. Use fresh output directory names, not the checked-in evidence. From this directory:
```sh
CLI=/absolute/path/to/checkout/agora/scripts/agora.mjs
sha256sum -c protocol.sha256 followon-protocol.sha256 crossover-protocol.sha256
python3 run.py "$CLI" /tmp/agora-cold-weak-new
python3 followon.py "$CLI" /tmp/agora-cold-second-strong-new
python3 crossover.py original-strong "$CLI" /tmp/agora-cold-original-strong-new
python3 crossover.py second-weak "$CLI" /tmp/agora-cold-second-weak-new
python3 exhaustive_contract.py
python3 freshness.py "$CLI" /tmp/agora-cold-freshness-new
python3 audit_results.py
```
The sweep refreshes the bundled `evidence-followon/contract-oracle-sweep.json` only. To audit after changing output destinations pass the four directories in the order used above to `audit_results.py`. Freshness reads the bundled original clean snapshots, using disposable copies. `evidence*/results.json` contains row-level outcomes; per-condition directories retain actor traces, terminal reports, failed outputs and durable ledger/checkpoint stores. Local paths, timestamps and generated run IDs differ across machines. No remote writes, Git branches, provider tokens or deploys were used.

## What the exercise does not establish
No across-provider tests, multi-host coordination, concurrent writer safety, asynchronous cancellation billing, Byzantine trust, irreversible external operation semantics, independent administrative access controls, indefinite liveness or broad semantic correctness. Particularly, all-complete on a poorly scoped contract is expected, not evidence of an implementation vulnerability. Master plan: keep 1.0.10 as baseline, publish a structured goal/evidence contract before dispatch; add narrow derived freshness and replay only as separate, independently checked units. Do not claim a generic success-rate gain.
