import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('strategic judgment is linked and neutral host guidance stays available',()=>{
  const p=read('personal-craft/SKILL.md')
  const r=read('personal-craft/references/strategic-judgment.md')
  const m=read('master-craft/SKILL.md')
  const g=read('master-craft/modules/reasoning/guide.md')
  assert.match(p,/\[Strategic judgment\]\(references\/strategic-judgment\.md\)/)
  assert.match(m,/modules\/reasoning\/guide\.md/)
  assert.match(m,/never auto-load personal skills/)
  assert.match(m,/host even when a pinned local advisor/)
  for(const s of [r,g]) { assert.match(s,/opportunity cost/i); assert.match(s,/routine/i); assert.match(s,/verif/i); assert.match(s,/scope/i) }
  assert.match(r,/Audit-only remains read-only/)
  assert.match(g,/doing nothing/)
  assert.match(g,/educational/)
  assert.doesNotMatch(g,/Papa Kojo|Iconka|personal-craft/i)
})
test('local advisor guidance preserves model and trust boundaries',()=>{
  const note=read('lab/local/STRATEGIC-JUDGMENT.md')
  assert.match(note,/does not change learned weights/)
  assert.match(note,/frozen benchmarks/)
  assert.match(note,/disjoint held-out evaluation/)
  assert.match(note,/No results are asserted/)
})
