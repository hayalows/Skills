# Review, measurements and experiment

## Field reading
Crop the artwork only, not the archive page. Write coordinates as fractions or percents of its own bounds, using top-left origin. Note dominant region, bounding box of the first readable type group, baseline families, stable information zone, and nearest trim. Round screenshot readings to the nearest 5–10% and record uncertainty and cropped/occluded evidence. Scale, blur, movement, textured fields and optical weight cannot be inferred solely from bounding boxes. Never call a near match to a grid proof that a designer used it.

## Hard gates
- All truthful must-include copy is present; missing material facts are not made up. No unverified endorsements or unapproved photos, custom fonts, marks or images.
- The audience can read the gist and its real action; source credit, constraints and brand marks are placed appropriately. Do not label a prototype as approved or a conceptual event as happening.
- Export matches surface specs. At actual feed width there is no unintended clip, fallback glyph, squeezed line or small action rendered as fine decoration. QR, if any, is redundant with accessible linked text and tested from actual export.
- On digital text aim for 4.5:1 contrast for critical copy; use local underlying colours, not a background average. Test status represented by colour with a second cue. Supply a meaningful text equivalent outside the image. A WCAG-inspired contrast check is not a claim of whole-artifact WCAG conformance.

## Structured critique
Rate 0 (not demonstrated), 1 (partially demonstrated), or 2 (demonstrated) per: **brief/claim**, **reading order**, **original visual argument**, **typographic execution**, **surface fit/action**. Note one specific visible reason and one uncertainty per consequential score. Score craft and appropriateness separately. Fix hard failures before comparing scores. A score is not a perception survey or marketing lift. Ask someone not in the project to describe the first thing they saw, what it meant, and the action they can recall.

## Controlled comparison
Write the objective and denominator before running it. For awareness, compare correct unaided gist or recall per person sampled. For action, compare completed target actions per eligible impression or exposed viewer; report clicks as a distinct metric. Use equivalent audience and placement where possible, randomize A/B with equal presentation, hold copy/offer and tracking constant if testing layout, and predeclare the time window and stop rule. Show denominators and uncertainty; do not stop at the first favourable point. If there is no audience/testing access, publish the hypothesis and no result. Never infer causality from awards or platform screenshots.

## Fast checks that are heuristics
At approximately two seconds ask “what is this about?” and at five ask “what now / when / where?” Treat timings as studio prompts, not human constants. Display in actual device preview if feasible; use greyscale or zoom-out only to diagnose, not to overrule emotional or cultural meaning. A thumbnail can show grouping, not guarantees. Compare your successful pass with one alternate silhouette; keep a cropped or action-blocked variant as a negative control when useful.

If using the included helper, run `python3 scripts/check_svg.py path.svg ...` on your own SVG sources. It checks structure, intrinsic canvas and references; it cannot assess type bounds, colours behind text, visual subtleties, copy accuracy or behaviour. Check rendering separately.
