# Divergence Engine: why two clients never get the same brand

Language models drift to the most likely answer. Ask twice for a hotel brand and you get the same navy, the same thin serif capitals, the same key. A senior designer does the opposite: they start from what is only true of this client, and they push past the first idea on purpose. The Divergence Engine builds that habit into the process.

## What it does
`node creative-studio/scripts/diverge.mjs deal brief.json --md genomes.md --out genomes.json`

1. Reads the brief's name, sector and description and detects the category (hospitality, food, finance and 17 more).
2. Loads that category's clichés: symbols, colours, type, phrases, plus Goldweight's five generated-brand defaults and the common AI tells.
3. Deals three **genomes**. A genome sets eleven axes: idea source, mark form, type stance, colour logic, composition, image mode, signature device, motion, voice, material and an analogy field.
4. Pushes the three directions apart. Each takes a different thinking lens (observational, analogical, typographic or material, from the [Design DNA Lab](design-dna-lab.md)). Options the category overuses get a low weight. Options another direction already holds get a very low weight. Most axes end up different.
5. Suggests a starting typeface pair from the licensed [Type Library](type-library.md) for each type stance.
6. Writes five questions per direction that must be answered from the brief before drawing.

A fresh random seed is used every run and printed. The same seed gives the same genomes, so a run can be reproduced and audited. In a 300-run test on the food hotel brief, all 900 dealt directions were unique and every pair of directions in a run differed on at least eight of eleven axes (`diverge.mjs stats`).

## The ledger: memory across projects
`--ledger path/genome-ledger.jsonl` appends every dealt genome with its sector. Later runs lower the weight of options already used in the same sector. Two clients in the same category, served months apart, are pushed toward different territory. Keep the ledger in the user's own workspace or project, never in the public skill folder. It holds no client facts, only the brief name, sector, seed and axis values.

## The rules that keep it honest
1. **A genome is a provocation, not a design.** It says "try a condensed poster face" or "let a receipt structure the layout". It does not say what the brand is.
2. **Tie every axis to a fact or reroll it.** For each axis, write one line: "Because [fact from the brief], this direction [does X]." If nothing in the brief supports an axis, reroll that axis (`--seed` a new value or edit `lockedAxes`) and record why.
3. **No veto back into a cliché.** You may veto an axis value that fights the strategy. The replacement may not be a listed cliché unless the brief makes that cliché specific (a hotel that really is in a converted bell foundry may use a bell).
4. **Lock what is protected.** For existing brands or user-set choices, put them in `lockedAxes` (for example `{"mark_form": "custom-wordmark"}`) and in `allow`. The engine diverges the rest.
5. **Do not mistake randomness for taste.** The seed prevents repetition. The designer still has to make each direction good. Expect to reject one of the three.

## Where originality really comes from
The genome opens a door. The specific fact walks through it. The strongest work joins a genome axis with a fact nobody else can claim:

- Idea source "time and ritual" + fact "the chef walks to market at 6:00" = the identity is a clock face that only shows 6:00 and 19:30.
- Composition "ledger table" + fact "the menu is written after the market run" = every layout is ruled like the chef's market notebook.
- Mark form "variable mark" + fact "the menu changes daily" = the mark changes its fill each day by the day's main ingredient colour.

Two clients with the same category will never share the same facts. That, plus a different seed, is why two food hotels get two different brands.

## Brief fields the engine reads
| Field | Use |
|---|---|
| `name`, `sector`, `description` | Category detection. Facts are not scanned for sectors, to avoid false matches. |
| `allow` | `"axis:option"` values the category normally penalises but this brief can justify. |
| `avoid` | `"axis:option"` values the client or the user has ruled out. |
| `lockedAxes` | Fixed axis values (protected or decided). |
| `languages`, `currency` | For example `["twi"]` and `"cedi"`. Type suggestions only use faces measured to carry those letters (`scripts/type-coverage.json`, built with `fonts.py`). If no face in a dealt stance qualifies, the engine says to draw the display lettering instead of handing over a default. |

The full data (axes, options, clichés, type library) lives in `scripts/genome-data.mjs`. Extend it when a category or option is missing. Keep each option a design decision a designer could act on.
