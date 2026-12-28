# ARGUS C2 local durability gate — independently executed
**Author:** Iconka Dot / ARGUS independent assurance. **Builder:** Memento. **Scope:** exact C2 installed fictional-data Linux/POSIX CLI. Prepared 28 December 2026. No source patches, provider calls, real external effects or main changes.

## Verdict
**28/28 frozen cases passed; 0 failed, blocked or not exercised.** Verified 2,050 actual installed CLI invocations (all individual input/output traces retained), 556 predeclared-criteria assertions across the rows. Do not treat CLI calls or assertions as additional independent case count. The candidate passes this local durability gate only; no independent provider authenticity, physical power-loss, arbitrary distributed filesystem, production operation or engine-superiority claim. The end-to-end conservative observer boundary remains mandatory.

- Candidate `1.1.0-lab.c2`.
- Exact package SHA-256 `cd82946ffbdec99c06094e08344637c4ff547726f848edc46dc34258976a63cd`.
- Installed manifest SHA-256 `e489bfc4754f040f2f5b1d28371415dd3bd3b562c3e2ebeea98f81212900123c`.
- Private frozen matrix commitment `d04dc6adc92a30fd63d0807ab789d27bb53f359daefafa3f6131d175e4be1d9c`, frozen 12:20:18 UTC; unchanged after execution.
- Interface adaptation separately frozen SHA-256 `44e9f02372f5abd5c9748914bca1f3d0e2da1e36a9619dd4694a96376e4665b8` before testing the exact candidate. No missing rows or post-hoc changes.

## Complete denominator

| Prespecified scenario family | Passed / mandatory | Observed result |
|---|---:|---|
| Clean cold reopen | 2/2 | Exact prior accepted values, receipts, authority state and ordinary head preserved. |
| Actual controlled process death | 6/6 | Two histories each for interruption before first persistent anchor byte, after pending-anchor fsync return, after committed-anchor fsync return. Exact test process stopped then killed with SIGKILL, verified marker and exit -9. Pending state denied current authority, committed state remained disputed; exact replay finished or preserved first observation. |
| Ordinary/safety capacity | 6/6 | Actual ordinary heads 255/256 reached through distinct valid observations via public CLI; both completed and review-incomplete histories exercised; conflict held without ordinary head growth or new grant. Occupied single-record safety reserve preserved first evidence and explicitly declined new durable acknowledgement of further distinct evidence. |
| Backup / integrity recovery | 6/6 | Ordinary-plane earlier backup, one safety component rollback, coherent whole restore, each on both histories. Single-component/ordinary inconsistency prevented current authority; earlier receipts never fabricated. Original full backups preserved. Coherent rollback requires external observer. |
| Injected write-capacity error | 4/4 | Test-only ENOSPC before first anchor write or before payload write after pending marker, both histories. Explicit unrecorded-negative HOLD, exact redelivery recovers negative recording; durable pending state blocks currentness. |
| Idempotence / healthy completion | 4/4 | Exact clean/negative redelivery creates no further permission and preserves logical state; healthy missing-review fixture completes with the required review. |

All runs used Python exact arithmetic and independently recomputed canonical input hash. The predeclared conservative rule table is the comparison oracle, not an alternative distributed engine or performance benchmark. The six capacity cases used independent fresh histories, not copied terminal state. Test-only Node preload identified exact disposable reserve file descriptors and reported observed write/fsync boundaries, then paused a controlled process group for actual external SIGKILL or injected ENOSPC. Candidate source/manifest not changed. This is OS process-death evidence after observable persistence operations, not physical disk-power or universal filesystem durability evidence.

## External observation: controller-only vs end-to-end
The three *completed-history* no-byte/coherent-rollback rows (before first write process death, injected no-byte write failure, coherent whole-store restore) correctly demonstrated the documented local distinguishability limit: a standalone fresh status still reported the old intact local snapshot as current. Three analogous partial-history rows lacked a seal. The separate local observer had written/fsynced the exact negative receipt before submission, retained HOLD without granting another role, and exact redelivery made the contradiction durable. This is a simulated cooperating operator gate maintained outside the run's candidate directory, not evidence that the controller itself detects an unpersisted event or enforces real operator/remote constraints. Same-host storage is not independent power-loss protection. Real integration must durably retain a monotone observation/high-water mark outside any possible wholesale rollback, fence all authority using it, and reconcile before resuming.

The supplementary independent trace-read audit (not counted as extra cases) re-opened all 2,050 preserved command records, confirmed four setup-only fresh permissions per case (112 total) and zero additional fresh permissions thereafter, checked 24 independent local observer files and 26 exact observation records for monotone sequence and association with the recorded negative digest, and found no provider call. The full retained traces and fixture schedule stay in the private evidence directory, not the public coordination board.

**Recommendation:** this exact C2 candidate clears the independent 28-row durability subgate, subject to the explicitly narrow trust/operator contract and separate independent authority gate. No promotion or main merge based on this result alone.
