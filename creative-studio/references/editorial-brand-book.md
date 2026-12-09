# Editorial brand book and completion contract
A full identity should make a designer's next decision easier. Start with a single coherent thesis. Choose a publication format suited to it; alternate strong image plates, quiet text-led pages, comparative exploration, exact technical specimens and application spreads. Aim for 20 to 40 pages for a substantial project; do not pad a shorter explicit target. Each section explains the specific decision and what it changes. Separate original master from conceptual mockup. Avoid repeating the same header, line, badge and card treatment.

## A structure that studios use
1. Cover: the mark, and one hint of the idea at work.
2. The sentence: the one thing the brand can say, large, on its own page.
3. What is true: the facts the work is built on.
4. The category: what competitors look and sound like (with sources), and where this brand stands apart.
5. The name (when new): meaning, pronunciation, alternatives considered, clearance status.
6. Three worlds: the explored directions, side by side, then the decision and what survived.
7. The idea in one spread.
8. Mark: hero page, then rules (construction, sizes, reverse, one colour, misuse, clear space).
9. The signature device: anatomy and rules.
10. Colour in real proportion, with measured contrast.
11. Type: specimen, roles, scale, licences, language and currency support.
12. Illustration or photography direction.
13. Voice: what it says, what it never says.
14. Applications: eight or more, real copy, the quiet, the loud and the cheap.
15. Intensity dial: low, mid, high.
16. Launch idea and three executions.
17. Handover: files, fonts and licences, open risks.

## Spread types (vary them)
| Type | Use |
|---|---|
| Statement | One sentence, very large, little else |
| Plate | Full-bleed image or illustration with a short caption |
| Specimen | A part of the system shown exactly, with specs |
| Ledger | Facts, rules or files in a quiet ruled table |
| Comparison | Directions, before and after, category versus brand |
| Object | An application drawn or photographed as a real object |
| Split | Two halves that show a contrast (printed and written, day and night) |

Never let more than two pages in a row share a type. Check the contact sheet for pacing.

## Pages that kill a book
- **Illegible exploration.** Show each explored direction large enough to read: at least a third of a page, ideally its own spread. Tiny screenshots of concept sheets read as a process dump.
- **Empty placeholder frames.** Never show black or grey boxes for photography that does not exist. Draw the intended shot as a composed scene, or show a labelled sketch with the camera position and crop.
- **The workshop.** Tool names, seeds, genomes, file names, "test" framing and metric dumps stay out of the client book. Keep them in the working files.
- **Dead halves.** If a page's lower half is empty by accident, the layout has not been finished. Empty space must look chosen.

## Build it, then prove it
Author the book as HTML and CSS: each page a `<section class="page">`, the size set with `@page`, real fonts linked through the `fonts.css` that `fonts.py fetch` writes, marks as inline SVG. Then:

```bash
python creative-studio/scripts/fonts.py check work/fonts --need twi,cedi     # or the brief's languages
python creative-studio/scripts/book.py build work/book.html work/out --expect expected.json
node creative-studio/scripts/taste-lint.mjs work/book.html
```

`book.py` prints the PDF with live, selectable text, renders every page from the PDF itself into `out/pages/`, builds `contact.jpg`, and writes `report.json`. Its `problems` list must be empty: page overflow, fallback fonts (a face lacked a glyph) or missing expected text all block completion. In the Kiln proof run this check caught a display face that lacked the Twi letters ɔ and ɛ and a utility face without the cedi sign, both invisible at a glance.

Then look at every page at reading size, and at the contact sheet for pacing. The tools prove the file is sound; only looking proves it is good.

## Completion
A page plan is not a book. Missing requested PDF blocks completion; tool-unavailable output is partial. Visual review must inspect every final page; self-review is labelled as such. No fixed page count overrides user intent. Never publish externally without permission. The older `visual_delivery.py book` primitive remains available for image-plate books built from locked assets.

Before assembling the book, apply [Application Mockup Preflight](application-mockup-preflight.md) to each photographic branded plate. Keep reviewed output hash and master hash in working files, verify final approved plates are used in the PDF and inspect them at actual reading size. A reference-conditioned image is not an exact application. If unverified concepts are shown, identify them honestly.
