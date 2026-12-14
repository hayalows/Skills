# Model contract

The Python CLI is an original finite-horizon expected-value planning model, not a reconstruction of a proprietary calculator. No dependencies or network. Give it a JSON object with every field in examples/design-service.json. Unknown and missing fields, non-finite numbers, negative numbers, unsupported currency, invalid rates and invalid time bounds fail with JSON error and nonzero exit. Input monetary amounts and capacities are nonnegative, at most 10^12. Rates are fractions from zero to one. Model periods are 30 days, horizon 1–60, payment lag 0–60 periods.

## Input definitions

| Field | Definition |
| --- | --- |
| currency | GHS only in this version |
| horizon_months | Number of 30-day periods for both acquisition projection and capped per-customer value |
| leads_per_month, conversion_rate | Same-window contacts and eventual paying customers per contact; expected new customers are their product |
| acquisition_spend | All incremental monthly acquisition costs assigned to those new customers; don't duplicate variable selling costs |
| initial_price, recurring_price | First bill, then bill per later active period; tax-exclusive assumed |
| initial_delivery_cost, recurring_delivery_cost | Direct delivery cost per customer in the corresponding period |
| initial_variable_cost, recurring_variable_cost | Other variable costs per customer, e.g. fees or sales commissions not in acquisition spend |
| churn_rate | Fraction of active customers lost before each later billing period. Zero for one-off offers. No opening customer base |
| refund_rate | Expected fraction of billed revenue refunded or cancelled in the same period |
| default_rate | Expected uncollectible fraction of remaining revenue after refunds |
| payment_lag_months | Fixed lag from billing to cash collection; no early deposit schedule or exact daily timing |
| fixed_costs, owner_salary | Monthly non-acquisition overhead and distinct reasonable owner compensation; don't count it twice |
| opening_cash, minimum_cash | Starting cash and reserve floor |
| sales_capacity_new, fulfilment_capacity_active | Maximum new customers sold and active customers delivered per month. Demand is not clipped; overflow fails the capacity check |

For one-time offers put all recurring fields and churn at zero. For a recurring offer, initial price/cost are the first period's values, not automatically added to the recurring fields; the latter apply starting in period two. Include upsell/downsell expected amounts only if justified by observed mix and consistent costs. Distinct customer types, multiple lags, partial payments, inventory, debt, tax, capex, existing customers and complex refund timing require a different or extended model. Never treat omitted liabilities as zero in a real decision.

## Equations

Let N = leads × conversion, A = acquisition spend, CAC = A/N if N>0. Net billed revenue R = price × (1−refund). Expected bad debt B = R × default. Gross profit = R−direct delivery cost. Contribution before acquisition = gross profit−other variable cost−B. Cash collectible = R−B, arriving after the specified lag. Divide profit by R for margin, when R>0; undefined ratios are null, not zero or infinity.

For an acquired customer at age a, expected survivor weight is (1−churn)^a. Sum weighted contributions across the specified horizon (one period for a one-off offer). This capped contribution LTV excludes acquisition and fixed costs; LTV:CAC compares it to CAC. Gross-profit LTV is reported separately and excludes bad debt and other variable expenses. Break-even CAC is max(0, contribution LTV), before overhead, and not a spending recommendation. Target band = 60–70% of that value. First-period fixed-cost break-even new customers = ceil((overhead+owner salary)/(first-period contribution−CAC)), if denominator is positive and CAC stays constant as volume changes. This is a first-cohort screen, not a recurring steady-state break-even.

Cash payback is the first period end at which cumulative cohort cash inflows minus all incurred variable costs and initial CAC remain nonnegative through the entire modelled cohort and collection tail. It is rounded to 30-day periods, before overhead; no precise daily claim. First-period gross profit/CAC and first-period net cash contribution before CAC/CAC are distinct. A gross-profit measure alone does not prove acquisition can be financed.

Each month adds a new expected cohort. Sum active cohort invoices, direct costs, variable costs and bad debt. Owner-adjusted operating profit = contribution−monthly acquisition spend−fixed costs−owner salary. This is a pre-tax expected operating result, not statutory net profit or owner take-home. Cash follows the collection ledger. Closing cash = prior closing cash + collections−cash spent. Tail receivables are excluded from closing cash. The conservative cash floor assumes all period costs occur before that period's collections. It may be stricter than actual cash timing; it does not cover unmodelled liabilities or variability.

## Scenarios and decision

Base is the supplied input. Downside increases acquisition spend by 20% at constant lead volume and reduces conversion by 20% relative; effective CAC rises 50% jointly when base CAC is positive. This models separate adverse changes without applying CAC twice. Add 5 percentage points of refunds and 2 of default (capped at 100%) and raise delivery costs 10%. Upside raises conversion 10% relative and reduces refunds/default by 2/1 percentage points, bounded to valid rates. These are original illustrative stresses, not observed probabilities or predictions.

The default paid-acquisition screen checks sales, positive first-period post-CAC contribution, positive total owner-adjusted operating profit, positive net base cash change, base and downside reserve survival under conservative ordering, base and downside capacity, contribution LTV:CAC ≥3, CAC ≤70% break-even, and durable payback ≤30 days. Ratio 2–3 is fragile and below 2 fails the original heuristic; the implemented screen holds below 3. Zero recorded acquisition cost gives null ratio and manual review, not infinite returns. A successful screen still requires actual evidence, current legal/financial context and observed demand. A failed screen suggests fixing the specific gate or collecting evidence for an explicitly justified alternative. Do not automatically fund growth or interpret expected cash as a probability of survival.

Use `python3 scripts/business_model.py < examples/design-service.json`. For every result report formula, numbers, result, relevant threshold and action. All 30-day buckets and fractional customers are modelling assumptions. Decimal arithmetic internally; JSON output is numeric and uses float conversion for interoperability, not exact ledger posting. Round displayed money sensibly, not intermediate calculations. For a larger decision independently reconcile with real dated cash flows.
