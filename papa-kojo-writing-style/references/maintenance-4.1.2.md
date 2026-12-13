# V4.1.2 maintenance evidence

Baseline: d4f428566b68613ae40eb4735341d8e9ccfee6ae (V4.1.1). The composition workflow remains unchanged. This is a narrow deterministic checker update, not a voice model.

## Reproduction and changes

Before implementation, freeze the 142 synthetic public-CLI scenarios in tests/frontier_cli_e2e.py: five cue families, twelve literal forms, both inside and outside boundaries, twelve malformed/ordinary boundaries and ten numeric corrections. Run using `python tests/frontier_cli_e2e.py BASELINE_SKILL CANDIDATE_SKILL`. No dependencies beyond Python.

Local in-process diagnostic on the exact released checker: 117/142 baseline, 142/142 candidate; 25 corrections, zero lost passes. All 40 prior maintenance cases pass on the candidate in-process. The public CLI suite and repository checks must also pass before promotion. These cases target the observed mechanisms and are not held-out author preference evidence.

Changes: scan matching Markdown fence types and lengths; pair literal delimiters using a reverse token pass; recognise escaped delimiters and intraword apostrophes; recognise bare numeric corrections only for an explicit numeric subject. Ambiguous quotes and complex Markdown remain advisory limits. No rewriting, external calls, new dependencies or diary data.

## Local parser-only stress measurement

On synthetic unclosed curly quotation sequences, three repeats per size, median wall-clock milliseconds in the same Python process:

| Openers | Characters | V4.1.1 | V4.1.2 |
| ---: | ---: | ---: | ---: |
| 500 | 3,019 | 18.835 | 0.385 |
| 1,000 | 6,019 | 70.248 | 0.694 |
| 2,000 | 12,019 | 282.382 | 1.938 |

The masker returned the original unclosed text in both versions. This is a targeted malformed-input parser microbenchmark, not end-to-end writing speed or a general performance guarantee. Retain V4.1.1 as a pinned fallback. User authorization is for this skill only.

