# Agora 1.0.0-rc.2 — recovery, scoped reviews and verifiable packaging

**Status:** verified standalone release candidate; not a production deployment. No MasterCraft integration. Native Windows RC2 remains a release gate.

## What prompted this release

The operator supplied an independent test report on [RC1 commit a04a613](https://github.com/hayalows/Skills/commit/a04a613a642f0e073bacdc8b9b82967abe026b46): Windows Codex 0.180.0-alpha.5, existing authenticated account, eleven native launch attempts, ten distinct reported session IDs, one isolated two-session run complete. Its nine-job multistage run failed after the operator stopped a reviewer, even though an independent checker approved the repaired solver. The report also flagged future-stage review ambiguity, missing served-model metadata, reviewer evidence access and a different Windows package archive checksum. The supplied text referred to a ZIP and native session logs not supplied with this attachment; they were not independently opened here. The Windows native result is therefore correctly attributed to the operator's RC1 report.

## What a great version must do — and how to break it

| Requirement | Adversarial case | RC2 behavior |
| --- | --- | --- |
| Preserve paid work | STOP while reviewer runs, during review precheck or final check; hard kill and restart | Prior successful proposal/receipt survives unchanged. New reviewer only; interrupted attempts still count. No model launch on completed resume. |
| Verify the current stage | Reviewer demands missing dependent plan; rejects inaccessible evidence; returns mismatched stage/digest or invented path | Scoped review packet and current-output binding, future deliverables explicitly excluded. Blocked/unreadable means fresh reviewer, not producer rewrite. Only a specific current-output defect can trigger producer repair. |
| Preserve unrelated accepted work | Stages claim same mutable artifact, Windows-equivalent paths, symlink traversal, changed pinned test or output | Explicit output ownership and portable path preflight; copied, hashed evidence; no duplicate ownership or stale certificate. |
| Respect limits | Last permitted producer cycle already used; malformed/throwing adapter, ambiguous external action, runaway or duplicate controller | Bounded attempts, wall time and sessions, no blind retry of unconfirmed producer unless explicit repeatable policy, separate reviewer limits. |
| Recover accounting safely | Remove both state bodies; tear primary immediately after launch; equal-count backup loses settled cost | Orphan state rejected; validated backup available for read-only diagnosis, execution refuses rollback behind durable session or settled-cost watermark. A genuinely equivalent generation can resume. |
| Interpret provider output honestly | Fatal stream event, progress-only text, missing start, late answer after terminal event, same-session export omits earlier charges, requested vs reported identity | Explicit sequenced receipt, distinct identities, absent metadata stays unknown. Partial known charge floor cannot be refunded; contradictions trigger durable reconciliation. |
| Package independently | Changed wrapper, CRLF Windows checkout, different gzip metadata, offline install | Canonical path-sorted USTAR/stored gzip with fixed metadata and LF text, package-wide digest manifest and offline verifier. Existing npm pack path remains supported. |
| Preserve compatibility | Valid genuine RC1 completed or stopped checkpoints | No rerun for completed work; narrowly reconstruct only a corroborated cancelled reviewer proposal with matching worker digest and protected evidence; label historical unscoped receipts. Unsafe/overwritten history needs operator reconciliation. |

New scoped-v2 plans require exact reviewer binding; an existing RC1 checkpoint is migrated with the compatibility protocol pinned rather than mutating its signed spec. Existing unscoped receipts are labeled historical, not re-certified. Only an operator-authorized reviewer sees the permitted snapshot; bounded small current output text may be included in its prompt transcript. Use `--inline-review-text false` when that is undesirable. No protected/predecessor contents are inlined. Unreadable evidence never confers a pass. The actual Windows reviewer-access issue is addressed at the protocol/prompt/copy/inline layers but must still be verified on Windows.

## Evidence and comparison

1. **Independent frozen original-first matrix:** 11/21 RC1 versus 21/21 RC2 on three repetitions; no lost prior passes. [Per-case evidence](benchmarks/rc2/independent-matrix.json). Later focused tests added stricter Windows names, actual subprocess-stop windows, stale backup watermarks, cost contradictions, receipt ordering and packaging. These are controlled local controller/adapter tests, **not** native-model runs.
2. **Genuine cross-version fixture:** RC1-generated cancelled checkpoint has missing proposal due to its original bug. RC2 reconstructs only a matching recorded producer and exact interrupted reviewer marker, verifies unchanged bytes, schedules one fresh scoped review, counts all sessions; completed RC1 resumes with zero launches. [Replay](benchmarks/rc2/checkpoint-upgrade.mjs). A changed artifact, missing witness or unsupported rejection cannot be recovered by assumption.
3. **Actual nine-job, two-stage controller run through external host relay** ([receipts](benchmarks/rc2/evidence/host-run.json)): 362,880 possible orders, 90,720 precedence-valid schedules. An initial actual Astra Ultra worker deliberately omitted maintenance (controlled fault, not a spontaneous model failure); controller rejected cost 95. A fresh repair found exact optimal cost 317, finish 59. The repaired solver passed all **18/18 precommitted unseen cases** against a separate exhaustive oracle and independent Python time-frontier DP under isolated Linux execution. One actual reviewer task was actively interrupted; resume retained the original solver and launched **only a fresh reviewer**, which passed with scoped binding. A separate downstream worker produced the dispatch plan (new penalty 347, finish 65) preserving approved order; independent scoped reviewer passed. Completed job resumed with zero new tasks. Six host starts, five returned actual host task IDs and one interrupted task; 283.697 seconds including external relay, not native inference latency; estimated $0.030, provider billing unknown. The development run used evolving RC2 code; this is not proof every start used final exact bytes. The final installed RC2 package revalidated the completed real-model artifacts without a provider executable or new dispatch: status complete, 6 sessions, both scoped criteria done.
4. **Combined final test suite:** 220/220 passed, no skips or failures, on Node 24/Linux. Includes the original capabilities, provider sequence/identity safeguards, 44 path cases, before/during/after-review STOP, checkpoint migration/watermark, package install and canonical packing, and multi-stage oracle/replay. [Raw final test log](benchmarks/rc2/evidence/final-test-run.txt). The repeated final frozen matrix was re-run on final source.

## Canonical RC2 package

- Archive SHA-256: `54bd2dc894887b604b0d432f3ffaeb5a9f8cb015f744ffd2ac48824a4ef95d97`
- Manifest SHA-256: `e432c9f0941434c863294fd209453fa16f7c2fc026868c665c5ec385e3bafd5f`
- **20/20** installed payload files verified against the manifest; no source checkout needed, zero runtime dependencies.
- Two canonical builds from separate folder copies, including simulated CRLF checkout, had identical tarball bytes. This is deterministic format evidence on Linux, **not a second Windows build**. Conventional npm archives may differ despite identical installed file content; the original Windows archive was unavailable. No claim that its difference was specifically gzip metadata.

The canonical archive is deliberately uncompressed stored-gzip blocks so compression-library/platform behavior does not introduce variable archive bytes; the archive is larger than the ordinary compressed npm tarball. Use conventional `npm pack` if smaller size matters and compare trusted installed content.

```sh
cd agora
npm run pack:repro
npm install -g --offline --ignore-scripts ./hayalows-agora-local-1.0.0-rc.2.tgz
agora verify-install e432c9f0941434c863294fd209453fa16f7c2fc026868c665c5ec385e3bafd5f
agora doctor codex --json
```

## Remaining gates

- Run the **exact RC2 canonical tarball** through the operator's authenticated Windows Codex multistage scenario, now with two scoped stages. Demand the actual new session IDs, unchanged producer digest across STOP/resume, distinct verifier identity, and no extra launch on no-op resume. Re-run OpenCode/Claude Code/Gemini native on supported authenticated hosts separately. Do not infer native RC2 compatibility from the operator's RC1 report or hosted model relay.
- Native served model/effort remains unknown when providers do not report it; requested fields are not independent upstream attestations. This is an honest evidence limitation rather than an invented claim or an automatic model fallback. [Provider evidence](benchmarks/rc2/NATIVE-EVIDENCE.md).
- Provider-enforced hard cost limits, remote cancellation confirmation, real OS permissions/sandbox isolation, Windows/macOS cross-platform release and true multi-hour endurance remain distinct gates. Unknown external side effects/corrupt state may require operator reconciliation, not blind autonomous retry.

All known report defects now have scoped implementations and reproducible controlled evidence; this does **not** certify every provider or arbitrary adversarial task. [Quickstart](README.md) · [Benchmark sources](benchmarks/rc2/README.md) · [RC1 historical release](RELEASE-V1.md).
