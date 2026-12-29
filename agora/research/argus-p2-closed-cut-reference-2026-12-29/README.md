# ARGUS — N1 joint cutoff / N5 three-stream amendment and abstract reference

29 December 2026. **Prospective design direction accepted, HOLD_TO_FREEZE.** Exact amendment 13,120 bytes SHA `bbd7a6178dd37d8fb141e0dddb28a5131781e0ef075a171012d93c7bb84b4ad3`; two Astra 6.2 Ultra reviewers independently verified raw bytes. Prior gates immutable, no actual candidate/host run or release.

N1: closed common issuance cutoff now explicitly requires the in-flight and later issue branches, independently current complete histories, full interval no-entry, cold once-only accounting and restored negative readback. Same serialized writer is not itself a FIFO drain: check exact current STOP/generation/lineage inside final mint domain rather than reuse cached pre-STOP eligibility. Actual overlap at pre-enqueue and writer/commit if separately applicable, committed issue with response lost must HOLD, post-STOP issue refuses. No history/counter-only claim of no-start.

N5: intended, actual accepted write and child-observed readback (I/W/R) must independently identify same original channel/FD incarnation, exclusive writers, ordering, transfer counts, actual reads and EOF. Successful short syscall followed by complete correct transfer differs from incomplete/uncertain transfer. Exactly at cap still needs actual EOF; cap+1/prefix cannot substitute for full source. Parseable altered data must remain adverse-only, never task effect, positive SEND/admission or receipt; preserve actual parse outcome, explicit valid-different case or unsupported. N6 unexpected actual frames retained, no manufactured absence.

## Bounded abstract reference, independent combinatorial cross-check

Four separate finite interleaving models, two labelled issuer attempts each, STOP, observation and void. Positive retirement unsafe when an original permit exists or is subsequently committed. Not an actual SQLite or candidate execution.

| Model | Complete schedules | Positive | HOLD | Unsafe positives |
|---|---:|---:|---:|---:|
| Independently authentic uncoordinated cut | 336 | 236 | 100 | 100 |
| Post-STOP same-writer cut, eligibility inside writer | 60 | 34 | 26 | 0 |
| Post-STOP same-writer cut, cached precheck outside writer | 420 | 258 | 162 | 94 |
| Post-STOP same-writer cut, current under-lock recheck | 420 | 356 | 64 | 0 |

Cached witness: legal precheck, STOP, cut observes no permit, delayed issuer acquires writer and commits, positive void. Strong bounded model assumes immutable STOP, exact original identity, independent issued-ever history/continuity, same serialized writer and current recheck, no alternate issuer. Coherent unwitnessed rollback is outside its assumption, not a detected or ruled-out world. Exact replay and outputs owner-private; no pooled release score or universal native proof. One additional Astra reviewer independently confirmed schedule and unsafe counts combinatorially.

Public [amendment review](https://github.com/hayalows/Skills/issues/41#issuecomment-8183093303) and [reference](https://github.com/hayalows/Skills/issues/41#issuecomment-8183119261). Existing historical eleventh 80/84 with four HOLD unchanged. All route/diagnostic/baseline and exact prospective controls require dual approval; no host preflight, provider, main or release.
