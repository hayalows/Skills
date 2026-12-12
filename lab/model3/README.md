# Can a learned second opinion safely extend the rules?

Keep this trial offline. The hybrid found 16 previously missed labels on a fresh 48-prompt challenge but added eight wrong ones. It also regressed seven exact answers on an older set. That fails the adoption gate.

## Repeat locally

Run from the repository root. The recorded CPU run used Node 24.24.0, Python 3.12.16, NumPy 2.3.5, SciPy 1.17.0 and scikit-learn 1.8.0. These Python packages are optional research dependencies. CI checks the catalogue and split contract. The model runs separately.

```sh
node --test lab/model3/catalog.test.mjs
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
python3 -B lab/model3/experiment.py
python3 -B lab/model3/experiment.py --evaluate --errors
python3 -B lab/model3/replay.py
```

The first Python command trains and tunes without opening test prompts. The second evaluates the locked candidates. The third is a **post-hoc** ablation. For local inference use the following from lab/model3. No parameters are saved and no suggestion invokes a specialist.

```python
from experiment import fit, np, DEV, FAMILIES
predict = fit(np.arange(len(DEV)))
scores = predict(["Compare rollout options for the proposed release."])
print(dict(zip(FAMILIES, scores["forest"][0])))
```

## Data and method

Only [81 development prompts](../bench/dev.tsv) supply training labels and example neighbours. The existing trainer verifies the source digest. No new personal data, external training material, pretrained embeddings or private profiles enter the pipeline. The retrieval index uses public registry descriptors, method assignments and file names, cue text and a hand-written English, French and Spanish vocabulary. Vocabulary is prior knowledge, so gains cannot be credited to learning alone. Cue text was already tuned on development and held. Earlier transfer errors were public. The [new challenge](../family3/transfer.tsv) came from a different agent aware of the registry and blind to candidate predictions. It is a synthetic stress test with related-model labels. Difficult phrasing, multilingual items and explicit distractors make it unsuitable as a prevalence estimate.

For each candidate family, compare a query to four fixed cards, its nearest and mean positive neighbour and its nearest direct example. Use binary hashed word and character 3–5 gram cosines. Append each score's gap to the best competing score including itself. This gives 28 features. The direct gap is always zero and included for symmetry. Each training example has zero self similarity. Its zero term is still in its family mean. No held-out prompt participates in a fold's feature index. Five interleaved development folds choose thresholds by pooled micro F1, exact sets, then higher threshold. Refit on all 81 prompts. The 1,134 pair rows share prompts and count as 81 independent units at most.

The uniform lexical control averages card and nearest positive similarities. Plain logistic removes cue and custom vocabulary features. Full logistic, 192 extremely randomized trees and a 28 → 64 → 24 → 1 tanh network with 3,441 trainable parameters share the full representation. Committee averages their scores. Fallback uses committee only on empty rule results. The primary hybrid adds only unanimous positive predictions to the rules. It can never remove a rule hit, so improving recall is easier than improving exact decisions. Thresholds in table order were .095, .45, .27, .35, .265 and .40 for the six scored alternatives. Scores need calibration before probabilistic use.

## Measured results

Entries give exact family sets followed by micro F1. See [the earlier 55-parameter trial](../model/README.md) for its older transfer score of 13/36 and .571. Live catalogue and rule changes can affect replays.

| Candidate | Tuned replay, 44 | Old transfer, 36 | Fresh challenge, 48 |
| --- | ---: | ---: | ---: |
| Rules | 44 / 1.000 | 21 / .718 | 11 / .395 |
| Lexical | 23 / .729 | 13 / .529 | 13 / .518 |
| Plain logistic | 14 / .494 | 10 / .455 | 15 / .478 |
| Full logistic | 28 / .827 | 19 / .667 | 15 / .591 |
| Trees | 34 / .900 | 18 / .691 | 17 / .592 |
| Network | 26 / .785 | 16 / .643 | 16 / .571 |
| Committee | 29 / .832 | 17 / .633 | 16 / .560 |
| Fallback | 41 / .968 | 21 / .741 | 13 / .522 |
| Unanimous additions | 37 / .929 | 21 / .738 | 16 / .620 |

On the fresh challenge the primary hybrid won seven prompts and lost two against rules, two-sided exact paired binomial p = .180. It missed one assurance label versus three, but unnecessarily selected specialists on two of six direct requests. Treating quoted phrases as instructions caused both errors. Applying the existing rule preprocessor's quote removal to model input after seeing these errors raised exact to 18/48 and F1 to .633. This exploratory adjustment still lost seven old replay answers and could erase meaningful quoted objectives. No further training or change to the frozen candidate followed. Even a unanimous learned suggestion can be wrong when every voter sees the same features.

One run took 1.669 seconds for tuning and .330 seconds to refit all learners. Batch inference for all learned scores including feature extraction averaged .781 ms per fresh query. Timings exclude interpreter startup, Node catalogue lookup, host reasoning and execution. Hardware and numeric libraries can change these values and fitted boundaries.

Production needs better exact and F1 on independent replication, no additional direct errors or missed assurance, and downstream execution evidence. None of these experiments demonstrates autonomous language understanding. A future trial should separate quoted data and objective at the host, label paraphrases by source group and measure disagreements before increasing network width.
