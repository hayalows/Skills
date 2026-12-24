# AGORA Persistent controller

Standalone Node controller that drives real OpenCode agent sessions
through observe -> decide -> execute -> verify -> checkpoint cycles
until the objective is verified or a resource boundary stops it.

## Quick start

1. Create a project directory with an `agora.json`:

```json
{
  "objective": "Fix buggy.py per spec.txt so run_tests.py passes",
  "adapter": "cli",
  "limits": { "profile": "standard", "budgetUsd": 0.35, "maxCycles": 4, "maxAttemptsPerNode": 3, "sessionTimeoutSec": 300 },
  "criteria": [
    { "id": "fix1", "description": "Write fixed.py per spec", "deliverable": { "file": "fixed.py" }, "check": ["python", "run_tests.py"] }
  ]
}
```

Criteria may declare `dependsOn`, a typed `deliverable` (`file` plus JSON
`schema.required`/`schema.types`), and a `check` argv run after each
attempt. A node is done only when the worker succeeds, the deliverable
exists and validates, and the check passes.

2. Run it:

```
node agora.mjs start <projectDir> [--profile standard|deep|persistent|ultra|research|custom] [--budget USD] [--max-cycles N] [--adapter cli|fake]
node agora.mjs status <projectDir>
node agora.mjs inspect <projectDir>
node agora.mjs pause <projectDir>
node agora.mjs resume <projectDir>
node agora.mjs stop <projectDir>
node agora.mjs report <projectDir>
```

Profiles are maximum wall-clock windows (standard 15m, deep 1h,
persistent 6h, ultra 24h, research 72h; custom via `limits.windowSec`).
The controller stops early on verified completion, budget exhaustion,
STOP flag, or cycle exhaustion, and reports incomplete honestly.

## Execution adapter

`cli` spawns real sessions with `opencode run --auto --format json`
(executable discovery: `$OPENCODE_EXE`, then the Rune/OpenCode desktop
CLI install, then PATH). Session IDs and per-session cost are parsed
from the JSON event stream into the ledger. `fake` is a deterministic
scripted worker for tests only; results from it are never live claims.

## State and recovery

State lives in `<project>/.agora/state.json` with a sha256 sidecar and
`.bak` rotation. Writes are atomic (tmp + rename). A torn/corrupt
primary falls back to `.bak`. Nodes interrupted in `working` state are
retried on resume. PAUSE/STOP are operator flag files in `.agora/`;
STOP takes effect at the next cycle/node boundary (an in-flight model
session is not hard-killed by the flag; SIGINT/SIGTERM to the controller
process also raise STOP for graceful checkpointing).

Scheduling signals are live: deliverable existence/schema, check-command
results, unresolved dependencies and memory contradictions, failed
strategies per node, elapsed time, and spent budget from adapter cost
events. Allocation uses the Phase IV VOI rule in `../agora/engine.mjs`.
