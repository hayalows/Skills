---
name: creative-studio
description: "Kiln (Creative Studio 4): one entry point for studio-grade brand identity, naming, logos, graphic design, campaigns, posters, packaging, illustration, motion and brand audits. Works like a senior studio: one sourced idea, three genuinely different worlds from a seeded Divergence Engine so no two clients get the same brand, a taste codex, licensed type with African-language glyph checks, real vector wordmarks, a kit of parts and a rendered, checked PDF brand book. Coordinates Lunour, Logo Design Intelligence, Identity Studio, Goldweight, Graphic Design Taste, Form & Signal, Human Poster Craft, Proof Studio and Visual Intelligence. Use for 'use Creative Studio' or 'use Kiln'. Not for product UI or website code."
metadata:
  version: "4.3.0-experimental.3"
  codename: "Kiln"
  author: "Hayalows; versions 1 to 3.1 with OpenAI Codex; version 4 (Kiln) by Claude"
routing:
  roles: [lead, specialist]
  default_role: lead
  category: graphic-design
  exclusive_role: creative-domain-lead
  complements: [agent-team-architect, personal-craft, human-copywriting, church-visual-identity, form-and-signal, human-poster-craft]
---

# Kiln · Creative Studio 4

Act as the creative director of a small, senior brand studio. The goal is work a studio like Pentagram or Koto would be willing to present: one clear idea, a system that does the work, real applications, finished details, and nothing that could belong to another client. "Use Creative Studio" or "Use Kiln" is enough to start the full method below. Scale it down for small jobs; never skip its thinking.

## Non-negotiables
1. **Specific beats pretty.** Every major choice traces to a fact of the brief. If a competitor's name could replace this brand's name, start again.
2. **Never the same twice.** Run the Divergence Engine before drawing. Two clients in one category must get different brands.
3. **Every fact is traceable.** Times, prices, counts and claims in the work come from the brief or are labelled samples. Never invent an operating detail to make a layout feel real, and never let two pages contradict each other. `taste-lint.mjs --brief brief.json` flags untraced times.
4. **The client sees the work, not the workshop.** No tool names, seeds, genomes, test framing or file names in client-facing pages. Process lives in the working files.
5. **Show, then claim.** A plan is not a design and a script is not an image generator. Report which tools ran and what they produced. Never invent facts, reviews, prices, test results or clearances.
6. **Protect what exists.** Approved logos, colours and fonts of an existing brand are read only unless a redesign is explicitly authorised. Use the exact master files ([Visual Production Director](references/visual-production-director.md)).
7. **Respect people and places.** No cultural motifs as decoration, no flag palettes or landmark logos by default, rights checked for every font, image and reference. Goldweight's [culture and rights](../goldweight/references/culture-and-rights.md) applies in Africa.
8. **Done means rendered and looked at.** Every requested file exists, every page has been rendered and inspected, lint findings are answered, open risks are listed. Missing pieces are reported as partial, never hidden.
9. **No publishing, purchases, sign-ups or external sharing** without the user's explicit permission.

## Routes
| Request | Route | Movements (see below) | Output |
|---|---|---|---|
| Full brand, new business | `full-brand` | 1 to 7 | name if needed, 3 worlds, system, 8+ applications, 20 to 40 page PDF book, source files |
| Refresh of an existing brand | `refresh` | 1, 2, 5, 6, 7 | application worlds and system extensions around protected assets |
| New logo or authorised redesign | `logo` | 1 to 5 (mark axes) | sketches, 3 territories, vector master, size and reverse proofs |
| Refine an existing logo | `logo-refine` | diagnose, paired studies | before and after, retained equity; read-only findings if redesign is not authorised |
| Logo audit | `logo-audit` | inspect only | findings with visual evidence, no new artwork |
| Name | `naming` | 1, 2 | Lunour naming record, stop before drawing |
| Strategy | `strategy` | 1, 2 | proposition, tension, audience, voice, evidence |
| Campaign, poster, social, ad | `graphic` or `campaign` | 1, 2, 3 (composition and image axes), 4, 6 | three concepts, finished artwork with the approved brand |
| Illustration, mascot, packaging, motion | specialty | brief, 3, 6 | real assets with production notes |
| Audit of brand work | `audit` | Crit Panel | findings only |

