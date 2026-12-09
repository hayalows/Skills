# Kiln production pilot

**An incremental production release is justified. Hold the Kiln 5 name.** Five concept identities demonstrate stronger production integrity and completion. The creative and cross-host autonomy gates still need evidence. These production changes ship as [Kiln 4.3.0 · Register](../../README.md).

| Fictional business | Separate applications | Blank native photo plates incorporated | Main production proof |
| --- | ---: | ---: | --- |
| [Soft Coal](previews/restaurant.jpg), contemporary restaurant | 8 | 1 | Exterior sign and ordering materials |
| [Rillward](previews/liquor.jpg), premium botanical spirit | 8 | 1 | Curved label, controlled letterforms and editorial layout |
| [Tallyyard](previews/finance.jpg), finance for Ghanaian market traders | 9 | 2 | In-place street campaign, displacements on field apron and accounting copy |
| [Grazework](previews/lighting.jpg), architectural lighting | 9 | 2 | Recessed light in context, specifier kit and textile application |
| [Weirline](previews/consumer.jpg), commuter rainwear | 8 | 2 | Same shell photograph across use cases, fascia and chest marking |

The table counts actual standalone PNGs accepted at concept scope by their authors. The full proof book has 42 individual application pages, five brand introductions and a cover. Primary masters, symbol, wordmark, alternate lockups, monochrome variants and reversed variants are outlined SVG and transparent PNG. Packaging includes asset fingerprints, type and colour roles, voice, graphic devices, copy and usage rules. No manufacturing, audience or client approval is claimed.

## Diagnosis and architecture

The [full audit](baseline-audit.md) covers the 4.2.1 source, PR #12 history, supporting skill inventory and tests. Kiln 4.2.1 already has a verified individual-asset vault, planar placement and provider-neutral shot briefs. Its 4.2.1 changes were a prose continuity gate. The local planning entry point delegated most production to the host. Its builder could produce a convincing prototype while leaving most application descriptors unrendered. Observable handoff states and a mechanism for compiling the whole job were missing.

The [persistent production prototype](../../references/persistent-production.md) assigns roles to the best capable tool:

1. The host agent develops the brief and authored identity, sketches expressive and functional uses, picks a direction and casts the appropriate tool for each surface. It may bring in an independent reviewer.
2. The local program freezes the roster, source SVG, raster derivatives, metadata and fingerprints. It uses the safe local project as the boundary. Each application has explicit source files, dimensions and protected layers.
3. The compositor maps artwork onto a clean scene using planar projection, a cylinder-like remap, ink shading, one-dimensional displacement, masks and a simple glow. Image generation supplies scene materials and atmosphere. Editable SVG and Figma are for drawing, direct flat output and handoff.
4. SQLite persists each committed candidate and review. On resume an unchanged recipe can reuse its exact output. A rejected proof stays recorded. Changing one scene or placement makes that app stale. Export requires distinct current hashes and reviewer observations for the complete locked roster.

| Alternative | Decision |
| --- | --- |
| Extend prompts and add specialist layers | Keep the selective creative routing. Enforce identity and completion in executable state. |
| Figma as the entire studio | Use it for editable vector handoff. Keep master bytes, projection and review evidence in the project. |
| Image generation for the final branded render | Use it for atmosphere and blank photo plates. Carry prescribed copy and geometry as controlled artwork. |
| Multi-agent studio as the default | Use real delegation for independent forks and critique where it is supported. Keep one project owner and a local recovery path. |
| Whole pipeline in a complex jobs system | The CLI, SQLite and a filesystem were enough to demonstrate local retries, review and complete exports. Use an external scheduler only where the environment and request require one. |

## Visual research and creative judgment

The [case-study research](../../references/studio-practice.md) records which source visuals were directly inspected and which claims are text-derived. The main applied test is to make each direction carry the same specific brand idea through a small functional use and a strong expressive one before locking it. Form & Signal helps change the reading path across applications. Logo Design Intelligence is most useful at optical scale and in one colour. Goldweight's local glyph and surface checks deserve a real production gate, as the Ghana cedi substitution in Tallyyard demonstrated.

