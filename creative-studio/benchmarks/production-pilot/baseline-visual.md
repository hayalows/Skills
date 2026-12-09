# Kiln 4.2.1 native visual baseline

Pinned source commit `5ce5497`. Sill is a fictional Kumasi restaurant built around a wood-fired counter. I authored a fresh fixture against the existing Relay contract. It specifies three drawn concepts, a four-letter outline wordmark, a layered illustration, color and type, eight intended applications, carton dimensions and a motion outline. This is an unpaired baseline for the native builder. The new benchmark uses different artistic inputs, and the image-first 4.2.1 host workflow was outside this particular run.

## Observed production

| Measure | Native 4.2.1 result |
| --- | --- |
| Structured input | [Sill brief and authored assets](baseline-visual/sill-brief.json). Eight requested items were menu, window sign, apron, cup sleeve, carton, opening poster, story and table card. Their inputs use supported 4.2.1 format and layout fields. |
| Execution | Successful first Node build after supplying the required authored contract. The timing shell utility was unavailable, so the measured run used Python `perf_counter`. Node v24.22.3. Wall time **0.1953 s**, exit 0, child maximum RSS **40,768 KiB**. This timing covers the CLI and its child. Brief authoring and visual review were separate and untimed. [Timing receipt](baseline-visual/native-timing.json) |
| Native output | 39 files on disk, including 17 SVGs of various asset and study types. The root manifest reports 24 hashed files and nested manifest entries. Eight `proof-*.json` descriptors represent the intended proofs. Goldweight and Proof Studio reported prepared inputs. [Native result](baseline-visual/native-result.json) · [Build manifest](baseline-visual/build-manifest.json) |
| Requested application coverage | **1 of 8 rendered as a branded visual draft**. The authored opening [poster](baseline-visual/poster.png) exists. The separate [carton dieline](baseline-visual/carton-dieline.png) shows unbranded construction and gives supporting evidence for packaging, so it earns no branded application credit. Seven items had only descriptors or supporting geometry. **0 of 8 approved** under the recorded review gates. |
| Other visual output | Editable outline [wordmark](baseline-visual/wordmark.png), [symbol](baseline-visual/mark.png), [reverse mark](baseline-visual/mark-reverse.png), [layered illustration](baseline-visual/illustration.png), [identity board](baseline-visual/board.png) and [exploration sheet](baseline-visual/concept-sheet.png). The book is printable HTML with 12 sections, five of which reference existing SVGs. I confirmed the HTML structure and its image references. The environment lacked a usable on-disk browser for local HTML print proof, so the HTML pages did not receive a rendered pagination review. Motion was a JSON storyboard. |
| Logo spelling and reuse | SILL is spelled correctly in the inspected wordmark, poster and board. The selected bowl geometry was reused within these vector outputs, a baseline strength. Scope did not include photographic placements. Raster spot checks retained both drawn components at 16, 24 and 32 px. At 16 px the detached steam dash occupied four pixels at alpha ≥ 128. Small-print durability needs a real proof. |
| Technical and visual checks | All three declared text pairs pass contrast, at 14.47, 8.16 and 7.45 respectively. The original file-integrity verifier passed and 70/100 rubric weight was covered. Audience evidence was missing and Kiln correctly returned `unverified`. The native tests did not block an actual tagline collision. [Contrast audit](baseline-visual/audit.json) · [Review](baseline-visual/review.json) |
| Autonomous start check | The pinned `plan` accepted its own full-brand example and emitted stages. Supplying the same request JSON directly to `build` exited 1 with `Invalid canonical brand header`. The native route needed the authored brief, geometry and scene data as a prerequisite. No image or paid service calls. |

## What the renders show

- **Identity board, revise.** The first letter of SILL covers the tagline on the left. The 620 px wordmark is scaled from the glyph advances, so this relatively short, tall name pushes ink to the tagline's fixed vertical position. The poster uses the same name and places its first headline line immediately below the bottom of the wordmark with almost no buffer. This #1 issue is a concrete example of a successful file and color audit coexisting with a rendering collision.
- **Opening poster, revise.** The first read is clear. Strong warm-on-dark lettering and the orange field hold up at thumbnail size. The headline starts too close to the lockup, the center has a large inactive gap, and the illustration reads as a generic cooking pictogram. Store name, promise and opening information are legible. The practical correction is to move and reduce the upper lockup, relate the title hierarchy to an actual window-counter rhythm and allocate more useful space to hours and location.
- **Symbol and carton, retain for development.** The bowl/ledge silhouette and solid dark wordmark survive a one-color pass. Eyes may read the detached dash as a floating accent rather than steam, especially in small sizes. The original source rationale mentions a left opening that the drawing itself does not show. The cut and fold geometry is a useful structural starting point. It cannot establish how branding wraps across panels or how the board behaves as a substrate.
- **Preliminary single-reviewer scores, out of five.** Concept fit 3, visual memory 2, typography 2, composition 2, physical/functional credibility 2 for the limited flat evidence, presentation/range 2. The rubric describes this candidate and evidence. Scores cannot establish a version difference because fixture, creative authoring and scope vary. I authored the input, so this view does not count as an independent audience judgment or blind paired score.

## Reproduce

In an independent checkout pinned to `5ce5497`, place the [brief](baseline-visual/sill-brief.json) at `/tmp/sill-brief.json` and use a fresh output directory.

