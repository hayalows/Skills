# Agora B1 — synthetic research candidate, NOT a release

**Status: synthetic qualification only; partial fault coverage; no real-provider or production approval.** This branch preserves the exact 1.1.0-lab.b1 source for independent examination. It starts from ordinary stable 1.0.10 (b6c9dff0b271379035eca55f490841add512faf8), not the newer main. The source-only commit is [042ae80936af8de465a3ad1597d07f47c083c0bc](https://github.com/hayalows/Skills/commit/042ae80936af8de465a3ad1597d07f47c083c0bc). The subsequent commit adds just this notice and original public developer test files outside package content. No production merge, release or deployment.

The lab uses fixed cooperating Linux fixture processes and integer reconciliation; not LLM sessions or native host integrations. Static width 2 or 4 includes all unsettled producer/reviewer/unknown roles, with per-ticket production/review reservations. It keeps a single coordinator and one active reviewer. Width 8/unbounded concurrency and arbitrary worker tools are unsupported.

Preserved evidence (aggregate, already observed, not rerun by this publication):
- Public developer suite 76/76.
- Independent synthetic timing checks 54/54; pressure controls 8/8. Fully exercised independent fault cases 12/16; four partial/unsupported, so no full independent recovery claim.
- In the wide synthetic fixture, width 4 median elapsed duration was 34.86% lower than its static-width-2 counterpart. This is not an LLM success rate, provider speedup or end-to-end deployment result.
- No native provider, real inference session, independent provider attestation or OS confinement qualification. Keep ordinary production use on the released main.

## Offline independent test reproduction
Use Node 20+ and a disposable Linux checkout without production credentials. The adjacent `b1-public-tests/` folder preserves the developer suite and its exact copied lab module source from the original candidate, for reproducibility. Compare those copied runtime modules byte-for-byte with `agora/scripts/capsule-lab/` in this checkout before interpreting the suite. From the checkout root, run:
```sh
node --test --test-concurrency=1 agora/research/b1-lab-20261228/b1-public-tests/*.test.mjs
```
These are developer tests, not a blinded qualification gate. Independently author additional cases with the same frozen contracts and a strong conventional comparator. Preserve failures and report unsupported tests explicitly. Do not enable real providers, arbitrary tools or any real effect. The ordinary serial runtime remains that of the pinned base. Reviewers may build a disposable new candidate only on a separately scoped research branch.

Pinned original canonical package SHA-256 `475daf86871d76c85d235b1292d19cfb5300ba808caf63028a3db45482bb8461`; package manifest SHA-256 `60c0139d1ce2fce9c2ea08cfc8ed658f52ab500174940f3c87e0aba26f01cf52`. No binary archives, raw run receipts or independent holdout data are included in this handoff. This is not a new package build or claim that package installation qualifies production deployment.
