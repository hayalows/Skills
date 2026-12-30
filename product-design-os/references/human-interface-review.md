# Review the interface through a real task

Use this within methods 05–07 and 14. Record findings in the existing review ledger. For a small fix, check the affected control and its neighbours. For an audit, label changes as proposals. For new work, compare the first working slice with the revision.

Adapted from [Sujay Raj's design audit prompt](https://x.com/Sujay__Raj/status/2137911182065639748), supplied by the user.

## Start with what a person needs to know

Pick a specific task, realistic content and the point where a mistake would cost the most. Hide the brief. Read the screen in the order it draws attention. Write down the first visible cue, the action it suggests and the expected result. Compare that prediction with what actually happens. Record the exact step where someone might hesitate. Treat this as an expert walkthrough unless you observed a participant.

Use Don Norman's interaction principles and Steve Krug's scanning test at each meaningful decision.

| Question | What to inspect | Repair to try |
| --- | --- | --- |
| Can I spot what I can do? | Affordance and visible signifiers. Does a static badge look more clickable than the action? | Give the action a familiar shape and a specific verb. Keep it legible without hover. |
| What will this affect? | Mapping. Does a row action still identify the right item after wrapping, sorting or filtering? | Place it beside the item and include the item in its accessible name. |
| Why can't I continue? | Constraints. Try an invalid choice and an accidental repeat. | Explain the limit at the decision, preserve input and give a way forward. |
| Did it work? | Feedback. Try a delay, failure and return. Check visible status, focus and announcement. | Distinguish pending from confirmed. Offer a safe next step. |
| Can I skim this? | Read only headings, values and action labels. What has to be decoded or remembered? | Move the deciding fact next to the choice. Replace vague labels with the outcome. |

## Check consistency across the surface

Inventory every in-scope component, variant and reachable state. Group identical instances and list the routes covered. Compare siblings side by side at the same width, theme and state. Check computed values alongside rendered edges, baselines, colour roles, border widths, padding, gaps and hierarchy. Flag unexplained differences and identical treatments for different actions. Mark anything you cannot inspect.

Keep an established project scale. Otherwise use **4, 8, 12, 16, 24, 32, 48** for nonzero component spacing in CSS px equivalents. Use the matching rem tokens in the starter. Reserve larger tokens for page composition. Borders, icon strokes, focus rings and target sizes serve different purposes. For an exception, name the constraint, scope and check that justifies it. Fix drift at the shared source and recheck other consumers.

For each changed role, give the old value, proposed token, resolved value and where it applies. These examples use the starter at a 16px root. Adapt them to the product.

| Role | Example specification | Check |
| --- | --- | --- |
| Grouping | 4 label to hint, 8 icon to label, 16 panel inset, 24 between groups | Related items stay closer than separate choices when text wraps. |
| Type | Secondary 14/1.3 at 500, body 16/1.55 at 400, section 22/1.3 at 650, title 28/1.15 at 650. Sizes in px, line heights unitless. | Verify available weights, long titles, important numbers and enlarged text. |
| Icons | One family, 24-unit grid, 2-unit stroke, consistent caps and joins. Render at 16 inline or 20 in controls. | Align by eye at actual size. Keep a separate hit area. Label unfamiliar actions and hide decorative icons from assistive technology. |
| Shape and depth | Keep square corners where specified. Otherwise reuse the control radius. Flat rows, strong control borders, shadow-2 for a floating menu. | Depth should explain overlap. Check boundaries in each theme. |
| Action variants | Primary uses accent and on-accent, hover uses accent-hover, focus uses the focus ring. Specify pressed, disabled, pending, error and success treatments where applicable. | Keep focus visible across states. Pair status colour with words or another cue. |

## Edit and compare

For a substantial redesign, try a materially different grouping or interaction that removes a decision. Compare it with the best small repair using the same task. Remove duplicate labels, wrappers, decorative rules and competing emphasis one at a time. Restore anything whose loss makes price, scope, consent, identity or recovery harder to understand. Keep a product-specific detail that helps the task. Explain what it does.

For each major change show **before → consequence → after → evidence or remaining test**. Use matching data, widths and states. Include the changed spacing, type, icon and component specifications once. Recheck keyboard and touch, long content and a failure path. Reopen the decision if the revised screen hides a consequence or makes recovery harder.

**Example, hypothetical ticket checkout.** A total at the top scrolls away before a generic Continue button. A buyer has to remember the amount. Put the total beside Pay GH₵120 and remove the repeated checkout heading. Keep the fee breakdown available before payment. If confirmation is delayed, show Checking payment and offer a status check. Test a slow response and a return visit with a fixture. Verify that the same order remains visible and a second charge cannot be initiated while its status is unknown. A screenshot alone cannot prove that behaviour.