```sh
node creative-studio/scripts/studio.mjs build /tmp/sill-brief.json /tmp/sill-421-output
inkscape /tmp/sill-421-output/board.svg --export-filename=/tmp/sill-421-board.png --export-width=1020
inkscape /tmp/sill-421-output/poster.svg --export-filename=/tmp/sill-421-poster.png --export-width=1020
```

The PNGs linked here are inspection derivatives. The eight requested outputs come from the declared application list, separate from technical assets, proofs, contact sheets or the HTML guide. An equal-run creative comparison still requires the same five briefs and budgets, matched application types, fresh outputs through each full route and randomized review by additional critics.

## Independent review of prototype applications

I inspected the 42 distinct output IDs then present across the five projects. I examined each rendered set at contact scale and enlarged representative menus, apparel, technical pages, mobile views, artwork and packaging. The contact sheets were review aids. The source applications were separate PNGs. The ordering below follows the business category, and the review was independent of the five benchmarks' artwork production. I knew which experimental build these were, and required artifact and subject differences make the rating unpaired. These are visual observations about the inspected render revisions, separate from the project's persisted pass or reject records.

| Brand | Concept fit | Visual memory | Type and hierarchy | Composition | Physical and functional credibility | Presentation and range |
| --- | --- | --- | --- | --- | --- | --- |
| Soft Coal, contemporary restaurant | 4 | 3 | 4 | 4 | 3 | 4 |
| Rillward, premium botanical spirit | 4 | 4 | 3 | 4 | 3 | 4 |
| Tallyyard, financial services | 4 | 3 | 4 | 4 | 3 | 4 |
| Grazework, architectural lighting | 5 | 3 | 4 | 4 | 3 | 4 |
| Weirline, commuter outerwear | 4 | 4 | 4 | 4 | 4 | 4 |
| Portfolio median | 4 | 3 | 4 | 4 | 3 | 4 |

**Soft Coal.** The storefront reads at street scale and the restrained menu makes dishes, accompaniments and prices easy to scan. The folded apron reads as a stylized vector mockup. Its large soft horizontal shadows and crisp, uniform path outline do little to show actual fabric, and the tiny stippled subline is difficult to read. A photographic cloth plate and a simpler embroidered symbol would give stronger evidence. [Exterior 5ba17eff, menu 8cdb99d8, apron 1a21a53a.]

**Rillward.** The amber liquid, indigo light, pale paper and sculptural glass form a legible product world. The front label follows the cylinder plausibly and its paper texture still reads. The 44% and volume lines are faint against the shaded label. The editorial ad's copper ribbon crosses the final letters of the first headline line. Change its origin or tone to preserve a confident first read. The tumbler's flat orange fill, outline-defined transparent edges and uniform mark read as material illustration. It demonstrates placement, with visible room for more natural transmission and reflections. [Bottle 12f607b8, editorial 2b00d401, glass 26f9c9fd.]

**Tallyyard.** The three named pockets support a useful business promise, and the shop poster projects that everyday financial task into a recognizable street context. The apparent sample arithmetic reconciles in the viewed dashboard and statement. The photograph and direct campaign carry more conviction than the clean geometric kiosk, which reads as an architectural sketch. The statement's pale dividers and small amber labels would benefit from a true-size print check. The debit card and bank interface are static concepts and provide no direct evidence of payment network or accessibility compliance. [Dashboard 57e714f5, statement 89bc2a5d, billboard 62acdd49, fascia fcdb2154.]

**Grazework.** The warm grazing light demonstrates the product's behavior rather than operating as decorative scenery. The gallery photo, fixture drawings and sample box serve different parts of an architect's decision. The neutral surface range and orange line form a useful supporting cue. The three slashes can resemble generic motion or infrastructure marks by themselves. The technical detail says `1:2` while identifying itself as a specification illustration with omitted dimensions. A conceptual production image should use `NTS` or omit scale. A true scale claim should live in a sized companion drawing. [Gallery 7d28a292, section 19ce8eb8, kit 43a31a42.]

**Weirline.** The same shell, center zip, compact mark and rain setting give the campaign, mobile shop and detail card a coherent product. The shop sign reads plausibly as an applied face in its rainy setting. The close crop in the mobile shop draws attention to the shell, though cutting the model across her face reads like an awkward automatic crop. A neck-down detail or a wider portrait would make the intended choice clearer. The carton face has fixed type and a clean corner but its broad synthetic shadow makes it feel more diagrammatic than the photographed campaign. [Campaign 0c5d2777, phone 704bab0d, mailer 8e426dd9, storefront 4135149b.]

**Portfolio finding.** The categories have different visual worlds and the pragmatic application choices improve their separation. Several composition decisions still recur. Soft Coal and Tallyyard share cream, clay and mustard, oversized serif headlines, tracked labels and diagonal bands. Three sets use a single staged phone on a warm or tinted gradient. The brand devices are identifiable when directly compared. More divergent type image relationships, product-specific content modules and variation in the photographic grammar would make the sets more readily attributable on their own.

The visual memory and physical credibility medians fall below the proposed 4/5 floor in the studio research. This one review supplies concrete revision evidence and a reason to keep the visual release gate open. It cannot stand in for the planned matched comparison or a second independent critic.
