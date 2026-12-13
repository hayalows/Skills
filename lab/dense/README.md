# Quantized specialist search on CPU

This optional study uses the exact professional files and sparse search from 3.0.0. It tests file selection below the level of a capability family. It does not execute ranked instructions. The installer, production planner and user prompts never require a model download.

## Reproduce

Use Python 3.12 on Linux with libseccomp.so.2, Node 22+, curl, Git and a complete clone with commit 19680ab4212fd445191fb360986e4b52d3577312. The benchmark makes an ephemeral detached local clone, installs the original pack and removes the clone after reading the 242 approved text files and lexical scores. Use a trusted checkout. From the repository root, issue the following commands with a fresh temporary folder.

```sh
(cd lab/dense && sha256sum -c frozen.sha256)
work=$(mktemp -d)
python3 -m venv "$work/env"
. "$work/env/bin/activate"
python -m pip install numpy==2.3.5 scikit-learn==1.8.0 tokenizers==0.23.3 onnxruntime==1.32.0
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
for model in mini e5small; do
  python lab/dense/benchmark.py "$work" "$model" fetch
  for split in dev held; do
    python lab/dense/offline.py lab/dense/benchmark.py "$work" "$model" "$split" > "$work/$model-$split.json"
  done
done
```

Only the installation and fetch commands require network access. The analysis uses pinned model and tokenizer hashes and local inference without remote code. Automatic review interrupted one initial run on an unexpected telemetry request. The request was blocked. Telemetry is now explicitly disabled, and the recorded runs used a Linux child process with socket creation and connection denied before model libraries were loaded. This restriction requires a compatible kernel. It is not full isolation from hostile code. Results do not include model weights, prompts from real users, local caches or model-derived document vectors.

| Encoder | Model source | Licence declared by publisher | ONNX file |
| --- | --- | --- | ---: |
| MiniLM | [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9) | Apache-2.0 | 22,972,370 bytes |
| E5 | [intfloat/multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small/tree/614241f622f53c4eeff9890bdc4f31cfecc418b3) | MIT | 118,346,824 bytes |

