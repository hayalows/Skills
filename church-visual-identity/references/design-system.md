# Visual design specifications

## Type and hierarchy

The public [Church Communication Guide 4.2.4](https://guide.churchofjesuschrist.org/4-2-4-typography?lang=eng) identifies serif McKay Pro and sans Zoram. The shown specimens include McKay Pro Italic and Zoram Book and Semibold. Zoram superseded Helam in the institutional guide. Current live web CSS declares Ensign:Sans and Ensign:Serif, with platform fallbacks. Publication font metadata from March 2025 and December 2026 shows specific fonts in individual editorial products, including Helam and Dots in youth print. These are scoped implementations. They do not grant permission to use those fonts outside those products.

| Context | Recurring design choice | Adjustment |
| --- | --- | --- |
| Sacred or formal | Serif title or formal quote, generous type area, quiet metadata. A formal address may use heavy sans as in LIA-05. | Pair long lines with a clear field. Put practical details outside sacred imagery. |
| Regional public invitation | Familiar phrasing, enough scale for the main ask, details in a clear reading group. | Give a focal gesture room and supply a cue for a first-time visitor. |
| Youth and FSY | Strong short lines, pronounced changes of size or weight, distinctive tight crop or editorial device. | Keep logistics on a stable axis. Aim visual action at a real activity or an actual idea. |
| Community and news | Heading and caption separate from real events. Candid photos may do the narrative work. | Keep the image unobstructed at phone size and confirm the reporter’s facts. |

Check actual line breaks, kerning of visible pairs, tracking at the output size, unobstructed ascenders/descenders and separation between main and supporting messages. Measure optical edges on hard left aligns and remove isolated trailing words. Verify local-language glyphs, punctuation, accents and capitalization. In an independent 1080 px social draft, start near 80–150 px for headlines, 36–48 px for a short action and 25–32 px for secondary labels. Crop and actual proof decide whether these fit. No evidence establishes those numbers as institutional requirements.

## Composition measurements

The [print and digital grid guidance](https://guide.churchofjesuschrist.org/4-2-8-grid?lang=eng) divides trimmed print width and height into ten parts and permits half units. Digital examples use responsive grids, typically 12 columns with four on small phones. The December 2026 publication has repeats and exceptions outside a rigid single grid.

| Reference | Measured value | Reading implication |
| --- | --- | --- |
| LIA-01 | Full-bleed art starts at 23.0% of trim height and fills 77.0% | A protected title area keeps texture outside cover lines |
| LIA-05 | Main painting takes 51.4% of width; title left at 62.1%; 34 pt type with 36 pt baseline step | The text occupies its own plane with a 10.7%-width gap from art edge |
| LIA-14 | Hero begins at 40.3% of trim width and ends at 59.7% of trim height; heading starts 6.7% from left | The title can govern the complete spread without overlaying the painting |
| YTH-19 | Display type 100 pt, 16.8% of width, with 90 pt baseline steps; body axis at 37.1% | Overscale can fit youth editorial when title and body work on different axes |
| Guide 4.2.7 live HTML | 1363×936 viewport, 672 px column; H1 42 px / 50.4 px at 700, H2 32 px / 38.4 px at 300, body 16 px / 22.4 px at 400 | Web typography makes headings and paragraphs clear independently of imagery |

Use [the benchmark breakdown](../benchmarks/README.md) and visual corpus for exceptions, measured ink or span distinctions and page locators. Responsive graphics need channel-specific crops. Reserve negative space by deciding which focal subject needs room to face or move in, then set one deliberate alignment for the supporting information.

## Color

Use the [Section 4.2.5 chart](https://guide.churchofjesuschrist.org/4-2-5-colors?lang=eng), which labels an expanded print palette as proposed in its chart header. [Palette data](palette.csv) records field values printed in the Second Edition copy, including the seasonal rows and CMYK, RGB, HEX and coated/uncoated Pantone. Treat the chart header and the current release status separately. Confirm approved channel, print vendor and campaign before using values in institutional output. Printed HEX and RGB fields disagree on a handful of swatches. Preserve both as printed and verify intended channel values. For example Christmas Red agrees at #D50032 and RGB 213, 0, 50, while Christmas Deep Red is flagged in the table. Never equate a metallic spot with a screen color.

Choose dominant field, legible ink and restrained accent. Formal guide examples tend toward deep rich tones and fewer simultaneous accents. Youth editorial can use a strong chromatic field behind a clear subsection. Use a distinct color at an actual change of meaning. Estimate proportions with cluster areas from rendered copies. A charcoal field with a small yellow accent can express light without a glowing effect. A screen palette estimate is separate from a reference swatch. For web accessibility aim for WCAG 4.5:1 body and 3:1 large text as applicable. Check raster backings under actual letters. Verify foreground in grayscale and test print conversion with the target ICC profile.

## Image and graphic choices

Use [4.2.6 imagery guidance](https://guide.churchofjesuschrist.org/4-2-6-imagery?lang=eng) and the current rights scope. Prefer lived, consented actions. Frame gestures and surroundings at the scale needed for the story. Let context and subject depth keep candid images specific. Use current authorized portraits for official portraits. Choose approved sacred art when needed and verify the specific use and credit. Keep sacred settings, protected ordinances and private or young subjects within applicable rules. For fictional illustration, record the source and avoid an implied real event. For illustration style, either use a coherent repeatable technique or assign a distinct function to deliberate shifts.

Use [light graphic analysis](light-graphic.md) for the protected device. Local studies can express similar themes using completely original visual forms.
