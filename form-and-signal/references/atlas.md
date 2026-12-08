# The 100-layout atlas

These are original schematic studies. Some transfer a mechanism seen in an archived example. The geometry is a starting position for sketching, expressed as a percentage of the width and height. It is not a reconstruction of the reference. Change the boxes with the real brief, copy and assets.

| Plates | Family | First consideration |
| --- | --- | --- |
| 01–10 | Axis | Centre, symmetry, resonance or an isolated statement |
| 11–20 | Offset | Unequal mass, a reading rail, asymmetry or editorial pause |
| 21–30 | Image | One visual, a recognisable crop or a short image sequence |
| 31–40 | Relation | Comparison, metaphor, seam or pairing |
| 41–50 | Depth | Overlap, masking, angled shadows or a foreground object |
| 51–60 | Motion | Rhythm, diagonals, radial lines, convergence or sequence |
| 61–70 | Type | One word, density, repetition or type doing a visual job |
| 71–80 | Grid | Repeatable schedules, collections, tiles or entries |
| 81–90 | Proof | Product information, claims, supporting evidence or action |
| 91–100 | Series | Cross-post variation, recurring structure and alternative crops |

## Use it

- Find a family based on the audience's job.
- Compare two neighbouring plates and one from a different family. Write what a viewer is likely to notice first in each.
- Rebuild only the relationships you need in the preferred tool. Check them with the actual copy and image aspect ratios before changing colour or font.
- If the angle, empty area or dramatic scale adds no meaning, try a simpler plate.

Read [the structured atlas](../assets/layout-atlas.tsv) for all 100 entries. Each has a title, role boxes, use and caution. Box syntax is `role:x,y,width,height`. H is headline, I is image or dominant form, S is support, P is proof or secondary object, and A is action. A box can hold a mask, illustration or text block. The coordinates represent rectangular extents even when the actual shape is irregular.

Run `python3 scripts/render_atlas.py --out atlas` from the skill folder to draw the ten SVG sheets. Run `python3 scripts/render_atlas.py --out atlas --family Motion` to draw one family. The diagrams are readable at normal desktop width and can be zoomed.
