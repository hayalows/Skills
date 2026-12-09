# Critique and quality gate

Run the machine checks, then the human questions.

## Machine checks

```bash
python3 scripts/check_brand.py brand.json            # idea, symbol, routes, colour, defaults, type, culture, tests, voice
python3 scripts/colour_engine.py --map ... --candidate <accent>
python3 scripts/glyph_check.py <fonts> --sets ghana
python3 scripts/stress_test.py logo.svg --out out/stress
```

Fix every FAIL. For every WARN, either fix it or write one line in the handover note saying why it stands.

## Human questions

Ask these in order. Stop at the first "no" and fix it.

1. **Idea.** Can you say the sentence from memory? Does it fail the swap test with a competitor's name?
2. **Symbol.** Can you describe the mark in one breath, and does that description point at the sentence?
3. **Distinct.** Cover the name. Could this be a competitor's? Could it be any business in the category?
4. **Defaults.** Does it share two features with any of the five default brands?
5. **System.** Cover the logo. Do the pieces still look like one family?
6. **Local.** Does it work on WhatsApp, on a photocopy, on a painted wall, with a cedi price?
7. **Language.** Can the fonts set every language the brand will speak?
8. **Respect.** Is every traditional element meaningful, credited and cleared?
9. **Honest.** Is every fact sourced, every number real, every placeholder marked?
10. **Readers.** Did the blind test answers match the sentence?

## Scorecard (judgment, not measurement)

Score 1 to 5 with one line of evidence each. Do not average away a 1.

| Dimension | 1 | 5 |
| --- | --- | --- |
| Idea | generic, could be anyone | owned, specific, picturable |
| Symbol | decoration | carries the sentence |
| Distinctiveness | twin of a competitor | nobody nearby looks like it |
| System | one-off pieces | a family without the logo |
| Local fit | studio-only | survives real local use |
| Respect | borrowed stereotype | meaningful, credited, cleared |

## What to send the client

The board, the book, the logo files, the tokens and a handover note listing decisions, proposals, placeholders, open warnings and the next test.
