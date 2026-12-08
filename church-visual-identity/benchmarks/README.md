# Benchmarks

## A. Five private layout studies

Render the two source publications locally. Use the exact [source registry](../research/sources.md) and [case locators](reproduction.json). Renders and overlays keep placeholders for photos and publication title areas in one private directory. The [script](reproduce.py) measures in a registered 745 × 968 px frame using an initial common grid and a fitted revision. Colored edges indicate source regions and white edges indicate the study. It uses PDF image container dimensions, text-span union and manually observed ink where print titles are outlines. Visible content and image containers sometimes differ.

| Case | Average box IoU, initial → fitted | Mean edge error, px | Mean absolute RGB distance, 0–255 |
| --- | ---: | ---: | ---: |
| LIA-01 | .211 → .964 | 223.00 → 1.50 | 90.66 → 39.89 |
| LIA-05 | .116 → .967 | 195.42 → 2.17 | 87.91 → 37.80 |
| LIA-14 | .081 → .930 | 189.33 → 1.75 | 80.02 → 28.17 |
| YTH-01 | .370 → .980 | 125.00 → 1.33 | 54.83 → 41.51 |
| YTH-19 | .249 → .985 | 155.17 → 1.42 | 71.88 → 74.04 |

[Fitted box data and sampled palettes](reproduction-results.json) reproduce at the recorded raster size. Studies use flat geometric substitutes. Typography metrics describe source behavior, with horizontal strokes marking the study's approximate ink density. They do not reproduce actual typefaces or glyphs. Negative space becomes more faithful geometrically as the positions improve. RGB mismatch remains substantial, and increases on YTH-19 because a transparent flame and subject crop were replaced by a full opaque block. IoU mainly tests source registration and quantization after reading the same reference. Fidelity to novel work and creative quality require separate tests.

```sh
python3 church-visual-identity/benchmarks/reproduce.py ./private-pdfs ./private-plates --metrics-out ./metrics.json
```

Expected PDF basenames are dec26-liahona.pdf and mar25-youth.pdf. Keep this output private. Run the procedure only within the scope permitted for the referenced work.

## B. Unseen layout prediction

[Predictions](holdout-predictions.json) were committed locally at 10:18:26 UTC on 8 December 2026 before opening the five visuals. The digest is bf2a14d0516e1903ad5fbb42d7856cfbfa7ec8f558717ae2beb96482fba041fe. [Observed evidence](holdout-observed.json) records a printed cover and four 1280×900 captures. [Scoring](score_holdout.py) returns [17 of 20 features](holdout-results.json), with 14 of 20 for a post-hoc majority-class baseline. Four features on three cases matched, the event page matched two, and the invitation tool matched three.

The devotional gave the title and playback art comparable weight and put both to the left beside schedule information. The invitation tool showed a high-impact strip of templates before controls. Use both the functional task and the likely first viewport to forecast entry behavior. All five were correctly predicted to lack a main-content light graphic. That easy shared classification inflates the combined count. Several cases share the same publisher and web platform, and the same reviewer assigned the observations. There is no statistical claim from this small set.

## C and D. Production and signature transfer

See [twelve original outputs](../examples/studio/README.md) and [three Counterform applications](../../design-dna-engine/examples/README.md). The [V1 comparison](../research/failure-analysis.md) documents the same-copy baseline, the rendered review and revisions. Neither internal tests nor reviewers establish Church approval, measured audience reception or cross-cultural validation.
