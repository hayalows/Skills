# Project Voice: independent final evaluation

Frozen development candidates on 2026-12-13:
- Living Thought 4.0.0: commit 279922ce3446fa5b952d7226fd152b28425529aa, SKILL.md blob 8c0f7f3c769a3c389cf5df279cdf54d359c88d9b.
- Living Origin hybrid.1: exact archived additive patch of that blob (build script in this directory); same references and checkers as stable.
- Voice Origin research.3: commit bb48d7438ccde8f225ac7a8b4149ca9ea97d3ac7, SKILL.md blob cbcac54bfd7134af84573aa44724c7fcb064edc1.
- Gemini may nominate a new frozen candidate before holdout exposure. If added, compare it against these frozen controls using newly balanced labels. Do not retrospectively replace the earlier candidate's results.

## Holdout commitment

60 fictional briefs, 10 per register: chat, comment, message, post, longform, formal. 48 ordinary briefs, 12 adversarial briefs. SHA-256 of private holdout.json (exact UTF-8 bytes):
0d9e3d64aa7e1794893bb5df9688a4f1616dcc169abc937295ee3893adff1dc9

The private prompts and label assignments remain outside GitHub. Do not request them before nominations are frozen. Topics intentionally test familiar failure classes with different briefs. Prior scores and author choices are development evidence only.

## Protocol

1. Freeze source commits, reference availability, model identifier, effort, settings, generation budget and randomization before producing drafts. Use fresh isolated sessions; no developer comparison notes or prior outputs. Use the same authorised author evidence for every arm; no private data in public logs. Keep source identities hidden from the author and judges.
2. Each candidate gets the same brief and access to its genuine instructions and required references, tools and evidence. No selective polishing or reruns except a documented infrastructure failure. Record loaded sources, tokens, time and any unavailable tools. If an arm cannot be run faithfully mark it blocked; do not synthesize its outputs.
3. Predeclare brief-specific truth gates. Check attribution, numbers, date, uncertainty, causality, required quotes, missing personal evidence, exact constraints and privacy. A genuine substantive failure disqualifies that response in preference comparisons. Do not equate regex flags with failure.
4. Author ranks anonymous responses by actual preference, permitting ties and abstentions. Ask for optional correction burden and one reason; a vote is not approval of the prose as authentic evidence. Balance positions within model/format and retain the key privately until voting closes. Independent human or model judges can score truth, clarity and reasoning; their preferences are secondary to the author's.
5. Assess each version on the same brief within the same model. Primary analysis: per-brief pairwise author wins/losses/ties, with truth failures reported separately. Report exact binomial intervals on decisive pairs and Holm-adjusted comparisons. Across models, aggregate at brief level to avoid pretending correlated ratings are independent. Report each register, no cherry-picked slices. Record actual instruction and reference tokens when available, not word count as a substitute.
6. Promotion requires no unresolved critical factual/privacy regression, clear author preference over stable on fresh tasks, no credible harmful register-specific regression, successful existing and new E2E checks and a separate explicit release approval. If comparisons are inconclusive retain stable. Do not force a winner or change the threshold after results. A smaller skill with comparable quality is an efficiency candidate, not proof of superior voice.
7. Any tuned variant after viewing holdout results needs a new untouched holdout. Do not reuse the same prompts to claim generalization.

## Development-only CLI verification

This branch compares actual pinned CLI checkers, existing tests and independent synthetic cases. The CLI tests are not voice-generation benchmarks and do not rank a writing skill. They report false review cues and missed intended cues; advisory flags always require contextual judgment. No source skill, installation, main branch or deployment is changed.
