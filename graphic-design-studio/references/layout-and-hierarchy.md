# Layout and hierarchy

How to build a layout that reads in a glance, and the twelve archetypes the render engine knows. Codes point to [evidence-ledger.md](evidence-ledger.md).

## One entry point

Every piece needs exactly one first thing. If two elements fight for first place, the viewer leaves. Decide which job the piece has, then make the element that does that job win on size, contrast or isolation.

| Job | Usual entry point |
| --- | --- |
| Announce an event | The event name or the one-word idea |
| Sell an offer | The offer, often a number |
| Build a brand | The image or the line |
| Persuade with a story | The headline |
| Recruit or serve people | A person, looking at the message |

## Three levels

Professional layouts almost always reduce to three levels:

1. **Display**: the one thing (headline, number, word-image, hero picture).
2. **Support**: what it means (subline, key facts).
3. **Action and sign-off**: what to do and who said it (CTA, brand, small print).

Adobe's poster guidance teaches the same three-level path. If you have five levels, merge.

## Scale contrast

The jump between levels must be big enough to see at a glance. The lint tool asks for the display text to be at least 2.5 times the next text size, and warns under that.

Measured ratios from the classics ([measured-works.md](measured-works.md)):

| Work | Display height vs info height |
| --- | --- |
| Zizi poster (TDC 2023) | about 48 to 1 |
| Der Film (1960) | about 12 to 1 |
| The Economist poster (1988) | about 5 to 1 |
| Think Small (1959) | headline is small; the car is the display element |

Big contrast is the poster habit. Editorial ads like Rolls-Royce run lower ratios because the body copy is meant to be read.

## Margins

Text that touches the edge looks accidental and can be cropped by platforms and printers. Keep text at least 3% of the short side from any edge; the engine uses about 6.6%. Display type may bleed off an edge on purpose (Der Film bleeds the title off the left); small text never should.

## Grouping

Use space, not boxes, to group. Keep the space between groups at least twice the space inside a group [C6]. Align every item in a group to one edge or axis. Never let text elements overlap unless it is a deliberate display effect (Der Film overlaps "der" and "Film" with a tonal shift so both stay legible).

## Grids

Muller-Brockmann built each grid for the job: fields sized to the text measure, images in multiples of fields, few elements. Crouwel designed the grid after studying the text, images and page count. Vignelli kept the grid as a tool, not a cage, and limited the type palette.

A fast grid for social and posters:

- Margin: 6 to 8% of the short side.
- Columns: 6 for square and 4:5, 4 for stories, 12 for wide landscape. Gutter about 2% of width.
- Baseline: the body leading. Align the tops of text blocks to it.
- Hang facts on one column line (the Der Film axis at about 28% of width works on portrait formats).

Check any design with `python3 scripts/overlay.py design.png out.png --guides grid --cols 6`.

## The twelve archetypes

Each is a function in `scripts/compose.py`. Use `--list` for the live version.

| Layout | Source | Why it works | Use for |
| --- | --- | --- | --- |
| `swiss-axis` | Muller-Brockmann, Der Film, 1960 | Huge title band below centre, bleeding off one edge; every fact hung on one axis; empty upper half. One thing to look at, one place to read facts. | Talks, exhibitions, launches |
| `small-subject` | DDB, Think Small, 1959 | Small subject in a vast field; picture, headline, copy in Ogilvy order. White space reads as quality and confidence [W1]. | Premium products, honest or contrarian messages |
| `quote-field` | AMV, The Economist, 1988 | One colour field, two-line line at about four-fifths width, tiny attribution flush right as punchline. Few elements, full attention. | Witty lines, testimonials, brand campaigns |
| `editorial` | Ogilvy, Rolls-Royce | Picture first, headline under it, caption, then columns. Matches how people read magazines [O2, O3, O5]. | Long-copy sells, explainers, print |
| `type-image` | TDC 2023 lettering winners | The word is the picture; extreme scale contrast; facts in the margins. | Music, culture, one-word campaigns |
| `photo-gaze` | Gaze-cueing research | Face looks at the message; message sits in the space the face looks into [F1, F3, C3]. | People-led posts, services, recruitment |
| `split` | Catalogue spreads | Two zones: image and message. Fast to parse. | Product plus offer, speakers |
| `big-number` | Retail and infographics | One number is the image; isolation makes it findable and memorable [C14]. | Prices, statistics, dates, results |
| `event-stack` | Poster information design | Event, then ruled facts, then a button-like action. | Flyers, community events, workshops |
| `diagonal` | Constructivist and sports posters | Rising band reads as movement; facts stay level. | Launches, sales, sport, youth |
| `mosaic` | Principal, Jardins de Metis 2022 | Coloured modules build the word; one shape language; facts in a side band. | Festivals, kids, playful brands |
| `centered-icon` | Absolut; symmetry research | One symbol on the axis; centred line beneath; calm [C3, C4]. | Premium, faith, greetings, announcements |

### Photo options for `photo-gaze`

- The engine detects the face and reads head direction. Set `"image": {"gaze": "right"}` when the eyes look a different way from the head, or `"gaze": "viewer"` for eye contact.
- `"options": {"text_side": "left"}` forces a side.
- `"image": {"flip": true}` mirrors the photo. Only flip photos with no text, logos or features that would look wrong reversed, and never flip a real person in a news or documentary context.
- If the face leaves no room on the side it faces, the engine keeps type off the face and stacks the words above the head, and writes a note. Choose a photo with space in front of the face when gaze cueing matters (compare examples 10 and 14).
- `"options_by_format": {"story": {"image": {"flip": true}}}` changes settings for one format in a multi-format set.

### Choosing fast

- Do you have a great photo of a person? `photo-gaze` or `split`.
- Is there one striking word or name? `type-image` or `swiss-axis`.
- Is the message a number? `big-number`.
- Is it a line people should remember? `quote-field`.
- Is it a product you want to feel premium? `small-subject` or `centered-icon`.
- Is it an event with many facts? `event-stack`, or `swiss-axis` if the title is short.
- Is it long copy for print? `editorial`.
- Is it about energy and change? `diagonal` or `mosaic`.

Then make it your own: the archetype gives structure, the idea gives life. Muller-Brockmann's structure with your culture's colour and your client's voice is not a copy; it is a tradition.

## Series and carousels

- Keep the grid, type and colour fixed; vary the image and the line. British Airways' "A British Original" ran 500+ executions on one grammar (Cannes Lions 2023 Outdoor Grand Prix).
- Carousel: the first card is the hook, cards 2 to 4 deliver, the last card carries the action [A2, A4].
- Render a whole series from one brief with different content blocks; the layout JSON keeps every decision for later edits.
