# Agora · standalone goal runner (1.1.1)

[Agora 1.1.1 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.1.1.md) · [Agora 1.1.0 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.1.0.md) · [Agora 1.0.11 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.11.md) · [Agora 1.0.10 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.10.md) · [Agora 1.0.9 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.9.md) · [Agora 1.0.8 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.8.md) · [Agora 1.0.7 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.7.md) · [Agora 1.0.6 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.6.md) · [Agora 1.0.5 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.5.md) · [Agora 1.0.4 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.4.md) · [Agora 1.0.3 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.3.md) · [Agora 1.0.2 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.2.md) · [Agora 1.0.1 release notes](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.1.md) · [Agora 1.0 release evidence](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-1.0.md) · [Earlier RC2 evidence and its limits](https://github.com/hayalows/Skills/blob/7d44686818c4bb202da33320bb2cb2d7d626f6d4/agora/RELEASE-RC2.md)

Ask one coding host to do a job, check the artifacts, then have a fresh session review them. You do **not** need Codex and OpenCode open together. Choose just the host you're already using. No MasterCraft, API gateway, database, or npm runtime dependency is required.

## Say “use Agora”

Once the CLI is installed and on your host's PATH, paste this into OpenCode, Codex, or another authorized terminal-capable host:

> Use Agora for this task: [your objective]. Run `agora skill` and use the actual controller with this host only. Work within [session/time limits]. Return the deliverable, what a fresh reviewer verified, and what remains uncertain.

`agora skill` prints the installed guidance. `agora skill --path` locates its Markdown file. Both are offline and start no jobs. The CLI does not register itself as a host-native skill or change your host settings. If you want the short phrase “use Agora” to be enough in future chats, add the following one-line rule to the **project instructions your host already reads**, in projects where you want it:

> When I say “use Agora”, read `agora skill` and run the actual controller in this workspace with the current host, authorized resources and independent review; do not substitute a hand-run workflow.

This rule is a convenience, not authorization to spend, install, publish, or use another provider. The [operator rules](AGENTS.md) and [skill instructions](SKILL.md) are included in the verified package.

## Use it from a checkout

Use a trusted clone of the branch containing this file, Node.js **20+** and your chosen, already authorized coding CLI. From the repository root, run:

```sh
node agora/scripts/agora.mjs --version
node agora/scripts/agora.mjs doctor opencode --json
```

Use `codex`, `opencode`, `claude` (Claude Code), `gemini`, or `external`. Discovery only checks for local software. It does not prove you have a working session, the model you want, or spending permission. You can use the **absolute path** to that script from your actual project, or install the package once.

## Install once, including offline

From the trusted clone:

```sh
cd agora
npm run pack:repro
```

This creates a self-contained canonical `.tgz` with a fixed archive format and UTF-8 LF text, independent of checkout folder, file mode and ordinary CRLF conversion. It prints the archive and installed-manifest SHA-256. Conventional `npm pack` also works but archive metadata can vary. Compare the canonical archive hash or use the trusted manifest digest. Copy that file to the target machine if needed. Install **that tarball**, not an unrelated npm-registry package named “agora”:

```sh
npm install --global --offline --ignore-scripts --no-audit --no-fund ./hayalows-agora-local-1.1.1.tgz
agora --version
agora verify-install
# Optionally pin the trusted release manifest SHA-256 printed when the archive was built:
agora verify-install <manifest-sha256>
```

No network or installation scripts are needed **to install the built tarball**. Packing the source needs its build scripts enabled. The source checkout and the canonical tarball built from that checkout contain identical runtime modules, not an npm link back to the author’s machine. The GitHub source release does not imply an npm registry publication. On Windows PowerShell use `npm.cmd` and `agora.cmd` if local script policy blocks the PowerShell shims. If global installation isn't permitted, use `npm install --prefix <your-tools-directory> --offline --ignore-scripts <tarball>`, then call that directory's `node_modules/.bin/agora`.

## Does this plan actually run the software?

If the goal is to ship working software, inspect the plan before you spend a session:

```sh
agora assess-plan PLAN.json --require-execution --json
```

For a native plan that only checks declared JSON values, the assessment exits with code 2 and reports `EXECUTION_REQUIREMENT_UNMET`. An assertion on a producer’s reported score or the length of their code does not run the program. Use the serial workflow below with an independent executable check and protected inputs. The assessment reads the plan offline. It does not run the checker, start a worker or certify the software.

For code tasks, the serial producer brief now calls for tests derived from the actual specification, including valid edge cases and stated maximum-size inputs where applicable. If a protected checker returns nonzero or a scoped reviewer identifies a defect on two separate attempts, the next already-authorized repair asks for a distinguishing counterexample and a different underlying approach. This changes guidance, not the frozen check, artifact scope or spending/role limits. It does not guarantee the model will find a better algorithm.

## One host, one real goal

Start inside a disposable worktree. First choose a **trusted check that fails before the fix and checks the actual outcome**. Say a file importer loses leading zeroes, and you already have a regression test that reproduces the loss:

```sh
agora init "Fix leading-zero loss in the importer; keep existing formats working" --platform opencode --artifact src/importer.js --protect test/importer.test.js --max-sessions 6 --check node --test test/importer.test.js
```

`init` writes a plan; it does **not** run a model. `agora status --json` now shows `planned`, zero sessions, and no verified result. Review `agora.json`, then run `agora start`. Use `run` instead of `init` only when immediate execution is authorized. Replace the sample paths with your real outputs and checks. Repeat `--artifact` for each file to attest and `--protect` for each existing trusted test or fixture. If your trusted acceptance script lives outside the project, pin its canonical absolute path with `--protect-external /absolute/path/to/check.mjs`; repeat for its trusted external fixtures. External files are hashed, not copied into the reviewer workspace. Everything after `--check` is literal argv, not a shell script.

For **Codex**, use the same command with `--platform codex` and a model you know your account can run (`--model <id>` before `--check`). If your adapter and account support a reasoning level, pin it too, e.g. `--model gpt-6.2-astra --effort ultra` for a compatible Codex account. The requested level is not evidence of the actual model or level served. Unsupported model choices fail instead of silently switching providers. For **Claude Code**, choose `--platform claude`. Each starts fresh sessions of **that host alone**. Another coding environment can invoke the binary through its terminal; for a new provider, supply an approved external adapter. Provider authentication is separate. A plain chat surface without command execution cannot run Agora.

## Working with a run

| I want to… | Run |
| --- | --- |
| See what's complete, blocked or still running | `agora status` |
| See attempts and recovery signals | `agora inspect` |
| Pause new work, then continue | `agora pause`, `agora resume` |
| Stop or restart after interruption | `agora stop`, then `agora resume` when authorized |
| Read the saved outcome | `agora report` |
| Archive a completed inactive goal | `agora archive` |

For independent goals, `status`, `report` and `inspect` compare reviewed outputs, their declared upstream inputs and protected files with the saved receipts. Changed or missing evidence is shown as **stale**: the old receipt stays available as history, not as a current pass. This reads file fingerprints; it does not rerun checks, launch a model, or alter the checkpoint. Restoring the identical bytes restores the readout. Archive refuses a completed goal whose evidence no longer matches. If the process dies between the two archive moves, the original checkpoint stays in place. Move the corresponding saved plan from `.agora-history/<id>/agora.json` back only after confirming it matches the interrupted job; do not initialize a new job. A matching snapshot is not a guarantee about undeclared inputs or later edits.

A genuinely fresh plan is validated read-only before creating the control directory, then reloaded and revalidated under ownership. An invalid cold plan can be corrected without a phantom checkpoint. Only an absent `.agora` allows a plan-only status; existing empty, linked, orphaned, or corrupt control metadata is not proof that no work was dispatched. Do not delete it to make a run start. For saved state, `controllerObservation` reports the recorded checkpoint status/age and a separate local owner-record/PID observation. A recorded running or paused checkpoint can remain after controller interruption. A visible PID is not proof of controller identity; no visible local PID is not proof of remote termination. This observation grants no retry, refund, or completion; use the existing recovery rules.

The normal model caller stays in the foreground. There is no automatic machine-reboot service. Keep that controller running while a cooperating host handles a relay request; a single host that blocks waiting for the controller while also being responsible for the response cannot make progress. Use separate authorized supervision or run the existing controller in an appropriately supervised detached terminal, retaining its project state and logs; do not start a duplicate controller or assume detachment cancels the host work. If a worker was interrupted and the effect of a previous action is uncertain, don't blindly replay it. Check the resulting system state. The default is `--interrupt-policy stop-on-unknown`. Opt in to `--interrupt-policy retry-repeatable` only when another attempt **cannot** create duplicate side effects. An interrupted reviewer can resume without rerunning the producer. If a fresh reviewer returned an exact scoped PASS, the intact copy and its normalized verdict can be recorded durably before the local check. On restart, the matching attributable verdict is only accepted after the local check reruns on identical evidence. This may avoid another reviewer session, even at the session ceiling. Unbound, failed, or absent verdicts still require a fresh reviewer; changed evidence blocks automatic production under the default non-repeatable policy. If a producer already returned successfully but STOP, deadline or an unexpectedly high charge interrupts its first local check, Agora retains the attributable pre-check evidence. It must pass a fresh local check and independent review before completion. Changed or missing evidence blocks automatic production under the default non-repeatable policy; restore the exact bytes or reconcile the operation. An explicit repeatable job can retry. If the controller itself dies after a successful producer has returned and its exact pre-check snapshot was durably recorded, restart can recheck those same bytes and send them to a fresh reviewer without replaying production. An older return envelope with no snapshot, a torn accounting boundary, or an ambiguous provider outcome still requires reconciliation. This guards replay at the controller boundary; it does not guarantee exactly-once external effects. Strict USD accounting retains fractional reported charges instead of rounding every charge to six decimals, and resumes recover any higher recorded charge floor without lowering a prior durable estimate. Agora distinguishes a stopped reviewer, blocked/unreadable evidence and an actual current-output defect. A stale fallback checkpoint cannot refund already-dispatched sessions or settled cost; if it predates the durable watermark, status remains readable but execution stops for reconciliation. If upgrading a valid RC1 checkpoint, existing compatible receipts remain historical unscoped evidence, not newly scoped certification. Remote provider work might outlive cancellation of a local process. Use the same working directory to resume. Don't edit a pinned plan mid-run.

For a newly recorded operator STOP in an explicitly retry-repeatable scoped-v2 goal, if there is no attributable returned proposal or local acceptance result, the next already-authorized producer starts the original work as a fresh worker rather than claiming a product defect was found. The interrupted row is marked as such and the restart row records `producerIntent: restart-after-operator-stop`. Attempts, charges, session and cycle use are **not refunded**. Historical actual local-check and reviewer findings are preserved, and any subsequent genuine rejection follows the normal repair rules. The default stop-on-unknown policy, host journal and legacy review protocol are unchanged. Transport error prose, older ambiguous records or a closed client do not establish this restart marker or prove an operation did not occur. A returned producer and a pending reviewer remain subject to their existing fresh verification rules.

An expired original lifetime still prevents new work. For an already finalized, fully bound scoped-v2 checkpoint with current exact receipts and an intact primary accounting record, ordinary expired `resume` and `report` now return a **read-only view of the earlier completion** (terminalSnapshot mode expired-finalized-read-only; checksRerun false), without rewriting the checkpoint, launching a model, or running a new check. This proves only that the previously reviewed evidence remains identical, not that time-sensitive outside conditions have been checked again. Stale, conflicting, unbound or fallback terminal evidence is incomplete and its earlier receipts are historical; exact restoration may regain the prior completed view. An unfinished graph never gains completion this way. For a finalized expired goal, even a supplied runtime limit override leaves its original saved lifetime untouched and returns the same read-only decision; it cannot start a new check. Ordinary within-window resumes and the existing behavior of authorized limit overrides for unfinished goals remain unchanged. This does not renew the deadline or spending budget.

**Lifecycle options:** `agora start [directory]` accepts split-token `--budget USD`, `--max-cycles N`, `--profile NAME` and `--platform HOST` after the directory; use `.` for the current directory when passing options. `--json` is also accepted. `agora resume [directory] [--json]` uses existing saved limits. Unsupported options, equals forms, missing or malformed values and repeated override flags now fail before dispatch or checkpoint/flag changes. To set `--max-sessions`, use the existing `init` or `run` plan option before `--check`; no new lifecycle overrides are introduced. Everything after `--check` remains literal argv for the verifier.

**Automation:** `info --json` describes the commands; `doctor <host> --json` returns versioned executable observations. `init`, `status`, `inspect`, `report` and a finished `start` produce JSON. An incomplete run is not success, even when it produced useful files. In strict mode, look for both `status: "complete"` and `verification.mode: "independent"`. Exit code 0 from discovery or init means only that discovery or planning succeeded. A tool being installed is not a verified live-model run.

## Verification and limits

New quick goals default to scoped-v2 independent mode: a worker produces declared artifacts; trusted checks judge them; a separate reviewer must explicitly bind pass or a substantive defect to the current criterion and exact reviewed evidence digest. Future dependent artifacts are not current requirements. A blocked reviewer cannot send a correct producer back to work; a fresh reviewer gets the unchanged copies. If small current-output UTF-8 files are included as inline evidence, their contents may appear in the already authorized review host transcript; use `--inline-review-text false` for sensitive outputs. Protected and predecessor files are not inlined. Use a real sandbox when handling sensitive material. Fresh sessions can use the **same model** and can share the same blind spots. Independent review is not proof that a weak test establishes correctness. Review the frozen inputs, artifact coverage, verification report, and the provider's evidence.

**Example: repair two local reports without losing the first one.** Freeze the acceptance script, and make each report a separate criterion. If both reports are safe to regenerate, set `verification.interruptPolicy` to `retry-repeatable`. Suppose the first report has been written, but its reviewer cannot read it. Agora can do an independent, ready report before retrying the first review. A dependent report still waits for its predecessor to pass. If only one session remains, or the current budget cannot fit both a new writer and its mandatory reviewer at the current reservation size, Agora prefers an eligible review of work already produced. With capacity for both, it may still try the ready sibling. It cannot know which blocked reviewer will recover. If review stays blocked, the goal is incomplete; already verified independent outputs keep their receipts. A repair gets up to four distinct recent findings naming the exact output and describing the defect. Those notes come from previous versions, not approval of the current files.

A downstream protected checker can take a verified predecessor as a data argument: for example, `["node","check-report.cjs","source.csv","report.json"]` when `source.csv` is an output of a declared upstream stage, `report.json` is the current output, and `check-report.cjs` is in `protectedFiles`. Do not add a generated output to `protectedFiles` or use it as the verification program. The downstream pass still requires a current upstream receipt, an unchanged evidence snapshot, the operator check and an independent review. Keep the default nonrepeatable policy for messages, purchases, account updates and other operations that cannot safely be repeated.

Set `--max-sessions` explicitly for work with resource constraints; quick goals default to six sessions. `--profile` selects an elapsed-time ceiling, not a promise of unattended uptime. `--budget` overrides the default **USD 1 estimated reservation ceiling**. It is not a billing authorization and **cannot cap the provider's bill**. Use a hard provider spending limit if money is involved. Reserve enough sessions for review and repair. Longer multistep jobs use a trusted, hand-authored `agora.json` with per-criterion artifacts, checks and dependencies. Each scoped criterion must own distinct portable output paths; a dependent stage should write a new artifact rather than changing accepted predecessor outputs.

Your check and CLI run as your operating-system user. Use only trusted checks and executables and isolate the worktree, accounts and permissions accordingly. File hashes can detect changes; they cannot sandbox malicious code. Protect and avoid sharing `agora.json`, `.agora/` and any `.agora-history/`: they can contain work details and output. Never put credentials in goals or output artifacts.

## Older plans and custom workers

Previously generated plans can still be run with `agora start` or `agora resume`. To deliberately create a legacy check-only plan, use `agora legacy init ...` (or `legacy run`). Legacy completion does not establish fresh independent verification. No compatibility mode silently receives a strict-mode stamp.

For a non-bundled local model harness, set `AGORA_WORKER` to an absolute, trusted executable and select `--platform external`. It receives a single JSON request on stdin, including prompt, role, model and title. Return a single JSON result on stdout with `ok`, a real provider `sessionId` (or truthfully labeled external-host task identity), `text`, and known `costUsd` if available. Scoped reviewer text must finish with the exact criterion and evidenceDigest from the Review binding line: `{"verdict":"pass","criterion":"...","evidenceDigest":"...","reason":"specific verified evidence"}`. A substantive fail names an exact current artifact; blocked/unreadable evidence is `{"verdict":"blocked","reason":"..."}`. Legacy bridge compatibility requires the explicit `--review-protocol rc1-compat` for a new plan; historical RC1 manifests with durable checkpoints are migrated without silently claiming scoped verification. Send diagnostics to stderr. The adapter owns its authentication. For independent review the reviewer must use an actual distinct session; never invent session IDs or use a local test stand-in as evidence of live-model execution.

The package includes `examples/host-bridge.mjs`, an optional, explicitly host-relayed reference adapter. With an owner-controlled absolute `AGORA_BRIDGE_DIR`, it writes a request and waits for its matching response. It does **not** dispatch a model, transmit to another provider, guarantee cancellation, or independently authenticate a receipt. A trusted host must perform the work in the authorized single host and return actual session evidence. Never treat this example or a constructed receipt as proof of native model execution.

## Package verification

From the package source directory inside the trusted checkout (not the installed package), run `npm run test:package` and `node --test tests/repro-package.test.mjs`. This builds from a temporary source copy, installs the resulting tarball into a fresh offline prefix (with no sibling Skills checkout), launches the installed binary, and validates discovery and planning contracts. On Unix it also runs an installed strict worker/reviewer cycle against a deterministic local adapter and reopens its saved report. This is **packaging and CLI evidence**, not a provider benchmark. See the branch's separate benchmark and release evidence for actual model runs and limitations. Maintainers must run the [source release-documentation gate](https://github.com/hayalows/Skills/blob/main/agora/RELEASE-GATE.md) against the exact approved publication evidence before moving main. The gate is checkout-only tooling, not an installed CLI command.


### Opt-in: a confirmed host return can outlive adapter stdout

For one strict external criterion with **one small file as its first producer's exact raw final response**, a trusted operator may opt in before launch: add `--host-journal /absolute/operator-owned-directory` before `--check`. Use a dedicated 0700 local POSIX directory outside and separate from the project and its parents. Keep the trusted, canonical `AGORA_WORKER` executable configured for all operator commands. This narrow protocol requires a trusted host isolated from the worker; 0700 is **not** isolation from another process running with the same OS identity. Do not opt in if the remote worker can write the trusted journal or control state. Manual or remote side effects must be independently reconciled; do not infer them from an artifact.

The external adapter’s producer request gains `hostTicket`, a unique durable ID for that dispatch. The reference bridge uses it as the request ID. The operator that actually observes the launch supplies `agora host-launch TICKET` one JSON record on stdin with `ticketId, sessionId, launchDigest, rawLaunchEvidence`. The digest is SHA-256 of the exact UTF-8 launch-tool reply, not a hash of a name the worker claims for itself. At genuine final delivery, check the out-of-band sender against the bound launch and write the exact returned bytes to the declared output. From the same received payload supply `agora host-return TICKET` one JSON record on stdin with:

- `ticketId, sessionId, launchDigest` matching the first trusted launch;
- `outcome: "returned-success"`, `rawReturnBase64` (exact native final bytes, maximum 48 KiB), `rawReturnDigest` (their SHA-256); `artifacts` is an object mapping the one declared filename to **that same digest**;
- `externalEffects: "none"` or `"operator-reconciled"` **only if independently known**; otherwise stop;
- `costUsd, observedModel, observedEffort` using actual metadata or JSON null for unknown. Requested settings are not observations.

Then let the adapter return its normal matching JSON on stdout. The journal records only lineage/digests/metadata, not the launch transcript or final bytes. The host still owns the original evidence. A byte-equivalent repeat of a previously recorded callback is harmless. An expired first callback is never admitted; an existing immutable record can still receive a later comparison so a late contradiction cannot disappear simply because the clock advanced. A different valid terminal/launch record cannot replace the first. A single create-exclusive local decision slot linearizes pre-acceptance ambiguity versus sealing after the final trusted checks. A contradiction before seal blocks completion; a contradiction after seal is rejected as a late conflict and makes the earlier receipt historical on future readback. Neither case establishes a corrected provider charge; reconcile externally. The first accepted reported cost remains history. A read view validates the local seal and original record digests without rerunning model sessions. Duplicate operations and these ordering guarantees depend on trusted local POSIX filesystem semantics; no attempt is made to make them hold on an arbitrary distributed filesystem. Receipts are operator-witnessed, not provider-signed. Never put secrets in a receipt. If the controller died after the callback but before stdout was acknowledged, run `agora resume`. Recovery checks the original request/plan and adapter, exact delivered output and protected inputs, and still requires the trusted local check and a fresh independent reviewer. A missing final, uncertain effects, expired first callback, changed inputs, mismatched identity/settings or conflicting witnesses is **not** a pass. If you resume before submitting the completed return, the default unknown-outcome stop is retained; this is not an approval bypass or an exactly-once provider-delivery guarantee. After the first producer dispatch, the opt-in never authorizes a second producer, even if the original check or an independent reviewer rejects the output. Reconcile the original external effects and explicitly authorize a separate job rather than bypassing this fence. Explicit repeatable work can use the established non-journal interface. Old jobs, other roles, binary workspace transformations, multi-file outputs and non-POSIX hosts do not gain this recovery path.


### Optional integration counterexample recovery (1.0.5 or later)

A verified stage can satisfy its local check but be incompatible with the global integration contract. For example, an export might preserve quantities and row counts but merge two different identifiers. A later stage may prove this defect but have no right to edit the exporter.

The trusted operator can preauthorize a limited correction of an exact predecessor artifact. In `agora.json`, alongside the existing independent verification configuration:

```json
{
  "mode": "independent",
  "reviewProtocol": "scoped-v2",
  "interruptPolicy": "retry-repeatable",
  "protectedFiles": ["oracle.cjs", "authoritative.csv"],
  "ancestorReopen": [
    {"source":"integrate","owner":"export","artifact":"rows.csv","maxReopens":1}
  ]
}
```

The example assumes `export` actually owns `rows.csv`, is a declared transitive predecessor of `integrate`, and both criteria have their original trusted checks. The integration checker must directly invoke a pinned existing operator script, e.g. `["node","oracle.cjs","integrate"]`. Ordinary check exit codes are unchanged. If, after comparing real local artifacts against the protected source, that checker establishes the specific authorized defect, it may exit 42 and print exactly one JSON object line to stdout:

```json
{"protocol":"agora-ancestor-defect-v1","source":"integrate","owner":"export","artifact":"rows.csv","artifactSha256":"<64 lowercase hex characters from exact current artifact bytes>","reason":"Distinct identifiers were merged; compare the protected authoritative file."}
```

This is a trusted checker contract, not an LLM output format. Do not make a checker echo a worker's claim as evidence. The controller independently matches the named artifact's hash to a current accepted revision, binds the original check/configuration/protected files and unchanged declared source/dependency fingerprints around the checker execution, and rejects stale, wrong-owner, malformed, oversized, cancelled, or duplicated evidence. When there is authorized room for a producer plus fresh review, the owner and descendants lose current receipts and must pass their original checks with genuinely fresh independent reviews; unrelated accepted work remains intact. If a genuine counterexample cannot be admitted because of a session, current reservation, producer cycle, owner attempt, or per-rule allowance, the existing exact local receipts remain inspectable but affected nodes report `integrationStatus: disputed-by-trusted-check`. The durable `ancestorContradictions` pending record prevents dependent work and final acceptance. `ancestorReopens` counts only admitted corrective transactions. After an authorized capacity increase, Agora reruns the original trusted checker on current existing source evidence before admitting. Changed context needs a fresh proof; a source check that now passes still requires fresh independent acceptance. The owner gets a localized counterexample as data. No worker can broaden its write scope or revise the checker.

The feature is opt-in and restricted to explicitly repeatable scoped-v2 local plans with no host journal. Each exact rule requires `maxReopens` from 1 to 16; at most 64 rules. The same owner revision cannot consume a second permission under the same rule. A locally passing proposal with the exact condemned artifact SHA under the unchanged unaffected declared predecessor context cannot receive a new current receipt. Changing some other owner output is not a correction to the named condemned bytes. Changing independent source inputs requires renewed original acceptance; a fresh original pass on unchanged, explicitly checked bytes can dismiss a previously pending witness, not bypass review. No lifetime counters, deadline, budget, per-node attempt ceiling or nonrepeatable effect protection is reset. If an authorized producer and mandatory review cannot be attempted, no reopen is admitted or charged. Agora preserves the unresolved pending contradiction and stops when no unrelated authorized useful work remains. A failed or unrecognized diagnosis leaves the ordinary downstream failure policy in place. Local checks and reviewers are still only as good as their original contracts.

There is no automatic schema inference, arbitrary rollback, external compensation, blind retry of payments, or general success guarantee. The original acceptance procedures remain unchanged. Older releases do not support the new contract: verify `agora --version` before explicitly enabling it.


### Reading native Codex diagnostics (1.0.6 or later)

After a real local Codex adapter return, `report --json` and the strict dispatch ledger can include `nativeDiagnostics`. It records only bounded local-process observations: launch notice, process closure status, OS exit code or allowlisted signal, allowlisted OS startup error, captured stdout/stderr byte counts, counted native JSONL event types, and fixed categorized failure/stop reason. An observed native session envelope is not server execution evidence, served-model identity, a provider attestation, or proof of no outside effects. Missing closure or missing diagnostics after a hard kill is unknown, not an inferred success or non-execution. Captured counts may not cover the provider's full output. No prompt, raw stdout/stderr line, model answer, credential, local path or arbitrary diagnostic text is copied into this diagnostic object. Native failed-adapter errors written to the strict ledger use fixed safe text rather than arbitrary child messages.

Use it to distinguish a client with no native events, a signal/timeout, malformed output, an observed but incomplete session, or a typed error report. Typed model/auth labels describe what the local native error envelope reported, not proof a credential was bad or a turn did not execute. Preserve the existing original unknown-outcome fence, independent review, budget, operator stop and session identity rules. Never replay an uncertain payment, remote write, message, or other operation because a local diagnostic appears. When investigating a specific prior failure whose old release recorded no actual close/exit evidence, report that limitation rather than reconstructing a cause.

If the operator separately authorizes a host smoke test, use a brand-new empty local fixture with a bounded non-sensitive check and no outside effect. First do passive discovery (`agora doctor codex --json`); it does not authenticate or launch a model. An actual native smoke run still requires explicit resource/host authorization, is not a retry of the original uncertain operation, and must report any observed local evidence faithfully.


# Optional native-owner cooperative mode (explicit opt-in; experimental)
Node 24+ required for native mode; serial default and Node 20+ unchanged. The helper never launches a role, connects to an app/provider, accesses credentials, or runs a server. The parent uses its existing fresh subagent tool for one exact authorized returned packet, records actual bounded public owner-observed original child IDs and output, runs deterministic check, then a distinct fresh reviewer and verify. Owner-recorded host facts are unverified host reports, not provider signatures, actual effective model, physical overlap, billing, independent host epoch or global STOP proof. Public repeatable tasks only, no private/nonrepeatable effects. If exact packet/original source/host tool is uncertain, HOLD and inspect original; never fetch replacement packet or replay. Existing plan-v1 is fixed role only; repair-plan-v2 uses explicit finite reserve/caps and exact frozen artifact authority, never automatic extra roles. STOP is local and does not cancel external child. New parent adopt only all originals terminal; old roots refuse; exact source digest bound to root manifest/sentinels. Windows requires independently qualified local fixed private NTFS/ACL and role-free preflight. No release or preview publication.
On a **new v3 plan** you can reserve one extra role for a narrowly defined reviewer format error. See [when a reviewer can be retried](scripts/native-owner/README.md#retrying-a-reviewer-format-error-new-v3-plan-only). Existing runs stay on their original pinned runtime.

Commands: `agora native init|status|adopt|intent|observe|check|verify|stop|resume ROOT EXACT_APP_PARENT ...`. Capability is optional and explicit, no provider fallback. The following archived scope notes describe predecessor research, not native host qualification.
