# Kiln 4.2.1 audit

Baseline pinned to `5ce5497aa522fe73a7fafd8488d688c9d55c9a62` on the repository's main branch. The audit used an independent read-only checkout. It examined the main-branch history and the supplied PR #12. It did not inspect other experimental branches.

## Finding

Kiln already has credible production tools and a thoughtful studio method. The missing link is one durable workflow that makes those components cooperate on real projects. Its entry point routes work, its vault protects individual files, and its renderer can prove a planar overlay. No existing entry point turns a short brief into an identity package and a recoverable queue of reviewed applications. Kiln 4.2.1 added 15 lines of prose and removed one line in `creative-studio/SKILL.md`. Its named continuity regressions are scenarios for future testing. The release added no executable count, identity or continuity gate.

| User-observed failure | Source-level cause | Capability to retain or add |
| --- | --- | --- |
| Marks or spellings drift | A reference image conditions generation. It does not place the original mark. The planner only makes original placement mandatory for a protected existing brand, while 4.2.1 prose requires protection after selecting a new mark. | Retain the vault and apply canonical artwork from the selected project revision. Carry exact name and approved copy into deterministic typography. |
| Colours and ideas carry between jobs | The divergence ledger can penalize repeated option IDs. Names, artwork, and the selected direction live outside it. A unique combination of dimensions does not establish a unique visual concept. | Put each brief, concept rationale, assets and approvals in its own workspace. Compare creative mechanisms and actual rendered work for overlap. |
| A collage substitutes for multiple applications | The prompt and reviewer have a single-scene rule. Neither the runtime nor its asset vault has an application queue with a unique accepted file per requested output. The PDF utility proves explicit visual IDs appear somewhere in a book. | Require a distinct output per application, detect duplicates and bind each acceptance to its rendered content. Visual review still decides if a page is a collage. |
| One image is treated as a full identity | `production-plan.mjs` returns a planned stage list. `studio.mjs build` runs the older prototype path. Neither dispatches applications or reports an outstanding queue. | Persist requested, rejected, awaiting review and accepted applications. Recompute delivery status against the actual manifest. |
| Consistency claims outrun verification | Input/output hashes protect bytes and prove the reviewed file is current. Existing review records accept host-written observations and cannot verify who visually inspected the output. | Report deterministic source provenance, rendering checks and actual design review as distinct kinds of evidence. |
| Generic work survives technical proof | The seeded options, archetypes, contrast, text/colour lints and required-layer checks can eliminate common faults. They do not invent a strong category-specific idea or measure taste. | Keep sourced strategy, commission distinctly authored layouts and use an independent artifact review where possible. |
| A technical experiment is called commercial delivery | The prototype already labels many pending items correctly when called directly, but host-led work does not share a project finish gate. Tests cover small routes and fixtures. | Explicitly gate delivery, document reproduction and record unresolved print, equipment, naming and creative evidence. |

## Architecture in the pinned implementation

- `creative-studio/scripts/core.mjs` and `production-plan.mjs` route structured requests and declare production mode. The latter returns `execution: planned-not-executed`. The host tells it whether image generation exists. There is no provider dispatch or capability handshake. `shot-brief.mjs` creates an image brief and separates exact overlay and copy. It makes no provider call.
- `creative-studio/scripts/studio.mjs` exposes `plan`, `prepare` and `build`. The latter executes the real Identity Studio CLI and the older, fixture-led craft renderer. Goldweight and Proof Studio get structured inputs. `native-smoke.mjs` exercises the real Goldweight and Proof Studio path on a controlled Relay fixture.
- `creative-studio/scripts/visual_delivery.py` copies standalone SVG and raster sources byte-for-byte into a vault, hashes them, verifies them on access, supports exact flat alpha placement, renders an authored PDF, checks text and image presence and accepts a hash-bound page review. It supports a limited set of built-in PDF fonts or authorized local font files.
- `creative-studio/scripts/surface_mockup.py` already supports exact master reference export, flat and planar placement, aspect ratio, convex quad checks, clear space, optional forbidden mask, premultiplied-alpha projection, bounded luminance transfer for kraft or paint, independent artwork and mask files and a hash-bound seven-part review. The host supplies the clean plate and geometry. The renderer rejects complex surfaces. It offers no cylindrical mapping, fabric displacement, reflectance model or placement inference.
- `creative-studio/scripts/diverge.mjs` has a deterministic eleven-axis genome, sector penalties, language-aware font suggestions and optional JSONL ledger. The registry measures variety in prompts. Comparing identity assets or visual concepts across projects needs a separate review.
- `creative-studio/scripts/render_audit.py`, `taste-lint.mjs`, `pdf_proof.py` and `book.py` supply useful checks for declared visible layers, HTML warning patterns, expected PDF text and actual PDF page rendering. They remain opt-in tools. None independently validates spelling inside a generated image, commercial output consistency or judgment.
- `creative-studio/scripts/outline.py` uses HarfBuzz for text shaping and SVG paths. `fonts.py` verifies scripts, currencies and font licenses. `scene.mjs` compiles explicit authored geometry, and `type_lab.py` and `motion_lab.py` handle an authored display subset and named-layer animation. These tools are strongest when an author owns the composition.

