# Reviewing writing

Use the [guide](../../master-craft/modules/writing/guide.md) on its own in any text assistant. For optional local checks, run `node --test lab/writing/writing.test.mjs` from the repository root. No network or account is needed.

## Configure a voice

Keep profiles outside the checkout. Select one author deliberately for a single request. Give the assistant only approved excerpts needed for the current register, or a short style preference. For example, “In updates to colleagues, start with what changed. In proposals, lead with the reader's decision.” To learn from an example, ask for a style observation without biographical content, decide if it fits, and approve its scope. Keep raw samples out of logs, fixtures, commits and shared briefs. A profile name selects matching notes. It cannot authenticate anyone or grant access to files.

In a Node module at the repository root, or a JS host with equivalent imports, run this synthetic example.

```js
import { compileBrief, checkDraft } from './master-craft/modules/writing/brief.mjs'
const brief = compileBrief({
  mode: 'rewrite', format: 'email', reader: 'supplier',
  purpose: 'Ask about delivery', voice: 'local-author',
  preferences: [{voice: 'local-author', approved: true, scope: 'email',
    key: 'opening', note: 'Start with the request'}],
  preserve: ['Tuesday'], exclude: ['as agreed']
})
checkDraft(brief, 'Could you deliver on Tuesday?') // []
```

Use the returned brief as editorial data alongside the actual request. To omit personalisation, omit `voice`. Use a format as scope or `*` for an explicitly global rule. Pass current directions in `overrides`, approved preferences in `preferences`, and approved style observations in `examples`. Within a list, put the newest applicable choice first. Keep keys consistent. The code resolves equal keys only. Review free text for conflicting meanings and accidental disclosures. Never include protected information in a prompt merely to populate an exclusion list.

## What the tests measure

Seven synthetic briefs in [writing.test.mjs](writing.test.mjs) pair candidate copy with a deliberately corrupted variant. They check exact, case-sensitive phrases. They cannot catch “Tuesday is confirmed” when only “as agreed” is excluded. A reviewer must compare the status of the delivery with the original question. Personal scope tests check selection, field filtering and precedence. They cannot establish voice fidelity.

For a blind comparison, give two assistants the same reader, purpose and source notes without the example answers. Randomise draft order and hide route labels. Have the author flag unsupported claims, lost qualifications or private details before choosing a preferred draft or tie on usefulness and voice. Record reasons per brief. Repeat with new material from consenting authors. No blind preference result is claimed here.
