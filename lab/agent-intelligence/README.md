# Agent Intelligence Stress Test

Recursive orchestration stress test of the agent-related skills in this repository:
`agent-team-architect`, `ai-ops-team`, `master-craft` (coordination), `personal-craft`
(delegation), `persistent-craft`, `deep-intelligence`, `model-assurance`, and the
verification roles in `security-audit` / `engineering-workshop` where they support agents.

Branch: `agent-intelligence-stress-test`. Nothing here merges to `main` or deploys
without explicit user approval.

## Files

| File | Contents |
|---|---|
| `audit.md` | Audit of existing agent skills: architecture map, claims vs reality, conflicts, skills vs native harness |
| `methodology.md` | Frozen A/B/C config definitions, metrics, statistics, anti-gaming rules, claim ceilings |
| `benchmark-suite.jsonl` | 72 development tasks (12 categories x 6), 43 deterministic-primary / 29 rubric-primary (verified by independent count, Dec 24, 2026) |
| `baseline-results.md` | Pilot A/B/C results (real spawns), targeted baseline tests, pre-existing full-suite failures |
| `ledger.jsonl` | Execution ledger: every agent spawn, assignment, dependency, status |
| `improvements.md` | Improved architecture and exact skill edits made from the evidence |
| `verification-findings.md` | Generation 3 independent reviewer findings and dispositions |
| `regression-report.md` | Capability preservation: baseline vs after edits (`npm test`, targeted suites) |
| `limitations.md` | Environment limits and future research |
| `generate-holdout.mjs` / `holdout-suite.jsonl` | Phase II: 120-task frozen holdout generator and suite (sha256 at generation in phase2-results) |
| `score-holdout.mjs` | Phase II: fixture setup + independent deterministic scorer |
| `phase2-results.md` | Phase II: A/B/C/D results, paired statistics, generation analysis, budget actuals |

## Resource budget (this session)

- Generation 1 audit: 6 specialist spawns.
- Pilot: 12 run-sessions (4 tasks x 3 configs, same model), B/C capped at 3 child spawns each, plus 3 resume sessions for the persistence task.
- Master-controlled experiment: 62 spawns used of an 80 cap (A 14, B 20, C 28 including 8 verifiers, 0 repairs). See baseline-results.md.
- Generation 3 review: at most 6 spawns.
- Token counts are not exposed to the parent session in this harness, so token fields are recorded as `null` (unobserved), never estimated. Spawn counts, wall-clock order, and artifacts are recorded instead (see `methodology.md` honesty rule).
- A 120-task holdout confirmatory study is designed but NOT executed here. It needs fresh approval and a larger budget.

## Claim ceiling

The pilot (4 tasks) establishes feasibility and a failure taxonomy only. It cannot establish that skills help or hurt. See `methodology.md` section 3 for the arithmetic.
