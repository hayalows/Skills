# Studio Team: who does what, and how work moves between them

A studio is a small team with clear roles and clean handoffs. This file maps the roles to Hayalows skills and says how to run them with or without separate agents. It follows [Agent Team Architect](../../agent-team-architect/SKILL.md) for contracts and evidence, and [Personal Craft](../../personal-craft/SKILL.md) for the working agreement.

## Roles
| Role | Owns | Skill it reads | Hands over |
|---|---|---|---|
| Creative director (lead) | Brief, decisions, quality bar, final say | Creative Studio, Personal Craft | Frozen brief, decision record, final book |
| Strategist | Facts, proposition, tension, name | Lunour Brand Strategy, Lunour Naming, Visual Intelligence, Goldweight (Africa) | `brief.json`, one sentence, category map, name record |
| Concept designer A, B, C | One world each, from one genome | Logo Design Intelligence (marks), Form & Signal (static composition), Taste Codex, Graphic Design Taste | Concept sheet, sketches, rejection notes |
| Type and mark designer | Mark refinement, lettering, type system | Logo Design Intelligence, Custom Lettering Lab, Goldweight type | SVG masters, size proofs, type specimen |
| Systems designer | Kit of parts, device, dial, tokens | Brand World, Identity Studio | Tokens, device rules, grids |
| Production designer | Applications and the book | Proof Studio, Visual Production Director, Editorial Brand Book | Application files, `book.html`, rendered PDF |
| Copywriter | Voice and all words | Human Copywriting, Brand World voice section | Copy deck for every application |
| Critic | Crit Panel, lint, renders | Crit Panel, Human Poster Craft (static communication), Taste Codex, Agent Team Architect | Findings, scores, repair list |

One agent can play several roles in sequence. The handoffs stay the same.

## The handoff packet
Every role passes a short packet forward. Nothing else travels.
```json
{
  "from": "strategist", "to": "concept-designer-A",
  "brief": "brief.json", "sentence": "...", "tension": "...",
  "genome": "genomes.json#A",
  "must": ["facts f2 and f5 drive the idea"], "mustNot": ["fork and knife", "kente as decoration"],
  "protected": [], "deliver": ["concept sheet", "8 mark sketches", "1 hero application"],
  "status": "frozen"
}
```

## Running it
**With separate agents (when the host supports them and the user allows it).** Run concept designers A, B and C in parallel, each with only its own genome and the shared brief. They must not see each other's work before the crit. This is the single best defence against three directions collapsing into one. Run the critic as a separate agent that did not see the making. Record which agents ran and what they saw.

**With one agent.** Run the roles in order and keep the walls: write direction A completely before reading genome B, and so on. Run the crit only after all three exist. Label every review as self-review.

**With Master Craft.** Master Craft selects Creative Studio as the creative domain owner and passes its pinned revision and intent. Creative Studio does not call Master Craft back. Product UI or website implementation goes to Product Design OS or the frontend skills after the brand is decided; hand them `brand.json`, tokens and fonts.

## Gates
1. Brief frozen and facts labelled before any drawing.
2. Three genomes dealt and tied to facts before any concept sheet.
3. Crit Panel run before choosing a direction.
4. Mark passes size and reverse proofs before applications.
5. Book rendered, every page looked at, lint findings answered, before calling it done.

Missing evidence leaves a gate open. An open gate is reported, never hidden.

## Static communication handoffs
At intake freeze the audience decision, verified promise and evidence, exact copy, action (or awareness objective), target surfaces and protected assets using Human Poster Craft. Each concept designer uses Form & Signal with their own genome and produces distinct reading paths, roughs, atlas references if used, one hero render and rationale. Critic receives neutral-labelled renders and frozen brief; use existing rubric and communication findings rather than a second aggregate score. Production recomposes each surface. Checker inspects actual exports, local contrast, phone stress view and relevant crops. Block release for missing facts or action. Preserve V4.1 mockup proofs and the two-round repair cap. One model is self-review, not independent delegation.
