> **V1 standalone:** Start with [the Agora quickstart](../../../agora/README.md) and [release evidence](../../../agora/RELEASE-V1.md). The historical guidance below describes the legacy controller and its earlier tests, not the strict V1 defaults.

# AGORA Persistent

Run an agent against a test you can repeat. The controller saves the outcome of each attempt, checks the output and hands failures to a repair worker. After two failures it asks for a different approach. A job ends when its checks pass together, a stop is requested or its limits are reached.

## One-time setup

Use Node.js 20+ and npm. Install and sign in to your preferred coding CLI separately. From a full clone of hayalows/Skills on the research/agora-verified-goals branch, run these commands in PowerShell.

~~~powershell
cd agora
npm.cmd link --ignore-scripts
agora.cmd doctor
~~~

Keep the checkout in place. The link uses the engine in this repository. On macOS and Linux use npm and agora without the .cmd suffix. Without linking, use node followed by the absolute path to agora/scripts/agora.mjs. Doctor detects executables. It cannot prove billing, model availability or working credentials.

## Autonomous Codex jobs

Run `agora models codex` to see the selected executable. AGORA uses an explicit absolute `AGORA_CODEX_EXE` first, then the desktop app's `CODEX_APP_RUNTIME_CLI_PATH`, then PATH. On Windows use an executable ending in .exe for an override. An invalid explicit override stops the job. Desktop and npm versions can have different account catalogs. Supply an authorized model with `--model` to avoid inheriting the CLI default. The controller launches each session directly through Codex exec with workspace-write, records its thread ID and runs the check itself. No external worker is needed. A model rejection stops the run without automatically changing providers or models. Resume after correcting executable access, or create a new project to change a pinned model.

For a separate verification session, add a criterion with `"role":"verifier"`, a `dependsOn` array naming the work it checks, and its own check. Give it a separate evidence file and specify which files it may modify. A role is a prompt instruction. Keep authoritative checks outside the worker workspace.

## Run from your project

Open a trusted working copy. Choose a check that fails for the original bug and exercises the exact goal. A test that always passes gives no meaningful evidence. The controller runs the check as an argument array without a shell. Everything after --check is part of that command.

~~~powershell
agora.cmd run "Fix the failing seat assignment tests without weakening them" --platform codex --budget 1 --check node --test seating.test.mjs
~~~

Replace the example with your own objective and test. Use init instead of run to write the plan for review without launching a worker. Review agora.json, then use start. Run and init refuse to overwrite an existing project. For an existing specification, use start directly.

~~~powershell
agora.cmd status
agora.cmd inspect
agora.cmd pause
agora.cmd resume
agora.cmd stop
agora.cmd report
agora.cmd archive
~~~

Use a second terminal in the same project for controls. Pause takes effect between batches. Stop requests cancellation of the local worker process. A provider may continue processing remotely. Resume unpauses a running controller or starts a new one from disk after a stop or interruption. It rechecks completed criteria and invalidates dependent work when a check fails. No daemon is installed. After reboot, run resume. Archive moves a completed inactive goal and its state into .agora-history so you can start a new goal.

Keep agora.json, .agora/ and .agora-history/ private. They can contain prompts, commands and test output. Ignore them in Git as appropriate. Use a dedicated worktree and keep authoritative tests outside the worker's write scope where possible. Only accept trusted specifications. Their checks execute locally with your privileges. The OpenCode adapter uses --auto. Consider local approval settings before running.

## Controls and limits

Quick goals default to a six-hour elapsed window, 12 cycles, 12 attempts and a USD 1 reservation budget. Set --profile standard (15 minutes), deep (1 hour), persistent (6 hours), ultra (24 hours) or research (72 hours). A window is a ceiling, not proof of endurance. Time spent offline counts. Checks can run up to 120 seconds. A deadline or exhausted attempt count does not reset on resume.

The default reservation is USD 0.005 per worker. For expensive models, set limits.estCostPerAgent in the plan before start. Use a provider spending cap for actual billing protection. Unknown costs are estimates, including Codex and Gemini. A worker may exceed a reservation. The report gives estimatedCharges as a count of estimated entries. Account limits are independent of AGORA.

For several steps, edit the generated plan before first start. Give each criterion a distinct id, description, check and optional dependsOn array. A deliverable may specify file and JSON schema.required and schema.types. A file-only check verifies presence and basic structure, not correctness. Set limits.concurrency above one only for independent writes. Declared shared output paths are serialized. Undeclared file conflicts are still possible. Checks should be deterministic and safe to repeat. After first launch the specification is pinned. Use a fresh worktree for a different plan.

## Providers

Select codex, opencode, claude, gemini or external explicitly. Generated plans allow only the selected platform. Use --model before --check if needed. Each attempt starts a fresh CLI session with project evidence. Continuation uses AGORA checkpoints, not private model context. Never trigger AGORA recursively from a worker.

For another coding model, set AGORA_WORKER to an absolute path to a trusted executable, then choose --platform external. The program runs in the project with no arguments. Read one JSON object from stdin with prompt, role, model and title. Perform the work in the project, then emit one JSON object on stdout, for example {"ok":true,"sessionId":"job-7","costUsd":0.01,"text":"Updated the parser"}. Use stderr for logs and nonzero exit for failure. The executable handles its own authentication. No implicit transfer to another provider occurs. Plain chat interfaces without tool access cannot run this controller.

## Verification

From the repository root run the following.

~~~sh
node --test lab/agent-intelligence/agora/engine.test.mjs lab/agent-intelligence/agora-persistent/controller.test.mjs lab/agent-intelligence/agora-persistent/verified.test.mjs
~~~

The external executable and Codex JSONL integration tests use local stand-ins on Unix. They do not call paid models. The controller uses hard links for ownership and falls back to exclusive file creation where links are forbidden. A partial or unreadable owner record blocks a second controller. Check that no controller is running before manually recovering an unreadable lock.
