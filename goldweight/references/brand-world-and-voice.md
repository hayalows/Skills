# Brand world and voice

The brand world is everything around the logo: the pictures, patterns, shapes, textures and words. Test: cover the logo. Do the pieces still look like one family?

## Build the world from the symbol

- **Pattern from the mark.** Repeat the symbol, or a part of it, on a grid, then break the rule on purpose in a few places (the Kuba principle of planned improvisation). OffScript's pattern is rows of upright f letters with one flipped out of line. `render.py` draws it in code (`world.pattern: "flipped-f"`); add your own pattern function the same way.
- **Shapes from the construction.** If the mark is a circle cut in two, every frame, sticker and crop can use that cut.
- **One surface move.** One clear move across everything: a gradient that breaks into the accent, a hard ink shadow, a torn edge, a strip rhythm. One, not five.
- **Grain and texture.** Use them only if they come from the idea (a bakery's flour dust, a printer's halftone). Never as default decoration.

## Images

- Write a short image direction: subject, light, angle, colour treatment, what never appears.
- Duotone or tinted photos in the brand colours tie mixed photography together and hide cheap-camera noise.
- Light dark skin properly (see [culture-and-rights.md](culture-and-rights.md)).
- If there are no photos yet, leave picture slots with labels. Never fill them with stock images that pretend to be the client.

## Voice

Write three traits in `voice.is` and three boundaries in `voice.is_not`. Then write five real lines the brand would say (`voice.lines`). The lines become stickers, captions and props.

| Trait | Is | Is not |
| --- | --- | --- |
| Example: cheeky | teases like a friend | mean, mocking a person |
| Example: short | one breath per line | cryptic |

### Language and code-switching

Many Ghanaian brands speak in English and also in Twi, Ga, Ewe, Hausa or Pidgin. Decide on purpose:

- Which languages, and where (signage, social, packaging, adverts).
- Who checks every non-English line. A native speaker reviews every line before print; machine translation is not enough.
- Whether the brand fonts can set those languages (see [type.md](type.md)). If not, the fallback font is named.
- Spelling standards: Twi has Asante, Akuapem and Fante varieties with different spellings. Pick one for the brand and keep to it.

### Copy hygiene

- Write in plain words. Short sentences.
- No invented numbers, testimonials or awards. Use brackets for anything the client must supply: `[PRICE]`, `[DATE]`, `[MERCHANT NUMBER]`.
- Prices in Ghana use the cedi sign: `GH₵ 50` or `₵50`, as the client prefers, set in a font that has the sign.