The author teams explored several directions per case. Some alternates were documented concepts only. The independent visual review scored the five sets at median 4/5 on concept fit, type and hierarchy, composition, and presentation. It scored 3/5 on memory and material/functional credibility. The [screening script](../../scripts/compare_identity.py) flagged the Soft Coal and Rillward symbols as the closest normalized pair (0.422 overlap) despite their separate palettes. An author also identified their shared diagonally divided construction. The Soft Coal and Tallyyard palettes have similar tonal roles, and recurring staged phone compositions were visible across categories. [Independent review](baseline-visual.md#independent-review-of-prototype-applications) · [Similarity pairs](similarity-screen.json)

## Comparison and coverage

| Evidence | Observed result | Scope |
| --- | --- | --- |
| Native 4.2.1 builder with fresh authored Sill brief | 0.1953 seconds, 1 of 8 branded drafts, no approved full set. The SVG board visibly covers its tagline even after contrast and file checks passed. | Actual 4.2.1 native builder. Different brief and readiness state from the five pilot fixtures. |
| Same-source plane | Mean max-channel difference 0.3342/255 inside the baseline mask. Zero changed pixels outside it. | Matched synthetic mark, clean scene and screen-space quad. |
| Curved and displaced surfaces | Candidate both rendered and preserved source attribution. Baseline declined unknown surface families. Fully masked region retained unchanged pixels in the candidate. | Matched synthetic inputs, materials approximate. |
| Same bottle and exact transparent logo input | Rillward correctly spelled in both. The native edit changed relative symbol width by about 19.3%. The locked candidate exactly preserved 1,209,831 pixels outside the label region. | One controlled native edit proxy. Placement was not identical between routes. |
| Real five-brand replay | 42/42 matched prior PNG SHA-256, 42 cached on next run, 42 exported after replay of the observed review records. The replay took 34.5 seconds across three parallel local project workers. | Starts from already-authored project sources. Time excludes visual direction, photography generation, placement authoring and review. |
| Fresh short-prompt pair | Kiln 4.2.1 produced 10 Pinchline applications and a 25-page book. The candidate exported 8/8 Side Heat applications and a 20-page book. A route-blind reviewer scored six application pairs at 4.0 and 4.2 out of 5, respectively. | Same short request and environment class. Different fictional briefs, author choices and deliverable counts. Both used a PDF fallback. |
| Tool integration | Windows rendered and retrieved one Soft Coal transfer proof from frozen assets using OpenCV, with no local SVG renderer, installs or design software changes. Figma imported four SVG variants for each of five identities, returned 163 editable vector nodes, and produced an inspected screenshot. | Targeted portability and editable import checks. SVG creation on the laptop and host-to-host prompt parity remain open. |

[Observed 4.2.1 visual baseline](baseline-visual.md) · [Renderer receipts](matched-surfaces.json) · [Bottle comparison](bottle-reference-proof.jpg) · [Pixel measurements](bottle-reference.json) · [Five-brand replay](replay-results.json) · [Short-prompt comparison](short-prompt-comparison.md) · [Candidate short-prompt receipt](short-prompt-candidate.md)

Across the matched tests, each engine used the same scene and source art where specified. In the five projects, several manual interventions were design improvements or material substitutions, not numerical renderer errors. There was no instrumented common token or pricing ledger. Eight native blank plates appear in the final proof set; the bottle proxy required a separate native edit. Local replay used Pillow, NumPy and Inkscape. Windows used Pillow, NumPy and OpenCV. No claim of an overall cost or model speed advantage follows from these timings.

## Failure ledger

| Before revision | Action and evidence |
| --- | --- |
| Interrupted master lock could leave a complete filesystem package without its SQLite entry. | Lock recovery revalidates the frozen assets. Tested by recreating the interruption seam. |
| Malformed quad could abort the rest of a build. | Failure is recorded per application; a valid second application ran. |
| Emissive blur entered fully occluded pixels. | Masked the blurred layer. Independent retest changed zero fully covered pixels. |
| Outlined Weirline E was clipped, and the mobile crop split the model's face. | Corrected the master before final lock, rebuilt mobile alone, verified the other seven outputs and fingerprint stayed byte-identical. |
| Soft Coal reservation band covered punctuation. Rillward editorial line crossed a headline. | Repositioned overlays and checked each corrected candidate, retaining earlier reviews. |
| Rillward glass, cap and carton read as applied stickers or had misregistered clipping. | Adjusted material treatment and geometry. These are still illustrated proofs. |
| Tallyyard cedi glyph fell back incorrectly; its headline crowded the phone. | Substituted an outlined glyph and cleared layout. |
| First textile drawings were too flat. The Grazework box copy and drawing scale misrepresented the form. | Used two generated blank fabric scenes for finance and lighting, and applied art with displacement. Revised box copy and updated drawing to NTS. |
| A Windows connector write returned a truncated archive payload. | Verified a segmented transfer against the local archive SHA-256, then rendered and retrieved the output. |

## Release judgment

| Gate | Result |
| --- | --- |
| Identity / project persistence / count | Passed in the pilot. Fails closed on modified masters, stale review, modified output, duplicate artwork and roster changes. |
| Production breadth / standalone presentation | Passed for concept coverage. The visual book and folders have separate applications. The eight photo references coexist with drawn material studies. |
| Creative proof | Below floor. Some alternate directions were only written, and two independent-review medians are 3/5. Surface mapping cannot replace real materials or trained visual judgment. |
| Autonomy | Partial. Both agents completed concept sets from the short prompt with a PDF fallback. The candidate retained a hash-bound review and resume record. Windows proved raster execution. The second independent short-prompt environment remains untested. |
| Comparison | Matched low-level renderer, image-edit proxy and a same-prompt restaurant pair with version-blind sample review. A full matched five-brief evaluation and comparable model costs remain open. |

Keep the identity lock and recoverable application queue. Bring the hard visual reviews upstream and invest in purposeful creative divergence, print/material proof, controlled product continuity and one comparable prompt-to-delivery run on a second host. Keep optical spacing, spelling in baked images, palette, layout and product geometry in the visual review. The renderer cannot verify them from a file hash. The current surfaces are not a physically based scene renderer, and the compare script is not an originality score. No regulatory, trademark, audience, live-app, print, accessibility or fabrication sign-off is implied.

## Skills and tools actually used

- Master Craft resolved the pinned inventory and bounded the route. Personal Craft supplied prospective verification and independent checks. Creative Studio provided the existing creation flow, its divergence engine and baseline production. Agent Team Architect informed task separation and evidence ownership.
- Form & Signal and Human Poster Craft informed the actual application composition, visible reading order and review criteria. Lunour Brand Strategy, Logo Design Intelligence, Goldweight, Identity Studio, Graphic Design Taste, Deep Intelligence, Visual Intelligence, and embedded design methods were inspected and selectively referenced during brief, source and production work. See the [inventory audit](baseline-audit.md#pinned-capability-inventory). No independent Radical Improvement or Be Delusional entry point was found in pinned main. The work applied their requested principles through causal reproduction, controlled comparison and reporting failed hypotheses.
- Figma file creation and editable import guidance supported the actual vector handoff. The baseline tools also exercised bundled book, PDF, render, type and mockup routines. Real specialist agents produced the experiments, independently researched studio examples and critiqued the pilot.
- Git/GitHub, web search and browser/image inspection, native ImageGen, Python, Pillow, NumPy, OpenCV, Inkscape, CairoSVG, Node, fontTools, ReportLab, PyMuPDF, SQLite, ZIP tools, Desktop Commander and Figma were used across the work. Blender and paid services were unnecessary. The different environments and resource boundaries are recorded in the receipts.

## Reproduce

```bash
npm test
npm run build
python creative-studio/tests/production_e2e.py
python creative-studio/benchmarks/production-pilot/replay_all.py /path/to/unpacked/benchmark/workspaces
python creative-studio/scripts/compare_identity.py /path/to/first/project /path/to/second/project
```

For the matched rendering experiment, create an isolated checkout from baseline `5ce5497`, activate Python with Pillow, NumPy, CairoSVG, OpenCV and PyMuPDF, then run:

```bash
python creative-studio/benchmarks/production-pilot/compare_surfaces.py \
  /path/to/baseline/creative-studio/scripts \
  creative-studio/scripts/production_render.py /path/to/new/results
```

Replay benchmarks with the original render host's fonts and versions if byte identity matters. On another backend, preserve and review the new output. The archive excludes candidate PNGs already provided in the separate visual export. Its state retains source paths, exact output digests and review records for replay.
