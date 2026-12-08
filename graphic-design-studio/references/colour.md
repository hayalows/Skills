# Colour

Colour gets noticed first and argued about most. Treat it like Otl Aicher did: not a question of taste or trend, but of argument. Codes point to [evidence-ledger.md](evidence-ledger.md).

## Contrast

Text must be readable. Use the WCAG ratios as the floor [T1]:

- Normal text: 4.5:1 or more.
- Large text (display, or about 24 px or more on the phone): 3:1 or more.
- Meaningful graphics and button edges: 3:1 or more.

`scripts/lint.py` measures contrast on the rendered pixels, which catches text over photographs. `scripts/analyse.py` reports the palette and brightness.

## Limited palettes

Award posters repeatedly use two or three colours: black and white, fluorescent green and black, red, black and white (TDC 2023). Poster guidance agrees: two or three colours. A small palette:

- makes one accent findable [C14, K4];
- reads as confidence and system;
- lets a series vary without losing identity.

A working formula: one ground, one ink, one accent. Use the accent for one job only (the action, or the key fact).

The palettes in `compose.py` each carry a one-line reason (`--list`). Examples:

| Palette | Ground / ink / accent | Reason |
| --- | --- | --- |
| `midnight-signal` | near-black / warm white / red | Der Film: light type on dark, one signal colour for facts |
| `paper-ink` | warm paper / ink / vermilion | Editorial trust; black on light reads fastest |
| `signal-red` | red field / off-white | One owned colour becomes a distinctive asset |
| `cobalt-sun` | blue / white / yellow | Blue reads competent and trustworthy [K1, K2]; yellow is the action |
| `kumasi-market` | warm ground / ink / gold, green, red accents | Local colour memory used as accents, not stripes |
| `night-lime` | black / white / lime | High-contrast award poster palette |

## What colours mean, carefully

- Red tends to read exciting, blue competent, and saturation and brightness amplify these readings [K1].
- Blue raised trust more than red in three studies [K2].
- Meanings shift by culture: warm hues and contrast helped engagement in the US and hurt it in Indonesia [K3]. In Ghana, red is also a colour of mourning in some contexts; gold, green and red carry national meaning. Ask the client and check the audience.
- On Instagram, brighter images show small positive correlations with engagement and very high saturation a slight negative one. Correlations only.

Colour meaning is weaker than colour consistency. A brand that always uses its colour builds memory [B5, B6]. A brand that changes colour every post builds nothing.

## Working with photographs

- Sample the ground or accent from the photo (the `studio-profile-left` example sits on its own ochre background), or choose a deliberate opposite.
- Put text on the quietest region, and add a gradient shade only where the text sits. `photo-gaze` shades the text side and the bottom.
- Duotone or monotone the photo when it fights the type.

## Texture

Texture and warmth are a named 2026 direction (Creative Bloq) and grain appeared in Adobe's 2025 trend list. A light grain (`options.grain` 0.04 to 0.08) makes flat digital colour feel printed. Keep it off small text on phones if it lowers contrast.
