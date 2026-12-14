# Offer comparison calculator

Run with Python 3.10+ standard library from the skill directory:

    python3 scripts/offer_compare.py < examples/offer-comparison.json
    python3 tests/offer_compare_test.py

An original single-period 30-day expected-value comparison, not a proprietary calculator, a probability forecast or permission to spend. Compare one baseline and 1–50 named alternatives, each with explicit base and downside scenarios. Every option has a name, evidence status (observed, estimated or hypothetical), base and downside. Currency is a three-letter uppercase label; all values must already be in that currency. It does not check an ISO currency registry or perform currency conversion.

## Input fields per scenario

- leads: unique contacts in the window; qualified_rate: fraction of contacts meeting a defined qualification rule; purchase_rate: fraction of qualified contacts purchasing within the same window.
- price: first purchase price, excluding taxes; refund_rate: expected portion of billed amount refunded; default_rate: expected portion of remaining bills uncollectible; collected_fraction: fraction of net collectible amount received within the 30-day window.
- delivery_cost and variable_cost: costs incurred per expected buyer even if refunded or unpaid; include sales commissions or processing cost here only if not elsewhere.
- acquisition_spend: all campaign acquisition costs; free_cost_per_lead: incremental sample, screening or lead-delivery cost per contact, not duplicated in acquisition spend; fixed_cost: incremental campaign overhead.
- hours_per_lead, hours_per_customer, available_hours: expected campaign workload and available capacity; opening_cash and reserve_floor: common cash resources.

Amounts are finite nonnegative numbers <= 1e12; rates must be <= 1. All options share cash and hours limits. No missing values are silently imputed. The user must validate scenario direction and evidence. It does not simulate variability, lumpy workload, seasonality or correlations.

## Calculations and decision

Buyers = leads × qualification × purchase. Net collectible revenue = buyers × price × (1-refund) × (1-default). Cash collected = revenue × collected_fraction. Costs = acquisition spend + lead sample costs + incremental fixed cost + buyer delivery and other variable costs. Contribution = revenue minus these costs; cash change = collected minus costs. Reserve floor assumes every cost is paid before cash arrives. Required hours include lead work and delivery. Break-even purchase rates separately measure revenue-based contribution and collected-cash recovery; undefined ratios are null; rates > 1 indicate the break-even is unattainable at given volume. All values are expected, not actual people or ledger entries.

An alternative is eligible for trial review only when base and downside have positive buyers/contribution, nonnegative cash change, preserve reserve and fit hours; base contribution improves on the unchanged option and downside is at least as good as the baseline downside. Among eligible options the calculator prefers the highest downside incremental contribution, then base. This is a conservative ranking choice, not an economic law. Estimated or hypothetical options may merit a bounded evidence-gathering trial only, never an automatic rollout. All alternatives may fail. Investigate the failing gate.

Exclude no known liabilities from real decisions. This model omits tax, multi-period fulfilment, existing customer cash flows, financing, exact timing, inventory, indirect cannibalization and unmodelled costs; use the separate cohort calculator or a verified ledger when these matter. Keep the same comparison scope; check net collections and staff capacity in actual cohorts. Review consent, truthful proof, and customer suitability separately.

The example is hypothetical. Its premium option is preferred for further trial review; the free sample produces more contacts but lower base contribution and weaker downside. Do not use these illustrative rates as benchmarks.
