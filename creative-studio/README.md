# Kiln 4.3.0 · Register

Use Kiln when a brand has to hold together across several pieces. A wordmark might fit a bottle label but disappear on the side of a delivery bag. Kiln keeps the approved artwork and a list of the pieces you asked for, so you can check each one before you hand it over.

Start with the [studio method](SKILL.md) or [open Kiln in the public directory](https://skills.hayalows.com/#/specialist/creative-studio). For a name rather than a whole identity, start with [Lunour Naming](../lunour-naming/SKILL.md). For a mark you already have, [Logo Design Intelligence](../logo-design-intelligence/README.md) can audit it without changing it.

## What's new in Register

Register brings print registration and the project register together. The canonical artwork stays aligned through placement, and each application has a record of what was rendered, reviewed and accepted.

- Lock the outlined identity and the requested application list before production.
- Render standalone applications with planar, curved, displaced or masked artwork placement.
- Resume a project and rebuild individual applications. Export checks that each requested application has a current accepted render.

Run `python creative-studio/scripts/production.py capabilities` to check the host, then follow the [persistent production workflow](references/persistent-production.md). The [production benchmark](benchmarks/production-pilot/README.md) covers five fictional identities and 42 applications, including the remaining creative and material limits.

## Carousel production extension

Use [Flyer Carousel](../flyer-carousel/SKILL.md) for swipe posts and multi-slide explainers. Set `mode: "carousel"` or `carousel: true` on a graphic/campaign request. The planner adds the specialist without replacing existing art, proof or brand safeguards. Create and inspect a rendered HTML storyboard, then obtain explicit approval of its current revision before exporting individual PNGs. Run `node --test creative-studio/tests/carousel.test.mjs` for routing regressions. This extension does not automatically generate images or approve work.

## Kiln tools (v4)
Run from the repository root.

```sh
# 3 Diverge: deal three cliché-aware genomes; same seed, same result; the ledger pushes repeat sectors to new territory
node creative-studio/scripts/diverge.mjs deal creative-studio/examples/brief-food-hotel.json --md /tmp/genomes.md --out /tmp/genomes.json --ledger /tmp/genome-ledger.jsonl
node creative-studio/scripts/diverge.mjs stats creative-studio/examples/brief-food-hotel.json --runs 300

# 5 Type: fetch licensed families with licence files and @font-face CSS; check language and currency glyphs
python creative-studio/scripts/fonts.py fetch "Brygada 1918" "Source Sans 3" --out /tmp/fonts
python creative-studio/scripts/fonts.py check /tmp/fonts --need twi,cedi

# 5 Wordmark: shape and kern with HarfBuzz, one SVG path per glyph
python creative-studio/scripts/outline.py /tmp/fonts/brygada1918/Brygada1918[wght].ttf "gyaade" /tmp/wm.svg --axes wght=600 --size 400

# 7 Book: HTML to PDF, every page rendered from the PDF, contact sheet, font and overflow report
python creative-studio/scripts/book.py build book.html /tmp/book-out
node creative-studio/scripts/taste-lint.mjs book.html

# tests
node --test creative-studio/tests/v4.test.mjs
python creative-studio/tests/v4_production_test.py
```

Optional Python packages: fonttools, uharfbuzz, pymupdf, pillow, playwright (with Chrome or Chromium). `diverge.mjs` and `taste-lint.mjs` need only Node. Network access is used only by `fonts.py`, and only to raw.githubusercontent.com.

The proof run, the A/B test and their limits are in [benchmarks/kiln-proof](benchmarks/kiln-proof/README.md).

## Earlier workflows still in the repository (v1.0 to v3.1)

One domain owner, existing specialist skills preserved. Node 20+ for shared CLI and evidence adapter. Read SKILL.md. Run from repository root:

```sh
node creative-studio/scripts/studio.mjs plan creative-studio/examples/full-brand.json
node creative-studio/scripts/studio.mjs prepare creative-studio/examples/relay.json /tmp/creative-relay
node identity-studio/scripts/studio.mjs build /tmp/creative-relay/identity.json /tmp/creative-relay/lab
node creative-studio/tests/e2e.mjs
```

Prepare emits native input files; it does not execute Goldweight or Proof Studio, create actual independent agents, or turn a brief into finished artwork. Check compatibility and supply actual relative logo/font paths in the Goldweight input. Do not pass a native font preset as equivalent to an approved font. Read each native skill before invoking. Full review uses the existing Agent Team Architect runner through scripts/review.mjs and trusted host adapters. Research candidate methods integrated as original guidance, not downloaded third-party code.

## v1.1 improvement

`node creative-studio/scripts/studio.mjs build creative-studio/examples/relay.json /tmp/creative-relay-v11` runs the original Identity Studio CLI and original authored craft renderer. It creates editable SVG wordmark/mark/illustration/poster/board, conceptual carton cut/crease sheet, printable HTML guide and motion storyboard. It does not make a font binary, finished video, supplier-approved dieline, PDF or verified print output. The sample is a fictional bicycle repair brand; the craft geometry and ad layout are authored for this example. The native Goldweight and Proof Studio inputs remain prepared, not automatically rendered. Dark accent roles are supported by shared checks; legacy Goldweight incompatibility is explicit. A full independent review is intentionally unverified. Run both CLI E2E suites. Existing brand protection is conservative: approved assets require a separately implemented verified baseline path before edits. No worktree writes or publishing by the studio runtime.

## v1.2
`node creative-studio/tests/v12-e2e.mjs` checks second-brief copy isolation and authored geometry metadata. `node creative-studio/scripts/native-smoke.mjs /tmp/relay-native-new` executes the real Goldweight and Proof Studio pipeline on the controlled Relay fixture and records actual command receipts. Requires Python packages fonttools, brotli, pillow, numpy, playwright, opencv-python-headless and Chromium/Chrome. A failed native step stops and records the failure. Native font source is the existing repository-bundled Inter, not a downloaded replacement. See `schemas/brand.schema.json` for the structural contract. Independent review still required. The custom layout is a prototype template, not autonomous art direction or a professional font foundry.

## V2.5 alpha
Problem-indexed Gemini reference leads, Design DNA Lab contract and diagnostics, surface-aware illustration and bounded reverse-tuck prototype. `node creative-studio/scripts/dna-cli.mjs references "rhythm editorial" africa`, `node creative-studio/scripts/dna-cli.mjs inspect creative-studio/examples/dna-lab.json`. Actual differential SVG audit uses Pillow + Playwright + Chromium; required IDs must be declared. Never interpret its technical-pass as creative approval. Existing CLI remains backwards-compatible. Native fixture still separate. The prototype craft renderer still needs authored bespoke art for professional work. No full typeface or supplier-approved packaging. Independent reviews pending.

Bespoke composition: `node creative-studio/scripts/scene.mjs creative-studio/examples/scene-study.json /tmp/study.svg` writes an authored scene without a fixed layout template. This primitive compiler handles bounded rectangles, ellipses, paths and explicit text roles; it does not automatically invent a composition or shape complex scripts. Run actual visibility proof and verify fonts before delivery.
## V2.5.1 production labs
Install the optional local dependencies fonttools, pillow, cairosvg, pymupdf and system FFmpeg/FFprobe on an authorized environment. Run `python creative-studio/tests/production_test.py` for real end-to-end font compilation/specimen, motion encode/decode and PDF raster/text checks. `type_lab.py build examples/lettering.json new.ttf` compiles an authored display subset with explicit SVG path contours in y-up 1000-unit coordinates and bounded pair kerning. `type_lab.py specimen new.ttf "AVO ƆƐ GH₵" new.png` refuses missing glyphs. The sample is not a complete typeface or validated language font. `motion_lab.py art.svg motion.json new-dir` animates named layers via keyframes (at, x/y, scale, rotate, opacity), bounded duration/fps, verified encoded frame count, first frame and static fallback. Use original vector paths for reliable animation; no audio or complex scene/shaping support. `pdf_proof.py file.pdf expected.json new-dir` requires a pages array of arrays of exact expected text strings; generates all page images and records missing text. It does not approve visual legibility, particularly for outlined or malformed embedded fonts. Inspect all pages. See [Principal Art Direction](references/principal-art-direction.md). Stable entry point and individual skills preserved; the production labs are explicit opt-in tools, not auto-generation.

## V3: visual-first combined production
A short request invokes the relevant full workflow. The planner records production mode, existing brand protection, image availability and PDF output. It does not make image-provider calls. Read the [visual production guide](references/visual-production-director.md) and [editorial brand book guide](references/editorial-brand-book.md). The local Python CLI requires Pillow, PyMuPDF, CairoSVG. Example: `python creative-studio/scripts/visual_delivery.py lock WORKSPACE assets-spec.json NEW-VAULT` where assets-spec has assets [{id,file,role,source:{origin,revision,gitBlob?},sha256?}]. Original relative files are copied byte-for-byte. `place VAULT master WORKSPACE blank.png '[20,20,200,100]' placed.png` preserves proportions, emits receipt. `book WORKSPACE book-plan.json NEW-BOOK` requires size [width,height] in PDF points, visuals {id:relative-file}, requiredVisuals [id], pages [{blocks:[{type:"image",id,rect:[x,y,w,h]},{type:"text",text,rect,size,font?,color?}]}]. No fixed layout; explicit authored geometry. Use intentionalOverlap only when deliberately designed. Built-in fonts are limited; use professional document tools for complex typography. `gate NEW-BOOK review.json` checks matching pdfSha256, reviewer self/independent, pages [{page,status:"pass",observation}]. This gate checks submitted observations, not authenticates reviewer; independently inspect. Run node --test creative-studio/tests/v3.test.mjs and python creative-studio/tests/visual_delivery_test.py. No external image generation, asset retrieval, or commercial approval is implied by test results. Existing V2 tools remain available.

For the image direction handoff, run `node creative-studio/scripts/shot-brief.mjs creative-studio/examples/visual-shot.json /tmp/shot.json`. Existing brand input requires the verified master ID and SHA-256. The output is a prompt and a separate exact placement/copy contract, not an image. For authored PDF pages optional background RGB and explicit authorized local fontFile (TTF/OTF) are supported. Complex shaping and higher-end typographic publication can use another professional renderer. The locked master manifest is suitable for later tasks; maintain the source locator in a user-controlled project registry, recheck revision and variant at use time. Never hard-code private repository paths into a public skill.

## 4.1 Application Mockup Preflight
Read the [application mockup guide](references/application-mockup-preflight.md). The offline Python tool uses existing Pillow, numpy, OpenCV and visual_delivery dependencies. After locking the approved master with visual_delivery.py lock, run `python creative-studio/scripts/surface_mockup.py reference VAULT master NEW-REFERENCE-DIR` for a transparent raster derivative for an authorized host reference-image handoff. It does not call the image model. Generate and inspect a separate clean plate. `python creative-studio/scripts/surface_mockup.py compose VAULT master WORKSPACE surface.json NEW-MOCKUP-DIR` fits artwork in a physical plane with a supplied aspect ratio, then applies homography and optional bounded luminance transfer. See examples/surface-placement.json; replace example coordinates and observation. quad TL TR BR BL in scene pixels; zone normalized [x,y,w,h]; optional forbiddenMask white=forbidden, black=clear. Outputs mockup.png, artwork-layer.png, placement-mask.png, placement.json. Use `verify VAULT WORKSPACE MOCKUP-DIR review.json` where review has outputSha256, reviewer self/independent and checks keyed perspective, clear-space, optical-scale, material, logo-fidelity, legibility, scene-coherence, each with status pass and actual observation. Rejected plates must be replaced or marked provisional. This is manually guided planar projection; no auto segmentation, folds, displacement or generative fidelity guarantee. Run python creative-studio/tests/surface_mockup_test.py. Keep original vectors separately and use only reviewed plates in final books.
