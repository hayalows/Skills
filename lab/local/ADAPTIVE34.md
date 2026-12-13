# Master Craft 3.4 adaptive orchestration

Baseline: production e2e316eac7d53ff8bc0e67a7357c0e5e91527445; candidate bfaa4e2be3057b592c6f38192ac22c23e88aab4d. Test-first commits 05c124c, 4b9325f, 8620dfe and 1e5daf9. Review PR 31 and its evidence comments.

## Acceptance and limits

Retain 30 installed specialists, 11 source-only skills, model pins and all existing regression checks. Partial graphs must be advisory-only, show unresolved needs, and never run a blocked consumer. Explicit named skills must reach checked stages or source proposals. Permission is never inferred from skill selection. The host must supply independent hashes for local resources and approved source text. Version 3.4 rejects incomplete receipts; legacy 3.2/3.3 can be explicitly pinned by callers.

Run `node --test lab/local/adaptive.e2e.test.mjs lab/local/unified33.test.mjs lab/local/unified.test.mjs lab/local/local.test.mjs lab/deep/library.test.mjs lab/local/coverage33.test.mjs lab/transfer3/consult.test.mjs` in a clean clone. The tests install disposable packs and exercise the real CLI; host transport is simulated. Run `npm test`, build the directory, verify the actual professional pack and rebuild the pinned local model index in a fresh directory. Replay `lab/local/check.py ROOT` and the original self-audit. Keep the original installation for rollback. Do not claim test results before execution.

Prior verified candidate bfaa4e2: Windows 27/27 targeted checks, full CI 49115680335 passed, historical 60/77 hybrid retrieval, 0 to 3 self-audit advisory stages. Assurance still needs source consultation. Codex review unavailable due to quota. This is not evidence of autonomous execution, a general accuracy increase, or a completed 30-task quality evaluation. No learned production feedback loop or new weights. The 3.4 release decision requires fresh evidence for its exact revision.

## Candidate comparison

3.4.0 candidate 54e8f29 passed native Windows 32/32 regression checks, full CI 49117285343, and 1024/1024 deterministic explicit-selection and partial-planning fixtures versus 253/1024 on 3.3 production. Historical 77-query hybrid replay retained 60/77. The new 333 wording fixtures were committed separately at 62a8e31: on 3.4.0 only 47/333 passed (30/240 exclusions, 16/60 installed consultation requests, 1/22 source-only consultation requests, 0/11 source exclusions). 3.4.1 broadens the conservative named-skill parser and must replay both suites before promotion. These fixtures are generated from explicit contracts and are not independent estimates of general natural-language accuracy. No MATLAB executable on PATH; use Node and pinned Python tools. No new model or autonomous execution.
