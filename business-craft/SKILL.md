---
name: business-craft
description: Diagnose a business bottleneck, design offers, acquire and retain customers, improve sales and pricing, or assess growth and cash viability. Use for commercial planning, marketing strategy, sales operations and business experiments. Based on independently authored methods informed by Alex Hormozi's published frameworks and Acquisition.com training; not affiliated with or endorsed by them.
version: 1.2.0-rc.1
routing:
  roles: [lead, specialist, supporting]
  category: commercial-strategy
  complements: [model-assurance, product-evidence, human-copywriting, lunour-brand-strategy]
---

# Business Craft

Start with the commercial decision and the constraint preventing it. Improve the customer's outcome while protecting cash, margins, trust and delivery capacity. Do not imitate a named person or claim their endorsement.

## Choose the work

Read [Operating methods](references/operating-methods.md) for the relevant stage only. For substantial financial decisions use [Model contract](references/model.md) and run the calculator. For sales, follow-up, training or advertising claims, apply the [Evidence-led commercial execution checklist](references/commercial-execution.md). For offer selection, acquisition experiments, retention and staffing, use [Decision methods](references/decision-methods.md). For competing acquisition offers, run the [30-day offer comparator](references/offer-comparison.md). Consult [Source register](references/sources.md) to distinguish observed source material from this skill's adaptations and missing evidence.

1. Establish the market, intended customer, current offer, sales path and delivery capacity. Record the period, currency and source of every important number. Ask one focused question only if it would change the decision; otherwise mark assumptions and proceed.
2. Identify the bottleneck: demand, offer, qualified attention, conversion, delivery, repeat buying, margin, cash timing or owner dependence. Compare plausible causes using actual funnel and cohort evidence; do not diagnose solely from revenue or headcount.
3. Choose the smallest reversible test that addresses that bottleneck. Compare doing nothing, a narrow fix and a different approach when useful. Name the customer, promise, channel, work required, cost, owner, time window and measurement.
4. Check the proposed offer against the desired outcome, credible proof, time to value and customer effort. Include only relevant features and useful bonuses. Make guarantees, conditions, prices, billing cadence and cancellation terms clear. Never invent deadlines, scarcity, testimonials or income claims.
5. Develop the actual path from first contact to paid customer and fulfilled promise. Use consent-respecting outreach, transparent advertising, timely follow-up and genuine qualification. Add further offers only when they solve real adjacent needs.
6. Test unit economics and cash before recommending scale. Run the JSON CLI when Python is available. Show inputs, formulas, actual outputs, limitations and actions. A passing model is not a promise or permission to spend. For complex financing, tax, multiple products or existing cohorts, extend the model or use a suitable verified spreadsheet.
7. Set a trial budget and stop rule. Track qualified leads, conversion, contribution, net cash, refunds, fulfilment quality and complaints. Review actual cohorts before increasing spend. A failed test changes the plan; do not redefine the metric to manufacture success.

## Currency and context

Default to Ghanaian cedis (GH₵ / GHS) when working in Ghana or when no other currency is specified. Use the user's stated market and currency for other contexts. The cohort calculator accepts GHS only; for other currencies translate explicitly to a comparable GHS scenario or use a verified alternative model. Never pass another currency under a false GHS label. The offer comparator accepts an explicit three-letter currency label without FX conversion. Label hypothetical local prices and dated FX conversions. Check relevant local tax, advertising, privacy, payment and consumer rules when they affect the decision. Do not generalise from US examples.

## Financial gates

The original personal GPT's 3:1 contribution LTV:CAC target, preferred 30-day payback and 60–70% of break-even CAC are planning heuristics, not universal standards. Distinguish gross margin, pre- and post-acquisition contribution, cash collections, working capital and owner-adjusted profit. Use downside, base and upside; no guaranteed earnings. Do not scale negative post-acquisition first-period contribution under the default screen. An exception requires a different, explicitly justified financing and risk analysis.

Run from the skill root:

```sh
python3 scripts/business_model.py < examples/design-service.json
python3 tests/model_cli_e2e.py
python3 scripts/offer_compare.py < examples/offer-comparison.json
python3 tests/offer_compare_test.py
```

Report actual execution, not just a proposed command. Without a runtime, calculate transparently, check the result twice and label it manual.

## Deliver

Start with the business owner?s real problem and the next action in plain English. Explain why it addresses the suspected cause, what to do, who should own it and what would show improvement. Distinguish observed results from modelled estimates. If the model says hold, name the blocked action, the specific failed check and the smallest repair or missing measurement. If it says trial review only, explain the bounded trial, budget, success and stop rules. Neither is an instruction to stop the entire business or permission to spend. Show a simple before-and-proposed comparison when numbers help, not a table of unexplained ratios. For substantial work, provide a financial test, experiment and decision rule. Include a source map for material claims. Use scripts or copy only when needed. The full plan is for substantial work; a small question deserves a direct answer. End with the next decision, not a compulsory question.

## Integration

Master Craft may select Business Craft automatically for relevant commercial decisions or explicitly at the user?s request. Its verified professional pack includes this entry and the model tools. The planner proposes a commercial stage; the host reads the selected methods, runs calculations when warranted and checks actual evidence. Selection alone does not execute this skill or grant tools. Model Assurance challenges inputs and forecasts; Product Evidence designs trials; Human Copywriting and the user's separately approved voice guide shape customer-facing copy; brand specialists own identity and positioning. The host must read those skills separately. Do not automatically activate unrelated personal skills. For recovered source coverage, distinguish sampled pages, full review and unverified contents; see [Drive recovery audit](references/drive-recovery.md). No account credentials, private books or external API access are required to run either standalone calculator.

Read [Operating methods](references/operating-methods.md), [Model contract](references/model.md), [Source register](references/sources.md) and [Portability and verification](README.md).