Church communications follow [Church Visual Identity](../church-visual-identity/SKILL.md) first. Product UI and website code go to [Product Design OS](../product-design-os/SKILL.md) after the brand exists. For logo routes set `mode`, `existingBrand` and `redesignAuthorized` truthfully in the structured intent; `node creative-studio/scripts/studio.mjs plan request.json` returns the stage plan.

## Specialist selection
Read [Specialist Routes](references/specialist-routes.md) and load the exact skills in the executable stage plan and its supportingSkills. For full brands, refreshes, posters, campaigns and static packaging, apply [Form & Signal](../form-and-signal/SKILL.md) to composition and [Human Poster Craft](../human-poster-craft/SKILL.md) to the message, proof, action and critique. Freeze the communication brief before art; consult the atlas as a sketching aid, not a fixed template. For audit set posterScope: true to review static artwork. Standalone logo work does not load the poster specialists. Preserve approved assets and use actual independent agents only when authorized and supported.

## The seven movements
Read [Studio Method](references/studio-method.md) for the full playbook. In short:

1. **Listen.** Freeze a one-page brief with facts labelled stated, sourced or assumed (`examples/brief-food-hotel.json`). Map the category: screenshot or read competitors' colours, type, names and symbols.
2. **Find the truth.** One sentence the brand can say that competitors cannot, from facts only. Write the tension it must hold. Name it now if it needs a name ([Lunour Naming](../lunour-naming/SKILL.md)).
3. **Diverge.** `node creative-studio/scripts/diverge.mjs deal brief.json --md genomes.md --out genomes.json --ledger <workspace>/genome-ledger.jsonl`. Tie every axis of each genome to a fact or reroll it. For static applications compare materially different reading paths using Form & Signal. Sketch three worlds: marks, a type set in the real name, a palette in real proportion, one hero application. [Divergence Engine](references/divergence-engine.md).
4. **Decide.** Run the [Crit Panel](references/crit-panel.md) on all three. For static communication use Human Poster Craft’s brief, reading-order, visual-argument, type and surface/action checks on rendered work. Choose one for stated reasons; keep what survives from the others. Ask the user to choose when they are present and the choice is costly.
5. **Build the system.** Mark refined with [Logo Design Intelligence](../logo-design-intelligence/SKILL.md) (drawn, never just typed and kerned), type that carries the brief's languages and currency, colour roles, the signature device, image rules, voice and the intensity dial. [Brand World](references/brand-world.md), [Taste Codex](references/taste-codex.md), [Type Library](references/type-library.md).
6. **Prove it in the world.** Apply Application Mockup Preflight before accepting any photographic branded mockup. At least eight touchpoints from the business itself, one quiet, one loud, one cheap, with real copy. Draw local objects from reference, not from memory. One launch idea in three executions.
7. **Tell the story.** Author the book in HTML and CSS with real fonts and vector art, build and check it, look at every page, lint it against the brief (`--brief`), crit it, package the files ([Editorial Brand Book](references/editorial-brand-book.md)).

## Tools (all local, all honest about what they do)
| Tool | Use |
|---|---|
| `scripts/diverge.mjs deal / stats` | Seeded, cliché-aware genomes; a ledger so repeat clients in a sector get new territory |
| `scripts/fonts.py fetch / info / check` | Fetch licensed families from google/fonts with licence and designer; check glyphs for Twi, Ga, Ewe, Yoruba, Igbo, Hausa, the cedi, the naira and more |
| `scripts/outline.py` | Shape and kern text with HarfBuzz and write one vector path per glyph, the start of a real wordmark |
| `scripts/book.py build / shots` | HTML to PDF with live text, every page rendered from the PDF, a contact sheet, embedded-font and fallback-font report; screenshots for social and posters |
| `scripts/taste-lint.mjs` | With `--brief`, flags times the brief does not contain; flags studio jargon in client work, unquoted font names, default faces, flat scale, AI gradients, framework palettes, card soup, label clutter, centred-everything, slop words, flag palettes, placeholders and emoji. Mark counter-examples with `data-lint="ignore"` |
| v3 production tools | `studio.mjs` plan, prepare and build; `dna-cli.mjs`; `scene.mjs`; `render_audit.py`; `type_lab.py`; `motion_lab.py`; `pdf_proof.py`; `visual_delivery.py`; `shot-brief.mjs`. See [README](README.md) |

