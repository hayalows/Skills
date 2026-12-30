# Logo Design Intelligence 1.0.0

If the logo looks right on a mockup but disappears on a small label, the mark still needs work. Start with the [skill guide](SKILL.md) for a new mark, a refinement or an audit of an existing logo. The [public directory listing](https://skills.hayalows.com/#/specialist/logo-design-intelligence) is the public entry point.

[Creative Studio 4.3.0](../creative-studio/README.md) includes this specialist. A logo audit leaves the existing artwork alone. A redesign needs the owner's permission. The [integration guide](references/integration.md) explains when the planner calls the specialist and how it protects approved artwork.

Try this: *Use Logo Design Intelligence for a café sign. Show me how the two strongest sketches read in black and white and at the size of a receipt stamp. Keep the sketches beside the recommendation so I can see what changed.*

## Check a vector

From this folder, install the dependencies in [requirements.txt](scripts/requirements.txt) in your Python environment. Then run:

```sh
python scripts/audit_svg.py examples/fixtures/pass.svg --out /tmp/logo-proof
python tests/preflight_test.py
```

The test checks that the clean fixture passes and the fixture with live text and an image dependency fails. Open the [optical study](examples/optical-lab.svg) to see how overshoot, reversal and narrow spaces affect the drawing. A clean preflight cannot tell you whether a mark is original or memorable.

The [source notes](references/source-map.md) credit George Bokhua's *Principles of Logo Design* and James Martin's *Made by James*. No book artwork or extracts are bundled here. The [creative evaluation](evals/benchmark.md) is a proposed test, not a published score.
