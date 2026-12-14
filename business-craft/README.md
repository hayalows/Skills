# Business Craft 1.2.0-rc.1

A portable commercial decision workflow, independently authored and informed by published business frameworks. It is not an official Acquisition.com product.

Read SKILL.md first. Open only the relevant reference. Python 3.10+ standard library runs the financial screen and its public CLI tests:

```sh
cd business-craft
python3 scripts/business_model.py < examples/design-service.json
python3 tests/model_cli_e2e.py
python3 scripts/offer_compare.py < examples/offer-comparison.json
python3 tests/offer_compare_test.py
```

Both examples are fictional. The cohort model returns base, downside, upside and a conditional screen. The offer comparator compares explicit 30-day alternatives against an unchanged baseline, including cash and workload constraints. Check assumptions before changing spend. Do not use the model to post transactions.

## Use across accounts

Copy the entire business-craft folder from a trusted Git revision into a host's supported skills directory, or give a file-reading assistant the repository path and explicitly request Business Craft. A chat-only host can read SKILL.md plus the relevant reference and calculate manually. A host without Python must not claim the CLI ran. No private plugin, API key or paid book is bundled. Anyone with legitimate access to the source books may supply them privately when extra evidence is needed. This does not transfer subscriptions, permissions or credentials.

Master Craft can select Business Craft for commercial diagnosis without a named invocation in the integrated candidate. The reviewed professional installation includes the skill, references, calculators and example inputs. A direct-use copy remains supported. Verify the actual installed revision before relying on automatic selection.

The source review coverage and remaining verification gaps are in references/sources.md and references/drive-recovery.md. This release is not a claim of complete transcription or independent business outcome validation. See the model contract for limitations. The tests are synthetic CLI evidence, not independently generated model preference tests or measured business outcomes.
