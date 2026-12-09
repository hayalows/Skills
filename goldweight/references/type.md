# Type: fonts that can speak the market

## Roles

Use two families, three at most.

| Role | Job |
| --- | --- |
| Display | The voice in headlines and the name. Carries the personality. |
| Accent (optional) | A contrasting aside: an italic serif with a condensed sans, for example. |
| Body | Dates, prices, directions, contracts. Must be plain, readable and complete. |

Prefer open-licence fonts (SIL Open Font License) so the client can install them anywhere and so can their printer. Record the licence.

## The African language test

A brand for Ghana must be able to print `GH₵ 50` and a Twi or Ewe greeting correctly. Many popular fonts cannot. Run:

```bash
python3 scripts/glyph_check.py MyFont.ttf --sets ghana
python3 scripts/glyph_check.py MyFont.ttf --sets nigeria,wolof
python3 scripts/glyph_check.py MyFont.ttf --text "Akwaaba! GH₵ 50. Ɛyɛ."
```

Sets included: the cedi and naira signs; Akan (Twi, Fante): Ɛ ɛ Ɔ ɔ; Ga: plus Ŋ ŋ; Ewe: Ɖ ɖ Ƒ ƒ Ɣ ɣ Ʋ ʋ and tone marks; Dagbani: plus Ʒ ʒ; Hausa: Ɓ ɓ Ɗ ɗ Ƙ ƙ Ƴ ƴ and the apostrophe ʼ; Yoruba: Ẹ ẹ Ọ ọ Ṣ ṣ with combining tone marks; Igbo: Ị ị Ọ ọ Ụ ụ Ṅ ṅ; Wolof; and samples of the Ge'ez, Tifinagh, N'Ko, Adlam, Vai and Arabic scripts.

A pass means every character is in the font's character map. It does not mean the letters are well drawn. Set a sample and look.

## Measured coverage (9 December 2026)

Full font files from the Google Fonts repository, checked with `glyph_check.py` against the Ghana, Nigeria and Wolof sets. Raw data: [`assets/data/font-coverage.json`](../assets/data/font-coverage.json).

| Font | ₵ ₦ | Akan, Ga | Ewe | Dagbani | Hausa | Yoruba | Igbo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Anton | yes | yes | yes | yes | yes | yes | yes |
| Inter | yes | yes | yes | yes | yes | yes | yes |
| Montserrat | yes | yes | yes | yes | yes | yes | yes |
| Noto Sans, Noto Serif | yes | yes | yes | yes | yes | yes | yes |
| Space Grotesk | yes | no | no | no | no | yes | yes |
| Work Sans | yes | no | no | no | no | yes | yes |
| Plus Jakarta Sans | yes | no | no | no | no | yes | yes |
| Libre Franklin | yes | no | no | no | no | yes | yes |
| IBM Plex Sans | yes | no | no | no | no | no | no |
| Archivo | yes | no | no | no | no | yes | no |
| Fraunces | yes | no | no | no | no | no | no |
| Bricolage Grotesque | yes | no | no | no | no | no | no |
| Instrument Serif | no | no | no | no | no | no | no |
| Poppins | no | no | no | no | no | no | no |
| DM Sans, Sora, Syne, Outfit, Bebas Neue | no | no | no | no | no | no | no |
| Playfair Display, Manrope | no | no | no | no | no | no | no |

"no" means at least one letter in the set is missing. Wolof passed in all but Poppins.

What this means in practice:

- Poppins, popular with Ghanaian brands and two of the measured Accra event brands, cannot set the cedi sign. Prices fall back to another font.
- Fonts that miss Ɛ and Ɔ cannot set Twi, Fante or Ga headlines. If the brand will ever say "Akwaaba, ɛyɛ" in its own voice, the display face needs them.
- Fonts update. Re-run the check on the exact file you ship.

## When a font fails

1. Choose another font that passes.
2. Or keep it for English only and name a fallback for local-language copy in `brand.json` (`type.body.fallback`). Choose a fallback with similar width and weight. Inter and Noto Sans pass every Latin set tested.
3. Never let the system fallback decide. It changes from phone to phone.

## Scripts beyond Latin

Ge'ez (Amharic, Tigrinya), Tifinagh (Amazigh), N'Ko, Adlam (Fulani), Vai and Arabic need dedicated families. The Noto project covers them (Noto Sans Ethiopic, Noto Sans Tifinagh, Noto Sans NKo, Noto Sans Adlam, Noto Sans Vai, Noto Sans Arabic or Noto Naskh Arabic). Check with `--sets scripts`. Pair them by weight and height with the Latin face, and have a native reader check every line.

## Lettering from the street

Ghana's hand-painted signs, trotro slogans and barbershop boards are a living lettering tradition. They can inspire custom lettering for a wordmark. Commission or credit a sign painter when you use the style, rather than imitating a living artist's hand.
