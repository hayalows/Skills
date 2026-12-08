# Production

| Deliverable | Surface | Proof |
| --- | --- | --- |
| Static post, invitation, scripture card, simple sign | Editable SVG and PNG | Text ink geometry, crop and output rights |
| Responsive or long-form publication | HTML and CSS | Actual browser captures, fallback, wrapping and reading order |
| Collaborative brand components or editorial layouts | Figma or suitable native authoring | Editable text, variants, licenses and asset provenance |
| Procedural studies and batch compositing | Python, SVG, Canvas or a suitable vector editor | Font metrics, clipping, stable exports and editability |
| Photo-led editorial | Consented photography and nondestructive editing | Subject release, truthful portrayal, crop and print profile |
| Original illustration | Native vector drawing, commissioned artist or standalone generated asset | Authorship or generation record, medium, editability and full-size inspection |

The renderer consumes an ordered JSON layout. Text stays editable. Artwork is supplied as cleared simple SVG, JPEG or PNG. Review line breaks and verify fonts on the export machine. SVG import support varies by editor.

```sh
python3 design-dna-engine/scripts/compose.py spec.json out/design.svg --png
python3 design-dna-engine/scripts/proof.py ./out/proofs out/design.png
python3 design-dna-engine/scripts/measure.py audit out/design.svg spec.json
python3 design-dna-engine/scripts/measure.py palette out/design.png
python3 design-dna-engine/scripts/measure.py compare reference.png out/design.png
```

Python 3.10+ runs the composer. Inkscape provides PNG export and text bounds. Pillow provides image comparisons and palette estimates. The examples name Nimbus Roman and Nimbus Sans with Liberation fallbacks. Source files contain no font binaries. For print, confirm trim, bleed, stock, spot versus process, total ink and the printer's ICC profile. Proof accent colors and black text separation. Scan a real QR from the final proof.
