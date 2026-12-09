# Identity Studio 2.0.0-alpha.1

An original portable studio workflow inspired by Tobia Donadon's publicly documented /brand method and established design practices. The original downloadable package was not obtained, executed or copied. This is an alpha: tooling is working, visual quality and commercial outcomes are not validated.

## Quick start (Node 18+, no dependencies)
From this directory:
```sh
node --test tests/engine.test.mjs
node scripts/studio.mjs build examples/memento.json out/memento
node scripts/studio.mjs audit examples/memento.json
```
The build writes original SVG concept thumbnails, a comparison sheet, CSS tokens, an anonymous jury packet, and a machine-readable audit/manifest. Open the SVG sheet in a browser. The comparison sheet is exploratory, not a final brand board. For more complex art use an authoring tool and use the workflow to verify results. An agent must supply meaningful geometry and human-facing applications.

Copy the folder to your preferred compatible agent's skill location, or explicitly ask it to read SKILL.md. Master Craft auto-routing and public catalogue integration are not changed in this alpha.

## Inputs
See examples/memento.json. Hex colours are six-digit sRGB. Competitor samples require a source and role. Concepts have a unique ID, mechanism, rationale and a list of rect/circle/polygon/path shapes in a 100-unit viewbox. Shapes are filled; path data must be trusted, locally authored SVG path syntax. Text and IDs are escaped or constrained. A basic SVG writer is not a complete geometry validator. SVGs need visual inspection and raster proofs.

Audit reports WCAG text pairings and approximate Euclidean OKLab distances. No score is a legal, audience, print or originality determination. Review packets exclude brand name, strategy, rationale and source file name; shuffle order before each actual test. The example competitor swatches are explicitly synthetic, so the audit will not treat them as verified market evidence.

## What's next
Add screenshot-derived sample provenance, font outline and licence verification, raster/optical stress tooling, actual independent jury runs, editable application templates, PDF guidelines and a broader visual-inspected case corpus. Current corpus is a seed, not 150 verified studies. No external agent is required for basic local operation.
