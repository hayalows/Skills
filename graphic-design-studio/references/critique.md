# Critique

Run this on every piece before delivery. First the tools, then the eye, then the rubric.

## 1. Tools (two minutes)

```bash
python3 scripts/lint.py out/design.layout.json            # rules: hierarchy, sizes, contrast, safe zones, overlaps, words, action
python3 scripts/analyse.py out/design.png --layout out/design.layout.json --annotate out/design_ann.png
python3 scripts/overlay.py out/design.png out/design_grid.png --guides grid,thirds --cols 6
```

Fix every FAIL. Answer every WARN: either fix it or write down why the brief wins.

## 2. Eye tests (three minutes)

- **Thumbnail test.** Shrink to 200 px wide. Is there still one clear shape and one readable word?
- **Squint test.** Blur your eyes. What is the first blob? Is it the thing that matters?
- **One-second test.** Show it to someone for one second. Ask what it is about. If they cannot say, simplify.
- **Read-aloud test.** Read every word aloud. Cut what you would not say.
- **Delete test.** Remove one element. If nothing is lost, leave it out.
- **Context test.** Put it in a feed mock-up or on a real wall photo, between other posts or posters.
- **Phone test.** Look at the real file on a phone at arm's length.

## 3. Rubric (score 1 to 5 each)

| Criterion | 5 looks like | Evidence |
| --- | --- | --- |
| Idea | One surprising, true idea; picture and words agree or contradict on purpose | Classic ads; P6 |
| Entry point | Exactly one first thing, and it matters | P4, P9 |
| Hierarchy | Three clear levels; display at least 2.5x the next | Layout reference |
| Grouping | Related facts together; space between groups at least 2x space within | C5, C6 |
| Space | Open ground that makes the hero visible; quiet behind text | W1, P5 |
| Type | One or two families; sizes readable on a phone; good craft details | T1 to T7 |
| Colour | One ground, one ink, one accent; contrast passes | T1, K1 |
| Image | Faces looking at the message; subject facing into the frame | F1, C3 |
| Action | One specific action, findable at level three | Persuasion reference |
| Fit | Right format, safe zones clear, brand consistent | A3 to A5, B5 |

**Ship at 40 or above with no 2s.** Under 40: fix the lowest score first.

## 4. Common faults and fixes

| Fault | Fix |
| --- | --- |
| Everything is big | Pick one thing to be big; drop the rest one or two levels |
| Text on a busy photo | Move text to the quiet side, crop tighter, add a shade only where the text sits |
| Five colours | One accent; turn the rest to ground or ink |
| Centred everything with no reason | Flush left for information; centre only for symmetric, single-idea pieces |
| Floating elements | Align to an edge or one axis; snap to the grid |
| Generic stock look | Use a real person and place, or go type-only |
| Clever headline nobody gets | Say the benefit plainly; put the wit in the picture |
| Tiny CTA or none | Write the exact action; give it the accent colour |
| Decorations (swooshes, random shapes, drop shadows) | Delete; if the space feels empty, that is the point |

## 5. When to break the rules

The rules make good work reliable. Great work sometimes breaks one rule on purpose for the idea: Der Film overlaps two words; Slam makes the letters unreadable as texture; Think Small makes the product almost invisible. Break one rule, knowingly, for the idea. Never several by accident.
