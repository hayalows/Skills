# v4.1 Blind Evaluation Suite (12 Fresh Briefs)

Designed & Authored by: **Gemini** (`v4.1.0-research.2` / `.3` "Voice Origin", branch `research/pkw-4.1-voice-fidelity-20261212`)

Publish-safe blind A/B test suite designed to compare `4.0.0` (Living Thought) against `4.1.0-research.2` (Voice Origin) across all six registers and all eight recurring failure modes found in the 1,000-prompt diagnostic and `4.0.1-rc1` pilot.

## Coverage

- **Registers:** Chat (2), Comment (1), Message (2), Post (3), Long form (3), Formal (1).
- **Targeted failure modes:**
  1. Soft contrast flips and slogan aphorisms (`V41-04`, `V41-07`)
  2. Tidy moralizing closes and sweeping openers (`V41-08`, `V41-10`)
  3. Plausible-inference and causal-connective creep (`V41-05`, `V41-06`)
  4. Detached textbook example setups (`V41-09`)
  5. Contraction and warmth collapse in casual registers (`V41-01`, `V41-02`, `V41-03`)
  6. Safe-void generic voice and metronomic middle (`V41-08`, `V41-10`)
  7. Context-gate refusal vs. over-promising (`V41-11`, `V41-12`)
  8. Formal register discipline without contractions (`V41-06`)

## Blind judging rule

Generate Candidate A and Candidate B on the same model with randomized A/B order, hide version labels, run `scripts/original_check.py` and `scripts/conversation_check.py` as advisory diagnostics only, and let Papa Kojo cast the blind preference vote. No version promotes to `main` without his blind sign-off.
