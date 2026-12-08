---
name: proof-studio
description: "Proof Studio, made by Claude: design, render, measure and critique high-end social media graphics, posters, flyers and campaign series, and lay the groundwork for brand identity and logos. Every choice is tied to graded evidence (eye-tracking, perception and advertising research, platform guidance, measured classics such as Think Small, The Economist and Muller-Brockmann). Includes a 12-layout render engine, a composition analyser with saliency, scan path, balance, white space and face-gaze checks, a guide overlay and a design linter. Use when making or reviewing posts, carousels, stories, posters, flyers or ads, or when a design choice must be explained."
metadata:
  author: Claude (Anthropic)
  made_for: Papa Kojo Mensah (Iconka)
  version: "1.0.0"
routing:
  roles: [lead, specialist]
  default_role: lead
  category: graphic-design
  complements: [human-copywriting, lunour-brand-strategy, visual-intelligence, graphic-design-taste, church-visual-identity]
---

# Proof Studio

**Design you can prove.** A proof is the print a designer checks before the run, and it is the evidence behind a claim. This skill gives you both: a finished file, and the reasons it works.

Made by Claude (Anthropic) for Papa Kojo Mensah (Iconka), 8 December 2026. Version 1.0.0.

## How it differs from Graphic Design Taste

[Graphic Design Taste](../graphic-design-taste/SKILL.md) is an art-direction guide. Proof Studio is a working studio: it renders the file from a brief, measures it like an eye-tracker would, lints it against graded evidence, and writes the rationale from the numbers. Use them together: Taste to think, Proof to make and check.

## What this skill is for

- Social graphics: feed posts, carousels, stories, thumbnails, LinkedIn and Pinterest images.
- Posters and flyers: events, offers, notices, campaigns, print at A5 to A2.
- Series: one system rendered across formats and many posts.
- Critique: measure and fix an existing design, yours or someone else's.
- Identity groundwork: palettes, type pairings, logo criteria and testing (see [brand-identity-and-logos.md](references/brand-identity-and-logos.md)).

It is not for product UI (use `product-design-os`) or long-form copy (use `human-copywriting`).

## Workflow

1. **Brief in one line.** "When [who] sees this for two seconds, they should [understand], feel [feeling] and [act], because [proof]." See [persuasion-and-action.md](references/persuasion-and-action.md). Ask only for facts you cannot invent: dates, prices, names, contact, rights to photos.
2. **Find the idea.** One idea per piece. Look for the specific fact, the contrast with the category, or the symbol (Bass). Study [classic-ads.md](references/classic-ads.md) and [masters.md](references/masters.md) for how the best did it.
3. **Pick the archetype.** Use the chooser in [layout-and-hierarchy.md](references/layout-and-hierarchy.md). Name why it suits this message.
4. **Set the system.** One or two type families ([typography.md](references/typography.md)), one ground, one ink, one accent ([colour.md](references/colour.md)), the right format ([formats-and-platforms.md](references/formats-and-platforms.md)).
5. **Render.** Write a brief JSON and run `python3 scripts/compose.py brief.json --out out/`. Add `"formats": [...]` and `--all-formats` for a set. For layouts the engine does not cover, hand-build HTML with the same fonts and grid, or design in Figma or Canva, and still measure.
6. **Measure.** `scripts/lint.py` for rules, `scripts/analyse.py --annotate` for attention, balance and white space, `scripts/overlay.py` for grid and guides. See [measurement.md](references/measurement.md).
7. **Critique and fix.** Run the eye tests and rubric in [critique.md](references/critique.md). Fix every FAIL; answer every WARN. Iterate at least once.
8. **Explain.** Deliver the file with a short rationale from [rationale.md](references/rationale.md), citing the evidence grade honestly ([evidence-ledger.md](references/evidence-ledger.md)).

## Non-negotiables

- One entry point, three levels, one action.
- Text readable on a phone: essential text at 34 px or more on a 1080 px canvas; WCAG contrast.
- Space between groups at least twice the space within them.
- Faces look toward the message unless the person is the message.
- Never present the rule of thirds or the golden ratio as the reason a design works. The evidence does not support them as laws ([composition.md](references/composition.md)).
- Do not invent statistics, testimonials, endorsements or approvals. Use real, licensed or client-supplied images and credit them.
- A design is a hypothesis: for paid or repeated posts, suggest one A/B variable.

## Files

| Path | What it is |
| --- | --- |
| `scripts/compose.py` | Brief JSON to PNG, HTML and layout JSON. 12 archetypes, 13 formats, 10 palettes, 10 type pairings. `--list` shows all. |
| `scripts/analyse.py` | Saliency map, predicted scan path, balance, open ground, complexity, palette, faces and gaze, per-element attention and contrast. |
| `scripts/lint.py` | Evidence-linked rule checks; `--strict` for tests. |
| `scripts/overlay.py` | Thirds, phi, diagonals, centre, grid, baseline and safe-zone overlays. |
| `assets/fonts/` | Twelve open-licence families ([OFL.txt](assets/fonts/OFL.txt)). |
| `assets/models/` | YuNet face detector (OpenCV Zoo, MIT licence). |
| `examples/briefs/` | Fourteen ready briefs covering every archetype, including a gaze example and its counter-example. |
| `examples/images/` | Unsplash-licensed demo photos with [CREDITS.md](examples/images/CREDITS.md). |
| `examples/showcase/` | Rendered examples and annotated analyses. |
| `tests/run.sh` | Renders every brief and lints it. |

## References

- [evidence-ledger.md](references/evidence-ledger.md): every claim with its grade and source.
- [perception-and-attention.md](references/perception-and-attention.md): first impressions, saliency, faces, complexity.
- [composition.md](references/composition.md): thirds, golden ratio, centre, inward bias, symmetry, grouping, diagonals, white space.
- [layout-and-hierarchy.md](references/layout-and-hierarchy.md): entry point, levels, grids, the twelve archetypes.
- [typography.md](references/typography.md) and [colour.md](references/colour.md).
- [classic-ads.md](references/classic-ads.md): Ogilvy, Rolls-Royce, VW, Avis, The Economist, Absolut and the thinking behind them.
- [masters.md](references/masters.md): working methods of Muller-Brockmann, Tschichold, Aicher, Crouwel, Vignelli, Rand, Bass, Glaser, Scher, Bierut, CGH, Hara, Tanaka, Sagmeister and Walsh.
- [measured-works.md](references/measured-works.md): our measurements of classic and award-winning posters.
- [formats-and-platforms.md](references/formats-and-platforms.md): sizes, safe zones, speed of feed, carousels.
- [persuasion-and-action.md](references/persuasion-and-action.md): brief, headline, proof, action, ethics, testing.
- [brand-identity-and-logos.md](references/brand-identity-and-logos.md): logo research, distinctive assets, studio process.
- [critique.md](references/critique.md), [rationale.md](references/rationale.md), [measurement.md](references/measurement.md), [sources.md](references/sources.md).

## Setup

```bash
pip install playwright numpy opencv-python-headless pillow   # add --break-system-packages on managed systems
python3 -m playwright install chromium                      # or let compose.py fall back to Google Chrome
python3 scripts/compose.py --list
```
