---
name: agora
description: Use the standalone Agora CLI when the user says "use Agora" or asks for bounded, persistent multi-agent execution with independently verified deliverables. Run in one authorized terminal-capable host; no other host or MasterCraft required.
---

# Use Agora

“Use Agora” means **invoke the actual controller**. Do not just imitate its workflow, manually perform the task and call it an Agora run, or count ordinary assistant messages as worker sessions. If the controller is unavailable, say so. Do not install unrelated packages or silently substitute a host.

1. From the user's trusted project, check `agora --version` and `agora doctor <host> --json`. Use only the selected host: `codex`, `opencode`, `claude`, `gemini`, or an explicitly approved external adapter. A discovery result is not a model launch. If the CLI is not on PATH, use `node /absolute/path/to/agora/scripts/agora.mjs` from a trusted full checkout or installed package.
2. **Anticipate the user's criticisms before dispatch.** Turn likely objections into concrete acceptance checks for this task. State what's out of scope. Pick distinct output files, protect trusted checks and inputs, and set an authorized session limit. A quick goal uses one criterion with a producer and a fresh reviewer. For multiple dependent outputs, plan separate criteria. Do not ask a reviewer to prove a later stage.
3. Use `agora init` to propose a plan without launching a model. Use `agora start` on an approved plan or `agora run` when immediate execution is already authorized. From a project containing an existing job, inspect `agora status` and use `agora resume` rather than creating a duplicate. Do not automatically repeat a purchase, message, or other nonrepeatable effect. Keep the default stop-on-unknown policy unless a retry is demonstrably safe.
4. Check the actual `agora report`: did the declared artifacts pass the protected checks and a fresh review for that criterion and evidence digest? Report which objections were tested, what failed or needed repair, what remains unknown, and what stopped the run. Distinguish estimates, observed sessions, and successful verification. A missing check or a shared blind spot does not become proof because two agents agreed.

Example: `agora init "Fix the importer" --platform opencode --artifact src/importer.js --protect test/importer.test.js --max-sessions 6 --check node --test test/importer.test.js`. Supply real paths and a trusted check for the user's objective. An estimated budget is not a bill cap.

Do not recursively call the controller from a worker. When the user asks for more agents, give each a distinct deliverable or review question. Stop after verification, at a resource limit, or when another attempt cannot responsibly improve the result. A stopped or legacy check-only run is not independently verified.

For substantial plans, prioritize the dependency chain that determines finish time. Recruit another specialist only for a distinct gap, a failing check, or unresolved independent disagreement. Preserve claim-level evidence and attempt history; a deterministic check is stronger than agreement within one shared context. Classify failures before changing tactics and distinguish first-attempt success from success after repair.

On explicitly repeatable local plans, let an unrelated ready branch advance if a reviewer is temporarily blocked. A blocked review is not a producer defect, and it does not unblock dependent work. For a real defect, use the named output and earlier repair feedback as leads, check the actual files, and obtain a fresh review. Never lower the target to keep the loop moving.

The [runtime guide](README.md) covers installation, host selection, model and effort options, legacy plans and checkpoint recovery. The [operator rules](AGENTS.md) apply here too. From an installed CLI, `agora skill --path` locates this file and its sibling guides.

For the narrowly supported external single-file raw-final handoff, an explicitly authorized, isolated trusted local operator can choose the journal protocol described in the runtime guide before starting a new goal. Never fabricate launch or final receipts or infer an external effect from current files. A journal-scoped first producer cannot be retried automatically. Reconcile any conflicting, partial or unknown effect before authorizing another goal. Journal declarations and provider-reported metadata are not upstream provider attestations.


**Optional trusted ancestor correction (Agora ≥1.0.5):** Only when local production is explicitly repeatable and the operator confirms a specific authorized ancestor artifact, use the documented `verification.ancestorReopen` rule in README. Require a pinned original integration checker to establish the precise current-revision defect itself, not recite worker or reviewer feedback. Do not add retry permissions or use this for a possibly nonrepeatable effect. Preserve the lifetime limits and require fresh independent review of all invalidated output. Report unresolved counterexamples as incomplete.