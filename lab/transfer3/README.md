# Master Craft 3.0.0

The host model interprets the request. Short guides help it choose a direction. A local search over actual specialist text suggests supporting files. The host can select a method with dependencies or add a specific resource. Planning never grants authority. A separate adapter runs trusted callbacks, checks evidence and can resume a journal.

## A concrete route

Ask “Use Master Craft to prepare this bilingual identity for print. The currency symbol disappeared in the last proof.” The host should identify a coverage question separately from brand strategy. From the professional installation try the following.

```sh
node core/cli.mjs --consult "font glyph coverage for multilingual print"
node core/cli.mjs --read library/goldweight/SKILL.md
node core/cli.mjs --read library/goldweight/scripts/glyph_check.py
node core/cli.mjs "Check the typography" --focus library/goldweight/scripts/glyph_check.py
```

Give the operator the actual licensed font and text. Inspect the output at final size. A font coverage result alone says nothing about the exported file. A host can reuse `retrieval(pack)` from core/retrieval.mjs across questions at one revision. Pass reviewed paths as `focus: [path]` to compose. The owner, specialist check and file hash accompany the job. Use explicit goals for prerequisites. A focused resource alone cannot infer every upstream requirement. Resolve missing dependencies before dispatch. The host retains responsibility for translator accuracy, scope, tool availability and independent verification. The [fare card experiment](../finished3/README.md), [execution example](../deep/host.test.mjs) and [recovery contract](../runtime3/README.md) exercise those boundaries.

## Retrieval evidence

Run `node lab/transfer3/score.mjs` from a complete clone. See the [decision rule](contract.md), [queries](queries.json) and [raw results](results.txt). An independent agent from the same model family wrote 71 positive cases using the approved resources without inspecting the candidate. Eight involve multiple languages or regional language. Some are related translations. Accept any listed file. Relevant alternatives may be missing. This measures file retrieval, with no inference about false activation on unrelated tasks.

| Method | First hit | Hit within six | MRR at six |
| --- | ---: | ---: | ---: |
| Prior headings and symbols | 7 | 21 | .160 |
| Full text BM25 | 31 | 50 | .533 |
| Plus title and method fields | 27 | 54 | .524 |
| Plus related concepts | 30 | 56 | .557 |

For shortlists use the expanded system. It gained 36 cases and lost one relative to headings. Plain full text won on first hits. Only three multilingual cases reached the first six. Keep the old heading search as `--find`. Do not auto-activate any top result. On Node 24 in the test container, index construction took 197 ms. Median warm lookup took 0.27 ms. A one-shot CLI pays for startup and construction. No embedding download or paid inference.

The sparse index estimates inverse document frequency locally, saturates term frequency, normalizes document length, weights filenames and headings, then uses low-weight one-hop concept expansion. Its small multilingual lexicon cannot understand unrestricted language. This is an engineering adaptation. [BEIR](https://arxiv.org/abs/2104.08663) motivated the lexical control and [ToolRet](https://aclanthology.org/2025.findings-acl.1258/) motivates measuring tool retrieval separately from ordinary text. The [CPU model comparison](../model3/README.md) explains why learned scores stay outside default routing. There is no automatic training or usage logging.

## Release boundaries

The [preservation ledger](../preservation/pack.tsv) traces reviewed resources. Keep the optional author profile and third-party snapshot separate. The legacy planner and bundles remain available through the checkout. Use a full clone to restore the imported snapshot. The [earlier task trial](../trial/README.md) and [writing trial](../authorship/README.md) do not establish across-the-board superiority. No human or cross-model quality certification.

Run npm test, npm run build, the two Playwright checks in lab and lab/practical, then install both profiles in new directories and verify each from the trusted checkout. Keep the previous installation and switch the host path back if needed. Reconcile pending effects before resuming. For a repository rollback revert the merge with `git revert -m 1 MERGE_SHA` on a separate branch, test and review. Preserve history and published tags. Restore the prior verified static deployment if available, or take a faulty first publication offline. Check version.json and actual site bytes after any change. Never point this directory at a private application.
