# RC3 independent release checks

The test harness was fixed before running the candidate. It calls the real Agora CLI and OpenCode adapter with a **controlled fixture executable**, not a model or network provider. It launches an identifiable worker and reviewer, kills the actual controller process after its reviewer has emitted a complete structured event, and resumes from disk. A second case kills a reviewer before any provider event was seen. The helper process is explicitly cleaned up on Linux; this is not evidence about clearing a Windows process tree or remote provider service.

The original RC2 checkout scored **8/17 on each of three runs**. The RC3 development candidate scored **17/17 on each of three runs**. After the last provider/ledger corrections, the final runtime repeated both versions in the same order and reproduced the exact same output hashes. No original pass was lost. [Per-case decisions and full-run hashes](independent-matrix.json). The untouched original RC2 test suite separately passed **220/220**, zero skipped, Node 24 on Linux. The final RC3 runtime was independently copied into a temporary tree and ran **all 218 unchanged RC2 non-packaging tests, 218/218**. The two old packaging fixtures did not copy the newly packaged AGENTS.md; the updated equivalents passed 2/2 separately. [Pinned tests log](pinned-rc2-tests-on-final.txt) · [Packaging log](final-package-tests.txt).

| What was checked | Result in RC3 |
|---|---|
| Confirmed terminal stream plus matching sanitized final assistant message | Source and model are reported; no explicit requested model is invented. An unrelated session cannot identify the model. |
| Three dispatches with a hard-killed middle reviewer | Original producer remains accepted, three identities when observed, only the new reviewer launches. When killed before emitting an ID, the report instead gives two known IDs and one unknown slot. |
| Interrupted reviewer with USD 0.012 in partial step charges, above its USD 0.005 reservation | Preserves partial charge as a floor, not a complete actual cost. Two other dispatches report USD 0.002; total accounted USD 0.014. No double-counting of the floor. |
| Cost cap, repeated resume, progress counters | Sub-reservation budget starts zero sessions; completed resume leaves starts and charge unchanged. Counters distinguish lifetime producer attempts from reviewer attempts. |

These results don't authenticate an upstream model, establish final provider invoices, or establish what happened to an unobserved session. The user's independent **native RC2** OpenCode trial is a distinct source, not a native RC3 trial. The Windows report's missing sixth ID cannot be reconstructed from these synthetic checks.

## Two independent questions

The [Ghana property calculation](gha-portfolio.py) separately enumerates all 126 three- and four-property subsets using integer cedis, tests the fixed city/capital/debt/stress constraints, and ranks all 66 feasible outcomes. It recovers BEGH (GH₵93,936 annually) and DFGH (GH₵93,840), a difference of just GH₵96. This checks the answer in the native RC2 report, not its model execution or billing metadata. [Exact outputs](portfolio-results.json).

## Reproduce locally

On Linux with Node 20+ and Python 3, from this directory:

```sh
sha256sum -c CHECKS.sha256
python3 gha-portfolio.py
for round in 1 2 3; do node frozen-matrix.mjs /absolute/path/to/untouched-rc2 > "/tmp/rc2-$round.json"; done
for round in 1 2 3; do node frozen-matrix.mjs /absolute/path/to/rc3 > "/tmp/rc3-$round.json"; done
```

Check the JSON `passed` and individual decisions, not just the process exit code. Each run writes a fresh temporary workspace; no API key or model call is required. The candidate only wins this matrix when all nine newly passing checks improve and none of RC2's eight passes regress.

## Windows sharing-lock follow-up (local candidate commit 15009d8)

The operator's native Windows trial reported an atomic checkpoint replacement sharing error. The candidate was hardened with bounded retries of the same atomic rename, an accounting write-ahead fence, and archive validation. Against that exact candidate, all three frozen comparison repeats again produced the identical hashes and 8/17 → 17/17 decisions. Another 218/218 unchanged RC2 behavioral tests passed, as did both updated package fixtures. The new sharing/recovery tests passed 5/5, seven independent fault holdouts passed 7/7, and CLI parity/archive tests passed 2/2. The independent fault holds cover EPERM/EACCES/EBUSY on seven destination kinds and prolonged denial during each of five durable accounting writes; the controller refuses any fresh dispatch from understated recovery evidence.

- [Pinned RC2 behavioral log](checkpoint-sharing-pinned-rc2.txt)
- [Package log](checkpoint-sharing-package.txt)
- [Sharing regression log](checkpoint-sharing-product.txt)
- [Independent holdout log](checkpoint-sharing-holdouts.txt)
- [CLI diagnostics and archive log](checkpoint-sharing-archive.txt)

These sharing failure tests inject filesystem errors on Linux; the next native Windows trial must still validate the fix on that platform.
