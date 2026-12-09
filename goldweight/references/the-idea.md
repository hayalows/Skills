# The idea: one sentence, before any drawing

The sentence is the brand's proverb. Everything after it, the symbol, the colour, the pattern, the poster, has to be able to point back to it.

## Mining facts

Look for facts that are:

- **Specific.** "We bake at 6 am and 3 pm" beats "fresh bread daily".
- **Owned.** A competitor could not say it without lying.
- **Visible.** It could become a shape, a colour, a rhythm or a habit.

Good places to dig:

| Source | What to look for |
| --- | --- |
| The founder in their own words | Why they started, what annoys them about the category, the phrase they repeat |
| How the product is made or served | Times, tools, places, steps, rituals |
| The customers' words | Reviews, WhatsApp replies, comments, what people call it |
| The place | Street, town, landmark, local habit, language |
| The props and habits | Things the business already does without thinking (OffScript's props already spoke in case language) |

In Ghana and across the continent, also listen for the phrase people already use for the business. Many Ghanaian businesses carry a saying on the sign, the vehicle or the receipt. If customers already say it, it is evidence.

## The prompt

Use this, with only the collected facts above it:

> Tell me in one sentence what this business can say that its competitors cannot. Use only the facts I gave you. Do not add adjectives the facts do not prove.

Then write three versions and keep the one that is most concrete.

## Tests for the sentence

1. **Swap test.** Put a competitor's name in. If it still works, the sentence is not owned.
2. **Picture test.** Can you see it? "Bread comes in twice a day, like the tide" can be drawn. "Quality you can trust" cannot.
3. **Filler test.** No quality, innovative, solutions, passion, excellence, premium, world-class, seamless, empower, elevate, journey, vibrant. `check_brand.py` flags these.
4. **Source test.** Every claim traces to a fact in `brand.json`.
5. **Length.** 25 words or fewer.

## Examples

| Business | Weak | Owned |
| --- | --- | --- |
| Sourdough bakery with two bakes (from Tobi's public post) | Fresh artisanal bread with love | Bread comes in twice a day, like the tide. |
| Rota app (same post) | Smart scheduling for modern teams | The week's rota in five minutes. |
| OffScript Pitch Night (this repo's example) | A fun social event for young people | Nobody sells themselves here. A friend takes the mic and makes your case. |

## When the facts are thin

Ask before inventing. If nobody can answer, write the sentence from what you have, mark it "provisional", and list the fact that would make it stronger. A provisional sentence is honest. An invented one is not.

## The Akan parallel

Akan goldweights were small brass figures used to weigh gold dust. Many of them carry a proverb: you see the figure and you recall the saying. That is the job of a symbol. The sentence is the proverb, the symbol is the weight that carries it. This skill is named for that idea.
