# Type Library: licensed faces with a point of view

Every family here is published in the [google/fonts](https://github.com/google/fonts) repository under the SIL Open Font License or Apache 2.0, so it can be used in brand work, embedded in PDFs and shipped with a handover. `fonts.py` reads the designer and licence from the repository at fetch time and saves the licence file beside the fonts. Read it before redistributing.

```bash
python creative-studio/scripts/fonts.py fetch "Instrument Serif" "Familjen Grotesk" --out work/fonts
python creative-studio/scripts/fonts.py info "Danfo"
```

The fetch writes `fonts.css` with `@font-face` rules (variable axes included) and `fonts.json` with designer, licence and source. Link `fonts.css` from book or application HTML and `book.py` will embed the real faces in the PDF.

Commercial faces (Söhne, GT, Grilli, Commercial Type and so on) are often the right choice for a real client. Recommend them by name when they fit, note the licence cost, and use a library face here as the working stand-in. Never distort a font and call it custom.

## By voice
| Stance | Families | Notes |
|---|---|---|
| Crisp, high-contrast serif | Bodoni Moda, Gloock, Instrument Serif, Libre Caslon Display, Prata | Editorial authority. Needs size; thin strokes vanish small. |
| Warm or wonky serif | Fraunces, Young Serif, Newsreader, Besley, Brygada 1918, Petrona | Fraunces has SOFT and WONK axes: one face can go from bookish to playful. |
| Grotesk for extreme sizes | Schibsted Grotesk, Familjen Grotesk, Instrument Sans, Host Grotesk, Geist, Hanken Grotesk | Plain faces that look designed when set huge and tight. |
| Condensed poster | Big Shoulders Display, Sofia Sans Extra Condensed, League Gothic, Antonio, Archivo (width axis) | Stacks, signage, menus on walls. |
| Wide or extended | Unbounded, Syne, Krona One, Archivo (wide), Anybody, Bricolage Grotesque | Calm, architectural, takes horizontal space. |
| Mono and utility | IBM Plex Mono, JetBrains Mono, DM Mono, Martian Mono, Fragment Mono, Geist Mono | Tickets, receipts, labels, data. |
| Slab and vernacular | Zilla Slab, Alfa Slab One, Rokkitt, Bitter, Danfo, Ultra | Sign-painter energy. Danfo is from Afrotype, inspired by vinyl sticker lettering on Lagos buses, with an ELSH axis. |
| Variable and kinetic | Roboto Flex, Anybody, Bricolage Grotesque, Recursive, Climate Crisis, Danfo, Ojuju | Axes that can carry meaning (weight as heat, width as time). Climate Crisis has a YEAR axis. Ojuju is from Ụdị Foundry. |
| Text faces | Newsreader, Literata, Source Serif 4, Spectral, Instrument Sans, Figtree, Atkinson Hyperlegible Next, Public Sans, IBM Plex Sans, Schibsted Grotesk, Onest | For reading. Atkinson Hyperlegible Next for maximum legibility. |

## Pairing rules
- Pair by contrast of job, not by similarity. A loud display and a quiet text face.
- Match proportions where they meet: x-heights that sit well together on one line.
- One family with a wide range (weights, widths, optical sizes) can be a whole system.
- Test every candidate in the real name, a real headline, a real price with the local currency sign, and a 9 pt caption, before choosing.

## Lettering instead of a font
When the name is the mark, draw it. Use Logo Design Intelligence and its [Custom Lettering Lab](../../logo-design-intelligence/references/custom-lettering-lab.md). A library face can be the starting skeleton only if its licence allows modification and the result is substantially redrawn.
