# The Goldweight method

Nine stages. Each one ends in something you can check. Do not skip ahead: the logo is stage five, not stage one.

Why this order: a studio hands over a system, not a logo. NASA's 1976 Graphics Standards Manual (Danne and Blackburn) spends a handful of pages on the logo and the rest on how the same letters and red behave on letterheads, vehicles and the Shuttle. A brand is the set of rules that makes a hundred different things look like they came from one place.

## Stage 1. Facts

Collect facts that are true only for this business. Write each with its source.

- Read the client's own words: site, menu, social posts, WhatsApp catalogue, signage, the founder in their own voice.
- Ask for what you cannot read: who it is for, the moment people meet it, what it does that others do not, what must not change.
- Record facts in `brand.json` under `facts`, each with `source`.
- Never invent a fact, price, year, number or quote. A missing fact becomes a bracketed placeholder such as `[PRICE]`.

Gate: at least two sourced facts that no competitor could claim.

Read: [the-idea.md](the-idea.md).

## Stage 2. Market

Measure the real competitors, not the ones you remember.

- List direct competitors, the big local brands in the same visual space, and doing nothing.
- Pull each one's colours, fonts and logo with Firecrawl's branding extraction, or measure them by hand.
- Add them to a map in the shape of [`assets/data/ghana-colour-map.json`](../assets/data/ghana-colour-map.json).
- Run `scripts/colour_engine.py` to see where the hues cluster and where the market is empty.

Gate: a measured competitor map with dates and sources.

Read: [market-research.md](market-research.md).

## Stage 3. The sentence

Write what only this business can say, in one sentence, before anything is drawn.

Prompt to use: "Tell me in one sentence what this business can say that its competitors cannot. Use only the facts above."

Gate: 25 words or fewer, no filler words, every claim traceable to a fact. `scripts/check_brand.py` tests this.

## Stage 4. Three directions

Show three ways to express the sentence and recommend one. Each direction names its idea, the feeling, the visual territory and what it rules out. Record why the other two lost.

Gate: three directions, one chosen, the reason written down.

## Stage 5. The symbol

Draw the mark from geometry on a grid, or adapt the client's existing mark with permission. It must mean one thing you can say out loud.

Gate: the meaning fits in twelve words, and it is not "growth and connection".

Read: [symbol.md](symbol.md). For marks drawn from African visual languages, also read [african-design-library.md](african-design-library.md) and [culture-and-rights.md](culture-and-rights.md) first.

## Stage 6. Colour and type

Take the colour nobody near you owns. Pick type that can set the languages and currency of the market.

- Colour: from the engine's empty arcs, test the candidates against ink and paper, and record the deltaE_OK to the nearest competitor.
- Type: run `scripts/glyph_check.py` on every font with the market's language sets.

Gate: accent distinct from every measured competitor (deltaE_OK 0.08 or more), contrast rules met, every font able to set the copy it will carry or a named fallback.

Read: [colour.md](colour.md), [type.md](type.md).

## Stage 7. The brand world

Build what lives around the logo: patterns made from the symbol, a language of shapes and stickers, image direction, the voice.

Gate: remove the logo and the pieces still look like one family.

Read: [brand-world-and-voice.md](brand-world-and-voice.md).

## Stage 8. In use and under stress

Put the brand on the real things it will live on in its market, then try to break it.

- Render the board and book: `scripts/render.py brand.json --out out --pages`.
- Stress the mark: `scripts/stress_test.py logo.svg --out out/stress` (16 px tab, photocopy, sun fade, WhatsApp, one colour, reversed, hand-painted).

Gate: the mark survives every condition, or a small-size companion mark is proposed.

Read: [applications-africa.md](applications-africa.md), [brand-book.md](brand-book.md).

## Stage 9. The blind test and the checks

Show the board to a reader who knows nothing about the business. Compare their answers with the sentence. Then run the checker.

```bash
python3 scripts/check_brand.py brand.json
```

Gate: blind answers match the sentence, and no FAIL in the checker. Fix every FAIL. Answer every WARN in the handover note.

Read: [blind-test.md](blind-test.md), [critique.md](critique.md), [defaults.md](defaults.md).

## Calibrate the work

- A quick "what colour should we use?" needs stages 2 and 6 only, with the sentence assumed and stated.
- A logo refresh for an existing business keeps its equity: stage 1 records what must not change.
- A full identity runs all nine.

Never claim a stage was done when it was not. A blind test you did not run is "not run", not "passed".