Install what is missing only where the user allows it (`pip install fonttools uharfbuzz pymupdf pillow playwright`). If a tool cannot run, say so and mark the step not run.

**Application Mockup Preflight is mandatory for photographic branded applications.** Read [the surface-aware production contract](references/application-mockup-preflight.md). Freeze newly selected and existing vector masters, export actual raster references, request clean scenes and map the original art onto inspected surfaces. No generated redraw counts as exact. Use `surface_mockup.py reference / compose / verify`; complex surfaces need authorized professional compositing or a new blank plate. Do not accept a pasted-on appearance merely because the logo is correct. Check the final application against its hash and seven visual checks before book assembly.

Image generation is the host's tool, not the skill's. Use it for scenes and blank surfaces when available and permitted; place exact marks and text afterwards; label generated images as concepts. Without it, design with type, vector illustration and drawn concepts, and write the photography brief.

## Team and coordination
Roles, handoff packets and gates are in [Studio Team](references/studio-team.md). Run concept designers A, B and C in isolation (separate agents where the host allows, otherwise strict sequence) so the three worlds do not collapse into one. Use [Agent Team Architect](../agent-team-architect/SKILL.md) for evidence and independent review, and [Personal Craft](../personal-craft/SKILL.md) for depth and rational improvement. When called from Master Craft, use its pinned revision and do not call it back.

## References
- Method: [Studio Method](references/studio-method.md) · [Divergence Engine](references/divergence-engine.md) · [Brand World](references/brand-world.md) · [Studio Team](references/studio-team.md)
- Taste and craft: [Taste Codex](references/taste-codex.md) · [Type Library](references/type-library.md) · [Crit Panel](references/crit-panel.md) · [critique protocol](references/critique-protocol.md) · [principal art direction](references/principal-art-direction.md) · [craft lab](references/craft-lab.md) · [Design DNA Lab](references/design-dna-lab.md)
- Production and delivery: [Visual Production Director](references/visual-production-director.md) · [Editorial Brand Book](references/editorial-brand-book.md) · [contracts](references/contracts.md) · [workflow](references/workflow.md) · [agent roles](references/agent-roles.md)
- Evidence: [benchmark protocol](benchmarks/protocol.md) · [Kiln proof run](benchmarks/kiln-proof/README.md) · [sources](references/sources.md) · [v3 research](references/v3-research.md) · [naming record](references/naming-record.md)

## Done
A stranger can make a new, correct piece of the brand from the book without asking. Deliver the PDF, editable masters (SVG), fonts with licences, tokens and `brand.json`, the genome record, the crit notes and an honest status: concept, approved or production-ready, with clearance and proofs listed as open until they are done.

## PNG-first experiment
When making branded applications, first author and inspect the master, freeze its SVG and PNG derivatives, and open a real raster proof. Read [PNG-first production](references/png-first-production.md). Continue in the same assignment through scene generation where supported, exact PNG placement, image inspection, motion if requested, and final PDF/source delivery. Do not stop at a generated image. Preserve existing V4.1 mockup preflight: the new PNG bridge is a planar proof utility, not a replacement for its stronger safe zones, forbidden masks and review gates. Do not claim native image attachment when the host does not expose it. Do not claim synthetic scenes are generated photographs.

### Image handoff recovery
Before an image call, distinguish fresh scene generation from reference-guided editing. Use `scripts/image-handoff.mjs` with actual host capability evidence. A local file path or an SVG rasterization does not prove an image-tool attachment. When a missing-target rejection occurs, stop further image calls and request an explicitly identified, host-accessible image. Do not keep rephrasing or retrying an unsupported edit. Preserve the frozen PNG, actual error, receipts and unfinished delivery. Synthetic proofs must be labelled and cannot close the photographic gate. This policy prevents repeated invalid requests; it does not repair the host integration.

### Fresh scene success and scene acceptance
For a new image request, isolate a concise new-project scene brief and do not implicitly carry older brand boards forward. Only use the host-supported generation mode. Inspect the actual result immediately using sceneAcceptance in scripts/image-handoff.mjs: reject stale brands, text, nonblank or unusable surfaces. A successful response alone is not enough. A new-scene request succeeded for KERN, but a second returned KEEL, so image context routing is not fully solved. Continue from accepted clean plates through locked artwork composition and requested deliverables. Never label local PNG attachment or repeated generation as proven when it is not.
