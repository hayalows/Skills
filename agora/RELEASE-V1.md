# Agora 1.0.0-rc.1 — standalone persistent goal runner

**Status:** verified release candidate on a separate research branch, not a production deployment or an unconditional production-ready claim. MasterCraft integration is intentionally out of scope.

## Provenance

The baseline is [Skills commit c0eef4d](https://github.com/hayalows/Skills/commit/c0eef4d2db8ea743ce69e8e11752adf7d382bd87), package 0.7.0 on `research/agora-verified-goals`. The audit searched the 34 connected Hayalows repositories for Agora-named branches. Phase VI `b0e6124`, persistent `ee2db26` and agent-intelligence `9070d26` were ancestors, not competing newer versions. Main remains untouched.

Existing experiment reports are preserved. Earlier Phase IV comparisons found six of six tasks solved by every tested configuration (including strong solo); they do not establish a superiority claim. Earlier OpenCode and desktop Codex compatibility reports showed short runs on the older branch. These historical results are not native provider certification of this release.

## What's new

| Area | V0.7 baseline | V1 strict path |
| --- | --- | --- |
| Distribution | Source checkout and sibling lab dependency | Self-contained zero-runtime-dependency tarball, offline installation and native host selection |
| Success criteria | A worker can pass its own check | Operator-declared artifact set and deterministic check, then a fresh separately identified, check-only reviewer; explicit pass verdict |
| Evidence | Check results, session identifiers | Digests of reviewed bytes, declared inputs/check/spec, worker/reviewer receipts, requested vs reported model and reasoning level |
| Recovery | Generic retries, including some ambiguous interrupted jobs | Saved per-attempt reservation, prioritized targeted repair and fresh method, bounded reviewer-only retries, no blind replay of unknown producer outcomes unless operator opted into repeatable work |
| Scheduling | Ready graph and VOI heuristic | Deterministic critical-frontier ordering by downstream dependency depth and reach; strict shared-workspace execution serializes writes, legacy parallel mode remains |
| Stop and checkpoint | Periodic stop; synchronous checks; paired integrity files | Bounded checks with STOP polling and process termination, durable atomic writes and verified previous generation, exclusive ownership and rejection of linked control paths |
| Provider adapters | Several exit-zero-only or incomplete-stream success cases | Bounded stdout/stderr, completed native response validation, explicit session identity, model/effort metadata where returned, fail-closed ambiguity, no silent host fallback |
| Limits | Estimated reservation | Explicit max sessions + elapsed window, retained estimate, provider spend not guaranteed |
| Memory | Missing groups could imply independence | Unattributed or repeated same-session claims do not manufacture independent corroboration |

Legacy controller and manifests retain their established behavior except for documented safety hardening. Legacy success is not given a V1 independent-review stamp. A worker or reviewer cannot create authority to spend, publish or deploy. This is a local orchestration tool, not a general-purpose permissions system.

## Evidence

Six initial GPT-6.2 Astra Ultra specialists audited lineage, core, providers, security, package usability and benchmark design. Fresh model agents handled actual benchmark work/review and a fresh integrated critic found further defects. Changes were repaired and checked again.

Actual models solved two synthetic but realistic operational problems with independent oracles. The controller requested sessions through the external adapter; an authorized **human/host relay actually dispatched distinct fresh Astra Ultra tasks**. This is not an unattended native CLI test. Actual host task identifiers were recorded during execution and replaced with aliases in the shared evidence. These runs used development RC revisions while fixes were being integrated, not the final exact commit. The separate holdout runner executed the frozen solutions in minimal-mount, network-syscall-denied sandboxes; the original model sessions were scope-restricted by instruction, not a proven OS read sandbox.

| Real-model task | Original fixture | Controlled failure | Final independent check | Held-out |
| --- | --- | --- | --- | --- |
| Rollout scheduling | 8 jobs, 40,320 orders, 280 dependency-valid; optimum 473 weighted lateness, 59 min | none | Worker + fresh reviewer; exact schedule confirmed | 8/8 |
| Ticket ledger | 618 records, 451 unique, 96 orders, 12 tier pools and 4 event/mode scopes | operator injected one wrong availability value **after** an initially correct result | Controller rejected it; new repair agent restored 73 instead of 74; separate reviewer rechecked all fields | 8/8 |

Five actual dispatched workflow roles in those two development runs (2 + 3). Recorded wall time from start to reviewed receipt: approximately 100.5s for rollout and 94.3s for ledger, including host relay delays, not standalone model latency. Known provider billing was unavailable; all charges were estimates and not an invoice. No paid API execution or purchase was requested or made. An additional separately dispatched blind Astra ledger solver passed another 8/8 unseen datasets, not an additional autonomous controller run. No claim of benchmark population-wide reliability or intelligence improvement over another model.

Reproducible fixtures, the two frozen solvers, outputs, holdout scores and sanitized host receipts: [benchmarks/evidence](benchmarks/evidence/). [Benchmark design](benchmarks/README.md). The crash-resume experiment and adapter protocol fixtures deliberately use deterministic stand-ins; do not count those as actual model invocations.

## Final automated checks

98/98 tests passed, zero skipped, in 7.68 seconds on Linux. The run includes legacy compatibility, core/independent safety, provider protocols, checkpoint integrity, offline package installation, exact benchmark oracles and the scripted killed-controller replay. [Full test log](benchmarks/evidence/final-test-run.txt).

The standalone package built in a fresh cache, installed offline, and its SHA-256 was `445249de4d32a3b9992aeb4d3688ebd132377f0d54550b385d092f29e969fcf9`. A third actual model workflow ran from this exact installed runtime (not source): a fresh rollout seed 110293, unique optimum 254 weighted lateness and 72 minutes. A separate actual Astra Ultra reviewer passed all eight schedule rows; the frozen solver passed four additional unseen seeds in the isolated runner. Complete in 80.7 seconds including relay, exactly two host tasks, zero failures, no extra sessions when resumed. The source runtime, package, and receipts agree. See [final package receipt](benchmarks/evidence/final-package/receipt.json). Across three host-relayed workflows: seven actual independent role dispatches, three completions, one deliberately injected failure recovered, 20/20 unseen fixture runs. The earlier separately executed ledger adds eight further verified fixtures but is not part of the three workflow count.

## Host support matrix

| Environment | This release evidence |
| --- | --- |
| Node 24.24/Linux | Standalone offline package, planner, controlled end-to-end installed execution, unit/contract/integration tests |
| Dot host + external adapter | Actual Astra tasks and reviews with trusted relay, distinct host receipts |
| Native Codex | Installed and ChatGPT login observed; actual attempted app-server startup failed with read-only filesystem before any provider session. Native protocol fixtures passed. Windows not tested here. |
| Native OpenCode | Not installed on this cloud host. Prior repo report describes native 0.7 sessions; this release's protocol and bounded same-session export fixtures pass. |
| Native Claude Code | Not installed on this host; protocol fixtures only. |
| Native Gemini CLI | Not installed on this host; protocol fixtures only. |
| Other environments | External stdin/stdout contract and example; trusted host supplies concrete execution/identity/capabilities. |

## Release gates still open

1. Run the exact package through actual native Codex, OpenCode and Claude Code sessions on authenticated supported hosts; Gemini is optional. Verify model/effort per provider, local termination plus remote session status, and cost accounting.
2. Exercise Windows and macOS package/CLI launchers and process-tree termination. Linux tests do not establish cross-OS behavior.
3. Perform long-duration (hours/days) stress and controller/host crash/cold restart, actual model diversity and equal-budget hard benchmark comparisons. No claim that AGORA is inherently more intelligent than strong solo.
4. Full sandbox isolation and hard external billing/resource caps must be provided by the host. Project hashing detects declared-file changes but cannot make arbitrary untrusted code safe. Absolute checks and all transitive inputs should be pinned by the operator. Unknown producer effects require human inspection unless explicitly repeatable. No cross-host account communication is required.
5. Quick goals use an operator-authored objective/check/artifact specification. Multi-stage DAGs need approved criteria; autonomous unrestricted planning, safe concurrent worker worktree/merge isolation, and long-running reboot service remain future work.

The safe choice is to use RC.1 for scoped, repeatable trusted-project jobs with bounded session/time limits, and keep production/high-consequence jobs behind the open gates. [Quickstart and install](README.md).
