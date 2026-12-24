# Native compatibility and identity evidence

An operator can ask for a particular model and effort, and a CLI can open a session, without establishing which model the upstream service actually served. These are three different facts. A passing task is about its output, not independent proof of the model. If policy requires independent proof of a served identity, do **not** use an unknown or host-reported value to satisfy it.

## How to read a session receipt

- `requested` is what Agora was asked for. It is not proof of dispatch. Where supported, the adapter passes explicit launch settings; if dispatch fails it does not switch to another provider.
- `reported` is an explicitly supplied identity in the supported native or bridge envelope. A source tag identifies its trust boundary. `match` is literal equality with the operator’s pin; `mismatch` is not accepted. `unknown` means requested but not reported; `not-requested` means neither was specified nor reported. An unsolicited report is `reported`.
- `independentlyAttested: false` means exactly that. Prompt text, assistant claims, OS command lines, model catalogues, aggregate token or billing tables, and model names implied by a session ID do not fill missing evidence.
- A CLI stream interrupted after its start can still establish a session ID. `interrupted-session-start-only` is **not** a completed attempt, valid review, known charge, or proof of cancellation at the provider. A process killed before an ID was emitted might have no recoverable ID. Never increase an observed session count to make it match launched attempts.
- Codex: `exec --json` reports a thread ID and turn sequence. The [published event schema](https://github.com/openai/codex/blob/main/codex-rs/exec/src/exec_events.rs) has no served model or effort in its completion envelope. Its optional message phase distinguishes progress from a final answer. Agora does not access private CLI conversation logs.
- OpenCode: its [model/variant syntax](https://opencode.ai/docs/models) and [sanitized session export](https://opencode.ai/docs/cli/commands/) are separate interfaces. If an incomplete streamed response is confirmed using the same terminal assistant message in the same sanitized session, its recorded model/variant are attributed to that **session export**. A model variant is a host-defined setting, not an observation of the provider's internal reasoning. An ordinary stream that does not report identity stays unknown.
- Claude Code: [its CLI reference](https://code.claude.com/docs/en/cli-reference) describes requesting model/effort and JSON output. A root result-envelope model, if supplied, is a CLI report. Helper model billing rows are not an identity for the primary turn. No inference of served effort.
- Gemini CLI: [the headless interface](https://geminicli.com/docs/cli/headless/) supports a streamed session initialization and result. Its initialization model is labeled as such; it does not independently establish a served model. Agora does not implement an unverified effort override.
- External: an operator-selected trusted bridge may supply explicit observed model/effort. Its self-report is labeled as an external host envelope, not upstream attestation. Legacy file-only producers can return an empty narrative; independent review still requires a verdict.

## Reproduction and limits

In the RC1 Windows test report supplied by the operator: Codex 0.180.0-alpha.5, 11 launch attempts, 10 recorded distinct sessions, model and effort **requested**; one isolated two-session objective completed, the multistage objective did not. These are operator-reported RC1 outcomes. The text references a ZIP and session log via relative links; those bytes were not supplied for independent examination. The reported $0.055 is estimated reservation accounting, not a bill.

In the RC2 evaluation environment: local `codex --version` returned 0.172.0-alpha.2; OpenCode, Claude and Gemini executables were not found on PATH. This check and the fixture tests launch no paid or authenticated model calls. The Linux subprocess cancellation test runs a scripted fixture and is not a Windows, Codex-model or API certification.

From the repository root:

    node --test lab/agent-intelligence/agora-persistent/{provider-adapters,provider-rc2,verified}.test.mjs

On Windows PowerShell, enumerate the three paths instead of using shell brace expansion. The frozen functional cases include missing/overlapping turn starts, interim-only commentary, messages after closure, unrecoverable errors, unsupported identity fields, model self-claims, helper-model billing, mismatched outer/inner session IDs, cancellation after a session start, and malformed or truncated evidence. Interactive native runs and actual provider charges are not simulated by these assertions.

## Archive checksum vs runtime content

The RC1 Linux archive SHA-256 was `445249de4d32a3b9992aeb4d3688ebd132377f0d54550b385d092f29e969fcf9`. Changing only its gzip OS header byte produced a different archive SHA-256 (`8bdacf169626bba93746b641bf3f459dfced4b3c226125ff5f6a9b6d7b6ad05f`); all 18 extracted file paths and SHA-256 digests stayed identical. This demonstrates **one possibility**, not the cause of the Windows difference. To establish content parity compare the full installed file set and exact bytes to a trusted reference; do not skip wrappers or license/metadata. File-by-file parity is separate from archive parity, executable-mode review, and publisher authenticity.
