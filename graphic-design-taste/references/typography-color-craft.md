# Typography, Color Architecture, Surface Craft, and Anti-Slop Audit

Measurable standards that separate high-end agency design from default Canva templates and generic AI-generated graphics.

## 1. High-End Typography Systems

### Modular Type Scales

Linear size steps (`12, 16, 20, 24`) feel over-spaced at small sizes and flat at display sizes. Multiply a base size by a harmonic ratio instead ([Tim Brown, A List Apart](https://alistapart.com/article/more-meaningful-typography/), [Typescale](https://typescale.com/)):

| Ratio | Name | Steps from `16 px` Base | Primary Use |
| :--- | :--- | :--- | :--- |
| **1.250** | Major Third | `16, 20, 25, 31, 39` | Clean UI, compact brochures, LinkedIn slides |
| **1.333** | Perfect Fourth | `16, 21, 28, 38, 51` | Editorial layouts, multi-paragraph flyers |
| **1.414** | Augmented Fourth (Root 2) | `16, 23, 32, 45, 64` | High-contrast posters (matches A-series paper) |
| **1.618** | Golden Ratio (Phi) | `16, 26, 42, 68, 110` | Monumental hero titles, exhibition posters |

- **Display-to-Body Jump**: Skip intermediate steps on posters and social graphics. Maintain a **2.5x to 4x** ratio between main display headline and body text, capped at **3 distinct size tiers** ([Smashing Magazine](https://www.smashingmagazine.com/2022/10/typographic-hierarchies/)).

### Micro-Typography Rules

- **Display Headlines (`32 px` to `120 px+`)**: Apply negative tracking (`-0.01em` to `-0.03em`; up to `-0.04em` on huge poster titles) and tight leading (`0.95` to `1.1`) so multi-line titles lock into one unified visual shape ([Typography Master](https://www.typographymaster.com/guide/kerning-tracking-letterspacing)).
- **Body Copy**: Set leading to `1.20` to `1.45` in print and `1.35` to `1.55` on screens ([Butterick's Practical Typography](https://practicaltypography.com/line-spacing.html)). Never add positive tracking to lowercase body paragraphs.
- **Uppercase Eyebrows, Kickers & Small Caps**: Add `+0.05em` to `+0.12em` tracking (up to `+0.15em` to `+0.18em` on `10 to 12 px` micro labels) so consecutive capitals breathe ([Butterick - Letterspacing](https://practicaltypography.com/letterspacing.html)).
- **Line Length (Measure)**: Keep body paragraphs between **45 and 75 characters per line**. Cap poster headlines at **3 to 6 words**.
- **Optical Margin Alignment (Hanging Punctuation)**: Hang opening quotes, hyphens, and wide overhang caps (`T`, `V`, `W`, `Y`) slightly outside the text box edge so vertical margins read straight ([CreativePro](https://creativepro.com/typetalk-hung-punctuation-optical-margin-alignment/)).
- **Orphans, Widows, and Rivers**: Eliminate single-word stragglers via nonbreaking spaces, subtle copy edits, or tiny tracking adjustments. Never justify text without proper hyphenation; default to flush-left ragged-right on social tools and web layouts ([Butterick - Justified Text](https://practicaltypography.com/justified-text.html)).
- **Hygiene**: Enable optical/metric kerning, use true curly quotes, never use faux small caps, and avoid combining bold + italic or underlining non-links ([Butterick Summary](https://practicaltypography.com/summary-of-key-rules.html)).

### Typeface Pairing Logic

- **Contrast in Class, Harmony in Proportion**: Pair distinct classifications (high-contrast editorial serif + neo-grotesque sans, or display serif + crisp monospace) that share similar x-height or aperture proportions. Never pair two near-identical sans-serifs ([Google Fonts Knowledge](https://fonts.google.com/knowledge/choosing_type/pairing_typefaces)).
- **Cap at 2 Families (+ Optional Mono)**: Follow Vignelli's discipline (hierarchy via scale, weight, and grid) or modern editorial pairings (for example: *Louize Display* + *GT America* + *GT America Mono*, or *Dashiell* + *IBM Plex Sans*) ([Typewolf](https://www.typewolf.com/louize-display), [Fonts In Use](https://fontsinuse.com/tags/1420/editorial-design)).

## 2. High-End Color Architecture

### 60-30-10 Distribution

- **60% Dominant Neutral / Canvas**: Sets tonal temperature and breathing room.
- **30% Secondary Surface / Structure**: Supports cards, secondary type, and photo grounding.
- **10% Sharp Accent**: Reserved strictly for focal points, primary CTAs, or key data callouts ([DuckColor](https://duckcolor.com/en/learn/blog/golden-color-rules)).

### Tinted Neutrals Over Pure Black and White

Pure `#000000` and `#FFFFFF` create harsh screen halation and look default. Real-world darks and paper carry subtle hue ([Ian Storm Taylor](https://ianstormtaylor.com/design-tip-never-use-black/)):

- **Off-Black (`#0D0D0F`, `#141413`, `#130F30`)**: Can absorb 15% to 50% saturation while reading as deep black, harmonizing with the brand temperature.
- **Warm Off-White (`#F7F5F0`, `#F4F1EA`)**: Just 2% to 5% saturation mimics uncoated editorial paper and cuts glare.

### Contrast Ratios, Simultaneous Contrast, and CMYK Print Safety

- **WCAG 2.2 Minimums**: Normal text `>= 4.5:1` (AAA `7:1`); large text (`>= 24 px` regular or `>= 18.66 px` bold) `>= 3:1` (AAA `4.5:1`) ([W3C WAI SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)).
- **Simultaneous Contrast Trap**: Placing two highly saturated complementary hues of similar luminance together causes vibrating edges. Separate them with neutral breathing space or widen their luminance gap by 40+ points.
- **RGB-to-CMYK Shift**: Roughly 30% of RGB screen colors (especially neon greens, electric blues, bright oranges) clip muddy in CMYK print ([Polotno](https://polotno.com/tools/rgb-to-cmyk)). Soft-proof against the printer's ICC profile (SWOP v2 or FOGRA39) or use Pantone spot inks.

| Print Black Build | CMYK Values | Total Ink | Correct Usage |
| :--- | :--- | :--- | :--- |
| **Flat Black** | `C0 M0 Y0 K100` | `100%` | Small body text and thin rules (prevents misregistration blur) |
| **Rich Black** | `C60 M40 Y40 K100` | `240%` | Large solid black poster backgrounds |
| **SWOP v2 Max** | `C75 M68 Y67 K90` | `300%` | U.S. coated offset maximum ink limit |
| **Registration Black** | `C100 M100 Y100 K100` | `400%` | Never use in artwork (crop marks only) |

## 3. Photographic Art Direction and Surface Craft

- **Figure-Ground Separation**: Check luminance contrast in grayscale first. Over busy photography, use a subtle directional scrim (`0%` to `55%` tinted dark gradient anchored to the text edge) instead of heavy opaque boxes.
- **Single Light Source & Layered Contact Shadows**: Lock one global light angle across the canvas. Replace muddy single gray drop shadows with 3 to 5 layered shadows (tight dark contact shadow + wide soft ambient layers) tinted to the underlying background hue ([Josh W. Comeau](https://www.joshwcomeau.com/css/designing-shadows/)).
- **Subtle Analog Film Grain**: Add a top `50%` neutral gray layer set to `Soft Light` with `3% to 5%` monochromatic Gaussian noise (softened `0.5 px`) to eliminate 8-bit gradient banding and unify composites ([Jake Hicks](https://jakehicksphotography.com/latest-techniques/2016/5/3/adding-analogue-grain-to-a-digital-image-to-reduce-colour-banding)).
- **Editorial Color Grading / Duotone**: Unify disparate photos with one LUT (matching white balance and shadow tint), or map high-contrast grayscale photography into a two-tone brand duotone.
- **Confident Cropping**: Tighten crops to remove background clutter; audit the outer 10% perimeter for awkward edge collisions; give facing subjects open lead room; bleed hero imagery `3 mm` past trim (`5 mm` on A1/A0) in print.

## 4. The Anti-Slop / Anti-AI / Anti-Template Audit Checklist

| Red Flag (Amateur / AI Slop) | Why It Fails | Exact Art-Director Fix |
| :--- | :--- | :--- |
| **Generic neon purple-cyan gradients** | Default AI/SaaS cliché interchangeable across brands | Switch to 60-30-10 tinted neutrals + 1 intentional brand accent |
| **Centered-everything symmetry** | Static, amateur rhythm; weak grid alignment on body copy | Anchor to a flush-left modular grid; reserve centering for short monumental titles |
| **3 to 5+ fonts & drifting weights** | Screams unmanaged template mashup | Strip to 1 to 2 complementary families (+ optional mono) on a locked modular scale |
| **Drop-shadow soup & dark text halos** | Degrades legibility and looks dated | Delete all text shadows; solve contrast with luminance or subtle directional scrims |
| **Floating badges, stickers & swooshes** | Feature clutter that lowers brand attention | Delete every mark that does not clarify hierarchy or meaning |
| **Conflicting light directions** | Breaks realism on cutouts and composites | Lock one global light angle and match contact shadow direction everywhere |
| **Cramped edges & uniform spacing** | Flattens visual grouping and feels cheap | Set outer margins to `8% to 12%` of short edge; make inter-group gaps `>= 2x` intra-group gaps |
| **Everything loud at once** | No clear entry point; eye bounces and leaves | Enforce `2.5x to 4x` display-to-body ratio and pick one unmistakable hero |
| **Micro-typographic slop** | Straight quotes, untracked caps, orphans, justified rivers | Fix quotes, tighten display tracking (`-0.02em`), open caps (`+0.08em`), hang punctuation |

Sources: [Venngage - AI Slop in Design](https://venngage.com/blog/ai-slop-in-design/), [Muzli - 7 Signs of AI Slop](https://medium.muz.li/what-is-ai-slop-in-design-7-signs-and-how-to-fix-each-one-1db15561279e).
