# Skills

A practical library of reusable agent skills.

## Master Craft: one-call orchestration

[Master Craft](master-craft/SKILL.md) is the single entry point for selecting and sequencing relevant skills across this repository. Its [live-freshness protocol](master-craft/references/freshness.md) reads the latest committed `main` version and finds newly added skills without depending on a manually updated map. It uses Personal Craft for substantial execution, Product Design OS for real UI/UX, engineering/research/brand specialists as needed, and Vercel Deployment Steward for eligible releases. The [routing map](master-craft/references/skill-map.md) provides curated hints for existing skills, including Matt Pocock's collection; the current Git tree is authoritative. See [usage and installation](master-craft/README.md). It does not automatically grant tools, launch agents or publish anything.

## Use from any model or agent

Agents that open this repository find [`AGENTS.md`](AGENTS.md) (and `CLAUDE.md`, which imports it). Assistants that can only fetch URLs can start from [`llms.txt`](llms.txt). Chat models and APIs with no file access can take a single pasted file built with `node master-craft/scripts/bundle.mjs`. Install paths for Claude Code, Codex, Gemini CLI, Cursor and Copilot are in [portability](master-craft/references/portability.md).

Run `npm test` for every check and `npm run build` for the public directory and bundles.

## Skill Library

- [Persistent Craft](persistent-craft/SKILL.md) · Objective-driven continuation, reverse evidence tracing, checkpoint recovery and bounded retries.

- [Deep Intelligence](deep-intelligence/SKILL.md) · Investigate public claims, companies and product releases through primary sources, technical evidence, competing hypotheses and independent verification.

- [Graphic Design Taste](graphic-design-taste/SKILL.md) · Design and critique social media graphics, posters, flyers and brand identity visuals using evidence-backed composition, typography, color and visual perception.

- [Proof Studio](proof-studio/SKILL.md) · Made by Claude. Render posters, flyers and social graphics from a short brief, then measure attention, lint against graded evidence and write the rationale. Twelve layouts drawn from measured classics.
- [Kiln · Creative Studio 4.1](creative-studio/SKILL.md) · Studio-grade brand identity and graphic design. A seeded Divergence Engine keeps every client's brand different, a Taste Codex and Crit Panel hold the bar, and the tools fetch licensed type, check African-language glyphs, outline wordmarks and build self-checking PDF brand books. Surface-aware exact-master mockups use inspected planar surfaces and visual review. Existing specialist skills remain available.
- [Identity Studio](identity-studio/SKILL.md) · Research, construct and test original brand identities with an SVG concept lab, colour audit and blind-review protocol. Alpha release.
- [Goldweight](goldweight/SKILL.md) · Made by Claude. Brands that carry a proverb: build a full identity the way a studio does, from one sourced sentence to a brand board, a 16-page brand book and a blind test, with a measured Ghana colour map, West African language and cedi checks, folklore rights and real-world stress tests.
- [Church Visual Identity](church-visual-identity/SKILL.md) · Independent design skill for Christ-centered ward and stake communications, seasonal campaigns, asset provenance and design review.

- [Agent Team Architect](agent-team-architect/SKILL.md) · Design, run and verify agent workflows with bounded repair and human approval.

- [Interface Workshop](interface-workshop/SKILL.md) · Build and practise responsive interface design through real tasks.
- [Engineering Workshop](engineering-workshop/SKILL.md) · Build, debug and verify software through working examples.
- [Springboard Mentor](springboard-mentor/SKILL.md) · Continue student conversations naturally, verify institutional guidance, apply REACH, and track confirmed follow-ups.

