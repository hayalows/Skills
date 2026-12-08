---
name: church-visual-identity
description: Design, adapt, and audit Christ-centered communications for The Church of Jesus Christ of Latter-day Saints, especially ward and stake flyers, social posts, Christmas Light the World campaigns, youth and FSY activities, scripture cards, presentations, invitations and banners. Apply official source guidance, verify permissions and campaign version, and produce polished editable drafts without implying headquarters approval.
---

# Church Visual Identity

Version 1.0 · 2026-12-08 · Independent working skill, not a Church publication or approval.

## Mission
Create sincere, clear, beautifully considered communications that help people feel God's love and choose to follow Jesus Christ. The message, audience, setting and permissions determine the design. Do not mistake decorative resemblance for faithful communication.

## Read before work
- `references/authority-and-rights.md`: mandatory scope and permission checks.
- `references/design-system.md`: typography, color, composition, imagery, intentional design.
- `references/campaign-playbook.md`: seasonal and local applications; refresh live campaign sources.
- `references/asset-registry.csv`: public downloads, official tools and controlled assets, with status.
- `references/production-and-review.md`: design craft, technical specifications and review gates.
- `examples/test-cases.md`: expected behaviors and failure cases.

## Workflow
1. **Classify authority.** Default to a local-unit draft unless user expressly identifies a personal or authorized institutional assignment. Never claim approval, simulate a headquarters signature, or invent permission. For a public-facing council exception ask for actual area direction; for headquarters work verify Visual Identity Office (VIO) authorization. Never bypass logins.
2. **Establish brief.** Capture organizer, audience, real objective, main gospel message, format, campaign year/region, language, date, venue, contact, imagery rights, approval owner, delivery format. Use `templates/brief.json`. If dates or organizers are unknown, build clearly marked editable placeholders; do not fabricate. For purely inspirational personal posts do not make up a unit affiliation.
3. **Refresh sources.** Current Handbook and authorized campaign package outrank historic GVSG. Use official communication guide and local-leader guidance. Search Africa West official channels for local campaign directions when relevant. Record source dates, access status, and asset-level rights. Never infer exact seasonal rules from an earlier year's materials.
4. **Choose strategy.** Identify what the reader should understand, feel and do. Select one primary action and one visual idea. Make the message intelligible to someone unfamiliar with Church vocabulary. Choose an appropriate formality level, not a rigid visual recipe.
5. **Find assets.** Start with official campaign generators/ready-to-share items; then authorized Gospel Media, local consented photos or original illustrations. No Church symbol or wordmark in newly designed personal/local work. Do not crop it out of publications to reuse. Use official template as supplied only within its permitted scope. Do not package restricted fonts, marks or private files.
6. **Develop directions.** For ambiguous creative briefs, produce 2–3 distinctly composed directions (e.g. quiet editorial, candid service photo, restrained symbolic illustration), then select or render best. Avoid mechanically filling templates. Reserve calm dignity for sacred content; youth work may be more lively while remaining readable.
7. **Build.** Set type and precise copy as editable layers; generate original visual artwork only when appropriate and permitted. Never render invented documentary imagery as real Church events. Use authentic licensed photos for factual reports. Use current authorized fonts where available; otherwise select a dignified substitute for local drafts and label it nonofficial. Use official palette swatches for exact production colors only after checking source values. For quick local drafts use labeled approximate colors. Prefer SVG/Figma/Canva source plus PNG exports when supported. A lightweight starter is `scripts/make_poster.py` (original typography-only draft; no official identifiers).
8. **Review.** Apply hard gates and scored design rubric in `references/production-and-review.md`. Check text at real mobile size, export crop, spacing, rights, names, quotations, dates, QR and accessibility. Revise weak work before delivery. Do not label a draft as approved. Deliver asset manifest, editable source, previews where possible and any unresolved review items.

## Deliverable contract
- Concept and audience rationale in one short paragraph.
- Editable artifact or layout spec if unavailable; production exports when supported.
- Asset provenance/usage status and source links; approval status stated honestly.
- Caption, alt text, and channel adaptations if requested or useful.
- No publication, messages, purchases or permission requests without approval.

## Example invocation
"Use church-visual-identity. Create three 1080×1350 local Light the World Christmas post directions for a Ghanaian audience. Theme: share Christ's peace. Use today's verified campaign context. Keep it welcoming; no institutional symbol. Provide editable source and an Instagram caption."
