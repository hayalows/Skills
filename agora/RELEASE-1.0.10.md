# Agora 1.0.10 candidate — reject ignored lifecycle options

A CLI safety correction; no runtime or verification changes. Previously `start project --max-sessions 1`, `start project --budget=0`, and unsupported `resume` flags could be ignored while lifecycle operations still launched or cleared STOP/PAUSE. The public CLI now rejects unsupported, ambiguous, repeated override, missing and malformed resource arguments before importing the controller.

Bare start/resume retain current-directory behavior. With options, supply the directory first (use `.` for the current directory). Start retains existing split-token `--budget`, `--max-cycles`, `--profile`, `--platform` and optional `--json`. Resume retains existing saved-limit behavior and optional `--json`. No new resource override is introduced. Quick init/run options and everything after `--check` remain untouched. The check does not claim to enforce a provider's actual bills.

Evidence in the accompanying candidate tests uses deterministic local external fixtures only; no provider benchmark, release promotion, or main-branch push implied.
