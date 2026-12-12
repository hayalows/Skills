import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compileBrief, checkDraft } from '../../master-craft/modules/writing/brief.mjs'

const base = {format: 'email', reader: 'colleague', purpose: 'request review'}
const style = {voice: 'A', approved: true, scope: 'email', key: 'opening',
  note: 'Start with the date', sample: 'Private detail'}
const examples = [style, {...style, scope: 'post', key: 'x'},
  {...style, approved: 'true', key: 'y'}, {...style, voice: 'B', key: 'z'}]

test('fresh authors inherit nothing, including after a personal brief', () => {
  const result = compileBrief({...base, voice: 'A', examples})
  assert.deepEqual(result.style, [{key: 'opening', note: style.note, source: 'approved pattern'}])
  assert.ok(!JSON.stringify(result).includes(style.sample))
  assert.deepEqual(compileBrief({...base, examples}).style, [])
  assert.deepEqual(compileBrief({...base, examples, voice: 'C'}).style, [])
})

test('current brief beats approved preference, which beats example', () => {
  const preferences = [{...style, note: 'Lead with the ask', scope: '*'}]
  const opts = {...base, examples, preferences, voice: 'A'}
  assert.equal(compileBrief(opts).style[0].source, 'preference')
  const overrides = [{key: 'opening', note: 'Begin with thanks'}]
  assert.deepEqual(compileBrief({...opts, overrides}).style, [{...overrides[0], source: 'brief'}])
})

test('diagnose and learn do not authorize a draft', () => {
  for (const mode of ['diagnose', 'learn']) {
    assert.throws(() => checkDraft(compileBrief({...base, mode}), 'draft'), /no draft/)
  }
  assert.throws(() => compileBrief({...base, mode: 'send'}), RangeError)
  assert.throws(() => compileBrief({...base, preserve: ['12 May'], exclude: ['May']}), /protected/)
})

// Synthetic editorial fixtures. These are authored examples, not model evaluations.
const cases = [
  ['email', 'supplier', 'Ask if Tuesday delivery is possible. Nothing confirmed.',
    'Could you deliver on Tuesday?', 'Tuesday', 'as agreed'],
  ['essay', 'students', 'Question the idea that a full calendar proves progress.',
    'A full calendar tells you where the hours went. Did the work move forward? A meeting can settle a decision that has held everyone up for a week. Its length tells us little about that.', 'meeting', 'I once'],
  ['report', 'review board', 'In a pilot, 8 of 12 completed a task. No control group.',
    'In the pilot, 8 of 12 participants finished the task. Without a comparison group, we cannot tell how much the redesign helped.', '8 of 12', 'proved'],
  ['application', 'selection panel', 'I checked entries. The team published the index.',
    'I checked the entries before our team published the index.', 'our team', 'I led'],
  ['post', 'members', 'The reading room opens at 9 am on Saturday. No booking needed.',
    'The reading room opens at 9 am on Saturday. You can walk in without booking.', '9 am', 'limited seats'],
  ['documentation', 'maintainers', 'In the example tool, Preview lists changes before saving.',
    'Open the draft and select Preview. Check the list of changes. If a file is missing, return to the draft before saving.', 'Preview', 'automatically saved'],
  ['copy', 'course applicants', 'Offer a sample lesson before enrolment. No outcomes data.',
    'Try a sample lesson before you enrol. You can see how much time the exercises take.', 'sample lesson', 'guaranteed']
]
for (const [format, reader, purpose, draft, anchor, forbidden] of cases) {
  test(format + ' protects literal anchors and flags known overclaims', () => {
    const brief = compileBrief({format, reader, purpose, preserve: [anchor], exclude: [forbidden]})
    assert.deepEqual(checkDraft(brief, draft), [])
    assert.deepEqual(checkDraft(brief, draft.replace(anchor, forbidden)), [
      {issue: 'missing', index: 0}, {issue: 'excluded', index: 0}
    ])
  })
}
