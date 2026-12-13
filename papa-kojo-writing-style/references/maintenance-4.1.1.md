# V4.1.1 maintenance

This patch preserves Living Thought's approved composition workflow. It changes advisory checker behavior only. Baseline: 15fa872bd05c45f5fa6eb1d2843bb4b173f075f1 (V4.1.0). Master Craft 3.3.0 engineering route.

## Failure mechanisms and scope

- A single time or logistics word could suppress an otherwise valid rhetorical review cue. Require paired value shapes or repeated action/time shapes, with conservative exceptions for concrete ownership, colour, status, location and amounts. These are surface cues, not semantic truth tests.
- Complete long quotations could escape masking, and the reflection reviewer split quoted sentences before masking. Share the original checker's literal masking across the conversation and reflection reviewers, before segmentation. Unclosed literal spans remain available for review; ambiguous apostrophes and malformed markup remain limitations.
- Some detached illustrative openings were missed. Add narrowly scoped common verb forms and hypothetical business/computer scenes. Keep ordinary instructions, approved "Say you find" wording and formal assumptions outside the relevant cue.

## Reproduce

Run `python papa-kojo-writing-style/tests/maintenance_cli_e2e.py BASELINE_DIR CANDIDATE_DIR` using full skill directories at the respective pins. The 40 synthetic scenarios were defined before the maintenance implementation. V4.1.0 passed 21/40 on the local frozen baseline. The initial local maintenance prototype passed 40/40 after fixing an action-subject boundary; repository CI must independently verify the actual candidate, including historical diagnostics and test programs. Check the workflow artifacts for exact observations. No real personal writing is included.

No independent model evaluation or voice-preference gain is claimed. Review cues remain advisory. V4.1.0 remains the full fallback at the baseline pin. Do not roll back unrelated repository changes.
