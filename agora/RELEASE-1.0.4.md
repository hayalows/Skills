# Agora 1.0.4: progress across a blocked local branch

**What changed.** Three reproducible problems from 1.0.3 have narrow fixes.

- A data pipeline could finish once and then reject its unchanged plan on restart. The downstream checker named a predecessor CSV, which existed only after the first run. Agora now recognizes a declared predecessor as positional data after a protected operator script. It refuses generated verification programs and undeclared sibling data, even when the files will not be created until after the plan starts.
- A temporarily unavailable reviewer could consume every retry before another independent local stage ran. In strict, explicitly repeatable mode only, a ready independent stage can proceed first. It keeps its receipt even if another branch ultimately stays blocked. Dependent stages still wait. No attempt, session, time or budget ceiling is increased. When two turns or two current reservations no longer fit, an eligible review takes priority over a new producer. This can preserve verified partial work but cannot predict which branch will succeed.
- A reviewer could identify the defective file in a multi-output result, but a new worker received only its description, without the exact filename. For repeatable scoped repairs, the prompt now includes up to four distinct, located findings since the last accepted revision. The new worker must inspect the current files; past feedback is not proof.

**How to reproduce.** From the source checkout, run:

```sh
node --test --test-concurrency=1 agora/tests/repeatable-dag-progress.test.mjs
```

The initial eight frozen local-CLI fixture cases produced three passes on 1.0.3 and eight after the repair. A second, cold-start gate then found that an undeclared sibling could still feed a checker if its output did not exist at launch. A second candidate checks declared ownership before dispatch. A later independent scarcity challenge then showed two cases where it spent its last session on unreviewable production and lost a legitimate partial receipt. The final candidate prioritizes an eligible review at that boundary. The retained tests now cover cold and warm inputs, real partial restart, session caps and fractional reservation budgets. A simple competent queue can match these outcomes; no all-tasks success rate or advantage over the best manual schedule is established. They cover clean and capped restart, temporary and permanent reviewer blocks, multi-output repair with distinct sessions, and exclusions. The fixture uses a deterministic local executable; it is not a live model benchmark or a general success-rate estimate. A correctly written serial workflow with a checker that opens the predecessor itself can already handle that particular data pipeline.

**Limits.** Keep the default `stop-on-unknown` for nonrepeatable effects. The separate opt-in host journal still forbids a second producer; this change does not expose a way to replay a payment, message or remote submission. The protected script must itself treat its inputs as data, not execute them. A fresh reviewer can use the same model and share its blind spots. This is a bounded improvement in controller behavior, not a guarantee that an arbitrary problem can be solved.
