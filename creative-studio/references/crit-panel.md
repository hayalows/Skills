# Crit Panel: how the studio judges its own work

Studios improve work in the crit, not in the first draft. This panel is the crit. Run it after concepts (movement 4) and again on the finished book (movement 7). It uses the same observation-first method as the [critique protocol](critique-protocol.md): describe what you see, say what it causes, propose a repair, test the repair.

## The nine tests (fast, visual, run on rendered files)
1. **Swap test.** Replace the brand name with a competitor's. If the work still fits them, it is generic. Fix the idea, not the colour.
2. **Thumbnail test.** View the contact sheet or a page at 10% size. Is there one clear first read? Does the system show across pages?
3. **No-logo test.** Cover the mark on three applications. Do they still belong together and to this brand?
4. **Category test.** Place the hero application beside screenshots of three competitors. Does it stand apart for a reason the strategy explains?
5. **AI-tell test.** Run `taste-lint.mjs` and read the Taste Codex tell table. Every remaining tell needs a reason or a fix.
6. **Stranger test.** Give the rules to a stranger (or a fresh agent with only the book). Can they make a correct new application? Where do they get it wrong?
7. **Fact test.** List every time, price, count and claim in the work. Trace each to a brief fact or a sample label. Read the applications against each other: a menu that serves breakfast before the chef is back from market is a contradiction a client will catch in the first meeting.
8. **Workshop test.** Would the client see a tool name, a seed, a test label or an empty placeholder box? Remove it.
9. **Squint and size test.** Blur or squint at the hero pieces; look at the mark at 16 px and at poster size. Does the hierarchy hold? Does the mark survive?

## The five lenses (one reviewer each, or one reviewer in five passes)
| Lens | Asks |
|---|---|
| Strategist | Does the work express the one sentence and the tension? Is any claim unproven? |
| Typographer | Are faces chosen for a reason? Are scale, spacing, line breaks, figures and local glyphs finished? |
| Systems designer | Do the parts make new work easy? Is the device strong, simple and from the idea? Does the dial work low to high? |
| Art director | Is there one moment of life? Does each application have a clear first read? Is the pacing varied? |
| Customer | Would the real audience understand it in three seconds and want to keep, photograph or share something? |

## The score (frozen before the work is judged)
Use the studio benchmark weights from [benchmarks/protocol.md](../benchmarks/protocol.md). Score each criterion 1 to 5 with the anchors below, then weight. A missing observation is "not scored", never a guess.

| Criterion (weight) | 1 | 3 | 5 |
|---|---|---|---|
| Originality (20) | Category clichés; could be any brand | Some specific choices, some defaults | A specific idea no competitor could use; surprising and right |
| Strategy (20) | No link between idea and facts | Idea fits the brief loosely | Every major choice traces to a fact or the tension |
| Typography and craft (20) | Default faces, flat scale, rough details | Sound choices, some unfinished details | Faces with a voice, bold scale, finished spacing and breaks |
| System flexibility (15) | One logo, no rules | Some parts, weak device | Kit of parts with a strong device and a working intensity dial |
| Production and local fit (10) | Wrong formats, broken glyphs, invented claims | Mostly usable, some gaps | Real formats, local language and currency checked, honest status |
| Recognition (10) | Forgettable without the logo | Recognisable with the logo | Recognisable from the device or colour alone |
| Handover (5) | No files or rules | Files without clear rules | Editable masters, tokens, fonts with licences, clear rules |

Any mandatory failure (rights, legibility, a broken protected asset, invented facts) blocks approval regardless of score.

## Blind and independent review
Self-review is useful and is always labelled self-review. For an independent review, use a separate agent that has not seen the work being made (Agent Team Architect describes the contract). Give it only: the frozen brief, the rubric above, and the rendered files under neutral labels. Ask it to describe observations before scoring. Record its independence truthfully. Two bounded repair rounds, then decide or escalate.

## Repairs
Repair the biggest weakness first, one change at a time, and re-render. If the weakness is the idea, replace the idea; never polish a weak idea. Preserve the version before each repair so the comparison is real.

## Static communication checks
Use Human Poster Craft for exact facts and approved marks, meaningful first read, reachable action where required, local text contrast, no clipping or missing glyphs, accessible text and surface fit. Use Form & Signal to repair the visual mechanism rather than only recolouring it. Inspect actual 270px-wide social proofs and relevant square crop; a failed crop needs distinct composition. Awareness need not have a CTA. Use existing rubric, no duplicate score or untested conversion claim. Missing required release facts block publication. The SVG checker applies only to appropriate native poster SVG; inspect raster/HTML separately.
