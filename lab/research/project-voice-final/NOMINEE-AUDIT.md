# Independent nominee audit, 2026-12-13

Source: Gemini final nominee d864c40dcaf1b71b9af74ee4388a8d6e048ff5f9 (SKILL blob c699a43a4a7a47dd578816a408e6df12d6ac62a1). Frozen stable and earlier Gemini pins remain in PROTOCOL.md. Main was not edited.

## Independent execution

GitHub Actions run 49098949998: nominee 23/24 on the existing independent diagnostic set, 11/11 existing Python test programs exit zero, 63/63 unittest discovery methods pass. Repository npm test and npm run build pass. The run also executed the original analyze.py on frozen archived evidence.

Run 49099220635, tested research commit 11a9e817f716bf173b6a6cf1cbd290dced356e64: conservative overlay 24/24 original independent diagnostic cases versus 23/24 nominee; 20/20 predeclared boundary cases versus 10/20 nominee; 11/11 Python programs and 63/63 unittest methods pass; repository tests and build pass. These test counts overlap and must not be added. Cases are synthetic and target known failure mechanisms, not an independent held-out voice-quality dataset.

Run commands and exact source revisions are in .github/workflows/project-voice-independent.yml. Download the voice-cli-evidence artifact from each run for JSON records. The overlay is built only in a disposable copy using build_nominee_overlay.py. It corrects numeric delimiter handling (original example two punctuation commas measured 0 -> 133.3 per 1000 prose words), scope of factual reversal suppression, missed example verbs, two mojibake apostrophes, and two inconsistent historical correlations in the profile. No new composition architecture or model capability is claimed. The version metadata is retained for compatibility with the frozen tests; identify the overlay by the script commit, not by the nominee version string alone. The scoped regex remains advisory and cannot establish meaning or intent.

## Reanalysis of saved rankings

Recomputed the main first-place totals A14/B4/C10, ablation D8/C4, and final A20/E8 from individual saved judge ranks and mapping. Treat a brief as one observation: majority across the two judges, ties when they disagree. Two-sided exact sign test among decisive pairs:
- A vs B: 9 wins, 4 losses, 1 tie; p=.266845703125.
- A vs C: 7 wins, 6 losses, 1 tie; p=1.
- B vs C: 6 wins, 5 losses, 3 ties; p=1.
- A vs E: 8 wins, 2 losses, 4 ties; p=.109375.
- D vs C: 4 wins, 2 losses, 0 ties; p=.6875.
No comparison reaches p<.05 even before multiplicity adjustment. These exploratory samples also reuse some prompts and prior outputs, so these p-values should not be treated as confirmation. Recomputed Pearson correlations from 42 saved metric rows and mean judge scores: SD -.059, CV -.084, mean length .023, commas .174, parataxis .023, ease .181, checker flags .117. No strong linear relationship in this sample; no proof of universal absence of correlation. The report's profile had inconsistent SD and CV values; the overlay corrects them.

## Truth gate and provenance limits

All-pass judgments require independent review. For example, A FR12 says "Most of the time it has nothing to do with the teacher" although the fictional brief only says many ordinary reasons are possible. A FR13 "without costly surprises" risks overstating the offered print proof check. These are review candidates, not a complete independent truth audit. The saved judge records support replaying scores, not independently proving the claimed writer isolation or actual model runtime. No author preference has been collected on these archived Frontier-14 drafts in this audit.

## Final writing benchmark

The 60-item private holdout SHA-256 remains 0d9e3d64aa7e1794893bb5df9688a4f1616dcc169abc937295ee3893adff1dc9. A private four-arm package was generated and verified: each candidate appears 15 times per position overall and 2 or 3 times per position per register. All 240 outputs per model remain missing. Four attempts to execute a small separate development pilot on the connected Vercel AI Gateway using openai/gpt-5-mini returned HTTP 401 credential rejection; gateway reported no billing. No private holdout briefs or diary material were submitted. No model outputs were fabricated. Do not declare a writing winner until actual isolated runs and author judgment.

## Decision

The patched nominee is the best verified engineering candidate on the scoped CLI cases. Retain Living Thought's approved writing workflow and keep all candidate controls frozen. Do not promote any stable release or infer personal voice superiority from software tests. Additional full writing evaluations require authenticated model execution or separately isolated writer sessions. No changes to production or installations.
