---
name: graphic-design-taste
description: Art-direct, design, critique, and justify high-end graphic design for social media graphics, carousels, static ads, posters, flyers, and brand identity visuals using research-backed composition, visual perception science, classic advertising architecture, and agency-grade typography and color craft. Use whenever the user asks to design, art-direct, plan, lay out, critique, improve, or explain a social media graphic, Instagram or LinkedIn carousel, static ad, event or commercial poster, flyer, quote card, stat graphic, or brand visual system, or asks for high-end human design taste and evidence-backed layout rationales.
---

# Graphic Design Taste

An evidence-backed art direction system for producing and critiquing agency-grade social media graphics, posters, flyers, and brand identity visuals. Every layout decision is grounded in structural geometry, eye-tracking and perception science, classic advertising precedent, and measurable typographic and color craft.

## When to Use

- Designing or art-directing social media graphics, static ads, Instagram or LinkedIn carousels, quote cards, and data visuals.
- Designing or structuring event, commercial, cultural, or community posters and flyers for print or mobile distribution.
- Critiquing an existing graphic, fixing template or AI-looking layouts, or elevating a draft to agency taste.
- Explaining to a client or team why a specific layout, ratio, visual crop, typeface, color palette, or CTA placement works using empirical research and master precedent.
- Extending a brand identity into flexible, repeatable social and poster systems without rigid template monotony.

## Reference Map

Read this file first, then load only the reference files needed for the current task:

- Grid systems, ratios, optical balance, platform safe zones, and print specs: `references/grids-and-composition.md`
- Eye-tracking, Gestalt rules, whitespace signaling, cognitive load, and client-ready citations: `references/perception-and-conversion.md`
- Classic ad teardowns (Ogilvy Rolls-Royce, DDB VW, Apple, Nike, Economist), master designers, and 12 named layout archetypes: `references/masters-and-archetypes.md`
- Modular type scales, micro-typography, tinted neutrals, WCAG contrast, CMYK print blacks, surface craft, and Anti-Slop Audit: `references/typography-color-craft.md`
- Carousel architecture, static ad anatomy, 3-tier poster hierarchy, brand system bridges, and 5 agency critique tests: `references/social-posters-brand.md`
- Deterministic math and contrast/image verification CLI: `scripts/design_spec_audit.py`

## Core Workflow

### Step 1: Lock the Brief, Format, and Single Goal

Before choosing visuals or fonts, define four constraints:

1. **Primary Job**: Pick one communication goal (authority, urgency/conversion, luxury/prestige, storytelling/education, event promotion, or product spotlight). Never optimize one graphic for two conflicting goals.
2. **Viewing Context and Exact Canvas**: Lock dimensions, safe zones, and viewing distance up front (`1080x1350` 4:5 portrait default for Instagram/LinkedIn feeds; `1080x1920` 9:16 with top 14% / bottom 35% / side 6% safe zones for Stories/Reels; `210x297 mm` A4 or `297x420 mm` A3 with `3 mm` bleed at 300 DPI for print).
3. **One Core Message and One CTA**: Cap top-level visual chunks at 3 to 4 (Cowan's working-memory ceiling) and restrict action to a single primary CTA (Hick's Law). Cut half of the client's raw copy before laying out the frame.
4. **Target Audience Action**: State what the viewer must feel, understand, and do within 2 to 3 seconds.

### Step 2: Select a Layout Archetype and Grid Structure

Never start from a blank canvas with arbitrary centered alignment. Pick one structural archetype from `references/masters-and-archetypes.md` and lock it to a grid from `references/grids-and-composition.md`:

