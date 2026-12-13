# Master Craft 3.1.0 · Intelligence Frontier

**Release decision.** Ship verified data flow and recovery. Offer a budget-aware scheduler. Keep learned routing and optional pretrained search separate. The default professional installation has no model runtime, new account or training requirement. Start with [installation](../../README.md) and [host migration](../../master-craft/README.md).

## What the default changes

A writer given trial results must receive the verified calculation before drafting. In the [installed workflow](outcome.test.mjs), one branch has 1/2 uptake and another has 9/98. Averaging percentages gives about 29.6%. Pooling counts gives 10%, below the stipulated 15% threshold. The earlier graph omitted the experiment receipt, so the writer stopped. The new graph produced “Hold at 10%” and completed an independent arithmetic check in the verifier. The host supplied the calculations and checks. This is a test of evidence transfer.

Selected experiments, investigations, traces, audits, rollouts, proofs, checkpoints and preflights now feed reports and written recommendations. The host can specify additional dependencies with links. Links may only join selected jobs. Cycles fail before dispatch. Request a distinct reviewer explicitly when selecting methods. The host still has to supply actual workers, authenticate them and check observations. See [runtime boundaries](../guard4/README.md) and [execution contracts](../runtime3/README.md).

[Budget reservation](../horizon/README.md) kept the final check affordable on 4,096 deliberately constrained simulated graphs. The old greedy policy finished 2,500. Reservation alone explained every additional completion. Looking ahead reduced estimated elapsed units by 3.58% against reservation alone. With noisy durations there were 227 slowdowns. Select horizon for a total budget with sensible estimates. Preserve the remaining allowance when constructing a new plan. Changing evidence or pending actions need reconciliation.

## Optional local intelligence

A separate model predicts work products such as checking glyphs or evaluating a trial. Its 25 outputs plus abstention are distinct from the earlier 14-family classifier. A trusted host can ask for a second opinion from this checkout.

```sh
printf '%s' 'Check glyph coverage for multilingual prices' | node lab/frontier/advise.mjs /path/to/master-craft FINGERPRINT
```

Use a trusted installer fingerprint. Read the files and compare suggested methods with the objective. Pass accepted IDs to the installed CLI with --goals. The command gives no grants and starts no workers. A bare score is not a calibrated confidence estimate. For a different retrieval task, [local file search](../dense/README.md) combines a quantized encoder with 3.0 lexical results. On [77 fresh queries](held.json), E5 fusion found an accepted file within six in 55 cases against 45 for sparse search. MiniLM reciprocal fusion reached 60 as a secondary comparison. Neither result alone establishes better work.

## Learning experiment

Three separate roles wrote [225 synthetic training examples](teach.json), the [80-case exam](exam.json) and the [file benchmark](held.json). The exam author also supplied a separate [60-case replication](replica.json) stressing direct replies. They used the same model family, knew the method inventory and did not inspect competing predictions. No personal samples, real usage logs, evaluation prompts or imported skill text were used as training labels. The 175 single-label prompts cover seven tasks per method. Another 25 require two methods and 25 require none. These are synthetic annotations, not verified user preferences.

Given feature matrix X and multi-label indicators Y, solve (XXᵀ + 0.3I)A = Y. Score a query with its similarities to the training rows multiplied by A. JavaScript uses unit inverse-frequency word and trigram features and a shared Cholesky solve. The Python trial centers frozen CPU embeddings and projects the solution to a 384 × 26 matrix. This fits 9,984 coefficients without fine-tuning the transformer. The encoders and hashes appear in the dense study. The design tests a cheaper alternative to [contrastive sentence transformer adaptation](https://arxiv.org/abs/2209.11055). The research scripts refit locally. No learned weights are distributed.

| Method | First / 66 | Any of three / 66 | Both required / 16 | Unneeded / 14 | Replica any / 30 | Replica unneeded / 30 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 3.0 explicit method rules | 7 | 7 | 0 | 4 | 1 | 4 |
| File results projected to linked methods | 31 | 37 | 3 | 11 | | |
| Sparse ridge | 58 | 60 | 12 | 3 | 26 | 12 |
| Sparse ridge plus file and rule hints | 52 | 61 | 12 | 4 | | |
| MiniLM ridge | 49 | 57 | 13 | 4 | 24 | 15 |
| Multilingual E5 ridge | 54 | 63 | 13 | 0 | 28 | 9 |
| E5 centroid | 56 | 64 | 16 | 4 | 29 | 11 |

The rule control is the narrow recommend function, excluding family fallback and host reasoning. The first test was unusually kind to learned models. The direct-heavy replication exposed over-selection. The conservative advisor suppressed more suggestions, yet still fired on 9/30 direct cases. The [nine completed-work exercises](../applied/README.md) produced six correct results with sparse ridge and five with rules. One previously correct outcome was lost. Keep automatic activation off.

On this Linux CPU, the sparse fit took 272 ms. E5 model load plus fitting took 2.55 s and evaluation averaged 11.47 ms per prompt with peak memory around 544 MiB. MiniLM took 0.87 s to load and fit with around 101 MiB peak. These warm inference numbers exclude host reasoning, startup and verification. Separate runs vary.

## Reproduction and rollback

Use Node 22+, full Git history and the [dense setup](../dense/README.md) for the optional Python steps. The work variable points to the model download directory there. Use compatible Linux socket restrictions for offline inference.

```sh
npm test
npm run build
node lab/frontier/evaluate.mjs
node lab/frontier/replicate.mjs
sh lab/applied/compare.sh
node lab/horizon/compare.mjs --replicate
export PYTHONPATH=lab/dense OPENBLAS_NUM_THREADS=1
for model in mini e5small; do
  python3 lab/dense/offline.py lab/frontier/semantic.py "$work" "$model"
  python3 lab/dense/offline.py lab/frontier/semantic.py "$work" "$model" --replica
done
```

See the [protocol](protocol.md), [single-label intermediate run](single-label.txt), [full sparse results](sparse.txt), [MiniLM](mini.txt), [E5](e5small.txt) and [replication](repeat.txt). Zero rank denotes a miss and null denotes a direct case. The initial run preceded completion of training data and provides no evidence for general abstention. Treat these sets as exposed for future work. A larger model or repeated labels cannot substitute for independent outcomes. No continuous learning is enabled.

Rollback by switching to a separately verified v3.0.0 installation at 19680ab4212fd445191fb360986e4b52d3577312. Reconcile external effects and start a new ledger. Keep the old tag, revert the merge on a reviewed branch if needed and restore the prior public deployment. Verify the domain and file checksums independently.
