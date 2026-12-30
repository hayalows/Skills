# Master Craft: skill map

This is the legacy checkout map. The inventory check reads the paths below relative to the `master-craft` directory. A Markdown viewer opens them from `references` instead, so those links may not open in GitHub. For clickable entries use the [published directory](https://skills.hayalows.com/) or open the folder beside `master-craft` in your checkout. The [current routing guide](../SKILL.md) explains which method to use.

This is a **curated routing hint list**, not the authoritative inventory and not a command to load every skill. New skills, renamed folders and updated instructions are automatically detected by the live Git tree; do not reject a skill because it is absent from this map. Read the [freshness protocol](freshness.md) before selecting skills. Paths are relative to `master-craft/` in a complete `hayalows/Skills` checkout. **Before applying a selected skill, read its actual `SKILL.md` and any relevant references.** This map summarizes triggers; the skill file controls its own method. New files may be added after this index was written. Use the current main branch tree or `node master-craft/scripts/inventory.mjs --latest --json` to find them automatically. The map may be revised later for better descriptions, but must never override currently committed skill content. Do not assume a copied skill is installed in the active agent runtime.

**Selection:** usually choose one task-domain owner, `personal-craft` for substantial execution, and zero to three conditional specialists. Use additional skills only where a specific quality gate needs them. A tiny rewrite, read-only audit, or explanation may need only one. Avoid loading competing procedures simultaneously. Distinguish model-invoked vs user-invoked and experimental skills; reading a manual is not the same as invoking a named command.

## Core execution, product, brand, writing and reporting

For the original interface chooser see [Which design skill?](../legacy.md#which-design-skill).

- [personal-craft](../personal-craft/SKILL.md) — Execution baseline for substantial code, research, design, QA; obey verification policy.
- [product-design-os](../product-design-os/SKILL.md) — Product tasks: flows, UI/UX, visual direction, accessibility, interaction states, responsive systems, build-and-look verification and rubric scoring. Self-contained.
- [behavioral-interaction-design](../behavioral-interaction-design/SKILL.md) — Specialist for user-chosen activation, progress, feedback, delight, and voluntary repeat use. Pair with Product Design OS when the wider flow needs design work.
- [ui-ux-craft](../ui-ux-craft/SKILL.md) — Detailed interface craft and critique, backed by evidence.
- [website-ux-audit](../website-ux-audit/SKILL.md) — Read-only or evidence-first usability diagnosis of an existing site.
- [design-taste-frontend](../design-taste-frontend/SKILL.md) — Marketing pages, portfolios, aesthetic composition and implementation.
- [visual-intelligence](../visual-intelligence/SKILL.md) — Supporting visual research, reference evidence and competing directions when the visual problem is unresolved; skip minor fixes and approved directions.
- [frontend-design](../frontend-design/SKILL.md) — Visual direction, typography, layout and purposeful motion.
- [vercel-deployment-steward](../vercel-deployment-steward/SKILL.md) — Mandatory preflight for relevant Vercel builds/releases or quota issues.
- [security-audit](../security-audit/SKILL.md) — Explicit defensive security reviews or real identified trust-boundary risk.
- [creative-studio](../creative-studio/SKILL.md) (Kiln, Creative Studio 4): default domain owner for coordinated brand identity and graphic design. Seven-movement studio method, seeded Divergence Engine, Taste Codex, Crit Panel, licensed type and glyph checks, vector wordmarks, self-checking PDF brand books, plus the v3 specialist routes, shared brand data and evidence review; explicit individual skill requests remain valid.
- [form-and-signal](../form-and-signal/SKILL.md): Composition specialist, six creative operations and 100-layout atlas; selected within Creative Studio for static applications and poster critique.
- [human-poster-craft](../human-poster-craft/SKILL.md): Message, proof, action and communication critique specialist; Creative Studio remains domain lead.
- [logo-design-intelligence](../logo-design-intelligence/SKILL.md): Specialist for new or authorized logo design, custom wordmarks, optical refinement and read-only audits. Creative Studio remains domain owner.
- [proof-studio](../proof-studio/SKILL.md) — Proof Studio (made by Claude): render, measure, lint and explain social graphics, posters, flyers and campaign series from a brief. Lead when a finished file and an evidence-backed rationale are needed; pair with graphic-design-taste for art direction and human-copywriting for words.
- [goldweight](../goldweight/SKILL.md) — Goldweight (made by Claude): build a complete brand identity system with board, book and checks, with African design grammar, a measured Ghana colour map, language and currency checks for type, folklore rights and real-world stress tests. Lead for identity and brand books; pair with lunour-brand-strategy for positioning and lunour-naming for the name.
- [lunour-brand-strategy](../lunour-brand-strategy/SKILL.md) — Positioning, messaging, visual identity, brand systems and audits.
- [lunour-naming](../lunour-naming/SKILL.md) — Company/product/feature naming and screening.
- [human-copywriting](../human-copywriting/SKILL.md) — Audience-aware persuasive or explanatory original writing.
- [humanize-my-writing](../humanize-my-writing/SKILL.md) — Repair existing prose while preserving meaning and voice.
- [papa-kojo-writing-style](../papa-kojo-writing-style/SKILL.md) — Papa Kojo’s own voice for messages, posts, emails, talks and essays. The [writing skill in this checkout](../../papa-kojo-writing-style/SKILL.md) is Living Thought Refined 4.1.2.
- [thoughtful-cold-email](../thoughtful-cold-email/SKILL.md) — Relevant ethical outreach and proposal messages.
- [create-opportunities](../create-opportunities/SKILL.md) — Find real clients/jobs, generate proof of work and bounded proposals.
- [consulting-grade-reports-decks](../consulting-grade-reports-decks/SKILL.md) — Research-led business analyses, briefs and persuasive report structure.
- [premium-editorial-report-pdf](../premium-editorial-report-pdf/SKILL.md) — Produce well-designed PDF reports and presentation decks.
- [luna-astra-behavior](../luna-astra-behavior/SKILL.md) — Explicit high-judgment handling instructions, not model changing.

## Engineering

Use [Engineering Workshop](../engineering-workshop/SKILL.md) for local diagnosis, implementation and review. Matt Pocock’s skills are [optional](../../lab/optional/README.md). Consult a restored skill only on explicit request.

## Scope and conflict resolution

- `personal-craft` provides the cross-domain working agreement, including its verification and permission rules. The specialized skill supplies domain-specific guidance, not extra authority.
- `product-design-os` governs actual UI/UX/product tasks; do not invoke it for an unrelated coding fix, research report or server deployment.
- `website-ux-audit` is observation-first; a request for audit only does not authorize edits.
- `security-audit` supports source-first defensive examination; full audit mode only when explicitly requested and its isolation requirements can be met. Ordinary implementation still applies proportional security checks through the project quality gates.
- `vercel-deployment-steward` is a conditional release gate for Vercel, not a reason to deploy automatically.
- Matt's experimental or Claude Code-specific skills require supported tools and clear reason. An agent without their prerequisites must explain the limitation or choose a compatible workflow.
- Resolve contradictory methods by system/platform requirements and explicit current user constraints first, followed by project rules, `personal-craft`, domain skill and optional helpers. The root master skill never overrides authorization.

## Evidence and models

- [Business Craft](../business-craft/SKILL.md) owns commercial diagnosis, offers, customer acquisition, sales, pricing, retention, profitability and growth decisions. Select it automatically for relevant work; add research and calculation review as needed.

- [Product Evidence](../product-evidence/SKILL.md) for measuring task outcomes, checking instrumentation, comparing alternatives, or deciding from rollout evidence.
- [Model Assurance](../model-assurance/SKILL.md) for financial models, forecasts, simulations and quantitative decision checks.
