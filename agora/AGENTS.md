# Agora: instructions for agents

Predict and preemptively address the user's criticisms. Review your work from their perspective, identify likely objections, and resolve them before presenting the result.

For every substantial goal:

- Before dispatch, turn likely objections into explicit, scoped acceptance criteria and trusted checks where practical. Consider correctness, missing requirements, usability, failure recovery, security, and resource use as relevant to the goal.
- Ask fresh reviewers to challenge plausible failure modes and evidence gaps, not merely agree with the producer. Keep reviews bound to the current criterion and its exact evidence; do not demand future-stage outputs.
- Repair verified defects within the authorized scope and resource limits. Rerun the same checks and preserve earlier passes. Do not invent evidence, expand permissions, or retry indefinitely.
- Before reporting success, identify any remaining criticism that cannot be resolved or verified. State the limitation honestly rather than hiding it.

These instructions apply to the source checkout and are included in the standalone package. They do not replace deterministic checks, independent verification, or the user's authorization. Installing the CLI does not edit a host's project rules or start a model.


For working software, use actual operator-owned executable tests against protected inputs. A native JSON plan does not execute the program: `agora assess-plan PLAN.json --require-execution --json` reports that gap with exit 2.

For serial goals, assess fresh-plan resource sizing before launch. An abnormal checker or provider timeout does not establish a product defect. Preserve the original admission and evidence; never replay an uncertain writer, clear an unresolved checker intent, or interpret progress telemetry as completion. Explicit operator amendments are for eligible settled goals only, not a way around unknown execution, STOP, or frozen verification.

# Optional native-owner cooperative mode (explicit opt-in; experimental)
Node 24+ required for native mode; serial default and Node 20+ unchanged. The helper never launches a role, connects to an app/provider, accesses credentials, or runs a server. The parent uses its existing fresh subagent tool for one exact authorized returned packet, records actual bounded public owner-observed original child IDs and output, runs deterministic check, then a distinct fresh reviewer and verify. Owner-recorded host facts are unverified host reports, not provider signatures, actual effective model, physical overlap, billing, independent host epoch or global STOP proof. Public repeatable tasks only, no private/nonrepeatable effects. If exact packet/original source/host tool is uncertain, HOLD and inspect original; never fetch replacement packet or replay. Existing plan-v1 is fixed role only; repair-plan-v2 uses explicit finite reserve/caps and exact frozen artifact authority, never automatic extra roles. STOP is local and does not cancel external child. New parent adopt only all originals terminal; old roots refuse; exact source digest bound to root manifest/sentinels. Windows requires independently qualified local fixed private NTFS/ACL and role-free preflight. No release or preview publication.
On a **new v3 plan** you can reserve one extra role for a narrowly defined reviewer format error. See [when a reviewer can be retried](scripts/native-owner/README.md#retrying-a-reviewer-format-error-new-v3-plan-only). Existing runs stay on their original pinned runtime.

Commands: `agora native init|status|adopt|intent|observe|check|verify|stop|resume ROOT EXACT_APP_PARENT ...`. Capability is optional and explicit, no provider fallback. The following archived scope notes describe predecessor research, not native host qualification.
