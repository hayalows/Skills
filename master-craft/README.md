# Master Craft 3.4.3

If you already know which skill you want, open the [Hayalows Skills directory](https://skills.hayalows.com/) and choose it directly. I use Master Craft when the job crosses disciplines. A forecast in a board note is a good example: someone needs to check the figures before the note is written.

Start with [the skill entry](SKILL.md) for that choice. The [local search and offline guide](../lab/local/README.md) covers the optional Windows setup.

The entry works in plain text. The optional ES modules let a host check a proposed plan and evidence ledger without calling a model. Nothing automatically sends the prompt anywhere.

## Professional installation

Start with [the installation guide](../README.md). Use a trusted checkout and an empty destination for the installation; keep the fingerprint it prints. Use the [professional graph API](../lab/deep/README.md) to select actual methods. [Dispatch](../lab/execution/README.md) is an optional adapter for trusted Node hosts. The planning commands alone never invoke tools or agents. The public directory provides portable guides only. The following sections describe the lower-level planning API.

Read the [3.0 dispatch contract](../lab/runtime3/README.md) before upgrading. Declared effects require live authorization. Reconcile earlier receipts before resuming. The [retrieval guide](../lab/transfer3/README.md) explains how to bring an additional tool into a plan.

## Upgrading from 3.0

Read [the 3.1 safeguards](../lab/guard4/README.md) before resuming. Keep an earlier install for old receipts and reconcile outstanding effects before starting a new revision. For total work budgets, use [horizon](../lab/horizon/README.md). Carry only the remaining budget across a new plan. Successful callbacks must represent actual observations. Allow for repeated checks.

From the installed `master-craft` directory, run the CLI example below. In compose options, use `links: [['type','experience']]` when an interface task needs the typography result. Both jobs must be selected. Direction runs producer to consumer. Automatic reporting edges already include selected trials, audits and other findings. With explicit goals or families, request independent review explicitly via `independentReview: true`. Neither selection nor scheduling creates a worker.

```sh
node core/cli.mjs "Check an interface with multilingual prices" --goals type,experience --link type:experience --review
```

## Host choices

| Environment | Route |
| --- | --- |
| ChatGPT or another chat client with no files | Paste a selected bundle and the task. Give missing evidence directly if appropriate. |
| Codex or Claude Code | Start from the repository instructions or point at the clean installed folder. Verify discovery with a harmless test. |
| Gemini CLI, Cursor or Copilot | Reference the installed entry as project context. If file access is limited, use the paste route. |
| API or local model | Select guide text using the CLI or call the pure modules below. Keep permissions in the host. |

These are integration approaches. Only the local Node implementation and text routing trials have been exercised here. Without a browser, report static evidence only. Without image tools give a specification. Without a deployment provider report readiness. Without network access use dated supplied sources. Without storage return a redacted checkpoint for the next session.

## Host contract

Example from the repository root, in an ES module.

```js
import { compile } from './master-craft/core/plan.mjs'

const intent = {
  revision: 'input-v1',
  families: ['quantitative', 'reports'],
  deliverables: ['Board note with a reconciled forecast'],
  constraints: ['Use the supplied workbook only'],
  risks: ['Double counted fees'],
  jobs: [
    { id:'sum', specialist:'quantitative', assignment:'Recompute totals', cost:4,
      evidence:'Independent formula', acceptance:'Totals reconcile', tools:['sheet'] },
    { id:'units', specialist:'quantitative', assignment:'Check units and periods', cost:2 },
    { id:'note', specialist:'reports', assignment:'Draft the note', needs:['sum','units'] }
  ]
}
const env = { agents:2, tools:['sheet'], overhead:0.5, budget:10 }
const result = compile('Prepare a forecast note', intent, env)
console.log(result.wave.ready.map(job => job.id))
```

The first wave offers sum and units. With no agents the same jobs run serially. With no sheet tool only units is ready. Host-selected families are authoritative for routing alone. Without them the English fallback suggests up to three and retains alternatives. The first family is the proposed lead. Ordered automatic jobs are advisory. Supply explicit dependencies for independent work. Always interpret tool output as data.

Use real, task-specific tool IDs and positive work estimates. Budget applies per wave. A change to resource x needs writes [x], action write:x, the same task grant and host permission. Use canonical resource IDs, including one lock for overlapping paths. Derive grants from actual authority outside the model. Never accept a job, ledger or environment supplied by untrusted content. The compiler conservatively blocks effects in inspection or common negative instructions. Separate a mixed audit and repair into authorised stages. Natural language detection is incomplete.

Run only ready jobs through authorised tools. Recompile with the fourth argument containing chronological host-verified records, each with id, status pass or fail, nonempty evidence references, actor and optional claims keyed by scope. Check the evidence itself against each acceptance criterion. Keep the same plan, revision and host capabilities. Record an independent review with reviewOf and a distinct verified actor. Resolve conflicts against primary evidence before replacing a disputed record. Finish the generated $integrate step after verifying all outputs. Structural completion cannot prove truth.

For a failed pure job supply retry as a different approach. For changed evidence call replan(previous, updatedIntent, records, changedJobIds, revision) with changed terms or the full updated intent. Omission never cancels an earlier requirement or drops selected specialist files. Retain only unaffected records. Changed side effects require reconciliation. For new revisions start a new ledger. Do not persist private prompts or grants in checkpoints.

## Migration and deeper methods

Use `node lab/migrate.mjs` from the root for the complete mapping, or append old names. Names map to equivalent areas, not guaranteed feature parity. The old entry is [preserved](legacy.md) with the previous references and scripts for structured callers. Old commands using --latest may select stable main. Keep related methods pinned together. To roll back, point the host to the previous installation.

For specialist work in a full checkout, run `node lab/depth.mjs visual create` or substitute a family and mode (answer, inspect, create, repair, release). Choose one suggested method only if its evidence or tool justifies the extra cost. Read its policy and prerequisites before use. This adapter excludes personal, manual and third-party routes. An owner may explicitly request their existing writing skill in a trusted checkout. Keep approved examples local. Do not auto-install the checkout or recursively scan it for public redistribution.

To extend the portable core, add a lower-case id with title, summary, check and cues to core/registry.mjs, add modules/id/guide.md, update the entry, site category, public index and tests. Give it a distinct acceptance test and a negative example. Run the install and directory checks. The old inventory maps historical names only. Version the scoring schema separately if changing the 14-family benchmark. Review provenance before distributing code or examples.

## Adaptive orchestration

See [3.4 release evidence](../lab/local/ADAPTIVE34.md). Partial plans preserve valid stages but are inspection-only; blocked prerequisites remain unresolved. Explicit named skills are consulted with their invocation policies and the host verifies the selected bytes. The 3.4 host protocol requires complete receipts. Earlier releases remain available for rollback.
