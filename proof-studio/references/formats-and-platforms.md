# Formats and platforms

Specs change. Check the platform's own help page before a paid campaign; the values below were checked in December 2026. Codes point to [evidence-ledger.md](evidence-ledger.md).

## Sizes in compose.py

| Format key | Pixels | Use |
| --- | --- | --- |
| `ig-portrait` | 1080 x 1350 (4:5) | Instagram and Facebook feed. Meta recommends 4:5 for single-image feed ads [A3]. Default. |
| `square` | 1080 x 1080 | Feed, LinkedIn square, carousels |
| `story` | 1080 x 1920 (9:16) | Stories, Reels covers, Status |
| `linkedin` | 1200 x 627 (1.91:1) | LinkedIn landscape |
| `x-post` | 1600 x 900 (16:9) | X, slides |
| `pinterest` | 1000 x 1500 (2:3) | Pinterest standard pin [A5] |
| `youtube-thumb` | 1280 x 720 | Thumbnails |
| `flyer-a5` | 1748 x 2480 | A5 flyer at 300 ppi |
| `dl-flyer` | 1240 x 2480 | DL flyer proportion |
| `a4`, `a3` | 2480 x 3508, 3508 x 4961 | Posters and notices at 300 ppi |
| `poster-50x70` | 2362 x 3307 | 50 x 70 cm proportion |

Any size: `"format": {"w": 1500, "h": 500}`.

For print, add 3 mm bleed on every side and keep text 5 mm inside the trim. Export a PDF from the HTML with your print workflow, or render at `--scale 2` for a sharp PNG.

## Speed of feed

- People spend about 1.7 seconds with a mobile feed item [P11], and can recall feed content after a quarter of a second [P12].
- Meta's checklist: establish context and brand up front, tell the story visually, make text readable with a large clean font and strong contrast, crop tightly [A3].
- So: one message per image, a headline of about 12 words or fewer, and fewer than about 60 words in the image. Put detail in the caption or a carousel. `lint.py` warns past these limits.

## Text size on phones

A 1080-wide image displays at about 390 CSS px on a phone, so text shrinks to about 36%. Keep essential text at 34 px or more on a 1080 canvas (about 12 px on the phone). `lint.py` fails text that lands under about 9.5 px on the phone and warns under 11 px. See [typography.md](typography.md).

## Safe zones

- **Stories:** keep about 14% at the top and 20% at the bottom free of key content, so the profile bar and the call-to-action sticker do not cover it (Meta).
- **Reels covers and video:** also keep the right edge clear for the action rail and the bottom third for captions. The overlay tool shows these zones: `overlay.py design.png out.png --guides safe --platform story`.
- **Profile grid:** Instagram's profile grid crops feed posts to a narrower portrait tile; keep the headline inside the central area of a 4:5 post.

## Carousels

- The carousel format raised readers' sense of control, which raised engagement [A2].
- LinkedIn calls 3 to 5 cards the sweet spot; put the value or call to action on the last card [A4].
- Card 1: the hook (a big number, a question, a bold line). Cards 2 to 4: one point each. Last card: the action and the brand.
- Keep the grid and type fixed across cards; change one element per card so swiping feels like progress.

## Platform notes

- **Instagram and Facebook:** 4:5 for feed; show the brand; contrasting readable text; tight crop [A3]. The old "20% text rule" was retired; it is not a rule now, but less text still reads faster.
- **LinkedIn:** large images beat thumbnails (up to 38% higher CTR, LinkedIn's figure); headlines under 150 characters; a clear CTA [A4].
- **Pinterest:** 2:3; the first 40 characters of the title show; combine lifestyle and clear product images; direct CTA such as "Shop now" when the goal is purchase [A5].
- **WhatsApp Status:** same as Stories, 9:16. People view these in quick taps; one line, one image.
- **Printed flyers:** they are held at arm's length and read for longer. You can carry more facts, but keep the three-level hierarchy.

## Exports

- PNG for type-heavy graphics; JPEG at quality 85 to 90 for photographs.
- sRGB colour for screens. For print, convert with the printer's profile and proof.
- Name files by platform and date: `kdw-talk-ig-portrait-2027-03-01.png`.
