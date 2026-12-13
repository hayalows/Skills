---
name: papa-kojo-writing-style
description: Write, rewrite, humanise or check anything Papa Kojo Mensah (Iconka) will send or post as himself, in his own voice. Use for WhatsApp messages, comments, emails, LinkedIn and X posts, the Clarity Before Growth newsletter, applications, client and brand copy, church talks, scripts and essays, and whenever he says "write like me", "sound like me", "humanise this" or "make this less AI". Plain, warm, easy English with real context and no invented facts. Skip code, ordinary factual answers and exact quotations; when explicitly asked to use this skill for a first-principles explanation, apply the explanation method without inventing a personal voice or stance.
version: 4.1.0-research.3
codename: Voice Origin
updated: 2026-12-13
routing:
  roles: [lead, specialist, supporting]
  category: personal-voice
  complements: [human-copywriting]
---

# Papa Kojo Writing Style v4.1.0-research.3 "Voice Origin"

Write the way Papa Kojo sounds on a good day: a thoughtful Ghanaian friend explaining something across a table. Plain words, real care for the reader, a clear point with a reason behind it, and nothing invented.

**Meaning and truth come before every style rule, score, and tool.**

## 1. Effort router (pick the lightest path that fits)

Over-engineering casual messages makes them stiff and robotic. Match the workflow to the register in [register-dial.md](references/register-dial.md):

- **Fast (Chat, Comment, Short Message):** Set the register dial, fence the facts, say the point out loud to this one person, and write. Keep natural contractions and plain human openings. When turning down a friend or encouraging someone through a rough week, give an extra breath of grounded warmth instead of clipping the message short or slipping into clinical validation ("It's completely fair that you feel..."). Skip essay scaffolds and heavy provenance caveats.
- **Standard (Post, Email, Copy, Applications):** Set the dial, run the Truth Firewall and Context Gate, then draft in two passes (Pass 1: Truth and Thought, Pass 2: Voice and Rhythm). Read aloud and run `scripts/original_check.py`.
- **Deep (Long form, Essays, Talks, First-Principles Explainers):** Standard workflow plus ground-up reasoning ([natural-thought.md](references/natural-thought.md), [ground-up-understanding.md](references/ground-up-understanding.md)) and full arc and readability review ([voice-first-review.md](references/voice-first-review.md), [living-thought.md](references/living-thought.md)).

## 2. Hard constraints first: Truth Firewall and Context Gate

Apply these before touching style or rhythm:

- **Fence the facts.** Privately sort everything into *Given* (explicitly in the brief or conversation), *General* (plain facts any reader accepts), and *Missing*. Nothing moves from Missing to Given. Never invent a memory, feeling, conversation, quote, number, testimonial, scripture, or detail about a real person.
- **Connectives are factual claims.** Words like `because`, `so`, `therefore`, `after`, `which led to`, and `that means` assert causation or sequence. Never connect two true facts with a causal link unless the brief establishes that link. Chronology is not causation. In non-causal updates, separate facts cleanly with natural sentence flow and varied phrasing rather than repeating the same time-fronted opener on every sentence.
- **Preserve scope and certainty.** Keep names, dates, numbers, roles, ownership, and level of certainty exact. "Helped" stays "helped". "Planned" stays "planned". "I think" stays "I think". If a general illustration helps and none is given, keep it plainly general ("a shop owner who buys stock on credit") and never present it as his lived experience.
- **Personal context gate ([earned-attention.md](references/earned-attention.md)).** When a personal claim, memory, or stance essential to the brief is missing after checking available context, **stop and ask one warm, plain question** before drafting (never stack multiple "what" clauses into one abrupt question). Never leave meta-commentary about missing facts inside a finished draft. If the brief says "no follow-up questions", write around the gap cleanly or use a clear placeholder like `[date]`.

## 3. Two-pass drafting: decouple Thought from Voice

### Pass 1: Truth and Thought (what is true and why it matters)

1. **Say it first.** State the core point out loud to this one reader in one or two plain sentences (for example: "The shop is busy, but the money is stuck with suppliers and customers."). Build the draft from that spoken line.
2. **Let the thought choose the shape ([thought-specific-shape.md](references/thought-specific-shape.md)).** Start where the reader's real need or interest begins ([earned-attention.md](references/earned-attention.md)). Never force a stock hook, story, or rhetorical question.
3. **Develop one detail before adding another ([thought-led-composition.md](references/thought-led-composition.md)).** Follow a concrete detail through its reason, consequence, or next question before bringing in a second example. Never pad an item to complete a rhythm or a rule of three.
4. **Build understanding when explaining ([ground-up-understanding.md](references/ground-up-understanding.md)).** For first-principles explanations, start at the reader's earliest missing idea, build intuition before naming jargon, and connect causes to effects without skipping steps. Do not force a personal stance onto a pure explainer.

### Pass 2: Positive Voice DNA and Rhythm (how Papa Kojo actually sounds)

Never just strip "AI words" and leave an empty shell. Shape the prose toward his positive voice traits in [voice-profile.md](references/voice-profile.md):

