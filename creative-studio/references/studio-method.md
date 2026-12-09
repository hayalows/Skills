# Studio Method: how a full brand gets made

This is the playbook for "Use Creative Studio to build a full brand for X". It describes how a senior studio works: one idea, a system that does the work, and a world the brand can live in. It runs in seven movements. Each movement ends with a short, inspectable output. Never skip a movement; shrink it for small jobs.

The method is built from public studio practice, not from any one studio's look:

- **The idea and the plan.** Michael Bierut has said the logo itself is rarely the hard part. The value is in guiding a client to one decision and giving them a plan for using it, so value builds around it. ([interview](https://www.facingsideways.net/blog/michaelnbspbierut))
- **The system does the work.** Martin Lorenz builds identities from components, to assets, to applications. His working rules include "let the system do the work" and "the process is the result". ([Eye review](https://www.eyemagazine.com/review/article/let-the-system-do-the-work))
- **The mark becomes a grammar.** In Koto's Mews rebrand, forms from the symbol carry into layout, motion and illustration, and a low, mid and high intensity framework lets one system run from a quiet interface to a loud billboard. ([Creative Boom](https://www.creativeboom.com/news/koto-just-proved-that-design-for-enterprise-platforms-doesnt-have-to-be-beige/))
- **Build around the experience.** For INTO, Studio Dumbar built the identity around what using the product feels like, not around what it looks like. ([case study](https://studiodumbar.com/work/into))
- **Let real data shape form.** Patrik Hübner shows identities driven by sound, weather or a product's own history. ([article](https://www.patrik-huebner.com/how-to-use-generative-design-in-branding/))

## The seven movements

### 1. Listen (brief and evidence)
Freeze the brief in one page: what the business does, for whom, where, what is true and provable, what it must never look like, which touchpoints matter, what exists already and what is protected. Mark every fact `stated`, `sourced` or `assumed`. A fictional or test brief says so on its cover.

Collect the raw material a designer would collect on a site visit. Name the street, the tools, the hours, the sounds, the words customers use, the objects on the counter, the competitors on the same road. Use [Visual Intelligence](../../visual-intelligence/SKILL.md) and permitted web research. Screenshot competitors and note their colours, type and symbols. This is the category map. A brand cannot stand out from a category it has not looked at.

Capture what competitors actually look like, not what you assume: use a browser screenshot or Firecrawl's `branding` format on their sites to record colours, fonts and logos with the date. A map built from names alone is labelled as such.

Record the brief's `languages` and `currency` (for example `["twi"]` and `"cedi"`). The Divergence Engine and the type checks use them.

Output: `brief.json` (use `examples/brief-food-hotel.json` as the shape) and a one-page category map.

### 2. Find the truth (strategy and the one sentence)
Run [Lunour Brand Strategy](../../lunour-brand-strategy/SKILL.md) at the depth the job needs. End with one sentence the brand can say that its competitors cannot, built only from facts (Goldweight's rule in [the-idea](../../goldweight/references/the-idea.md)). Then write the **tension**: the two things the brand must hold at once (warm and precise, local and world-class, playful and trusted). Tension is where distinctive design comes from.

If the brand needs a name, run [Lunour Naming](../../lunour-naming/SKILL.md) now. The name changes everything downstream, so it is decided before drawing.

Output: proposition, tension, audience, voice boundaries, name decision.

### 3. Diverge (three genuinely different worlds)
Run the [Divergence Engine](divergence-engine.md): `node creative-studio/scripts/diverge.mjs brief.json`. It reads the brief, removes the category's clichés, and deals three creative genomes that differ on most axes. Each genome is a provocation, not a design. For each one, the designer must answer: "What specific fact of this business makes this genome true?" If no fact answers it, reroll that axis and record why.

Then make each world visible fast. For each direction draw, at thumbnail size:
- 6 to 10 mark or wordmark sketches ([Logo Design Intelligence](../../logo-design-intelligence/SKILL.md) owns the drawing method),
- one type pairing set in the real name and one real headline,
- a palette in its real proportions (not equal swatches),
- one hero application at full size.

Three worlds, three different answers to the same problem. Never three palettes on one layout.

Output: a concept sheet per world, a rejection ledger, the seed and genome record.

### 4. Decide (critique, then choose one)
Run the [Crit Panel](crit-panel.md) on the three worlds before anyone falls in love: the swap test, the thumbnail test, the no-logo test, the AI-tell test, and the five lenses. Kill weak worlds for a stated reason. Pick one, or merge only if the merge keeps one idea. When the user is present and the decision is costly, show the worlds and let them choose. When unattended, choose, say why, and keep the runners-up in the book.

Output: decision record with the reasons and what was lost.

### 5. Build the system (kit of parts)
Turn the chosen world into parts that make the work for you. Read [Brand World](brand-world.md) and [Taste Codex](taste-codex.md).

- **Mark:** refine with Logo Design Intelligence: paired optical studies, black and white first, size proofs at 16, 24, 32 and 128 px, reverse, one colour. **A wordmark is drawn, not typed.** `outline.py` gives you the skeleton; at least one letter, join or terminal must be redrawn with intent, or the whole name lettered. In the blind A/B test, the typed-and-kerned wordmark was the new version's weakest point.
- **Type:** a real system with roles (display, text, utility), a scale, line lengths, tracking rules at each size. Fetch licensed fonts with `python creative-studio/scripts/fonts.py fetch "Family"` and prove them with `fonts.py check --need <languages>,<currency>`. Language support narrows the library fast; when it forces a plain face, buy the voice back with drawn display lettering or a named commercial face. See [Type Library](type-library.md).
- **Colour:** roles, not swatches. Proportions. Accessible text pairs measured, not guessed.
- **The signature device:** the one move that makes any surface recognisable without the logo. Derive it from the mark or the idea.
- **Image direction:** what the camera or the illustrator does, with rules a stranger could follow.
- **Voice:** a role for the voice, a verbal signature (a sentence pattern the brand repeats, as strong as the visual device), five lines it says and five it never says.
- **Intensity dial:** a quiet, a mid and a loud expression of the same system.

Output: the parts as editable files (SVG, CSS tokens, font files with licences, `brand.json`).

### 6. Prove it in the world (applications)
Design at least eight real touchpoints chosen from the business, not from a generic mockup list. Brand World has sector menus. Make at least one quiet, one loud and one cheap application (a rubber stamp, a receipt, a WhatsApp status). Use real copy in the brand voice, real sizes and real constraints. Image generation may create scenes and blank surfaces; exact marks and text are placed afterward (see [Visual Production Director](visual-production-director.md)).

Output: application files and a launch moment (one campaign idea with three executions).

### 7. Tell the story (book and handover)
Publish the work as a book a client could approve and a designer could continue from. Build pages in HTML and CSS with real fonts and vector marks, then run `python creative-studio/scripts/book.py build book.html out/`. It prints a PDF with live text, renders every page from the PDF, and makes a contact sheet so you can see the pacing at a glance. Read [Editorial Brand Book](editorial-brand-book.md) for structure and spread types.

Before calling it done:
1. Run `node creative-studio/scripts/taste-lint.mjs book.html --brief brief.json` and fix or justify every finding. Untraced times and studio jargon are fixed, not justified.
2. Look at every rendered page at reading size and at the contact sheet.
3. Run the Crit Panel again on the finished book.
4. Package: SVG masters, PNG exports, font files and licences, tokens, `brand.json`, the book PDF, the genome record and open risks.

## Depth: scale the method to the job
Use Personal Craft's four-question depth gate. Then:

| Job | Movements | Directions | Book |
|---|---|---|---|
| Full new brand | all seven | 3 worlds, 8+ touchpoints | 20 to 40 pages |
| Refresh of an existing brand | 1, 2, 5, 6, 7 with protected assets | application worlds, not new marks | 12 to 24 pages |
| Logo only | 1, 2, 3 (mark axes only), 4, 5 (mark) | 3 territories | proof sheet, no book |
| Campaign or poster | 1, 2, 3 (composition and image axes), 4, 6 | 3 concepts | none unless asked |
| Naming only | 1, 2 | Lunour territories | naming record |

## What "done" means
A brand is done when a stranger can make a new, correct piece of it without asking you. The book proves it by showing the parts, the rules and enough applications that the rules are obvious. Anything missing is listed as open, never hidden.
