---
name: goldweight
description: "Goldweight, made by Claude: build a complete brand the way a studio does, with African design intelligence. One sourced sentence first, three directions, a symbol with a spoken meaning, a colour measured against real competitors (bundled Ghana colour map), fonts checked for the cedi sign and Ghanaian and Nigerian letters, folklore rights (Ghana Act 690), stress tests for photocopy, sun, WhatsApp and hand-painted signs, a brand board, a 16-page brand book and a blind test. Use for brand identity, logo systems, rebrands, brand guidelines or brand books, especially for Ghanaian or African businesses."
metadata:
  author: Claude (Anthropic)
  made_for: Papa Kojo Mensah (Iconka)
  version: "1.0.0"
routing:
  roles: [lead, specialist]
  default_role: lead
  category: branding
  complements: [lunour-brand-strategy, lunour-naming, proof-studio, human-copywriting, visual-intelligence]
---

# Goldweight

**Brands that carry a proverb.** Akan goldweights were small brass figures used to weigh gold, and many of them carry a proverb: you see the shape, you recall the saying. That is the job of a brand. The sentence is the proverb. The symbol is the weight.

Made by Claude (Anthropic) for Papa Kojo Mensah (Iconka), 9 December 2026. Version 1.0.0. Named with [lunour-naming](../lunour-naming/SKILL.md) ([naming-record.md](references/naming-record.md)).

## How it differs from its neighbours

- [lunour-brand-strategy](../lunour-brand-strategy/SKILL.md) sets positioning and messaging. Goldweight takes that strategy, or builds a short one, and makes the identity, the files and the book.
- [proof-studio](../proof-studio/SKILL.md) renders and measures single graphics. Goldweight builds the system those graphics come from.
- Inspired by the public method in Tobi Donadon's /brand post (8 December 2026). Goldweight adds measured market data, African design grammar, language and currency checks, folklore rights, real-world stress tests and a checker. It contains none of his code.

## Workflow

Follow [method.md](references/method.md). In short:

1. **Facts.** Collect facts only this business owns, each with a source. Never invent one; use `[PLACEHOLDER]`s. ([the-idea.md](references/the-idea.md))
2. **Market.** Measure competitors with Firecrawl's `branding` format or by hand; extend the bundled Ghana map. ([market-research.md](references/market-research.md))
3. **Sentence.** One sentence of 25 words or fewer, built from the facts, before any drawing.
4. **Three directions.** Recommend one and record why the others lost.
5. **Symbol.** One meaning you can say out loud in twelve words or fewer. Respect the client's existing mark. ([symbol.md](references/symbol.md))
6. **Colour and type.** Take the hue the market left empty; check every font for the market's languages and currency. ([colour.md](references/colour.md), [type.md](references/type.md))
7. **Brand world.** Pattern from the symbol, one surface move, image direction, voice. ([brand-world-and-voice.md](references/brand-world-and-voice.md))
8. **In use and under stress.** Real local touchpoints; photocopy, sun, WhatsApp, 16 px, one colour, hand-painted. ([applications-africa.md](references/applications-africa.md))
9. **Blind test and checks.** Fresh readers, a local panel, then real people; fix every FAIL. ([blind-test.md](references/blind-test.md), [critique.md](references/critique.md))

Write everything into one `brand.json` ([brand-json.md](references/brand-json.md)). The scripts read it.

## Non-negotiables

- The sentence comes before the logo. A mark explained as "growth and connection" goes back to the sentence.
- Measure, do not remember. Every competitor colour has a source and a date.
- No twin colours: deltaE_OK under 0.04 to a measured competitor fails; under 0.08 needs a reason.
- Every font must set the copy it will carry, including `GH₵` and local letters, or a fallback is named.
- No traditional motif as decoration. Ghanaian folklore in branding needs National Folklore Board permission or an original redraw from its meaning ([culture-and-rights.md](references/culture-and-rights.md), [african-design-library.md](references/african-design-library.md)).
- None of the five default brands, including the generic Afro default ([defaults.md](references/defaults.md)).
- No invented facts, prices, numbers, testimonials or test results. A test not run is "not run".
- The client's approved assets stay as they are. Changes are labelled proposals.

## Commands

```bash
pip install fonttools brotli pillow numpy playwright   # add --break-system-packages on managed systems
python3 -m playwright install chromium                 # or let the scripts fall back to Google Chrome

python3 scripts/colour_engine.py --map assets/data/ghana-colour-map.json --candidate "#FF1A9D" --svg out/wheel.svg
python3 scripts/glyph_check.py font.ttf --sets ghana --text "Akwaaba! GH₵ 50"
python3 scripts/stress_test.py logo.svg --ink "#141414" --paper "#FAF4E7" --out out/stress
python3 scripts/check_brand.py brand.json
python3 scripts/render.py brand.json --out out --pages
bash tests/run.sh                                      # full pipeline on the OffScript example plus failure fixtures
```

## Files

| Path | What it is |
| --- | --- |
| `scripts/colour_engine.py` | OKLab/OKLCh hue map, empty arcs, candidate verdicts (twin, close, distinct), contrast, SVG wheel |
| `scripts/glyph_check.py` | Cedi and naira signs, Akan, Ga, Ewe, Dagbani, Hausa, Yoruba, Igbo, Wolof, and six African scripts |
| `scripts/stress_test.py` | 16 and 32 px, photocopy, sun fade, WhatsApp, one colour, reversed, on accent, hand-painted; contact sheet |
| `scripts/check_brand.py` | Grades a brand.json across idea, symbol, routes, colour, five defaults, type, culture, tests, voice |
| `scripts/render.py` | brand.json to brand board PNG, 16-page brand book PDF, page previews and tokens.css |
| `assets/data/ghana-colour-map.json` | 17 Ghanaian brands' measured colours, 9 December 2026 |
| `assets/data/font-coverage.json` | 22 open fonts checked for West African letters and signs |
| `assets/fonts/` | Anton, Inter, Space Grotesk, Instrument Serif ([OFL.txt](assets/fonts/OFL.txt)) |
| `examples/offscript/` | Worked example: OffScript, Accra. brand.json, logos, board, book, stress sheet |
| `tests/` | Pipeline test and fixtures that must fail (generic Afro, telco twin) |

## References

[method.md](references/method.md) · [brand-json.md](references/brand-json.md) · [the-idea.md](references/the-idea.md) · [market-research.md](references/market-research.md) · [symbol.md](references/symbol.md) · [colour.md](references/colour.md) · [type.md](references/type.md) · [african-design-library.md](references/african-design-library.md) · [culture-and-rights.md](references/culture-and-rights.md) · [defaults.md](references/defaults.md) · [brand-world-and-voice.md](references/brand-world-and-voice.md) · [applications-africa.md](references/applications-africa.md) · [brand-book.md](references/brand-book.md) · [blind-test.md](references/blind-test.md) · [critique.md](references/critique.md) · [sources.md](references/sources.md) · [naming-record.md](references/naming-record.md)
