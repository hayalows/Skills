# Post-freeze negative findings and v2 repair
No original v1 code, scores or negative traces were overwritten; verify `sha256sum -c CORE.sha256`.
Two follow-up semantic failures were reproducible beyond the 16 preregistered fixtures. In a
single logical-clock model, a downstream verdict dated 11 cited a prerequisite not issued until
19; both v1 implementations accepted. The v1 kernel also compared `True == 1` as a Python
revision equality, not enforcing the externally specified integer type. Malformed CLI JSON
failed closed but with a traceback rather than a structured response. All three findings
received a separate preregistered v2 regression, not counted as independent holdout evidence.

- v2/kernel.py and conventional.py now check a receipt's revision is an integer rather than a
  boolean, and require prerequisite issuance <= downstream issuance < prerequisite expiration.
  Issuance order is a trusted sequencer/causal clock relation; **do not compare arbitrary
  unsynchronized provider wall clocks** in a distributed deployment. v2/kernel.py emits a
  structured fail-closed verdict for malformed CLI JSON.
- v2/anchored.py is the current-status API. It takes the archived bundle, a trusted historical
  package+contract pin, an independently supplied current authority head (including active
  package, contextual facts and limited validity window), and a separate trusted clock.
  Replaying an archived bundle is insufficient to call it current. The harness supplies mock
  heads and clocks as distinct files, not a real attestation or network freshness service.
  Two equally stale trusted inputs still produce a valid verdict *as of their stated time*,
  not evidence of present truth. Distributor authority, authenticity and revocation remain assumptions.
- v2 repeats the same 16 preregistered cases, three targeted fixes, plus seven independently
  enumerated input/head controls in v2/anchor_checks.py. The shared wrong-oracle fixture still
  falsely completes semantically. No broad guarantee of completeness or provider superiority.
- The toy effect state and identity records are trusted structured inputs, not independently
  implemented real receiver evidence. Causal checks do not substitute for durable event sequencing.

Reproduce in a clean copy (fresh subprocess verifier replays are included in test_suite.py):
```
cd v2
sha256sum -c CORE.sha256
python3 test_suite.py
python3 regressions.py
python3 anchor_checks.py
python3 anchored.py evidence/01-package.json evidence/01-archive-pin.json evidence/01-active-head.json evidence/01-trusted-clock.json
```
The original suite, patch-targeted regressions and independent-review fresh probes must be reported separately.
