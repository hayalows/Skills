# Local routing experiment

Keep the neural model in the lab. On 36 transfer prompts it beat nearest-example matching, tied logistic regression on exact answers and trailed the existing rules. It also missed two cases requiring assurance. A human or host model still needs to interpret the request and decide what review it needs.

## Run from the repository root

Use Node 24.24.0 to repeat the recorded run. No packages, network, model download, credentials or GPU are needed.

```sh
node lab/model/calibrate.mjs
node --test lab/model/*.test.mjs
node lab/model/evaluate.mjs --errors
node lab/model/time.mjs
```

```js
import { train } from './lab/model/router.mjs'
const suggest = train()
console.log(suggest('Debug this script')) // engineering
```

Call `train()` once in a local process. Pass `'linear'` or `'cosine'` for a control. A nonblank string up to 8,192 UTF-16 code units returns zero to two ranked objects with `id` and `score`. An empty list means the model has no suggestion. Scores are uncalibrated. The API cannot grant tools, create jobs, dispatch workers or authorise writes. It keeps the index and learned weights in memory and writes no files.

## Data and model card

The only training input is [dev.tsv](../bench/dev.tsv), pinned by SHA-256 in the trainer. Its 81 short English prompts cover 14 families with 3 to 12 positive examples each. Eight prompts have no family and 12 have two. The [benchmark history](../README.md) describes agent involvement. The labels have no independent human validation. No user history, private profiles, imported skill text or pretrained weights were used. No real-world or multilingual representativeness is assumed.

For each prompt and family, the index finds the closest examples using the mean of binary word and character trigram cosines. The neural network shares one set of 55 parameters across families. Its seven inputs are the top neighbour's two cosines, the runner-up similarity, a first-word match flag, the top similarity relative to the best family, the best family similarity and the best similarity to a no-family example. Six tanh units feed one sigmoid. Logistic regression uses the same inputs with no hidden layer. Cosine uses the nearest similarity alone.

Each training prompt is excluded from its own neighbour search. The 1,134 prompt-family pairs include 85 positives. Both learned models minimise binary cross entropy with 50 shuffled epochs of stochastic gradient descent, seed 731 and step size 0.08 / (1 + epoch / 20), starting at epoch zero. The index scans all development examples per inference. Tokenisation keeps ASCII letters and digits and drops common English words. It loses meaning in negation, unfamiliar phrasing and non-English requests.

We set cutoffs using five interleaved development folds. Each fold trains and indexes only the other four. We searched 0.01 through 1.00 by 0.01, maximising pooled micro F1, then exact sets, then the higher cutoff. The selected cutoffs were 0.22 for cosine, 0.17 for logistic regression and 0.18 for neural. Their development selection F1 scores were 0.442, 0.446 and 0.451. The final models refit on all 81 examples. Only the evaluator reads [held](../bench/held.tsv) and [transfer](../bench/transfer.tsv), checks their frozen digests and rejects duplicate prompts across splits.

## Evaluation

Rule results refer to commit `5e2e0eb`. The evaluator calls the local planner so later rule edits can change those rows. Held is a replay for the rules, which had been revised after seeing earlier errors. Both benchmarks were already public. Neither establishes future accuracy. Exact requires all expected families and no extras. Precision, recall and F1 pool label counts across prompts. Backup tries neural suggestions only when rules return no families.

| Method | Held exact | Held F1 | Transfer exact | Precision | Recall | Transfer F1 | Multi exact |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Rules | 44/44 | 1.000 | 21/36 | .848 | .622 | .718 | 6/13 |
| Cosine | 14/44 | .571 | 7/36 | .667 | .311 | .424 | 3/13 |
| Logistic regression | 17/44 | .661 | 13/36 | .649 | .533 | .585 | 5/13 |
| Neural | 16/44 | .661 | 13/36 | .615 | .533 | .571 | 5/13 |
| Backup | 39/44 | .929 | 21/36 | .784 | .644 | .707 | 6/13 |

On transfer row 25 the network selected coordination and research. The rules added writing. That was the only exact neural win over rules, against nine losses. On row 12 the network returned nothing for identifying participants in interview transcripts. On row 18 it chose engineering and missed assurance for sensitive logs. Backup recovered one missed label at a cost of three extra labels. On held it added unnecessary suggestions to five of six direct requests. Use `--errors` for the expected and selected families by row.

## Deployment decision

Local inference is feasible. In one Linux run neural setup took 48.78 ms. After ten warmup batches the median and p95 batch means were 85.82 and 128.67 microseconds per prompt across 100 passes over dev. This excludes Node startup, host reasoning and downstream work. Rerun on target hardware before budgeting latency.

The synchronous trainer can block a request handler. Keep it out of the default planner and portable bundle. For a future trial, start a separate local process once with the pinned data, compare suggestions offline and preserve the host decision on errors or abstention. A remote endpoint adds prompt transfer, service availability and operating costs without evidence of a routing gain here. No endpoint was created. Removing the optional call restores the existing path.

Before adoption, collect consented, independently labelled examples covering ambiguous requests, multiple languages, direct answers and mandatory review. Split by source and task before tuning. On a fresh locked test, require better exact routing than rules without increasing missed review labels or unnecessary specialist calls on direct requests. Compare downstream work quality and total latency as well. These checks remain open.
