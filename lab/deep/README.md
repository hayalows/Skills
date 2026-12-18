# Intelligence refoundation

**Decision.** Retain a small entry for interpretation and install the professional resources behind it. Use the host model for meaning, named work products for dependency edges and executable checks for acceptance. Keep learned ranking experimental. The comparison did not establish a general gain in finished work.

## What survived

The [preservation matrix](../preservation/matrix.md), [resource audit](../preservation/README.md), [branch comparison](../preservation/history.md) and [file ledger](../preservation/pack.tsv) separate actual source preservation from runtime proof. Start at 5e2e0eb94ad4a70dcff7d41d6eb918e01163e832, with stable 06c98a0959662ed4c60ec212318b8754cef5a2fe as the historical control.

The initial install had 22 files including the licence. The 3.0 professional installation has 306 fingerprinted files plus pack.json. Inside it, 276 approved specialist resources consist of 29 entries, 161 reference documents, 46 tool files and 40 assets or data files. The other 30 files include the entry, guides, adapters and licence. Headings and symbols give 2,030 searchable locations in specialist files. A symbol is an index hint, not evidence of a distinct validated method. The 3.0 pack makes 39 packaging adaptations including neutral author instructions, omitted account details and links to additional material.

One router, 29 selected specialists, 12 direct-only sources and 39 recoverable imports account for the original 81. No private author profile, third-party collection or trained routing weights ship in the pack. The original named writing method remains available at its existing path for explicit use. General authors can use [local profile preferences](../writing/README.md). Some methods need Python packages, renderers, original examples, licences or a provider. Tests and unapproved materials remain outside the default pack. Use a trusted checkout for those. The installed entry has one intended invocation path. A host scanning nested SKILL.md files may show additional entries.

The [optional collection](../optional/README.md) now lives in immutable Git history. Recovery verifies the adapted snapshot without a new repository. Preserve the pinned commit if rewriting or squashing history. The legacy scanner sees only installed entries. Its test-only metadata fixture does not restore active third-party instructions.

## Protect the deliverable owner

A helper owns its own method, not the deliverable. For example, `Review mobile navigation with UI UX Craft` selects both its full entry and Product Design OS, the interface owner. The professional CLI lists `primaryOwners` per selected domain and includes the complete pinned entry in each selected specialist's reads. A method suggestion, consultation or focus path is not a handoff. Preserve named exclusions; if a required owner is missing, report that gap rather than promoting its helper.

When the user designates a different lead, turn that instruction into a trusted, structured pin, e.g. `node core/cli.mjs "Audit the mobile checkout interface" --primary interface:website-ux-audit`. Repeat for separate domains. Mentioning a helper or quoting a skill name is not an explicit lead choice. The selected owner must be installed, compatible with the domain and mode, and permitted to lead. Other required methods and their prerequisites remain in the plan. The original request, not the rank or the number of selected specialists, determines the full scope.

## How the components connect

```mermaid
flowchart TD
  Intent[Host interpretation] --> Goal[Requested work products]
  Pack[Reviewed source files] --> Index[Methods and symbol index]
  Index --> Goal
  Goal --> Graph[Expand unsatisfied prerequisites]
  Graph --> Checks{Required methods available?}
  Checks -->|No| Gap[Return limitations]
  Checks -->|Yes| Jobs[Scoped jobs with source hashes]
  Host[Host tools and task grants] --> Scheduler[Schedule ready work]
  Jobs --> Scheduler
  Scheduler --> Workers[Host callbacks]
  Workers --> Verify[Check outputs and evidence]
  Verify -->|Changed inputs| Graph
  Verify -->|Accepted| Integrate[Integrate and check the result]
```

The [method graph](../../master-craft/core/methods.mjs) describes 25 work products, a reviewed subset of the underlying index. Dependencies represent an actual input such as a positioning decision before design directions. Independent source collection and visual reference research can run concurrently. Naming becomes a dependency of directions when requested. A previously verified source ledger can remove a repeated research job. An analytical challenge follows a frontier experiment. Unavailable required owners block the composed workflow. A lite pack reports missing depth. An unfamiliar task still needs host judgement. The short CLI suggestions are not permission or confidence scores.

Run the following in the installed folder using Node in module mode. Read selected sources as data. Keep untrusted text separate from job definitions.

```js
import {openPack, compose, index, freshness} from './core/library.mjs'
const pack = openPack(undefined, process.env.CRAFT_FINGERPRINT)
console.log(freshness(pack))
console.log(index(pack.manifest.entries)('glyph coverage'))
const result = compose('Improve search engine relevance', pack,
  {goals:['investigation'], supplied:{sources:'verified-source-log@1'}},
  {agents:2, scheduler:'optimal', budget:12})
if (!result.workflow) throw Error(result.missing.join(', '))
for (const job of result.workflow.wave.ready) console.log(job.id, job.reads)
```

Omit supplied evidence unless the host actually verified it. Use either explicit goals or families. For a new combination pass several goals. Compose only proposes analytical jobs. For explicit writes use the underlying [compile contract](../../master-craft/README.md) and [trusted dispatch callbacks](../execution/README.md). Authenticate identities, enforce grants, verify outputs and store the ledger outside untrusted worker control. Replan with updated input versions. Do not replay uncertain side effects. The [exact solver](../optimization/README.md) optimises the estimated time of bounded waves and falls back to greedy outside its supported cases. Worker costs are estimates. The host must track spending across separate calls.

**Trust and updates.** Start from a checkout whose revision you trust. Keep the installer fingerprint separately. Set CRAFT_FINGERPRINT when invoking the CLI to reject a changed manifest. Verify the installed code itself through a trusted host before executing it. A self-check does not protect against a compromised verifier. Offline verification checks content and reports the local pin. An explicit branch comparison distinguishes a different tip from a failed lookup. It never silently updates the cache. Install a reviewed revision into a fresh directory, compare and repoint the host. Retain the prior directory for rollback.

