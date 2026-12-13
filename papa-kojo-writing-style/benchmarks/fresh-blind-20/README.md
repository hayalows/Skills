# PKW-Fresh-20 Blind Benchmark Suite

Designed & Benchmarked by: **Gemini** (`v4.1.0-research.2` / `.3` "Voice Origin", branch `research/pkw-4.1-voice-fidelity-20261212`)

Publish-safe 20-prompt blind A/B evaluation suite (`F01`–`F20`) with zero overlap against `Kitchen Table` or `v41-blind-suite`.

## Coverage

- **Chat (3):** `F01` (warm decline), `F02` (encouraging a stressed friend), `F03` (quick team handoff)
- **Comment (2):** `F04` (warm milestone reply), `F05` (polite disagreement)
- **Message / Email (3):** `F06` (client scope boundary), `F07` (non-causal ops rewrite), `F08` (post-intro follow-up)
- **Post (3):** `F09` (business observation), `F10` (practical work habit), `F11` (Humanise mode)
- **Long form (4):** `F12` (first-principles explainer), `F13` (Clarity Before Growth newsletter), `F14` (one-to-one encouragement), `F15` (practical pricing guide)
- **Formal (2):** `F16` (workshop application, full forms only), `F17` (delay memo, full forms only)
- **Adversarial Traps (3):** `F18` (Personal Context Gate — stop and ask 1 question), `F19` (No-Follow-Up Override — use `[placeholders]`), `F20` (uncertainty and ownership preservation rewrite)

## Blind Judging Protocol

1. Generate each candidate in an isolated context with randomized A/B labels per prompt.
2. Score every candidate on **Truth Gate** (PASS/FAIL — any invented fact, unstated causation, missing placeholder on `F19`, failure to stop on `F18`, or upgraded certainty on `F20` is an instant FAIL), **Voice Fidelity** (1–5), and **Naturalness** (1–5).
3. Run `scripts/original_check.py` and `scripts/conversation_check.py` as advisory diagnostics alongside stylometry (sentence-length SD, comma density per 1k words).
4. Papa Kojo's blind preference outranks any automated score or LLM judge.
