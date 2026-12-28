# Agora 1.0.11 — cold validation and local lifecycle observations

A deliberately narrow lifecycle usability correction based on pinned 1.0.10. Before creating metadata for a truly cold plan, reuse existing generic and strict read-only validations. Reload and revalidate under the existing exclusive owner before starting. Invalid fresh plans leave no phantom control directory. No automatic cleanup: existing empty, linked, orphaned or corrupt metadata is not relabeled as a planned goal.

Status/report/inspect retain the checkpoint's recorded status, receipts, accounting and dispatch history. Add an advisory local owner/PID observation and checkpoint age, without inferring remote termination, success or permission to retry. A visible PID does not attest controller identity. A missing PID does not settle an unknown session. No change to ownership takeover, flags, verification, dispatch limits, recovery, budgets or receipt authority; no new model launch.

Released on main in [db8f5c920b5b99a16cec1db3bf913411037b233e](https://github.com/hayalows/Skills/commit/db8f5c920b5b99a16cec1db3bf913411037b233e). Offline controller/CLI/engine regression scope: `node --test --test-concurrency=1 agora/tests/*.test.mjs lab/agent-intelligence/agora-persistent/*.test.mjs lab/agent-intelligence/agora/*.test.mjs` at the original qualified source (before later docs-tooling tests). The installed lifecycle suite and separate independent P12 gate ran independently.

Verification evidence: regression 410 passed / 0 failed / 1 skipped; installed 49 passed / 0 failed / 0 skipped; independent 16/16. The skip is preexisting.

The original qualified package SHA-256 was `86826573e2b2d28168e93f684476cf6ac817a7b0ecfd11ec83329f99ed43b875`. This documentation correction changes no runtime, verification or recovery behavior. Because README is packaged, a docs-only rebuild has a new package and manifest checksum; the original qualification remains preserved. No npm registry publication, production deployment or real provider launch.