The [multilingual E5 report](https://arxiv.org/abs/2402.05672) supplies model background. The CPU export targets AVX512 VNNI. Benchmark it on your machine. Latency and numerical reproducibility on other processors are open questions.

## Design

The encoder embeds a file title with its headings and up to four evenly spaced 100-word excerpts separately. Files without headings use a short lead. Both encoders average non-padded tokens capped at 192, then normalize to unit length. E5 uses the query and passage prefixes. Each query takes the best cosine score across a file's views. A long file may receive more opportunities and sampling can omit the relevant section. Each inference is independent of batch neighbours. No model tuning updates the pretrained weights.

The sparse control is the 3.0.0 expanded retrieval score, zero for missing files. Equal standardized fusion adds the within-query z-scores across 242 files. Reciprocal fusion adds 1/(10 + zero-based rank) per channel with catalogue-order tie breaks, including zero scores. The learned variant fits a balanced logistic regression on z-scores and reciprocal ranks for sparse, heading and best-view scores. It uses no query or path identity. The 71 development prompts generate 17,182 labelled pairs but only 71 query groups. Unlisted relevant files may be mistaken for negatives. A separately authored evaluation set is used only to score frozen alternatives. See [protocol](protocol.md) and [code hashes](frozen.sha256).

## Held results

On the [77 fresh cases](../frontier/held.json), all methods used the same files. The primary candidate improved first hits from 20 to 30 and top-six hits from 45 to 55. Ten new hits, zero losses, two-sided exact binomial p = 2/1024 = .00195 conditional on independent pairs. Model-authored examples can share structure. The p-value is a descriptive check against equal win odds, with no claim of population representativeness. The secondary MiniLM standardized candidate got 56 hits within six. The highest observed coverage was the exploratory MiniLM reciprocal variant. A separate replication would be needed before choosing it on that basis. Even the primary method missed 11 of 19 multilingual cases.

| Candidate | First | Top six | MRR at six | Gains / losses vs sparse | Multilingual top six |
| --- | ---: | ---: | ---: | ---: | ---: |
| Master Craft 3.0.0 sparse | 20 | 45 | .3872 | 0 / 0 | 4 |
| MiniLM headings | 14 | 36 | .2716 | 14 / 23 | 4 |
| MiniLM best view | 25 | 49 | .4476 | 15 / 11 | 5 |
| MiniLM reciprocal | 30 | 60 | .5355 | 16 / 1 | 8 |
| MiniLM standardized | 27 | 56 | .4987 | 12 / 1 | 6 |
| MiniLM logistic | 30 | 58 | .5264 | 14 / 1 | 7 |
| E5 headings | 11 | 28 | .2084 | 9 / 26 | 6 |
| E5 best view | 20 | 38 | .3455 | 11 / 18 | 5 |
| E5 reciprocal | 28 | 52 | .4747 | 9 / 2 | 8 |
| E5 standardized | 30 | 55 | .5106 | 10 / 0 | 8 |
| E5 logistic | 31 | 55 | .5102 | 12 / 2 | 7 |

Raw ranks and group results for [MiniLM development](mini-dev.json), [MiniLM held](mini-held.json), [E5 development](e5small-dev.json) and [E5 held](e5small-held.json) use zero for an absence from the first six. Equal first-hit counts can mask different errors. Neither learned classifier dominates the simpler alternatives. Relevance labels do not measure completed task quality.

Held run on AMD EPYC 9V74 Linux, December 13 2026, Node 24.24, Python 3.12, two ONNX threads. MiniLM / E5 model loads took 126 / 2,031 ms. Index builds took 15.9 / 33.4 seconds for 1,150 vectors occupying 1,766,400 bytes. Median query encoding plus matrix multiplication took 2.62 / 5.53 ms, p95 4.43 / 6.99 ms, before fusion, sparse scoring, startup and file verification. Python peak resident memory was 212 / 644 MiB, excluding Node subprocesses. Sparse scoring medians were 0.28 / 0.46 ms. The two benchmarks shared a host. Small latency differences are not meaningful. High cold cost argues against enabling these models on every invocation.

## Local queries

Use an installed professional pack from a trusted source. Pass its original fingerprint. The optional batch interface verifies files before reading them and builds one in-memory index per batch. It returns ranked suggestions with content hashes, never work orders or permission. Always review the proposed path and method against the actual objective. Even unrelated requests will receive rankings. Confidence is uncalibrated. No files are cached.

```sh
printf '%s\n' '["Check missing glyphs in a font", "Verify the handover after a restart"]' |
  python lab/dense/offline.py lab/dense/find.py "$work" /path/to/master-craft FINGERPRINT
```

This uses the primary E5 standardized candidate. Add `--model mini` to try the smaller exploratory reciprocal variant. The trusted checkout supplies the code. Use the selected path with the professional CLI's checked read and focus options. Revalidate the installed pack before using suggestions.

## Verify a batch from a fresh installation

After model setup above, run the following from the root. The checker runs inference through the offline wrapper. It makes and removes a temporary professional installation. No hosted inference or subprocess from the target pack is used.

```sh
python lab/dense/check.py "$work" mini
python lab/dense/check.py "$work" e5small
```

The JSON input accepts 1 to 256 nonblank questions, each at most 4,096 characters. The reply includes the installed revision, model ID and six suggestions per question in input order. Each suggestion lists a pack-relative path, its SHA-256, the sparse score, the best passage cosine and the fused ranking score. The two fusion scales are different. Do not compare scores across models or treat them as probabilities. Long inputs can be truncated by the tokenizer. Supply the smallest relevant question.

On December 13, 2026, a batch on the professional build at 564a851 ranked the Goldweight character checker first for the font question and the Persistent Craft continuity guide first for the restart question with each model. The [verification script](check.py) repeats these two probes and compares all 77 held questions with the stored ranks. It checks 474 returned file hashes per model and rejects an empty batch, a wrong trusted digest and a modified character checker. Any later rank drift is printed for review because a different catalogue or CPU can change the result.

The fresh replay matched all 77 recorded rank values for each model, including zeroes. MiniLM returned 30 first hits and 60 within six. E5 returned 30 first hits and 55 within six. Both passed the hash and rejection checks. This replay verifies the interface using already scored questions. It provides no new independent accuracy estimate.