Run `node lab/deep/verify.mjs /path/to/master-craft FINGERPRINT` from a separate trusted checkout before executing the installed code. Supply the fingerprint from the trusted installer receipt and optionally append `main` to compare branch revisions. The check reads target data without importing its code. A successful self-check without a trusted fingerprint cannot authenticate the publisher. Require a clean revision for release. Check the reported version, profile, revision and freshness status separately. A different branch tip does not invalidate a deliberate pin.

Keep the installed folder read-only. Put all user data, caches, build products and extensions elsewhere. Use `python3 -B` when running Python tools to avoid local bytecode caches. Full verification rejects additional files, changed resources and symlinks. It cannot protect against concurrent writes after a check. On a mismatch restore the trusted copy or verify a fresh install. Do not recalculate a new pin from a suspect folder.

The installer includes [attribution](NOTICE.txt) for the depth and improvement principles. The two professional font directories retain separate OFL notices. Preserve those notices when distributing the corresponding material. No external assets referenced by URL are licensed by the pack.

**Extensions.** Run `node lab/deep/discover.mjs` for pending tracked sources. It lists changes without executing discovered code. The build derives index headings and code symbols from reviewed files. Compare `node lab/deep/review.mjs` with approved.json. Check provenance, policies, sensitive data and dependencies before changing the allowlist. Review new entry owners in audit/map.json and preservation/methods.tsv. Add an explicit graph edge only for a required work product. Dynamic indexing supports new references without retraining. New owners require review. The graph cannot infer arbitrary technical prerequisites from headings.

## Experiments and decisions

| Evidence | Result | Interpretation |
| --- | --- | --- |
| Historical 161 prompts | Rules matched 81/81 development, 44/44 previously tuned holdout and 21/36 transfer | Replay of known data, no new routing accuracy claim |
| [Neural model](../model/README.md) | 13/36 exact, logistic 13, cosine 7, rules 21 | The learned fallback decreased micro F1 from .718 to .707. Keep it out of the default path |
| [Scheduling](../optimization/README.md) | 7,943 vs 8,218 time units, 10,637 vs 10,610 effort | Simulated 256 eight-job graphs. Optimising elapsed time can increase total work |
| [Execution](../execution/README.md) | Two local worker threads reached a barrier and produced checked artifacts | Real concurrency. No autonomous provider dispatch |
| [Installed creative build](library.test.mjs) | Kiln invoked Identity Studio. Four output hashes matched the prototype manifest | Tests code and artifact integrity. No aesthetic or production clearance |
| [Search trial](../practical/README.md) | 8/16 to 13/16, three conversational regressions | Five correct abstentions contributed. Do not promote the candidate unchanged |
| [Installed host trial](host.test.mjs) | Seven jobs completed with checked counts. A false result stopped integration | Host callbacks perform the work. Fixed synthetic oracle |
| [Writing](../authorship/README.md) | Deep won four preferences but scored 45/48 vs compact 46 and plain 44 | One writer, one blind model reviewer. No claim of authentic voice equivalence |
| [Decision trial](../trial/README.md) | Plain, stable and professional 10/10, compact 9/10 | Four separate model executions. The independent judge hit a usage limit. Lead scoring was unblinded |

The old byte comparison includes only entry text and short guides. It omits actual professional reading. A deep task deliberately loads more. No model token cost, overall latency improvement or general superiority was established. Browser checks operate the public catalogue and the synthetic search fixture, including failure recovery. They do not evaluate all deployed surfaces. The tests include one French routing example. Mixed-language and unfamiliar requests remain open.

## Research and learning policy

[Retrieval-augmented generation](https://arxiv.org/abs/2005.11401) motivates keeping editable sources outside weights. Our implementation uses deterministic term retrieval over headings and code symbols, without a dense encoder. [LLMCompiler](https://arxiv.org/abs/2312.04511) motivates explicit dependencies. [Job-shop scheduling](https://developers.google.com/optimization/scheduling/job_shop) distinguishes ordering from exclusive resources. Our scheduler uses bounded waves and a finite-state search, without importing an external solver. [RouteLLM](https://arxiv.org/abs/2406.18665) explores routing with preferences. Our 55-parameter experiment instead learns relevance from development labels. Its results do not transfer the papers' reported performance.

A small classifier is cheap enough locally but short on labels. A compact embedding model could address paraphrases if weights, languages and rights are reviewed. A fine-tuned language model needs verified plans and outcomes, beyond the 81 development prompts. A graph model needs independent workflow traces and resource costs. No training run supports either. A bandit needs logged selection probabilities and a defensible reward. Hand-picked successes cannot estimate the effect of a different decision. Prefer a versioned offline comparison to unsupervised adaptation. No external training, private sample ingestion or weight publication occurred.

Only consider retaining a redacted task class, approved evidence digest, revision, candidate methods, independently verified outcome and measured resource cost with consent. Exclude raw prompts, samples and secrets. Separate training and evaluation by project and time. Reject examples with disputed evidence. Require an independent holdout gain without extra safety misses, explicit approval and a rollback version. No automatic learning or persistent telemetry is enabled.

## Reproduce and review

```sh
npm test
npm run build
node lab/bench/score.mjs --held
node lab/model/evaluate.mjs --errors
node lab/optimization/compare.mjs
node lab/practical/report.mjs
python3 lab/site_smoke.py
python3 lab/practical/smoke.py
```

Use full Git history, Node 22+, tar and Python with Playwright and Chromium for browser tests. See each linked study for prerequisites and limits. For the later 3.0 comparison, risks and rollback see the [release study](../transfer3/README.md).