## Development decisions

[PR #12](https://github.com/hayalows/Skills/pull/12) was merged into main at 07:15 UTC on December 9, 2026. GitHub reported four commits and 29 changed files, ending at the initial optical mark refinement and second-brief tests. The original PR scope explicitly left independent creative review pending.

| Main-branch evidence | Change |
| --- | --- |
| `e9e1e07` → `09acd41`, supplied PR #12 changed-file inventory | Established modular routes, native Identity Studio builds, structural schema, sample-leakage regression and one controlled native Goldweight and Proof fixture. |
| `8c083e4` → `58f49eb` | Added Design DNA, differential visibility, authored layout/lettering, production tests for PDF and motion. |
| `e53796a`, `a731a00`, `b510e89` | Added the visual-first contract, exact asset vault, authored publication routes, structured shot brief, and Logo Design Intelligence create/refine/audit routing. |
| `696501b` | Kiln 4.0 introduced the studio method, creative divergence, critique, type/colour/language checks and the Gyaade proof. |
| `1939dc7` and `928684f` | Added and integrated planar compositing, separate mask and inspection. |
| `0359f57` | Routed Form & Signal and Human Poster Craft for full-brand and static composition. |
| `5ce5497` | Added image-first prose gates for standalone pages, exact identity and correction of individual outputs. |

Prior visual proof is in `creative-studio/benchmarks/kiln-proof/`. The repository records 84/100 for Kiln 4.0 vs 77/100 for Creative Studio 3.1 on one fictional Gyaade brief, with one blind AI reviewer, a 12-page cap and no photography or image generation. The repaired round two was unscored. The 26-page proof book is a separate artifact. The reported 900 unique genome combinations across 300 runs measure configuration diversity. This history cannot substitute for a matched evaluation of 4.2.1 against the current candidate.

## Baseline execution

From a checkout at the pinned SHA, run:

```sh
node creative-studio/scripts/studio.mjs plan creative-studio/examples/full-brand.json
node creative-studio/scripts/studio.mjs build creative-studio/examples/relay.json "$AUDIT_TEMP/relay"
node creative-studio/tests/e2e.mjs
node creative-studio/tests/v11-e2e.mjs
node creative-studio/tests/v12-e2e.mjs
node --test creative-studio/tests/*.test.mjs
```

Pass a new output directory to `build`. The Relay fixture build completed and reported 17 hashed artifacts, `prototype-built`, and `unverified` with 70% rubric evidence coverage. It emitted editable brand-system SVGs and HTML. Its manifest records remaining work for actual PDF inspection, visual raster inspection, audience review, physical proof, and naming/font clearance. Across the four test commands, 38 + 27 + 4 + 62 checks passed. The first mockup test attempt stopped at a missing CairoSVG import. A scratch-only dependency install restored the four surface mockup tests, three visual delivery tests, three production lab tests and one composition tool test. The type coverage and outlined wordmark tests also passed. Playwright's browser download was blocked. A scratch-only Chromium package let the two differential SVG checks and the remaining V4 book check pass. The tiny book sample emitted a fallback-font warning. The separate Goldweight and Proof Studio native Relay fixture then ran successfully and produced all seven expected artifacts. This is one controlled, authored baseline fixture.

A fair Tier 1 comparison repeats the same clean plate, canonical raster, dimensions and manual quad on the baseline `surface_mockup.py compose` and the candidate plane route, then feeds the same cylindrical and fabric specifications. Tier 1 measures technical coverage. A fair Tier 2 comparison needs isolated creative runs with the **same** five briefs, tool and model budgets, time caps, acceptance criteria and reviewer labels. It must be reported as unavailable if only the candidate visual work or the default Relay fixture runs. Neither a favourable difference in application counts between unlike workloads nor the historical Gyaade score measures a creative quality improvement.

### What the historical visual evidence shows

I inspected the two actual 12-page A/B contact sheets in `creative-studio/benchmarks/kiln-proof/ab-round-1/`. North's Enne mark derives three openings from the building's floors and transfers the form to a compact room-key identifier. South's Anɔpa package translates rooms over the kitchen into a band of sixteen apertures above a vivid red base. Roofline, counter and floor relationships give the brand a repeatable composition across mockups and information displays. This is stronger evidence of a working visual system than either run's number of sketches. The pages are mainly vector mockups and editorial specimens. South's image-direction page shows black placeholder rectangles, so it cannot establish art-directed photography or placement realism. The historical exercise gives a useful creative standard and a narrow comparison.

## Pinned capability inventory

Paths below are relative to the repository root. An unversioned entry means the inspected skill did not declare a discrete version in its main file. Its source is still identifiable by the pinned commit.

| Capability | Verified path and version | Role in a smaller workflow |
| --- | --- | --- |
| Creative Studio | `creative-studio/SKILL.md`, 4.2.1 | One creative lead. Keep the brief, direction, identity decision, application design and final review. |
| Master Craft | `master-craft/SKILL.md`, latest named release in relevant history V2.3, entry includes later Creative Studio integration | Use upstream for pinned routing and actual evidence. It adds little as a second lead after a user has already chosen Kiln. |
| Personal Craft | `personal-craft/SKILL.md`, plus `references/design-craft.md` and `acceptance-review.md`, unversioned | Useful operating discipline. Compare against a real baseline, revise the biggest visible defect and inspect a complete slice. |
| Radical Improvement | No matching main-path file, main history commit title or enabled cloud skill in the inspected catalog | No attribution to a missing source. Use the inspectable Personal Craft method for an actual experiment and named counterexample. |
| Be Delusional | No matching main-path file, main history commit title or enabled cloud skill in the inspected catalog | No attribution to a missing source. The inspectable Be Ambitious-derived entry is the separate Personal Craft depth gate. |
| Deep Intelligence | `deep-intelligence/SKILL.md`, heading 2.0, plus `references/evidence.md` | Useful for traceable sources, provenance and alternative explanations. Use only when research uncertainty affects the direction. |
| Logo Design Intelligence | `logo-design-intelligence/SKILL.md`, 1.0.0, plus `references/creative-process.md`, `visual-construction.md`, `quality-gates.md`, `custom-lettering-lab.md` | Keep staged silhouettes, paired outlines, optical correction and small/reverse proofs. |
| James Martin methodology | `logo-design-intelligence/references/source-map.md`, `creative-process.md` and `custom-lettering-lab.md`, part of Logo Design Intelligence 1.0.0 | Brief-derived word mapping, fast sketching and lettering that carries through to applications. Read the repository's source synthesis. |
| George Bokhua methodology | `logo-design-intelligence/references/source-map.md`, `visual-construction.md` and `quality-gates.md`, part of Logo Design Intelligence 1.0.0 | Test first-read silhouette, relative weights, counter shapes and positive/reverse appearance. Use grids to reveal structure already present in the shape. Read the repository's source synthesis. |
| Design DNA Lab | `creative-studio/references/design-dna-lab.md` and `scripts/dna.mjs`, part of Creative Studio 4.2.1 | Retain the observable strategic idea and visual mechanism. Diagnose three actual routes. The retrieval and diagnostics are scoped aids. |
| Lunour Brand Strategy | `lunour-brand-strategy/SKILL.md`, `references/positioning-and-messaging.md` and `visual-system.md`, unversioned | Ground positioning, promise, voice and rule system in the audience and commercial offer. |
| Lunour Naming | `lunour-naming/SKILL.md` and `references/clearance-and-research.md`, unversioned | Use only when an assignment needs a name. Freeze spelling, pronunciation and meaning before drawing. Keep real-name availability separate. |
| Identity Studio | `identity-studio/SKILL.md` and `scripts/studio.mjs`, 2.0.0-alpha.1 | Existing vector engine and size/contrast proofs. Avoid duplicate creative ownership. |
| Goldweight | `goldweight/SKILL.md`, 1.0.0, plus `references/culture-and-rights.md`, `applications-africa.md`, `type.md`, `market-research.md` | Use the local constraints that matter to the brief, such as Ghanaian-language glyphs, bright-sun signage or hand-painted reproduction. Optional extra book and competition steps should serve the commission's scope. |
| Form & Signal | `form-and-signal/SKILL.md`, 1.0.0, plus `references/composition.md`, `identity.md` and `proof.md` | Strong visual-argument and reading-path tools for editorial and static applications. Use the atlas to compare mechanisms during sketching. |
| Human Poster Craft | `human-poster-craft/SKILL.md`, `references/critique.md` and `scripts/check_svg.py`, unversioned | Strong intake and final review for message, proof, action and standalone poster exports. Overlaps the same composition stage. |
| Principal Art Direction | `creative-studio/references/principal-art-direction.md`, part of Creative Studio 4.2.1 | Identify what makes a surface worth looking at and remove process labels from hero artwork. Review editorials and proofs at size. |
| Graphic Design Taste | `graphic-design-taste/SKILL.md`, `references/typography-color-craft.md` and `grids-and-composition.md`, unversioned | Use type, spacing and layout critique selectively. Using preset archetypes as default layouts would recreate the sameness problem. |
| Visual Intelligence | `visual-intelligence/SKILL.md`, body 1.0.0, plus `references/decision-record.md` | Inspect the actual source visual and transfer the way it works. Avoid importing a reference studio's palette or identity geometry. |
| Agent Team Architect | `agent-team-architect/SKILL.md`, 1.2.0, plus `references/evidence-runtime.md` | Use real isolated reviewers, timestamped evidence and bounded corrective loops. Existing runtime is a useful evaluation contract. An external execution host manages actual delegation and persistence. |
| Proof Studio | `proof-studio/SKILL.md`, 1.0.0 | Existing production proofs are useful where a surface and renderer fit. Compose only when these checks eliminate a meaningful risk. |

Use strategy, logo craft, art direction, production and critique as the core work. Route other capabilities only to an observed need. Where the protocols overlap, give each decision one owner. Design intelligence is visible in a mark that survives at practical size, a graphic device that carries the idea without the mark, and a deliberately composed finish across different materials.

## Executed matched renderer comparison

The three-case fixture uses the same synthetic textured plate, the same approved mark raster and the same screen-space artwork quad. The candidate uses the quad emitted by the baseline to avoid conflating a placement change with a rendering change.

| Case | Kiln 4.2.1 | Candidate |
| --- | --- | --- |
| Plane, opaque base | Technical pass pending visual review | Rendered. Mean maximum channel difference inside the baseline placement mask was 0.3342/255, with zero changed pixels outside this mask. |
| Cylindrical remap | Rejected as complex | Rendered with 0.34 curvature and ink shading. |
| Displacement and occlusion | Rejected as complex. A separate planar call rejected the overlapping forbidden mask. | Rendered the fabric-style displacement and retained 83.88% of pre-occlusion alpha. Fully occluded pixels matched the clean scene exactly. |

The 4.2.1 forbidden-mask refusal is appropriate when the region is a keep-out zone. Physical occlusion is a different case, where a foreground object can legitimately cover part of a mark. The fixture demonstrates the additional mechanism. Visual evidence on actual packaging, fabric and signage is needed to judge calibration, apparent scale and realistic materials. The synthetic experiment has no controlled human or model aesthetic review.

A rerun after the renderer update produced identical PNGs and measurements while adding the projected and original aspect-ratio fields to receipts. The comparison source is [compare_surfaces.py](compare_surfaces.py) and the actual result is [matched-surfaces.json](matched-surfaces.json). The script takes paths to the pinned baseline scripts, candidate renderer and a new output directory. It retains the generated swatch, master and each successful render for inspection.

The native Relay outputs also illustrate the visual review gap. The actual [relay-proof.png](baseline-visual/relay-proof.png) passes strict automated lint and opens at 1080 × 1350. The first headline letter cuts into the canvas edge and the displayed booking call uses `[CONTACT]`. The breadth of empty space prioritizes neither the service promise nor the action early. In [relay-board.jpg](baseline-visual/relay-board.jpg), the palette and small mark are clear. The strip intended to illustrate the brand's recurring splice contains only two tiny marks, and the application examples have placeholder contact information. The fixture produces a reproducible prototype and a visible signal that readability, finished copy and system breadth need inspection.

## Candidate review and verification

The independent implementation review found three recoverable issues and observed targeted fixes on disposable fixtures.

| Issue reproduced | Current verification |
| --- | --- |
| The lock directory could exist after an interruption before the SQLite lock record was committed. A new lock refused the existing directory. | Simulated this filesystem and database state. The corrected command recovered the identical canonical receipt after revalidating the frozen package. |
| A malformed placement with a missing quad aborted the whole queue and recorded neither a failed app nor a valid next result. | The corrected batch reported the first application failed, retained its error and rendered the second. |
| An emission blur after alpha masking changed 656 pixels behind a fully opaque foreground region. | Repeating the test after masking the glow changed zero fully occluded pixels. |

Additional inspection identified XML instructions as an input boundary because the renderer received bytes after a parser-based check. The candidate now restricts source encodings, forbids active instruction syntax and reports malformed SVG as a controlled placement error. The projection receipt now records both apparent and master aspect ratios. Appropriate proportions still depend on the host's physical placement geometry and a review of the result.
