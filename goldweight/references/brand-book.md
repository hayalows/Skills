# The brand board and the brand book

A studio hands over two things: a board people can see at a glance, and a book people can work from.

## The board (one image)

`render.py` draws it at 1600 px wide and 2x pixels:

1. The idea: the sentence, with the key phrase in the accent, and the logo.
2. The symbol, its spoken meaning and its story.
3. The colour: ratio bar, values and the measured reason.
4. The type: each role set in the real font.
5. The brand world: stickers, voice lines and the pattern built from the symbol.
6. The brand in use: real touchpoints, plus the three rules.

Use the board for the client presentation and for the blind test.

## The book (16 pages, A4 landscape)

| Page | Content |
| --- | --- |
| 1 | Cover |
| 2 | The idea, with every fact and its source |
| 3 | Three directions, the chosen one marked, and why |
| 4 | The symbol and its meaning |
| 5 | Clear space, minimum size, small-size plan |
| 6 | Versions (primary, reversed, on accent) and four don'ts |
| 7 | Colour values, ratios and a contrast table |
| 8 | The market: every measured competitor colour by hue, with distances |
| 9 | Type, with the African language check for each font |
| 10 | Voice: is, is not, lines |
| 11 | Brand world: the pattern and the rules |
| 12 | In use |
| 13 | In use in the local market |
| 14 | Stress test sheet |
| 15 | Culture and rights |
| 16 | The checker's results at the time of rendering |

The book is the same bones as the 1976 NASA Graphics Standards Manual and every serious guideline since: idea, logo, colour, type, world, use. Pages 8, 9, 13, 14 and 15 are what Goldweight adds for African markets.

## Handover folder

```
out/
  board.png        the brand board
  book.pdf         the brand book
  tokens.css       colour and font tokens
  stress/          stress sheet and each condition
  pages/           PNG previews of each book page (with --pages)
logo-*.svg         vector logo files (never raster-only)
brand.json         the source of truth
```

Add a short handover note: what was decided, what is a proposal for the owner to approve, what is still a placeholder, which warnings remain and why.
