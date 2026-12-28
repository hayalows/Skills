# Agora C1 — host-neutral data relay, HOLD (NOT release-ready)

**Status: HOLD; do not authorize real host launches or production work on this candidate.** Independent review identified a material bounded-journal capacity/known-conflict recovery problem. A definitive conflicting return must remain visible and block current completion even under journal resource pressure. Further qualification is required; the public builder suite passing does not clear that independent stop. This branch intentionally preserves exact inspected source before repair.

Version 1.1.0-lab.c1 source-only commit [f5d28319a2045aecd6cb101ad08cd4d331641027](https://github.com/hayalows/Skills/commit/f5d28319a2045aecd6cb101ad08cd4d331641027) is based precisely on B1 source-only [042ae80936af8de465a3ad1597d07f47c083c0bc](https://github.com/hayalows/Skills/commit/042ae80936af8de465a3ad1597d07f47c083c0bc), originally based on stable ordinary 1.0.10 (b6c9dff0b271379035eca55f490841add512faf8). No rebasing onto current main. This later note plus original public developer test is outside packaged files; no production merge or deployment.

The isolated coordinator is host-neutral and data-only: exactly two independent synthetic integer-reconciliation roots, static total unsettled width 1 or 2, four lifetime grant credits, one fresh reviewer per stage and one reviewer globally. Durable one-time launch intent precedes host creation; no reissue after unknown outcome. No dependency on any particular provider SDK or CLI, real provider call, native identity attestation, arbitrary worker tools, automatic fallback, or remote cancellation guarantee.

Preserved builder evidence (aggregate):
- 59/59 public developer tests on frozen source; 8/8 selected installed CLI parity.
- Stable serial regression 395 pass / 0 fail / 1 known skip; inherited B1 synthetic developer 76/76.
- All are scripted/local synthetic observations and limited process races. No real inference overlap, independent host-provider attestation, native adapter interoperability, true OS confinement, or general persistence/success rate proved. Separate independent HOLD remains binding.

## Offline independent test reproduction
Use Node 20+ and a fresh disposable Linux checkout named `c1-source` in a new parent directory; no production credentials or external effects. For exact fixture relative-path parity, copy the public developer test beside that checkout, preserving its file:
```sh
# From the fresh parent containing c1-source/
mkdir public-tests
cp c1-source/agora/research/c1-lab-20261228/public-tests/relay.test.mjs public-tests/
node --test --test-concurrency=1 public-tests/relay.test.mjs
```
No actual host task should be created by the synthetic suite. This is a reproduction baseline, not the independent adversarial qualification. Keep the held candidate immutable; compare against independently designed cases and record unresolved, unsupported, and negative results. No real provider or production promotion based on this branch.

Pinned original canonical package SHA-256 `bbe85389535c478a675a213a48e26bb851da5708550c41137b31beadc190c7a7`; package manifest SHA-256 `68cfc73517628849fc2aa9d161bbb9af0c9c3ae887ec7999923c4a9f011566c2`. No binary archives, raw external events or independent holdout data are included. Source publication itself is not an independent rerun.
