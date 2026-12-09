# Evidence-first quality gates

This evaluation framework is an original studio adaptation of the two books, not a validated scientific design-quality metric. Score only what can actually be inspected. Numbers organize discussion; they do not replace experienced judgment.

## Non-negotiable release gates

| Gate | Pass evidence | Failure action |
|---|---|---|
| Correct identity | Exact spelling, brief and intended audience documented | Correct or clarify |
| Strategic relevance | Primary idea tied to real client fact; no invented history | Rework concept |
| Originality | References logged, no deliberate copying, closest known similarities reviewed if possible | Redesign or flag outstanding clearance |
| Visual evidence | Plain black/white and reverse renders inspected; actual mark available | Render or mark draft |
| Scalability | Actual target-size proof, minimum size documented | Simplify or create companion |
| Vector integrity | Self-contained geometry, no broken dependencies, no accidental clipping, correct spelling | Repair or mark draft |
| Legibility | Wordmark and intended recognition tested at usage sizes; human tests labeled if unavailable | Adjust typography or silhouette |
| Production | Formats and colors correspond to actual supported use; limitations disclosed | Repair or label unverified |
| Approval | User/client approval required before replacing or publishing live assets | Hold release |

Distinguish `concept`, `draft`, `release-candidate`, and `approved`. A release-candidate is technically and visually evaluated but is not automatically approved. Do not claim legal clearance on the basis of similarity review. If target-use validation requires external testing, flag as outstanding.

## Review scorecard (0–4 per dimension)

0 = absent/broken; 1 = serious issue; 2 = functional but weak; 3 = strong and evidenced; 4 = unusually well resolved with persuasive evidence. Mark unknown as null; no optimistic imputation. Compute weighted sum only for fully scored candidates. Weights are adjustable before evaluation according to brief, with changes recorded.

| Criterion | Weight | Reviewer prompt |
|---|---:|---|
| Brief fit | 20 | Does this mark communicate the appropriate relationship or personality? |
| Distinctiveness | 18 | Is it identifiable among relevant peers, not merely novel? |
| Form and composition | 18 | Is silhouette, internal space, curve and balance resolved? |
| Legibility and scalability | 15 | Does the appropriate variant survive use at the intended size? |
| Typography and lockup | 12 | Does type read correctly, work independently and harmonize? |
| Identity extensibility | 10 | Can it support actual applications without becoming decorative clutter? |
| Production reliability | 7 | Are vector and usage variants suitable for the delivery contexts? |

If a pure icon does not need type, move that weight before scoring (document reason). Target >=80/100 as an internal candidate threshold, with every applicable criterion >=2 and no critical gate failure. Never announce an objective world-class score. If evidence is absent, no release score. For two candidates with similar totals, choose on the most relevant criterion, and explain the tradeoff rather than manufacturing precision.

## Diagnostic comparisons

At thumbnail scale: first impression, silhouette, closure, counters, confusing shapes. At normal use: recognition, balance, type, visual hierarchy, word spacing. At large scale: curve continuity, unintended corners, excessive nodes, artifacts, accidental intersections. Reverse: equal apparent size/weight, not necessarily identical path geometry. Use neutral backgrounds to evaluate form, then application proofs. Conduct a blind first-impression review with a human if available. Use a short exposure followed by unaided recall where relevant; record sample size and actual observations rather than generalized claims.

## Anti-patterns and red flags

- Generic orbital gradients, default industry icons, arbitrary arrows, random swooshes, initials forced into a meaningless shape.
- Three options that differ only by font, color or rotation.
- Hidden letters that compromise silhouette, overstuffed metaphors, forced golden ratio, arbitrary symmetry, mismatched stroke weight.
- Fake design process, raster image embedded in SVG, stock mockup hiding weak form, unlicensed type or copied assets.
- Pretend competitor audit, invented cultural claims, fabricated client approval or design test scores.

## Evaluation record format

Record candidate_id, brief_version, artifact_paths, observed_size_tests, gate_results (`pass`, `fail`, `not_tested`, `not_applicable`), numeric rubric with evidence and reviewer, similarity_review_scope, change_history, unresolved_risks, recommended_action. Explain exceptions. The audit script provides technical observations only and cannot replace a visual review.
