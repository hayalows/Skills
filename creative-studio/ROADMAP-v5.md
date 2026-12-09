# What would make Creative Studio worth a v5

Written after Kiln (4.0.0) shipped, 9 December 2026. These are recommendations, not commitments.

A v5 should change what the studio can produce, not add more rules. The blind A/B review of 4.0 points to where the gaps are: typography scored lowest (3 of 5), and the photography pages read as "dead" because no imagery was made.

## The goal in one line
You write one sentence about a business. You get back a named brand with a drawn logo and its own font, a photo set, motion, a Figma library, Canva templates and a guidelines page. Real designers can pick it up and keep working.

## Recommended additions, in priority order

### 1. Drawn lettering and a brand font (start here)
- Draw the wordmark letter by letter as real Bezier outlines, with paired optical studies, instead of outlining a typeface.
- Grow it into a small display font: A to Z, a to z, figures, punctuation, the local letters the brief needs (for Ghana: ɔ, ɛ, Ɔ, Ɛ) and the currency sign (₵), with kerning, built with fontTools and tested at sizes.
- Why: this is where 4.0 lost the most points, and a brand that owns its letters stops borrowing a voice from free fonts.

### 2. Real imagery with exact brand placement
- Art-direct an image generator shot by shot from a written image direction: the same light, angle, props and casting across a whole set.
- Generate blank surfaces and scenes, then place the exact logo and text afterwards (the v3 `visual_delivery.py place` primitive is the start).
- Check every image for invented text, wrong local details and stock clichés; label all generated images as concepts.
- Why: a brand book with grey boxes cannot be shown to a client.

### 3. The brand in motion
- A logo animation, the signature device in motion and one short social clip, all built from the same rules as the static system.
- Deliver MP4 plus a still fallback, with timing and easing written down (extend `motion_lab.py`).
- Why: leading studios treat motion as part of the identity, not an extra.

### 4. Files designers actually work in
- Push a Figma library: components, colour and text styles, the logo variants and two or three templates (Figma connector).
- Push Canva brand-kit templates for the client's own team (Canva connector).
- Why: the difference between a book you read and a system you use.

### 5. A one-page brand website
- A live guidelines page: download the fonts and logos, copy the colours, see the rules and examples.
- Why: easier to share and keep current than a PDF.

### 6. Learning the user's taste, with permission
- Record which directions the user approves and rejects across projects, in a ledger the user owns.
- Use it to move closer to the user's eye while the Divergence Engine keeps each client different.
- Never learn from a draft the user did not approve.

## The proof a v5 would need
- Six briefs across different industries and at least two markets.
- At least three human designers judging blind, using the Crit Panel rubric, plus the AI reviewer for comparison.
- v5 must beat 4.x by a clear margin on the same briefs, with the same model and the same caps.
- Finish the unfinished 4.0 test first: score the repaired 4.0 against 3.1. If it does not improve on round 1 (84 against 77), relabel 4.0 as 3.5 before planning v5.

## Smaller fixes worth doing in 4.x
- Re-run the blind round 2 test and record it in `benchmarks/kiln-proof/`.
- Expand the measured type coverage table to more families and languages (Ewe, Dagbani, Hausa, Yoruba).
- Add a fact-contradiction check that compares times and prices across pages, not only against the brief.
- Lighten the benchmark folder: keep page images, link the large PDF.
