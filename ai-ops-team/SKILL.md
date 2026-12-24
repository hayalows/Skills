---
name: ai-ops-team
description: >-
  4-agent AI Ops Team (Lead, Scout, Scribe, Checker) wired as a Google ADK 2.x
  graph with parallel research, a 2-round quality loop, human-in-the-loop
  approval, and weekly improvement.
disable-model-invocation: true
routing:
  minimum_complexity: substantial
  explicit_override: true
  roles:
    - lead
    - specialist
  default_role: specialist
  category: orchestration
  exclusive_role: workflow-lead
---

# AI Ops Team Skill

Turns messy inputs (notes, links, local files) into a verified, `<1-page` deliverable using a 4-agent team (`Lead` -> parallel `ScoutWeb` + `ScoutFiles` -> `Join` -> `Scribe` -> `Checker` loop capped at 2 rounds -> `Approve` HITL pause).

## Team Agents (in `agents/`)
- [Lead](agents/lead.md) — Routes tasks, reads `team_memory.md`, logs runs, and pauses for user approval.
- [Scout](agents/scout.md) — Runs web search and local file reads in parallel; returns a cited Fact Brief.
- [Scribe](agents/scribe.md) — Synthesizes the Fact Brief into a `<1-page` Markdown deliverable.
- [Checker](agents/checker.md) — Scores every draft (`0-10`) and sends exact fixes back (max 2 rounds).

## When not to use the full team

Skip the graph for trivial one-step answers. Use a single Scout when the task needs only web facts or only local files. The Checker runs on the same model as the other agents by default, so its review is a correlated self-check, not independent verification. Say so in the run log unless a distinct model is configured for the Checker. Every Checker scorecard must include `round` (1 or 2). The graph router fails safe on malformed scorecards: only the JSON boolean `true` passes, and a missing or invalid round, or non-object JSON, escalates to the Lead. One residual risk remains: the router is stateless, so a Checker stuck emitting a valid round of 1 can loop. Production hosts must also cap loop visits at the runner level.

## Run Inside Antigravity
1. Read `team_memory.md` first.
2. Execute the graph: `Lead` -> parallel `Scout` (`ScoutWeb` + `ScoutFiles`) -> `Scribe` -> `Checker` (max 2 rounds) -> pause for user `"yes"`.

## Run Outside Antigravity (Python ADK 2.x)
```powershell
python main.py --dry-run "Summarize our AI Ops Team setup"
python main.py "Your live task"   # requires GEMINI_API_KEY
python main.py --weekly-review
```