- [`behavioral-interaction-design/`](behavioral-interaction-design/SKILL.md)
- `consulting-grade-reports-decks/`
- `design-taste-frontend/`
- `frontend-design/`
- [`gemini-frontend-design/`](gemini-frontend-design/SKILL.md) (Google Gemini, Apache-2.0; [original source](https://github.com/google-gemini/demolab/tree/main/skills/gemini-frontend-design))
- `human-copywriting/`
- `humanize-my-writing/`
- `luna-astra-behavior/`
- `lunour-brand-strategy/`
- `lunour-naming/`
- `papa-kojo-writing-style/` — **Living Thought 4.0.0** (current stable writing skill). [Release notes](papa-kojo-writing-style/RELEASE-4.0.0.md).
- `master-craft/`
- `personal-craft/`
- `premium-editorial-report-pdf/`
- `product-design-os/`
- [Visual Intelligence](visual-intelligence/SKILL.md) — Research visual references, synthesize original directions and record testable design lessons; optional support for Product Design OS.
- `security-audit/` (Cloudflare, MIT licensed)
- `ui-ux-craft/`
- `website-ux-audit/`
- `vercel-deployment-steward/`

Each skill keeps its own `SKILL.md` plus any supporting `references/`, `agents/`, and `assets/` files.

## Vercel Deployment Steward

The [Vercel Deployment Steward skill](vercel-deployment-steward/SKILL.md) helps keep Hobby deployments under control across all projects. It audits account-wide deployment history, flags shared-repository fan-out, reviews release readiness, and explains ways to reduce unnecessary preview and production builds.

It includes a read-only Node CLI, an offline test harness, release guidance, current platform references, and an evidence-based Pitch Night case study. Its FREEZE threshold is an advisory safeguard for unattended releases, **not proof that Vercel cannot publish**. Following a verified manual API 402 and subsequent successful Git deployments, the skill now distinguishes the two creation paths and avoids claiming a guaranteed retry minute. It does not deploy projects, change billing, disable Git deployments, or run recurring checks without separate authorization.

See [operations](vercel-deployment-steward/references/operations.md), [CLI usage](vercel-deployment-steward/references/cli-usage.md), and [platform facts](vercel-deployment-steward/references/platform-facts.md).

## Security Audit

`security-audit/` is a locally saved copy of Cloudflare's multi-phase defensive security audit skill, including all domain companions, JSON schema, validators, tests, and its MIT licence. Use [the skill](security-audit/SKILL.md) to review code and [PKM usage notes](security-audit/PKM-USAGE.md) for scoped checks and complete-audit setup. Full audits need an isolated OS-enforced sandbox; do not test live services or confuse unverified concerns with confirmed vulnerabilities.

## Product Design OS

`product-design-os/` is a source-backed product design operating system for designing, reviewing, improving, and specifying digital products at a high standard.

It synthesizes:

- interface craft and component design from Adrian Kuleszo's *How to Design Better UI 3.0*
- cognitive and behavioral design principles from Jon Yablonski's *Laws of UX*
- habit and engagement mechanics from Nir Eyal and Ryan Hoover's *Hooked*, with stricter user-benefit and anti-dark-pattern guardrails
- current accessibility guidance from WCAG 2.2 and WAI-ARIA APG
- current Android accessibility guidance
- Nielsen Norman Group usability heuristics and progressive disclosure guidance
- GOV.UK form-validation patterns
- current Core Web Vitals guidance from web.dev

Version 2 adds what turns a specification into a finished screen:

- a job-sizing table, so a small fix does not run a full process
- a visual direction step, so the look is chosen for the subject instead of defaulting to a template
- a build-and-look loop: static checks, screenshots at 360, 768 and 1280, operated checks, measured contrast
- a ten-dimension quality rubric with a floor for each dimension
- guidance for budget phones, metered data, weak networks and mobile payment flows
- `assets/tokens.css`, a starter token set with measured contrast in light and dark
- `scripts/ui-lint.mjs`, a dependency-free checker for HTML, CSS, JSX and TSX, with a contrast calculator

### Use it

Start with:

```text
Read product-design-os/SKILL.md and apply it to this product/design task.
```

The root skill routes into focused reference files, so an agent can load only the material needed for the task.

### Typical prompts

```text
Use Product Design OS to redesign this onboarding flow. Keep the existing brand, reduce friction, include every interaction state, and explain the decisions that materially affect the user.
```

```text
Use Product Design OS to audit this mobile app flow. Separate evidence from inference, identify the highest-impact issues, check accessibility and performance, then produce a prioritized fix plan.
```

```text
Use Product Design OS to design a new dashboard from this brief. Start with the user task and information architecture, then define layout, components, states, responsive behavior, accessibility, and handoff specs.
```

```text
Use Product Design OS to review this retention idea. Apply the ethical behavior-design gate before using habit-forming mechanics.
```

## Structure

- `product-design-os/SKILL.md` — router, workflow, decision rules, deliverables, and quality gates
- `references/foundations.md` — user goals, mental models, cognitive laws, hierarchy, information architecture
- `references/interface-craft.md` — responsive layout, grids, spacing, type, color, elevation, cards, hero sections
- `references/component-patterns.md` — buttons, forms, navigation, search, selects, dialogs, tables, states
- `references/accessibility.md` — WCAG 2.2, keyboard/focus, semantics, contrast, motion, input, validation
- `references/behavior-ethics.md` — Hook Model, habit testing, autonomy, user-benefit gates, deceptive-pattern prevention
- `references/research-validation.md` — research, usability testing, analytics, experiments, performance metrics
- `references/design-systems-handoff.md` — tokens, component APIs, documentation, Figma/code parity, handoff
- `references/examples-recipes.md` — worked examples across common product categories
- `references/audit-checklist.md` — reusable audit and pre-launch quality checklist
- `references/visual-direction.md` — choosing a look on purpose: loudness, subject, six dials, default-look check
- `references/build-and-verify.md` — the render-and-look loop, interaction checks, evidence words
- `references/quality-rubric.md` — ten scored dimensions with floors and a report format
- `references/constrained-contexts.md` — budget phones, metered data, unreliable networks, mobile payments
- `assets/tokens.css` — starter design tokens, light and dark, contrast measured
- `scripts/ui-lint.mjs` — static interface checks and contrast calculator (Node, no dependencies)
- `references/source-map.md` — source provenance and current external references

## Philosophy

A polished screen is not the goal by itself. The goal is a product that helps a real person complete a meaningful task with clarity, confidence, accessibility, resilience, and as little unnecessary effort as possible. Visual quality matters, but it cannot compensate for a broken flow.

The skill treats psychology as an explanatory tool, not a permission slip to manipulate people.

## Public Skills Directory

This repository includes a lightweight public catalogue for browsing the skills.

- Source: `site/`
- Build command: `npm run build`
- Generated output: `dist/`
- Deployment target: any static host; `vercel.json` is included for Vercel
- Skill content is generated directly from each top-level `SKILL.md`, so the website stays aligned with the source files.

The catalogue includes search, discipline filters, shareable hash routes, readable skill documentation, copyable invocation prompts, and downloadable `SKILL.md` files.

## Matt Pocock Skills Collection

A complete MIT-licensed snapshot of Matt Pocock's engineering and productivity skills is saved under [`collections/matt-pocock-skills/`](collections/matt-pocock-skills/README.md). It includes 27 main skills, experimental and miscellaneous skills, and their supporting files. See [PKM usage notes](collections/matt-pocock-skills/PKM-USAGE.md) for setup and project examples. This copy is not automatically installed as an agent plugin.
