# Analytic tradecraft

Use a lightweight adaptation of Analysis of Competing Hypotheses (ACH), not a mechanical probability calculator.

## 1. Expand before narrowing
Separate hypothesis generation from evaluation. Include the user's preferred explanation, a credible alternative, and a mundane explanation. For each, state what would be observed if true and what would be surprising. Add hypotheses only when they materially change the decision.

Example: an AI model release rumor. H1: imminent public launch. H2: experimental API preparation with no imminent launch. H3: an unrelated capability or reused teaser. Predictions differ for public model identifiers, release notes, actual supported features and authenticated availability. A beta schema fits H1 and H2; it does not settle timing.

## 2. Evaluate evidence across hypotheses
Use a matrix with evidence rows and hypotheses as columns. Mark each consistent, inconsistent, neutral, or unknown. Assess source authenticity, relevance, independence and diagnosticity separately. An item that fits every hypothesis equally has little discriminating power. A strong contradiction matters more than many weak confirmations. Do not multiply copied reports, dependent SDKs or generated summaries into independent evidence.

| Evidence | H1 | H2 | H3 | Diagnostic value |
| --- | --- | --- | --- | --- |
| Official beta schema adds image task | Consistent | Consistent | Unknown | Low for launch date |
| Official release and documented availability | Consistent | Inconsistent | Inconsistent | High |
| Unauthenticated API returns 403 | Unknown | Unknown | Unknown | None for model existence |

This table is illustrative. Replace with actual observations. Do not assign numeric likelihoods from these labels without a justified model.

## 3. Build causal connections
For each proposed connection record the two observed facts, mechanism linking them, direction, timing, alternative explanation and evidence needed to verify it. Shared timing alone is not causation. A partner logo is not proof of an exclusive contract. Hiring may signal demand, replacement or restructuring. A feature mention is not proof of availability in every market.

Use a timeline for sequences and a source-family graph for provenance. Distinguish shared upstream records, common vendor schemas and independent observations. Rank findings by decision impact.

## 4. Challenge yourself
Search deliberately for evidence that your favored hypothesis is wrong. Check whether the key source is outdated, contradicted, localised, duplicated, or only supports a narrower claim. Reassess the conclusion without the strongest uncertain source. If it collapses, say so. A missing record is meaningful only if the source is expected to include it, coverage is adequate, and the check was capable of finding it.

## 5. Express uncertainty
Use observed, corroborated, reported, inferred, speculative and unknown as separate statuses. For consequential inferences give an optional subjective confidence range, not a pseudo-precise percentage: high (roughly 80–95), moderate (55–79), low (below 55). These are judgment bands, not calibrated probabilities. Strong sources can support a narrow fact while offering little support for a broad inference. State what would raise or lower confidence. For forecasts, specify an outcome and time window; use historical base rates if available. Do not imply calibration without a tracked record. Keep a separate confidence judgment for timing and existence.
