# Logo Design Intelligence v1.0.0

Standalone skill candidate for Creative Studio 2.5.1. Based on design methods studied in George Bokhua's *Principles of Logo Design* and James Martin's *Made by James*. This is an original workflow and technical preflight toolkit, not a reproduction of the books. Read `SKILL.md` first, then the relevant reference modules. The proposed merge steps are in `references/integration.md`.

Try: "Use Logo Design Intelligence to develop a brand mark for [brand]. Start with the actual brief, map ideas, produce rough sketches across distinct territories, compare and refine the best candidates, render the vectors and show the evidence. Flag anything untested."

Technical preflight: install the dependencies from `scripts/requirements.txt`, then run `python scripts/audit_svg.py examples/fixtures/pass.svg --out /tmp/logo-proof`. Run the fail fixture to confirm that live text and image dependencies are flagged. The script is deliberately conservative; it is not a general SVG sanitizer or subjective quality scorer. Inspect the proof manually.

`evals/benchmark.md` is a proposed creative evaluation suite; no LLM benchmark claims are made. This branch proposes integration into Creative Studio 2.5.1. The specialist planner is wired; full repository CI and independent creative tests remain pending. No original book artwork or text extracts are included in this package.

`examples/optical-lab.svg` and `.png` contain original diagnostic illustrations of overshoot, reversal and counterspace. Values shown are examples for comparison, not universal recommendations. `examples/pass-proof` and `examples/fail-proof` contain actual preflight results from the two simple fixtures. The pass fixture is a technical test, not a proposed brand logo.

## Creative Studio 3.1 integration
Registered in the shared catalogue and planner for new or authorized logo work. Existing logos remain protected. The book-source map and original research are retained. Custom Lettering Lab is a studio extension. Run `python tests/preflight_test.py` for the pass/reject fixtures.
