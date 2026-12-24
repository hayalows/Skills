# Platform adapters

The screenshot named Gemini 4 Neon and Antigravity. These names and runtime details were not verified; they are not prerequisites.

## ChatGPT and chat tools

Inspect available tools. If code execution exists, run deterministic checks and record outputs. If no general-purpose delegation exists, label model roles as sequential simulation. Tool parallelism is not independent LLM delegation. Do not claim a skill was installed at account level merely because its instructions were read.

## Gemini / Antigravity

Verify current model IDs, director/worker options, swarm command syntax, app customizations and automation controls from the actual runtime. Use a stronger planner and cheaper workers only if supported and appropriate. Give exact verified commands. Ask before creating scheduled jobs; record timezone, cadence and instruction.

## Google ADK / Python

Read official docs for the installed version. Prefer supported graph/state mechanisms or an explicit bounded state machine. Verify availability and deprecation of orchestration classes rather than assuming. Use environment credentials or secret manager, never ask for raw keys in chat. Fan-out/join, timeouts and human approval must be explicit.

## Codex / Cursor / other coding agents

Inspect repository instructions, existing tests and runtime delegation. Prefer existing dependencies. Use supported subagents only when they improve the task. If delegation is unavailable, implement application-level orchestration or simulate clearly. Keep provider config separate from role prompts and verify tests. Do not push or deploy without authority.

## OpenCode

OpenCode sessions expose a native subagent tool. A lead spawns child sessions that run in the background with fresh context and report back when idle. Built-in `general` and `explore` subagents cannot launch further subagents, so recursion depth is 1 unless a custom agent permits it. Verify in the actual build rather than assuming.

Model choice is per agent. A subagent without a configured model inherits the lead session model. Set `model` in agent frontmatter or config (`provider/model`, optional `#variant`) to run workers on a cheaper or stronger model than the lead. The parent agent permission action `subagent` controls which agents the lead may launch. Hiding an agent (`hidden: true`) is visibility only, not a security boundary. Use permissions for that.

OpenCode gives no skill-level persistent memory, scheduler, or timeout enforcement. Persist state in project files under explicit ownership (see Persistent Craft checkpoint and save tooling). Enforce worker deadlines in the lead prompt and treat an overdue child as stalled: collect verified partials, reassign once, then escalate. Record actual session IDs and spawn counts in the run log; a lead claim that delegation happened is not proof without child session evidence.

Portable lead prompt: Read the approved job, contracts and run state. Assign only needed work. Validate handoffs and join results. Send candidate to Checker. Route exact repairs to responsible roles at most twice. Stop at approval gates or unresolved blockers. Log actual execution and distinguish simulated work from real calls.
