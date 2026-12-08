# Composition

What the evidence says about the famous rules, and what to do instead. Codes point to [evidence-ledger.md](evidence-ledger.md).

## The short version

| Rule | Verdict | Use it as |
| --- | --- | --- |
| Rule of thirds | No measured preference [C1] | A starting sketch, never a reason |
| Golden ratio | Weak population preference, strong individual taste [C2] | A construction tool if it helps you, never a selling point |
| Centre | Early fixations go there [P8]; non-directional subjects are preferred centred [C3] | A strong default for single symbols, quotes and icons |
| Inward bias | Supported [C3] | Put a facing subject off-centre, looking into the frame |
| Symmetry | Finished symmetric pictures liked more than balanced ones [C4] | A safe default for calm, formal, premium work |
| Asymmetry | Reads as energy and excitement (logos) [B4]; Tschichold's tool for movement | Use when the message is about change, speed or modern life |
| Proximity | Strong, measurable [C6] | The main tool for making a layout readable |
| Leading lines and diagonals | Practice, little direct study | Use to aim the eye at the message; check with the analyser |
| White space | Linked to quality, prestige and trust [W1] | The cheapest premium signal you have |

## Rule of thirds and the golden ratio

Amirshahi and colleagues compared photographs and paintings that follow the rule of thirds with ones that do not, and found no preference [C1]. McManus found that people differ strongly and consistently about rectangle proportions, but the population as a whole has only a weak preference, and the golden section is not special [C2]. Stieger and Swami found no automatic preference for golden-ratio placement in art [C2].

So do not tell a client "I used the golden ratio, so it is beautiful." Say what the placement does: "The figure is off-centre facing into the open space, so your eye follows her gaze to the headline." That claim has evidence [C3, F1].

You may still use thirds and phi lines (run `scripts/overlay.py`). They are quick ways to avoid dead-centre-by-accident and to set margins. They are not reasons.

## Centre and symmetry

The centre gets the first looks [P8]. For a subject with no direction (a bottle, a symbol, a quote), centre placement is preferred [C3]. Finished pictures with positional symmetry were liked more than mechanically balanced ones [C4]. This is why Absolut placed the bottle dead centre for 25 years, and why the `centered-icon` and `quote-field` layouts are calm and premium.

Use symmetry for: dignity, faith, luxury, formal announcements, single-message quotes.

## Inward bias

When a subject faces left or right, people prefer it placed off-centre with more space in front than behind [C3]. The effect grows with wider frames [C3, Forman 2021]. Combine with gaze cueing: put the message in the space the subject faces [F1].

Think Small puts the Beetle top-left and angled toward the page, so the eye travels from the car into the empty field and down to the headline (measured in [measured-works.md](measured-works.md)).

## Balance and visual weight

Visual weight rises with size, darkness, saturation and isolation. Small, light elements can balance large dark ones by sitting farther from the centre. But preference does not follow mechanical balance; people preferred symmetry, and in their own arrangements they often grouped things by proximity [C4]. Do not chase a perfect centre of mass. Ask: does the frame feel like it is falling to one side for no reason?

`analyse.py` reports the visual-weight centre as an offset from the frame centre. The masterworks measured here sit within about 6% horizontally of centre and are often bottom-weighted (Der Film and Think Small, +13% down). Bottom-heavy feels grounded; top-heavy feels tense.

## Proximity and grouping

This is the most useful perception finding for layout. Grouping follows relative distance: when the space between groups is about 1.5 times the space within groups or more, people see separate groups [C6]. Similar size, colour and alignment add to the effect; conflicting cues create confusing double readings [C7].

Rules of thumb that follow:

- Space between groups at least 2x the space within a group. That clears the 1.5x threshold with room to spare.
- Put related facts together (date with time, place with map link). Related objects are preferred close, unrelated ones apart [C5].
- Align each group to one edge or axis. Der Film hangs every fact on one vertical axis at 28% of the width.

## Figure and ground

Shapes read as figure when they are convex, symmetric, smaller, enclosed or in the lower part of the frame [C8]. Keep the message on a clear figure. Never place important text on a shape or region that reads as background (a busy photo, a texture, a gradient edge).

## Diagonals and leading lines

Diagonals read as movement because they are unstable; horizontals read as rest. This is a long practice (Constructivism, sports posters, Swiss diagonals), not a measured law. Use a diagonal when the message is about change, launch, speed or protest, and keep the small facts horizontal so they stay easy to read (`diagonal` layout).

Leading lines (roads, arms, gaze, rows of objects) should end at the message, not at the frame edge. Check the predicted scan path from `analyse.py` to see if the eye goes where you planned.

## White space

Pracejus, Olsen and O'Guinn found that white space in ads raised judgments of quality, prestige and trust, and lowered perceived risk [W1]. Creative directors use it for exactly those meanings [W2]. Practical guidance suggests leaving roughly 30% of a poster empty [W3].

The measured classics go much further: Think Small leaves 78% of the page as open ground, The Economist poster 89%, Der Film 84% (see [measured-works.md](measured-works.md)). Emptiness is not wasted space; it is what makes the one thing visible. Kenya Hara calls emptiness a receptacle for the viewer's imagination.

When not to use much white space: discount retail, urgency sales, festival energy and maximalist culture work, where abundance is the message. Even then, keep the text area quiet.

## Grid

A grid is how professionals make many decisions fast and consistently. Muller-Brockmann, Crouwel and Vignelli all built the grid from the content, not the other way round. See [layout-and-hierarchy.md](layout-and-hierarchy.md).
