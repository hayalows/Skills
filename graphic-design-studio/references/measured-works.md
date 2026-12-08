# Measured works

We screenshotted classic and award-winning works from museum and award archives and ran `scripts/analyse.py` and a band-measuring script on them on 8 December 2026. The images are not stored in this repository (they belong to their owners); the numbers are. Measurements come from screen captures of archive images, so treat the second decimal as approximate.

Fractions are of frame width (x) or height (y), from the top-left corner.

## Josef Muller-Brockmann, "der Film", 1960

Source image: Wikimedia Commons file of the Kunstgewerbemuseum Zurich poster.

| Measure | Value |
| --- | --- |
| Open ground (near-black) | 84% |
| Info text block, top | y 0.059 to 0.094, hung at x 0.283 |
| Empty band | y 0.094 to 0.595 (half the poster) |
| Title band | y 0.595 to 0.800 (20.5% of height), bleeding off the left edge |
| Dates and hours | y 0.866 to 0.959, same axis x 0.283 |
| Title to info height | about 12 to 1 |
| Visual-weight centre | x -0.01, y +0.13 (bottom-weighted) |
| Predicted first fixation | title, (0.53, 0.62) |
| Palette | 83% near-black, warm white and grey title, red info |

**Lesson.** One axis for all facts, one huge band for the title, and half the frame left empty. The red information layer is the only colour.

## DDB, "Think Small", 1959

Source image: Wikipedia file of the original ad.

| Measure | Value |
| --- | --- |
| Open ground | 78% |
| Car | x 0.22 to 0.40, y 0.24 to 0.33 (about 1.6% of the area) |
| Picture area ends | y 0.775 |
| Headline | y 0.811 to 0.839, centred, under 3% of height |
| Body | three columns, y 0.868 to 0.975 |
| Visual-weight centre | x -0.04, y +0.13 |
| Predicted scan path | car, car, then the headline row |
| Saturation | 0.00 (black and white) |

**Lesson.** The smallest subject in the biggest field. The scan path goes picture, then headline, as Ogilvy's data suggests.

## Abbott Mead Vickers, "I never read The Economist.", 1988

Source image: Victoria and Albert Museum collection photograph.

| Measure | Value |
| --- | --- |
| Open ground (red) | 89% |
| Line 1 | y 0.239 to 0.414, x 0.18 to 0.80 |
| Line 2 | y 0.462 to 0.629, x 0.08 to 0.90 (about 82% of width) |
| Attribution | y 0.680 to 0.716, ends at x 0.93 (flush with the closing quote) |
| Line height to attribution height | about 5 to 1 |
| Visual-weight centre | x +0.01, y -0.02 (balanced) |
| Palette | 89% red, white type |

**Lesson.** Centre the line, hang the punchline flush right under it. The poster is almost all colour.

## Ogilvy & Mather, "A guide to Rolls-Royce comforts and graces", 1960

Source image: swiped.co archive.

| Measure | Value |
| --- | --- |
| Open ground (white) | 54% |
| Edge density | 12.1% (about six times the posters above) |
| JPEG bits per pixel | 1.71 (about three times the posters above) |
| Visual-weight centre | x -0.01, y +0.05 |

**Lesson.** Editorial ads carry far more detail on purpose. They are made to be read by the committed reader, not glanced at. Do not use this density for a feed post.

## Alex Nassour, "Zizi Poster", TDC 2023 winner

| Measure | Value |
| --- | --- |
| Open ground (black) | 76% |
| Wordform | y 0.236 to 0.721 (48.5% of height), full width, bleeding |
| Edge info | about 1% of height, at the top and bottom edges |
| Display to info height | about 48 to 1 |
| Visual-weight centre | x -0.01, y -0.03 |

**Lesson.** Extreme scale contrast. The word is the picture; the facts frame it.

## Fons Hickmann M23, "Slam", TDC 2023 winner

| Measure | Value |
| --- | --- |
| Open ground (black letter mass) | 64% black, 24% white |
| Quiet area | 38% |
| Visual-weight centre | x +0.03, y +0.02 |

**Lesson.** Letters so big they become the ground; the white gaps do the reading.

## Principal, "Jardins de Metis 2022", TDC 2023 winner

| Measure | Value |
| --- | --- |
| Open ground (pale grey) | 22% |
| Palette | blue and lavender 29%, red 18%, dark green 12%, yellow-green 10%, pink 8% |
| Visual-weight centre | x -0.06, y -0.04 |

**Lesson.** A colourful, full poster still works when the modules share one shape language and the facts sit in one narrow band.

## Patterns across the set

- Five of the six glance pieces leave 64 to 89% open ground; the festival mosaic leaves 22% but keeps its facts in one clean band. The editorial ad leaves 54% and carries about six times the edge detail.
- The weight centre sits within 6% of the horizontal centre in every case. Vertical weight varies: dark-ground posters with low titles are bottom-weighted.
- Display to information ratios run from 5:1 (a witty line that must be read) to 48:1 (a word that must be seen).
- Every work uses one to three colours, except the festival poster, which uses one shape system to hold six colours together.

Rerun these with your own references:

```bash
python3 scripts/analyse.py reference.png --annotate reference_ann.png --json reference.json
python3 scripts/overlay.py reference.png reference_guides.png --guides thirds,phi,centre
```