| Communication Goal | Primary Archetype | Grid & Ratio | Target Negative Space | Core Scientific Driver |
| :--- | :--- | :--- | :--- | :--- |
| **Authority & Trust** | Vignelli Unigrid or Swiss Modular Grid | 6- or 12-col Swiss grid; Root 2 (`1:1.414`) or axial symmetry at 46% optical center | 35% to 45% | Processing fluency (Reber & Schwarz 1999) + vertical/orthogonal order |
| **High-Consideration Persuasion** | Ogilvy Editorial Split | 2/3 top visual + 1/3 bottom headline and narrow 35-45 char columns | 30% to 40% | Editorial mimicry + caption/headline readership multipliers |
| **Challenger / Pattern Interrupt** | Bernbach Whitespace Spotlight or Economist Wit Card | 3- or 6-col grid; radical void + visual-verbal tension | 55% to 70% | Von Restorff isolation (Hunt 1995) + low feature complexity |
| **Luxury & Prestige** | Gallery Proof Frame or Bernbach Spotlight | Golden Ratio (`1:1.618`) or progressive margins; single sculptural subject | 55% to 70% | Whitespace prestige signaling (Pracejus, Olsen & O'Guinn 2006) |
| **Urgency & Promo Conversion** | Bass Symbolic Metaphor or Performance 5-Job Static | 4- or 8-col grid with 1 intentional diagonal or margin bleed | 25% to 35% | Kinetic diagonal tension + isolated single accent CTA |
| **Event Poster / Flyer** | Swiss Modular Poster or Scher Typographic Takeover | 6- or 8-col modular grid (8 or 20 fields); 8% to 12% outer margins | 40% to 50% | 3-tier viewing-distance hierarchy + high display-to-body scale jump |
| **Multi-Slide Education** | Carousel Narrative Sequence (shared flowlines) | 6-col modular grid on 4:5 canvas; continuous artboard bridges | 35% to 50% | Layer-Cake scanning (NN/g) + 1 idea per slide pacing |

Run `python3 scripts/design_spec_audit.py grid --format ig_4x5 --cols 6` (or the matching format) to get exact column widths, gutters, margins, and safe-zone coordinates.

### Step 3: Engineer Attention and Action Flow

Apply visual perception mechanics from `references/perception-and-conversion.md` so the eye moves where you intend:

1. **0.0 to 0.25s Salience**: Establish one unmistakable focal point (high figure-ground contrast, low pixel clutter). Strip decorative textures and background noise that raise feature complexity (Pieters, Wedel & Batra 2010).
2. **0.25 to 1.5s Hook**: Anchor the headline in the upper-left or optical center (46% down from top), front-loaded with concrete, information-carrying words (3 to 6 words for posters; 6 to 12 words for carousel covers). If a human face appears, direct their gaze toward the headline, product, or CTA rather than the camera (Hutton & Nolte 2011; Adil et al. 2018).
3. **1.5 to 2.5s Proof & Logistics**: Group supporting details into one calm, aligned block using Gestalt Proximity (inter-group spacing at least 2x intra-group spacing) rather than scattered corner badges.
4. **2.5 to 3.0s+ Isolated Action**: Isolate the single CTA using the Von Restorff effect (unique accent hue + surrounding negative space). On paid social ads, let native UI buttons handle clicks instead of drawing fake buttons.

### Step 4: Dial Typography, Color, and Surface Craft

Enforce measurable craft standards from `references/typography-color-craft.md`:

- **Type Limit & Scale**: Use at most 2 typefaces (plus an optional monospace for metadata). Use a modular scale (`1.25`, `1.333`, `1.414`, or `1.618`) with a display-to-body jump of at least `2.5x` to `4x` for posters and social graphics.
- **Mobile Readability Floor**: On `1080 px` social canvases (rendered at roughly 1/3 scale on 360 to 375 pt phones), keep headlines at `72 px+`, body copy at `48 to 51 px` (never below `33 px`), and metadata at `24 px` minimum.
- **Micro-Typography**: Tighten display headline tracking (`-0.01em` to `-0.04em`) and leading (`0.95` to `1.1`). Set body leading to `1.35` to `1.55`. Open uppercase eyebrows/kickers (`+0.08em` to `+0.15em`). Enable optical margin alignment, use true curly quotes, and remove widows, orphans, and justified rivers.
- **60-30-10 Tinted Color Architecture**: Build 60% dominant neutral, 30% secondary structure, 10% sharp accent. Replace harsh `#000000` and `#FFFFFF` with tinted neutrals (such as `#0D0D0F`, `#141413`, `#F7F5F0`, `#F4F1EA`). Verify WCAG 2.2 luminance contrast (`>= 4.5:1` normal text, `>= 3:1` large text) via `scripts/design_spec_audit.py contrast`.
- **Print Ink Safety**: For CMYK posters/flyers, use flat black (`C0 M0 Y0 K100`) for small body copy and rich black (`C60 M40 Y40 K100`) for large solid black fills. Never use registration black (`400%` ink).
- **Photographic & Surface Craft**: Lock one global light angle across cutouts and layered background-tinted contact shadows. Crop boldly off edges rather than floating timidly inside margins. Use a subtle 3% to 5% monochromatic grain layer (`Soft Light`) to kill digital gradient banding.

### Step 5: Run the 5 Agency Critique Tests and Anti-Slop Audit

Before approving or delivering any layout, run all five diagnostic checks from `references/social-posters-brand.md` and the Anti-Slop checklist in `references/typography-color-craft.md`:

1. **Squint / Blur Test**: Does one clear focal point and headline dominate when blurred? If a badge or background competes, quiet the competing element.
2. **Thumbnail Scale Test (10% to 33%)**: Does the Tier 1 message stay legible at 33% (mobile feed) or 10% (street poster)?
3. **Grayscale Luminance Test**: Strip color. Does hierarchy still hold purely on light/dark value separation?
4. **3-Second Blink Test**: Can a fresh viewer answer "What is this for?" and "What do I do next?" after 3 seconds?
5. **Subtraction ("Remove One Element") Test**: Delete every border, shadow, swoosh, sticker, or extra font weight that does not clarify meaning. Check hard ceilings: max 3 type sizes, max 2 to 3 weights, max 2 large focal elements, 1 primary CTA.

If auditing an exported PNG or JPG, run `python3 scripts/design_spec_audit.py audit-image <path>` to measure luminance spread, edge-margin crowding, and grayscale contrast separation.

### Step 6: Deliver the Evidence-Backed Design Rationale

Whenever you propose, produce, or critique a design, include a crisp **"Why This Works"** rationale block so the designer can defend every choice to clients:

- **Layout & Grid**: Name the archetype, grid/ratio, and why it fits the communication goal.
- **Attention & Psychology**: Cite the exact perception or behavioral mechanism (for example: Pieters & Wedel attention transfer, Pracejus whitespace prestige, gaze cueing, Cowan's 4-chunk cap, Von Restorff isolation, or Reber & Schwarz processing fluency).
- **Typography & Color**: State the type scale ratio, micro-typography adjustments, 60-30-10 split, and measured contrast ratio.
- **Conversion / Action**: Explain how the 3-second hierarchy reduces friction and isolates the single CTA.

## Brand Identity Extension

When a task involves brand identity, logos, or multi-post campaigns, apply the **Flexible Visual Systems** bridge in `references/social-posters-brand.md`:

- Define logo clear-space using an internal unit of the mark (such as x-height or icon half-height) and explicit minimum pixel/mm floors.
- Separate permanent brand tokens (core logo, neutral ground, primary typefaces, grid backbone) from campaign-layer expression (seasonal color accents, collage, experimental display type).
- Use one signature graphic device or grid rule so every flyer and post reads as unmistakably from the same brand without cloning the same layout.

## Gotchas

- **Do not default to centered-everything layouts**: Centering long copy creates ragged double edges and weakens grid rhythm. Default to left-aligned modular grids and reserve centering for short monumental titles or deliberate axial symmetry.
- **Do not confuse feature complexity with creative richness**: Busy gradients, floating stickers, and drop-shadow soup drop brand attention and attitude (Pieters, Wedel & Batra 2010).
- **Do not ignore Instagram's 3:4 profile grid crop**: Even on a `1080x1350` (4:5) feed post, keep essential headlines at least `40 px` clear of left and right edges (and `135 px` on 1:1 square) so the profile grid does not slice letters.
- **Do not use reverse white-on-black text for long body copy**: Reserve dark-mode high contrast for short display headlines and callouts; keep long editorial reading dark-on-light (Ogilvy's legibility rule).
- **Do not invent measurements or citations**: Cite only verified studies, ratios, and measured contrast or pixel values from the reference files or `scripts/design_spec_audit.py`.
