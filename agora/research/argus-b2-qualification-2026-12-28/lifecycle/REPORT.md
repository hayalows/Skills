# ARGUS B2 — lifecycle/accounting/recovery
2026-12-28 UTC. Subject: installed hayalows-agora-local v1.1.0-lab.b2, archive SHA256 1ce5c34e7d2f86e29abae1abfc83c4f2e9bba1d7aef61ea82d93767821a7103b; package manifest 5aadb9d48991bdade9d3804314852bea2cf1ebb460fe59cbb4966280d65485a4. B1 comparison pinned at 0e77c5b1f03cb86ca165f1b7038dde5511cf4e49. Independent synthetic local Linux tests; reproducible recorded inputs, not unseen real-world use. Source of B1 and its cases available before protocol; private B2 cases and criteria frozen before candidate access, protocol SHA256 7ce83ec46118e336204449024ab3de6bc2e27afb722072ebfa51bdb77218f3a4.

12/12 core accounting and lifecycle scenarios matched the frozen criteria: 10 fresh lifecycle cases, 1 prior-version compatibility probe, 1 named B1 regression. No skipped/unavailable cases or harness failures. No real-provider capability, real external side effects or provider dispatches tested, nor any qualification of distributed hosting, adversarial security or general goal achievement. This is not a release qualification by itself.

| Scenario | Final verdict | Issued / spent / held |
|---|---|---|
| Exact two-stage clean run | complete, read/complete resume byte-stable; two independently checked session pairs | 4/4/0 |
| Session cap or unit cap short (two cases) | capped after first verified criterion; no unpaid dependent grant | 2/2/0 each |
| Reviewer defect then fresh retry | complete; first producer not rerun | 5/5/0 |
| Same defect at attempt cap | blocked, reason retained, never accepted | 2/2/0 |
| Two bad producer outcomes then recovery | complete; defects charged and exact answers checked | 6/6/0 |
| Interrupted after durable grant before observed launch | on explicit resume blocked, no blind replay | 1/0/2 |
| Interrupted after durable return | on explicit resume completed without rebuying recorded producer | 4/4/0 |
| Documented operator stop then resume | 1/1/0 stopped, then completed with fresh producer | 5/5/0 |
| Interrupted known synthetic worker absent definitive return/cancellation | remains blocked with explicit unknown reason, no automatic replay | 1/0/2 |
| Valid B1 complete state directly read by B2 | stale on status/resume/status, B1 folder bytes unchanged; B1 then reopened | original 4/4/0 |
| Prior B1 S14 unsafe final result | refused at plan preflight before private experiment directory or role dispatch; no unsafe value accepted | 0 issued; no checkpoint |

Blocked unknown states' “2 held” includes reserved review capacity, not two launches. Observed accepted values matched a hand oracle. Physical ticket count, ledger count, event grants, settled count, role identity separation, linked parent receipts, single terminal event and read-only snapshots were checked, not estimated from wall time. Known unsafe plan is now refused before runtime rather than showing recovery of its former damaged state. No arbitrary internal failure injection, old pending B1 journal migration, or actual paid side effects tested. Other independently tested exact-domain/validator claims are outside this slice.

**Operability:** both cap case messages read “insufficient reserved producer + fresh review capacity”; the declared plan allows the reviewer to deduce the binding cap but the output does not name it. Cold read immediately after deliberate controller death reports the last durable 'running' state; explicit recovery discriminates 'unknown' from 'known returned'. CLI/UX could label saved state separately from confirmed liveness and name the binding resource. These are not false completions or accounting violations. Some blocked resumes append an audit event: absence of new external execution is not a claim that an explicit blocked resume is read-only. Alpha coverage only; package/schema pin retained; no merge/promotion recommended on these tests alone.

Raw immutable transcripts under private/, suite in audit.py. Evidence retention includes legacy fixture, initial process failures as expected by deliberate interruption, cold-run outputs, and exact filesystem hash traces. Portable instructions in REPLAY.md; individual run IDs and hashes differ by design. Final audited summary SHA256 520284261177e954fe9a7daa5a44631988ceaa58a68429f9b67df257f368b471.
