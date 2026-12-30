# Identity Studio 2.0.0-alpha.1

Use Identity Studio when you need to compare several directions for a brand before choosing one. The local tool draws the concepts you supply and prepares anonymous plates for review. It does not choose a winner.

Start at the [skill guide](SKILL.md) or [open Identity Studio in the public directory](https://skills.hayalows.com/#/specialist/identity-studio). This is an alpha. The workflow draws on Tobia Donadon's publicly documented /brand method; the original downloadable package was not used. Visual quality and commercial results have not been validated.

## Quick start (Node 18+, no dependencies)
From this directory:
```sh
node --test tests/engine.test.mjs
node scripts/studio.mjs build examples/memento.json out/memento
node scripts/studio.mjs audit examples/memento.json
```
The build writes original SVG concept thumbnails, a comparison sheet, CSS tokens, an anonymous jury packet, and a machine-readable audit/manifest. Open `out/memento/concept-sheet.svg` in a browser. For a blind review, share only the `jury/` folder. The parent folder contains the answer key. The comparison sheet is exploratory, not a final brand board. For more complex art use an authoring tool and use the workflow to verify results. An agent must supply meaningful geometry and human-facing applications.

For the runnable toolkit, use this repository folder with an agent that can read files and run Node. Reading the public guide alone does not run the commands above.

## Inputs
See the [sample brief](examples/memento.json). Hex colours are six-digit sRGB. Competitor samples require a source and role. Concepts have a unique ID, mechanism, rationale and a list of rect/circle/polygon/path shapes in a 100-unit viewbox. Shapes are filled; path data must be trusted, locally authored SVG path syntax. Text and IDs are escaped or constrained. A basic SVG writer is not a complete geometry validator. SVGs need visual inspection and raster proofs.

Audit reports WCAG text pairings and approximate Euclidean OKLab distances. No score is a legal, audience, print or originality determination. Review packets exclude brand name, strategy, rationale and source file name; shuffle order before each actual test. The example competitor swatches are explicitly synthetic, so the audit will not treat them as verified market evidence.

## What's next
Add screenshot-derived sample provenance, font outline and licence verification, raster/optical stress tooling, actual independent jury runs, editable application templates, PDF guidelines and a broader visual-inspected case corpus. The [current reference library](research-library/index.md) separates written case descriptions from leads that still need visual inspection. No external agent is required for basic local operation.
