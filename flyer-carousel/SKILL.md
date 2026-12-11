---
name: flyer-carousel
description: "Create coordinated social-media carousels with editable HTML, rendered storyboards and approved, ordered PNG exports. Use for swipe posts, Instagram carousels, multi-slide explainers or social campaigns. In Kiln, defer art direction and existing-brand protection to Creative Studio."
metadata:
  version: "1.0.0"
  author: "Adapted by Hayalows from Flyer Carousel by Koladele Olaitan (@publikphigor)"
routing:
  roles: [specialist]
  default_role: specialist
  category: graphic-design
---

# Flyer Carousel

Based on Koladele Olaitan's Flyer Carousel prompt, supplied with the statement "Free to use, share and change." This adaptation retains the storyboard/approval/export workflow; it does not require the original optional paid image service.

## Intake and direction

Read the actual brand assets and brief. Establish audience, channel, message, evidence, action, intended slide count and permitted imagery. Default to 5–8 slides at 1080 × 1350 px (4:5); respect an explicitly different format. Verify platform limits when relevant. In Kiln, the lead selects the concept with Graphic Design Taste, Form & Signal, Visual Intelligence and Human Poster Craft. Apply the existing brand's approved colours, fonts, artwork and voice instead of forcing a generic bright palette. Never alter a protected logo. If assets are unavailable, disclose the limitation and mark the work exploratory.

## Gate 1: storyboard

- Freeze the message, evidence, CTA and slide manifest. Develop three genuinely different hooks for substantial briefs; select one for a reason tied to the brand.
- Make slide 1 earn attention through a relevant visual argument or surprising composition; no empty title card. Give each point slide one idea. Vary reading paths, scale and illustration roles while keeping a coherent system. Close with one clear action and the approved identity.
- Aim for about 25 words per slide, headline 60–120 px, body 36–50 px and minimum 24 px at default dimensions; adjust deliberately for other formats. Keep text and logos at least 60 px from edges at 1080 × 1350. Intentional image bleed is fine. Preserve exact claims, spelling and approved assets. Footer and swipe cues are optional when brand and reading path warrant them.
- Use one ground per slide by default. Compute WCAG relative luminance and colour ratios: at least 4.5:1 for normal text; 3:1 only for type over 100 px. Check text against its actual local background, including image overlays. Review readable feed-width previews and full-size output.
- Write a slide plan (number, exact copy, composition, colours, contrast ratios, asset source). Use consistent image direction; generate only when supported and permitted, inspect every image and composite exact logo art instead of asking an image model to redraw it. Use authored SVG or licensed/user-supplied images as appropriate. Never request or expose API keys in chat; no paid provider, account creation or private-asset upload without approval.
- Build a self-contained HTML storyboard with one fixed-size .slide per figure, in posting order. Use CSS pixel geometry at actual size; place SVG inside a positioned wrapper. Embed or locally package assets/fonts with rights recorded. Avoid unsupported export effects (blend modes, text clipping, blur). Keep scaled previews separate from full-resolution slides. Provide the actual storyboard and editable source, not a description alone.
- Render every slide and inspect text, margins, overlap, wordmark, hierarchy, factual accuracy, visual coherence and mobile readability. Fix failures; disclose assumptions and missing assets. Label the exact revision pending approval and stop before final export. Do not treat a plan or preview as approval.

## Gate 2: approved export

Require explicit approval of the current storyboard revision; changes invalidate approval. Export each slide individually at the requested dimensions, ordered filenames such as 01-hook.png, 02-point.png. Prefer deterministic local browser screenshots at deviceScaleFactor 1 after fonts and assets finish loading, with no network dependency where possible. An HTML browser export button may use a locally bundled html2canvas library; if a CDN is used, disclose the dependency. Never claim that a button works without exercising it. Provide saveable images or a ZIP with ordered files when possible. For a requested LinkedIn PDF, use one full-size slide per page; inspect the actual PDF. No automatic publishing.

## Acceptance evidence

Record storyboard revision, slide count, dimensions, contrast ratios, assets and fonts, per-slide visual findings, approval evidence, export method, actual files and measured dimensions. Report incomplete stages and failures. A single contact sheet is a preview, not a substitute for separate final images. Do not claim independent review or automated creative quality. Use existing Kiln QA and proof tools when available.
