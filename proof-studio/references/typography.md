# Typography

Type carries most of the message on a poster or post, so it carries most of the taste too. Codes point to [evidence-ledger.md](evidence-ledger.md).

## Two families

Use one or two type families per piece. Poster guidance from UC Davis and Whitman says the same, and Vignelli built a whole practice on four typefaces total. More families add noise without adding meaning. A single variable family (Archivo, Bricolage, Inter) can give you all the hierarchy you need through weight and width.

The pairings in `compose.py` (`--list`):

| Name | Display + text | Voice |
| --- | --- | --- |
| `swiss` | Archivo + Archivo | Rational, modern, Swiss |
| `editorial` | Fraunces + Inter | Warm magazine |
| `classic` | Libre Caslon Display + Libre Baskerville | Book, heritage, Ogilvy |
| `modern-serif` | Instrument Serif + Inter | Contemporary fashion and culture |
| `loud` | Bebas Neue + Space Grotesk | Events, sport, speed |
| `expressive` | Bricolage Grotesque | Characterful, young |
| `luxe` | Playfair Display italic + Inter | Elegant |
| `grotesk` | Inter heavy + Inter | Neutral, fast, tech |
| `display-serif` | DM Serif Display + Inter | Warm, friendly authority |
| `poster-wide` | Syne + Space Grotesk | Art and culture |

All fonts in `assets/fonts/` are under the SIL Open Font License ([OFL.txt](../assets/fonts/OFL.txt)).

## Typeface personality

Typefaces carry measurable personality traits [T5]. Choose by voice:

- **Serif, high contrast** (Fraunces, Playfair, Caslon): heritage, intelligence, luxury, editorial trust.
- **Grotesque** (Inter, Archivo): neutral, efficient, modern, honest.
- **Condensed caps** (Bebas): urgency, sport, events, distance reading.
- **Wide or quirky display** (Syne, Bricolage): culture, youth, art.

Do not pick a face because it is fashionable. Pick it because it sounds like the client speaking.

## Sizes that work

For social graphics, design at 1080 px wide and remember a phone shows that at about 390 CSS px. So text shrinks to about 36% of its pixel size.

| Role | On a 1080-wide post | On the phone |
| --- | --- | --- |
| Display | 90 to 400 px | 32 to 140 px |
| Support | 34 to 60 px | 12 to 22 px |
| Smallest essential text | 34 px or more | about 12 px |
| Fine print (non-essential) | 26 px or more | about 9.5 px |

This follows the readability finding that bigger text reads better online [T2] and the mobile body-text guidance of 16 px minimum for sustained reading. Feed graphics are glanced, not read, so keep words few rather than shrinking them.

For print posters, size headlines by viewing distance [T7]:

| Distance | Minimum letter size |
| --- | --- |
| 2 m (6 ft) | 30 pt |
| 3 m (10 ft) | 48 pt |
| 3.7 m (12 ft) | 60 pt |
| 4.3 m (14 ft) | 72 pt |

Proof at full size and walk past it.

## Line length and leading

- Body text: about 45 to 75 characters per line [T4]. Ogilvy ran 35 to 45 characters per column for ads.
- Leading: about 1.3 to 1.45 for body; extremes in either direction hurt [T3].
- Display leading: tight, 0.8 to 1.0. Large type looks loose at normal leading.
- Tracking: tighten display slightly (minus 2 to 4%); open small caps and labels (plus 4 to 16%).

## Serif or sans

There is no general legibility winner [T6]. Ogilvy preferred serif body copy because readers are used to it in books and newspapers [O5]; that is a familiarity argument, which still holds for long print copy. On screens and posters, pick by voice.

## Craft details that separate professional work

- Real quotes and apostrophes, not straight marks (`compose.py` converts them).
- No widow: keep the last two words of a headline together (`compose.py` does this) and use `text-wrap: balance` for display lines.
- Lining figures for prices and dates; use tabular figures only in tables.
- Optical alignment: large quotes and round letters hang slightly outside the margin. Der Film's title sits 0.4% from the left edge, with the "d" bleeding.
- Break lines by sense, not by width: "Skin first. | Make-up second." Use `|` in briefs for a manual break.
- Never fake bold, italic or small caps. Never stretch or squash type.
- One alignment per group. Centred for symmetric layouts, flush left for most others, flush right only to answer a flush-left element or a gaze.
- All caps only for short labels or condensed display faces, and add tracking.

## Lettering as image

The 2023 TDC lettering winners (Zizi, Slam, Berezil, CABF) make the word the picture: one word filling the frame, tiny facts at the edges. The scale contrast is extreme (about 48 to 1 for Zizi). Use `type-image` with a short word and give the facts their own clean edge positions. Custom lettering is also how studios like Sagmeister & Walsh make a brand ownable.
