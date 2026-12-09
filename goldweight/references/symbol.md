# The symbol: one meaning you can say out loud

## The rule

If you have to explain the mark with "it represents growth and connection", it has no meaning yet. Go back to the sentence. A good mark can be described in one breath:

- "A loaf cut by the tide." (Tobi's bakery example)
- "Five minutes cut out of the hour." (Tobi's rota app example)
- "One f stepped out of line: the friend who steps up." (OffScript)

## Ways in

1. **Find the fact that has a shape.** Two bakes a day becomes a loaf cut in two. Five minutes becomes a slice taken from a clock.
2. **Do letter surgery.** Take one letter of the name and change it so it carries the idea. OffScript's flipped f is this kind of mark. Surgery keeps the name readable and makes the word yours.
3. **Build from geometry.** Circles, squares and their halves and quarters on a grid. Marks built from simple parts can be drawn from memory and redrawn by a sign painter.
4. **Borrow a grammar, not a motif.** African visual systems teach construction methods (strip-weaving rhythm, line around a dot grid, cut-and-shift, enclosure and repetition). Use the method to make an original mark. See [african-design-library.md](african-design-library.md).

## Construction

- Draw on a grid. Record the grid unit, the parts and the angles in `brand.json` (`symbol.story`) or in the book.
- Use whole-number relationships where you can (1:2, 2:3, 45 and 90 degree cuts). They are easier to redraw.
- Keep strokes heavy enough to survive 16 px and photocopying.
- Make a one-colour version first. Colour comes after the shape works.
- If the mark has a detail that fails small, design a companion mark for small sizes, and keep the full mark for everything else.

## Tests

Run `scripts/stress_test.py logo.svg --out out/stress`. The mark must survive:

| Condition | Why it matters here |
| --- | --- |
| 16 and 32 px | browser tabs, app icons, tiny social avatars |
| Photocopy | flyers and church bulletins are still copied in bulk |
| Sun fade | flex banners and painted walls bleach in months |
| WhatsApp circle, heavy JPEG | WhatsApp profile and status are a main storefront for Ghanaian small businesses |
| One colour | screen print, embroidery, rubber stamps, engraving |
| Reversed | dark uniforms, night events, dark mode |
| Hand-painted | many shop signs are painted by hand from a small reference |

Also check: can someone describe it on the phone? Can a sign painter copy it from a WhatsApp photo?

## Cliches to avoid

Generic everywhere: lightbulb, gear, handshake, globe, swoosh, rocket, abstract blob, letter in a circle.

Generic for Africa: the outline of the continent, a mask, a baobab at sunset, a drum, a random Adinkra symbol chosen for its look, a kente border. `check_brand.py` counts these as features of the generic Afro default (see [defaults.md](defaults.md)).

## Working with an existing mark

Respect what the owner already has. OffScript's owner asked for the original logo to be used as is, flipped f at its exact angle, full stacked lockup. Goldweight gives such a mark a meaning, a system and tests. It does not redraw it without being asked. Any change, such as a small-size companion mark, is a proposal labelled for the owner to approve.

For the wider research on logos (recognition, distinctive assets, simplicity), see Proof Studio's [brand-identity-and-logos.md](../../proof-studio/references/brand-identity-and-logos.md) if that skill is installed beside this one.