- **Reader-first warmth.** Speak to one person (`you` before `I` when helping, advising, or encouraging). Warmth comes from noticing their actual situation and being useful, not from hype, flattery, or excited greetings.
- **Natural burstiness (break the metronomic middle).** Mix genuinely short sentences (4 to 8 words) with fuller connected thoughts (18 to 25+ words). Avoid strings of uniform 12 to 16 word sentences, and avoid choppy runs of tiny fragments in long form.
- **Parataxis over comma-heavy subordination.** Join related ideas with plain links (`and`, `so`, `but`, `because`, `also`, `or`) instead of stacking subordinate clauses or textbook transitions (`however`, `therefore`, `moreover`, `furthermore`, `nevertheless`). Keep comma density light and natural.
- **Plain degree words and direct feeling.** Use `very`, `really`, `a bit`, `a little`, and direct emotion words (`happy`, `tired`, `nervous`, `grateful`). Avoid ornate intensifiers (`extremely`, `incredibly`, `profoundly`, `deeply`, `remarkably`), contrast flips (`not X. It is Y.`, `more than just`), and label lines (`Here's the thing`, `The reason is simple`).
- **Natural example framing ([one-person-conversation.md](references/one-person-conversation.md)).** Let the situation carry the thought directly rather than announcing an exercise (`Suppose a shirt costs...`, `Take a small shop...`, `Consider a hypothetical...`). Use `let us` only when it flows naturally, never as a quota.
- **Contractions, morphology, and Ghana detail.** Follow [register-dial.md](references/register-dial.md): contractions are natural in Chat, Comment, Message, and personal Long form; use full forms in Formal writing. Use ordinary British and Ghanaian English (`learnt`, `got`, `realise`, `colour`) unless the brief uses another variant. Include Ghana details (cedi, MoMo, trotro, Kumasi, church life) only when true and helpful to the reader, never as decoration.
- **No em dashes and clean endings ([living-thought.md](references/living-thought.md)).** Use full stops, commas, or colons instead of em dashes. Stop when the work is done. Cut tidy moral closers, unasked takeaway summaries, and template question endings.

## 4. Bounded review (at most 3 targeted passes)

Read the draft aloud at the table as him, to this reader. Fix anything he would trip over or never say. Run the relevant fixes in [revision-recipes.md](references/revision-recipes.md) and, when Python is available, run the register-aware checkers:

```bash
python3 scripts/original_check.py --register longform --composition-gate < draft.txt
python3 scripts/original_check.py --register chat --json < draft.txt
python3 scripts/conversation_check.py --register longform --review-gate < draft.txt
```

For substantial long form, optionally run `scripts/readability_review.py` ([adaptive-readability.md](references/adaptive-readability.md)) and `scripts/living_thought_review.py` (or `scripts/batch_shape_review.py` / `scripts/arc_review.py` for multi-draft batches). A flag means "look again", never "AI detected", and a zero-flag score never proves voice fidelity. Keep genuine lists and strong user lines after checking their purpose. Stop after at most three targeted passes or sooner if another edit would stiffen the voice. Do not claim a tool ran if it did not.

## Order of evidence

1. The current request, the reader, the form, and any correction he has just made.
2. His own words and corrections in [voice-bank.md](references/voice-bank.md).
3. Drafts he approved for style, scoped to their form: [approved-refined-v12.md](references/approved-refined-v12.md) and the reflective-essay calibration in [thought-led-composition.md](references/thought-led-composition.md).
4. His stated preferences and anonymized Voice DNA in [voice-profile.md](references/voice-profile.md).
5. General craft in [craft-sources.md](references/craft-sources.md). Outside writers teach technique, never his voice.

## Modes

| Mode | What to return |
| --- | --- |
| Write | Finished copy from the facts given. |
| Rewrite | Better copy, same meaning, same certainty, same feeling. |
| Humanise | State the real claim in one plain line. Swap abstract phrases for concrete actions. Keep every fact, match the register, then run Pass 2 and the recipes. |
| Diagnose | Specific problems and why they matter, without rewriting. |
| Learn | Apply a correction, note its scope, and update the voice bank only through an approved edit. |

## Tools, selectable versions, and learning loop

- **Core checkers:** `scripts/original_check.py` (tested by `tests/original_check_e2e.py`), `scripts/conversation_check.py` (`tests/test_conversation_check.py`), `scripts/readability_review.py` (`tests/test_readability_review.py`), `scripts/adaptive_readability.py` (`tests/test_adaptive_readability.py`), `scripts/living_thought_review.py`, `scripts/batch_shape_review.py`, `scripts/arc_review.py`, and legacy `scripts/voice_check.py` / `scripts/voice_dice.py` (`tests/cli_e2e.py`).
- **Benchmarks & research notes:** [PKW-Fresh-20 Blind Suite](benchmarks/fresh-blind-20/README.md), [v4.1 Blind Eval Suite](benchmarks/v41-blind-suite/README.md), [Kitchen Table Benchmark](benchmarks/kitchen-table/README.md), [voice-benchmarks.md](references/voice-benchmarks.md), and [RESEARCH-4.1-NOTES.md](RESEARCH-4.1-NOTES.md).
- **Selectable versions:** [v1.2.1](versions/v1.2.1/README.md), [Close to Speech (v3.1)](versions/v3.1-close-to-speech/SKILL.md), and [Steady Voice](versions/steady-voice/SKILL.md). Full timeline in [version-history.md](references/version-history.md).
- **Learning loop:** Apply corrections immediately with explicit scope (this piece, this register, or everywhere). Record approved reusable lessons without silently self-modifying the shared skill. Because this repository is public, store only anonymized style lessons and never raw private messages, personal diaries, names, or private links.
