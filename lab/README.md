# Master Craft refoundation study

Historical first phase at 5e2e0eb. See [the second study](deep/README.md) for the professional pack, execution adapter, optional collection migration and model results.

**Recommendation.** Keep this as a candidate for a major version. Start with the model interpreting the requested outcome using one compact entry. Delegate dependency checks and evidence bookkeeping to software. Keep specialist depth available on demand. Do not promote the deterministic router to autonomous control.

[Inventory and tradeoffs](audit/README.md) · [All 81 entries](audit/inventory.md) · [Host contract](../master-craft/README.md) · [Writing tests](writing/README.md)

## Design

```mermaid
flowchart TD
  Goal[User objective] --> Host[Host interpretation]
  Registry[Capability registry] --> Hints[Optional shortlist]
  Hints --> Host
  Host --> Plan[Deliverables and constraints]
  Plan --> Guides[Selected guides]
  Plan --> Graph[Dependency graph]
  Grants[Host tools and task grants] --> Wave[Ready jobs]
  Graph --> Wave
  Guides --> Work[Host or authorised workers]
  Wave --> Work
  Work --> Evidence[Verified observations]
  Evidence --> Check{Consistent and complete?}
  Check -->|Yes| Result[Deliverable and limits]
  Check -->|Dispute or failure| Repair[Recheck affected inputs]
  Repair --> Graph
```

An installable skill is a convenient discovery unit. The useful execution unit is a job with one inspectable outcome. A forecast and its board presentation use different proof even if one person produces both. A coordinator can change the calculation method without discarding an unrelated check on units.

Three alternatives were considered. Retaining structured planning protects legacy callers but leaves classification to the host and brings personal defaults. Ranking old descriptions with BM25 requires no model but overselects topical words. Model-first selection with optional rules and a deterministic graph keeps policy decisions reviewable. A trained classifier would need representative labels and validation across languages. Neither is available. The comparison below supports shortlisting and model judgement, with limited evidence for generalisation.

The scheduler orders ready work by the longest remaining dependency path. It admits an extra worker only if the estimated overlap beats coordination cost, the wave budget covers it and ownership keys do not conflict. This is a greedy heuristic. It need not minimise elapsed time. For V jobs and E dependencies, graph validation and ranks cost O(V+E), sorting O(V log V), plus pairwise resource checks against admitted jobs. Budget is per wave. Host tooling must account for total consumption.

Recovery marks changed jobs and propagates invalidation to downstream consumers, including review edges. It preserves verified unrelated observations at the same revision and stops on uncertain writes. It compares declared job data, so the host must identify changed external inputs. Replay validates record order and rejects inconsistent claims. It cannot authenticate a citation or reviewer. A human or trusted host must check the evidence.

