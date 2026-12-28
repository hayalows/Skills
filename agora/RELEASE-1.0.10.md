# Agora 1.0.10 — reject ignored lifecycle options

Published source on main: [b6c9dff0b271379035eca55f490841add512faf8](https://github.com/hayalows/Skills/commit/b6c9dff0b271379035eca55f490841add512faf8). Historical qualification findings and their limitations below are preserved.

A CLI safety correction; no runtime or verification changes. Previously `start project --max-sessions 1`, `start project --budget=0`, and unsupported `resume` flags could be ignored while lifecycle operations still launched or cleared STOP/PAUSE. The public CLI now rejects unsupported, ambiguous, repeated override, missing and malformed resource arguments before importing the controller.

Bare start/resume retain current-directory behavior. With options, supply the directory first (use `.` for the current directory). Start retains existing split-token `--budget`, `--max-cycles`, `--profile`, `--platform` and optional `--json`. Resume retains existing saved-limit behavior and optional `--json`. No new resource override is introduced. Quick init/run options and everything after `--check` remain untouched. The check does not claim to enforce a provider's actual bills.

The retained candidate-phase tests use deterministic local external fixtures only; they establish neither a provider benchmark nor a release decision by themselves. The qualified source was subsequently published.
