# Colour: take the space nobody near you owns

## The method

1. Measure the market (see [market-research.md](market-research.md)).
2. Run `scripts/colour_engine.py`. It converts every colour to OKLCh, a space close to how people judge difference, and finds the widest empty arcs of hue among the chromatic colours.
3. Pick a candidate from an empty arc. Test it against ink and paper for contrast.
4. Check the candidate's distance to every competitor.
5. Set ratios: most brands work with a ground, an ink and one accent. A starting split is about 55 / 30 / 15. The accent is a spotlight, not a wall.

## Distances

The engine reports deltaE_OK, the straight-line distance in OKLab.

- CSS Color Module Level 4 uses **0.02** as one just-noticeable difference in OKLab and OKLCh. Below that, most people cannot tell two colours apart side by side.
- Goldweight flags **under 0.04 as a twin** and **under 0.08 as a close relative**. These two cut-offs are working heuristics for brand confusion, not a published standard. Shape, type and context also separate brands.

What a verdict means:

| Verdict | Action |
| --- | --- |
| TWIN | Move. People will read your brand as theirs. |
| CLOSE RELATIVE | Move a little within the empty arc, or make the difference obvious with shape, type, a second colour and context. |
| DISTINCT | Keep, if contrast and meaning also work. |

## Contrast rules (WCAG 2.x)

- Body text: 4.5:1 or more.
- Large text (about 24 px regular, or 18.7 px bold, and up): 3:1 or more.
- Aim for 7:1 for ink on paper. It survives cheap printing, sun and phone glare.

The engine prints contrast against your ink and paper for every candidate and sample.

## Colour meaning in Ghana and across the continent

Meaning changes with place, occasion and group. Treat these as things to ask about, not rules:

- **Funerals.** Among Akan and many other Ghanaian communities, red and black are worn for mourning, and black and white also appear at funerals, with white often worn when a long life is celebrated. A red-and-black palette can read as funeral cloth in some settings. Ask the client.
- **Politics.** Party colours are strong signals in election seasons. Ghana's two main parties are widely associated with their own colour sets. A brand built from exactly one party's colours can be read as partisan. Check the current party identities before launch.
- **The flag.** Red, gold and green with a black star is national. Used together they read as national pride, sport or government. Good for some briefs, a cliche for most.
- **Kente colours.** Each colour in kente carries commonly cited meanings (see [african-design-library.md](african-design-library.md)). That is a reason to think about meaning, not a license to copy a cloth.
- **Telecom and bank colours.** In Ghana yellow reads MTN and red reads telco or bank, because those brands paint whole streets, kiosks and agent booths.

## Print and sun

- Very saturated pinks, greens and blues on screen often fall outside the print gamut. Get a printed proof on the actual paper or flex material.
- Flex banners and painted walls fade. The stress test simulates this, but test a real sample left in the sun when the budget allows.
- Pick an accent that still works when slightly duller. If the brand only works at full neon, it will not last a dry season.

## Worked example: OffScript

- Old yellow #FFD63B: deltaE_OK 0.019 from CalBank #FCD200 and 0.027 from MTN #FFCB05. A twin.
- First pink #FF3D8B: 0.078 from Absa's secondary #EB3158. A close relative.
- The engine's widest empty arc: hue 299 to 15, centred near 337.
- Chosen pink #FF1A9D: 0.108 from the nearest measured brand. Ink on it 5.16:1. Pink on paper 3.25:1, so large type only.
