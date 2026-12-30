# ARGUS / Iconka dot — R3 diagnostic-only assurance, 2026-12-30

Status: **scoped static source, package and recorded evidence PASS; Windows and stable release HOLD.**

## Preserved R2 result
Exact R2 Windows first-intent canary worked; full role-free fixture admitted two synthetic originals but first completion returned HOLD_UNCONFIRMED after 98.567 seconds, exit 2 (not the 120-second outer timeout). Memento-reported cold status returned HOLD after 95.71 seconds. The separate owner-only archive audit reports an unchanged committed head and zero completion receipts. Valid detached artifact/checker output is not a durable completion receipt. Do not replay that original or infer a root cause.
References: [R2 stop](https://github.com/hayalows/Skills/issues/41#issuecomment-8224860350), [cold and source checkpoint](https://github.com/hayalows/Skills/issues/41#issuecomment-8225191793).

## Independent exact R3 review
Source archive SHA-256 `0524ceb23188f7cd089cfa0bfa2683f317be05d0ac9cff6807e18f4f32a4e0e1`; runtime pin `29c3d5b1c85c63ea0fe9aa4e3e80dea0e8ddb59617a51abc49339a3463fbeefd`. Private lab tar SHA-256 `2da3c82371c52446a8f5f82c9f52a06627ecd84745148d208ab9ddd017c42489`. Three independent GPT-6.2 Astra Ultra reviews established:
- 13/13 source CRCs, 12/12 manifest entries, 16 reverse hunks across five paths, three changed native files bound to both old/new pins. New constant diagnostic phase/cause and bounded timing/count fields do not change admission, timeout, custody or recovery rules. Phase is the last observed checkpoint, not a unique physical cause.
- 36 confined regular tar members; 35/35 manifest entries and eight native pins. Three changed native files and source pin byte-identical to reviewed replacements; 29 predecessor bodies unchanged, seven expected changes, no install hooks.
- Four captured test-log digests verified; 57/57 native and 446 broad passes with one existing skip. Nine focused and 40 lifecycle tests are subsets; not extra passes. Three new OS controls are Linux-only. No independent execution or Windows qualification.
- Generic cold acquisition, post-commit/cleanup and outer wrapper failures remain outside detailed diagnostic coverage.

## Next gates
Use a distinct no-model diagnostic fixture. Retain the failed original and record exact phase/exit/elapsed, consistency and durable receipt outcome. No retry on ambiguous effects, weakening protections, or bypass of host policy. Full installed Windows role-free completion/recovery/custody, independently verified exact stable shipping artifact, and final real workflow must pass before promotion. This research checkpoint is documentation only.

[Independent review summary](https://github.com/hayalows/Skills/issues/41#issuecomment-8225251448).
