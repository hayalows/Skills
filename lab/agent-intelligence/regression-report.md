# Capability preservation and regression report

## Full suite comparison (clean baseline worktree vs edited branch, same Windows machine)

| | Baseline (unmodified 0a579d2) | After edits |
|---|---|---|
| `npm test` exit | 1 | 1 |
| Tests run (test:core) | 137 | 137 |
| Pass | 113 | 113 |
| Fail | 24 | 24 |

Failing test sets are identical (verified by extracted failing-test lists): **zero new failures, zero fixed failures.** Every baseline failure is a pre-existing Windows/environment issue (CRLF-sensitive pack hashes, lab/model router split error, optional-restore hash mismatch, distribution/deep/execution/local suites). None is in code paths touched by this branch except lab files that fingerprint untouched sources (agent-contract.md), which fail identically before and after.

`npm run build` fails identically before and after (exit 1, same pack.mjs hash error on agent-contract.md, a file this branch never edited). Verified in a clean baseline worktree.

## Targeted suites (the code this branch changed)

| Suite | Baseline | After edits |
|---|---|---|
| `node agent-team-architect/tests/evidence-workflow.mjs` | 30/30 pass | 32/32 pass (2 new timeout cases added by this branch, both pass) |
| `node agent-team-architect/tests/domain-benchmark.mjs` | 12/12 pass | 12/12 pass |
| `node --test lab/scheduler.test.mjs` | 11 pass | 12 pass (1 new scoped-conflict test added, passes; all baseline tests still pass) |
| `node persistent-craft/scripts/validate.mjs` on template | valid | valid (v2 template) |
| ai-ops router/join logic (stubbed ADK harness) | round bug: missing round retried forever; join keys mismatched | 9/9 logic checks pass, incl. strict-pass and non-dict escalation |

## Behavior changes to be aware of (intentional, documented in improvements.md)

- Persistent-craft validator v2 is stricter: v2 checkpoints missing provenance, finite integer budget, workspace key, typed ledgers, or valid waiting state now fail. Legacy v1 checkpoints still validate under v1 rules. Completed checkpoints with prepared/sent/uncertain effects now fail the completion gate explicitly (v1 behavior for those states is unchanged in effect).
- Master scheduler: jobs independent of a claim conflict are no longer blocked by it. The global conflicts list and `complete` flag are unchanged, so integration still waits for reconciliation. Any host logic that treated blocked-everything as a safety feature must switch to checking `conflicts`/`complete`.
- ai-ops router: malformed scorecards (string pass values, non-object JSON, missing round) now escalate instead of approving or retrying. Live runs that previously looped will now stop and escalate. This is a bug fix, but it changes observable behavior.
- Evidence workflow: `timeoutMs` is opt-in. Default behavior unchanged.

## Not verified

- Full ADK live run of ai-ops-team (needs google-adk plus GEMINI_API_KEY). Only router/join logic was exercised, with the SDK stubbed.
- Browser/site tests requiring Playwright/Chromium (not run; same environment limits as baseline).
- Linux/macOS behavior. All evidence here is Windows. The 24 baseline failures are expected to differ (mostly vanish) on Linux; the identical-set comparison controls for that only within this machine.
