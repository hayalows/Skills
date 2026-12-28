# Agora 1.0.6: native Codex failure diagnostics

Published source on main: [5e7eb5552f7b5a216775011bd41fb7029b78e283](https://github.com/hayalows/Skills/commit/5e7eb5552f7b5a216775011bd41fb7029b78e283). Historical qualification findings and their limitations below are preserved.

A real native Codex attempt in the prior release stopped on unknown outcome with no reported session ID or completion. Its stored error described the uncertainty but did not retain the client exit, signal, event profile, or cause category. That historical cause remains unknown: the missing observations cannot be recovered by this change. Do not replay the uncertain attempt.

This narrowly scoped source release adds truthful, bounded local client diagnostics in native Codex transport returns and the strict dispatch ledger/report. It distinguishes observed local exit, signal, timeout, cancellation, output limit, startup/preflight error, unconfirmed closure, empty/malformed/incomplete event stream, and allowlisted typed reported error categories. The existing session envelope remains a local observation, not independent provider attestation. Raw prompts, response/error lines, paths, credentials and arbitrary diagnostic strings are not retained in the object. Native failed-adapter durable errors are sanitized to a fixed safe message. An external host's response cannot assert native process diagnostics.

No execution, identity adjudication, acceptance, cancellation, unknown-outcome replay policy, provider model routing, or cost authorization is changed. If diagnostic profiling itself fails, the existing execution result is retained without a manufactured diagnostic. Reporting a local process exit cannot prove a service did or did not execute a task.

Original-first local surrogate tests reproduced missing process evidence and a synthetic secret marker leaking through typed model/auth refusal diagnostics in 1.0.5. The corrected focused suite requires actual locally spawned fake-CLI processes, strict default no replay, redaction on durable checkpoint and report, a bounded positive review flow, and rejection of externally spoofed diagnostic metadata. It never calls a real provider.

See README for a separately authorized fresh non-sensitive smoke test; never reuse the prior uncertain operation. This is an observability and privacy improvement, not a native execution success-rate measurement or a frontier capability claim.