The design borrows dependency-aware planning from [LLMCompiler](https://arxiv.org/abs/2312.04511), uses the [Agent Skills format](https://agentskills.io/specification), and takes the long-context concerns in [Lost in the Middle](https://arxiv.org/abs/2307.03172) as motivation for selective loading. Those studies do not establish an improvement here. The job contracts, local controls, invalidation tests and packaging choices are repository-specific engineering.

## Results

Baseline main was 06c98a0959662ed4c60ec212318b8754cef5a2fe. Commit da6ac986 froze 81 development and 44 held-out prompts before implementation. A separate agent supplied labels. The fallback used development prompts during design. The first evaluation used fffbeeca. After analysing errors, 5346e16b revised the rules. Another agent with no repository input produced 36 additional prompts from family definitions. Those prompts were scored after the revision, without further tuning.

| Evaluation | Exact set | Micro precision | Micro recall | Extra / missed labels | Multi exact |
| --- | ---: | ---: | ---: | ---: | ---: |
| BM25 over eligible old descriptions, original holdout | 12/44 | 40.8% | 43.5% | 29 / 26 | 0/8 |
| First fallback, original holdout | 28/44 | 76.1% | 76.1% | 11 / 11 | 8/8 |
| BM25, fresh transfer | 6/36 | 34.8% | 35.6% | 30 / 29 | 1/13 |
| Revised fallback, fresh transfer | 21/36 | 84.8% | 62.2% | 5 / 17 | 6/13 |

The original planner passed all 55 structured cases and edge checks. BM25 is a new control, not the old planner's score. Its two thresholds were fitted on development micro F1. The first fallback matched 81/81 development prompts. The revised fallback matched 44/44 on replay of known errors. Neither is an independent estimate. On fresh data, the fallback skipped a request to soften a message and failed to infer a privacy task from identifying interview participants. A low score or no match must never waive a review. The host should classify by meaning and supply explicit families.

### Blind routing trial

Two isolated agents from the same model family received the same numbered transfer prompts without labels. One received the baseline entry and skill descriptions and returned slugs. The other received the new entry and returned family IDs. Neither executed the tasks. The former scored 22/36 after mapping slugs to families and the latter 36/36. Read [legacy picks](bench/legacy-picks.txt) and [new picks](bench/family-picks.txt). For example, the former selected the personal writing profile for a general tone change. The new route used writing.

This trial favours the new taxonomy. The old product and creative owners span multiple new categories, so valid legacy solutions may lose credit. The labels and evaluators came from related models. This was a single pass with no independent human grading. It cannot establish output superiority. For a repeat, strip labels with `cut -f2- lab/bench/transfer.tsv | cat -n`, isolate readers, provide one guide per condition and compare their outputs before showing the labels. Use fresh prompts for further development.

### Resources and verification

- Public site cards fell from 27 to 15. The portable install exposes one SKILL.md with 14 guides. A full checkout retains all compatibility paths. The repository itself has grown.
- The entry fell from 20,282 to 3,547 UTF-8 bytes. Holding expected families constant on the first holdout, the smallest eligible old entry per family plus Master averaged 26,617 bytes versus 4,350 for the new entry and guides, down 83.66%. This omits separators, additional references, reasoning, tool calls and deeper methods. Short guides cover less specialist detail. These are file sizes, not savings in billed tokens or proof of equivalent results.
- The first legacy structured scenarios averaged 38,354 entry bytes and 1.71 specialists. Their population differs from the natural-language benchmark. No wall-clock improvement over an equivalent legacy workflow was measured.
- Warm plan calls on Linux with Node 24.24.0 averaged 25.6 microseconds per prompt in the median batch and 43.4 at p95 across 100 batches of 36, after ten warmups. This excludes model calls and process startup.
- The five-job simulation took 23 time and 23 effort units solo, 15 and 25 with three slots, and 23 and 23 at high overhead. These are synthetic estimates. Tests enumerate all 64 forward-edge graphs on four ordered jobs and cover denial, conflicts, retries, distinct actors and invalidation.
- An independent review identified write locks omitted from action-only jobs, padded actor IDs, ambient permission leakage, lost direct acceptance criteria and unsafe parallel assumptions. Regression tests cover those failures. Mixed inspection and editing requests remain conservatively blocked for effects.
- Writing tests exercise seven formats with synthetic drafts, required phrases and prohibited changes. They do not grade style or voice fidelity. The installer and build test all 14 guides and a list of private markers. A marker check is not a full privacy review.

## Reproduce

```sh
npm test
npm run build
node lab/bench/score.mjs --held
node lab/bench/compare.mjs
node lab/bench/time.mjs
python3 lab/audit/measure.py
python3 lab/site_smoke.py
```

Use a full Git history with tar and Node 22+ for the control. [First results](bench/results.json) can be regenerated at fffbeeca with the same scorer command. [Revised results](bench/replay.json) include transfer. Compare.mjs scores saved picks. The last command requires Playwright with Chromium. The local launcher lacked a browser executable and the download returned 403. CI includes the check. No local visual verification is claimed.

## Release gates

Recommend a separately approved 3.0.0 preview after review. No tag or release is created here. Keep the stable branch available during adoption. Before promotion, test provider discovery and real browser use, obtain human ratings on paired outputs and review old public links, privacy and licences. Preserve the optional collection until legacy consumers can move. The site changes remove old per-skill public URLs. Do not redirect private profiles back into public output.

No independent cross-model result, actual token reduction, production usage, end-to-end latency improvement or full specialist parity is established. Test future versions with multilingual requests, nested negation, more ambiguous cross-domain tasks and human-authored prompts. Keep the legacy validator for release-critical work. The new advisory graph is not a security boundary.
