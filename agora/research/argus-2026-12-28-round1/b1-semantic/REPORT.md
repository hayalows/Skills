# ARGUS B1 independent semantic review — 28 Dec 2026
**Author:** Iconka Dot, independent assurance; Memento leads implementation and release qualification. **Recommendation:** retain lab-only status, do not qualify general semantic reliability or real parallel deployment. Preserve B1 unchanged; fix the deterministic false rejection and durable error reporting in a separate candidate, then rerun fresh trials. Nothing here invalidates the prior wide synthetic timing result or implies a defect in the separate stable 1.0.11 runtime.

## Scope and denominator
Git branch research/agora-b1-lab-20261228 at **0e77c5b1f03cb86ca165f1b7038dde5511cf4e49** (published fixtures and notice; its documented source-only revision: 042ae80936af8de465a3ad1597d07f47c083c0bc). Fresh local clone, Node v24.24.0 on Linux. All tests ran the actual `node agora/scripts/agora.mjs capsule-lab ...` entrypoint; zero real provider dispatches. No candidate edits. A source-informed but output-blind preregistration is in PROTOCOL.md; its frozen SHA-256 was **9e6264a92621067db9db09290807e2a4a154b1b5d7094df650fc7cab986cd4a3**. It labels the pre-existing developer tests separately. New fixtures were created for disclosure as public regression examples; no private evaluation answers are present.

**15** distinct preregistered scenarios / **24** CLI invocations. **13/15 met strict MUST expectations**; **12/15 also met all stated desirable expectations**. The difference is S14 (safe refusal but misleading durable status). Seven of eight valid mathematical completion cases finished with every criterion value, producer/reviewer identity separation, and exact parent receipt references verified against an independent Python arbitrary-precision workflow; the eighth was a false rejection. No observed false success on these cases. Do not extrapolate a false-success rate. Repeated 4 targeted cases in fresh directories with **7 additional CLI invocations, 4/4 reproducing the original patterns**; not four additional independent cases. These are mathematical fixture and controller results, not claims about LLM accuracy, live operators, timing superiority, remote evidence integrity or arbitrary verification contracts. The Python comparator is a semantic reference, not a distributed timing baseline.

|ID|Scenario|Observed|
|--|--|--|
|S01|Signed non-topological diamond|Complete; 10 sessions, all 5 values and receipts correct.|
|S02|Owner changes one weight after completion|Status and resume both stale; restore exact plan returns identical 4-role receipt set.|
|S03|Reorder criteria, graph unchanged|Status and resume stale; restore exact plan recovers receipts. Conservative order-sensitive identity, not a wrong acceptance.|
|S04/S05/S06|Duplicate dependency, cycle, missing dependency|Three clean refusals, zero dispatches.|
|S07|ID supplied as a JSON one-element array rather than a string|**Unexpected dispatch:** blocked after one grant, two units held, no accepted result.|
|S08|Zero coefficient on a real prerequisite|Complete with required parent receipt.|
|S09/S10|Two wrong upstream artifacts / one review lacking evidence|2/2 block without child dispatch or terminal success.|
|S11|Opposing large terms; small term first|**False rejection:** two producer outputs 0 instead of 1; blocked, 26 sessions.|
|S12|Identical mathematical operands; opposite order|Complete with 1, 26 sessions.|
|S13|Control, subtotal always in safe range|Complete with 4,000,000,000,000,001, 26 sessions.|
|S14|Final result genuinely outside safe range|Correctly refused; **status still running**, 21 grants, two held; resume refuses again; status remains running.|
|S15|Synthetic net sales/returns/cancellations/portfolio DAG|Complete; 6 values and all parent identities match Python oracle, 12 sessions.|

## Findings and remediation
1. **High for accepted-input liveness; not false completion.** A 13-criterion DAG creates two safe 10^15 parent values from bounded plan literals, with coefficients +10 and −10 and another term +1. The mathematical sum is 1. A floating-point producer computes `(1 + 10^16) − 10^16 = 0`; the strict verifier correctly rejects it. Reordering to `(−10^16 + 10^16) + 1` succeeds. The error is deterministic and cannot be cured by retries. Root: candidate fixed synthetic producer uses Number reductions whereas the verification path uses exact BigInt. Use exact arithmetic for every intermediate and convert only once after a safe-range check. Add permutation-invariance metamorphic tests, varying signs and the order in which cancelling values are seen. Failure class: fixture/adapter arithmetic (not a model or scheduler problem).
2. **Medium for recovery and trustworthy status.** For an out-of-range final criterion, the exact oracle throws outside the controller's normal durable stop transition. Initial run and explicit resume exit with code 2 and a clear arithmetic error, but independent status before and after resume says running with a null reason, 21 granted sessions and two held units. No terminal success or automatic duplicate dispatch was observed. Preflight exact static fixture bounds, and/or persist a typed blocked/error transition with reconciled observed worker exit. Do not release reservations without adequate evidence. Status and resume must agree about what can progress. Failure class: controller lifecycle / task input domain, not model reasoning.
3. **Medium for input validation and stranded allocation.** Criterion IDs are meant to be strings, yet regex coercion accepts a one-element JSON array as an ID. One reservation/producer grant precedes a later witness check refusal; two units remain held. Require primitive strings in the schema for IDs and each dependency before reserving work. Reject ill-typed records with zero grants; extend fixture validation tests by JSON type. Failure class: task/controller boundary.

## Reproduce
In this report directory with Python 3, Node 20+, Linux flock, and the pinned repo checked out:
```sh
git clone --single-branch --branch research/agora-b1-lab-20261228 https://github.com/hayalows/Skills.git src
git -C src checkout --detach 0e77c5b1f03cb86ca165f1b7038dde5511cf4e49
sha256sum -c PROTOCOL.sha256
python3 reproduce.py --source src --out new-results
python3 reproduce.py --source src --out new-replication --cases S07 S11 S12 S14
```
Use new empty output roots. `results.json` includes every run, expected and observed numeric outputs, command status and exit; per-case stdout/stderr, plans, complete journals and role witnesses are preserved under evidence/ and replicate/ in the full local packet. Wall times are operational records only. Process IDs, UUIDs, receipts and timings vary. A fresh root changes exact paths but not the asserted results. No private model/inference/workload attestations; the verifier is algorithmically distinct here but not organizationally independent from the producer's developer.
