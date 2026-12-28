# Evidence kernel experiment (frozen v1)
A deliberately small offline certificate verifier, not an orchestration implementation. Its
goal is a neutral decision after receiving candidate outputs from any agent/provider: should
this *specific* release be called CURRENTLY VERIFIED? Original goal and required DAG are pinned;
a proposal cannot replace the pin, drop a required node, or produce its own integration seal.

## Reproduce
Use Python 3.9+ and standard library only. No external dependency, checkout, payment, host or
provider calls. Run in a copy to preserve released output bytes:
```
sha256sum -c PREREG.sha256
python3 test_suite.py
sha256sum -c reproducibility.sha256
python3 -I kernel.py evidence/01-package.json evidence/01-trusted.json
python3 -I kernel.py evidence/11-package.json evidence/11-trusted.json
```
The last command should return an EXPIRED current result, VERIFIED history, and exit status 1.
A zero exit means current mechanical verification **only relative to externally provided policy
and facts**. Every fixture has a synthetic package and a separately supplied exemplar of the trusted
inputs for reproduction. Packaging them together here is convenient for repeating the experiment,
not a secure way to distribute or establish trust in both together. Replacing both files changes
the question. A production consumer must independently obtain the expected goal and release hashes
and current context/clock/effect state from trusted sources, e.g. an owner-configured read-only
publisher; ledger authentication, key custody and fresh-snapshot delivery were not built.

## Algorithm
The frozen DAG normalizes an integer batch then classifies its total against a boundary. Each
receipt binds the goal, step, candidate digest, attempt, revision, input/checker-version context,
upstream receipt digests, permitted distinct producer/checker/reviewer identities, and validity
interval. A third integration receipt binds *both* prior decisions and explicitly checks the
actual combined audit-row value. It requires a separately designated integrator. The external
fact view supplies authoritative status for the toy synthetic-ledger effect. A pure check of
the packaged issuance snapshot reports then-valid history; a separate identical check of the
supplied current context reports whether the certificate is still usable now. A mismatched
external pin makes the alleged history untrusted. This is a checker, not an event ledger or a
new signature scheme. The wire format is constrained task-specific JSON, not a universal DSL.

## Findings
16/16 preregistered fixture outcomes matched their *mechanical expectations* for the kernel
and independent conventional full-manifest signoff implementation. All 16 were replayed with
a copied verifier and files in a fresh directory with Python isolated mode. Repeating the entire
suite reproduced byte-for-byte identical results.json. Neither implementation beat the other
on correct acceptance in these cases. Four accepted: clean, genuinely reissued revision, clean
replay (not an independent semantic task), and **one wrong**. Twelve withheld. Nine distinct
fixture definitions (IDs 2-10) explicitly test stale/incomplete/relaxed/unknown paths; 11-13
add expiry, changed candidate and replacement checker. Changed input with *unchanged numerical
total* and changed checker version still invalidated current claims. An unsealed historical
candidate, an externally pinned valid past release and an untrusted mutated package are distinct.
Read results.json for exact status/reason and historical result per fixture.

The weakness is intentional but real: the trusted task policy encoded `total >= 10` although
the user meant `total > 10`. At exactly ten, all parties, mechanically independent identities,
and the integrated checker accept `true`; an independently interpreted human oracle expects
`false`. Each implementation has **one false acceptance on this suite**. Sixteen matched
predictions is NOT 16 successes against the user's intended semantics. Honest conclusion:
evidence completeness can distinguish proof currency from history; it cannot repair the
meaning of an incorrectly specified contract. Reconciliation of original intent with an
independently constructed boundary table is a possible mitigation, not a demonstrated solution.

## Limits
The conventional comparison rechecks a strong pinned manifest with the same artifacts, identities,
DAG and context. It implements its checks separately from the kernel, sharing canonical byte
encoding and fixture construction, and reports only an acceptance boolean. This is modeled
checklist behavior, not observed performance of Agora 1.0.10, Temporal or independent human
reviewers. No success/latency, fault-tolerance or cost claim about real hosts is supported.
Synthetic data positive coverage is tiny; no concurrency, resource accounting, schedule,
authentic identity enforcement, transport security, external reconciliation, multi-replica
durability or general-purpose plan/refinement verifier. Supplied reviewer declarations describe
identity diversity only, never cognitive or organizational independence. This prototype is
not a hardened parser for arbitrary untrusted input; extending its schema/trust boundary
requires further review. No source push, untrusted plugin execution, or real effect occurred.
