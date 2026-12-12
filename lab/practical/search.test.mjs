import test from 'node:test'
import assert from 'node:assert/strict'
import {development,held} from './cases.mjs'
import {directory,search} from './search.mjs'
import {evaluate} from './report.mjs'

test('reproduce stale first result and exercise the same contract after the change', () => {
  const query = development[0][0]
  assert.equal(search(query,'baseline')[0].id, 'reed')
  assert.equal(search(query,'baseline',[...directory].reverse())[0].id, 'bay')
  for (const [text, ids] of development) {
    assert.deepEqual(search(text).map(r => r.id), ids)
    assert.deepEqual(search(text,'candidate',[...directory].reverse()).map(r => r.id).sort(), [...ids].sort())
  }
})

test('fail closed for missing status, blank input and unsupported options', () => {
  assert.deepEqual(search('chat','candidate',[{channel:'chat'}]), [])
  for (const q of ['', '  ', '?!']) assert.deepEqual(search(q), [])
  assert.throws(() => search(null), TypeError)
  assert.throws(() => search('test', 'unknown'), RangeError)
})

test('holdout is distinct and every positive label resolves to a listed service', () => {
  const queries = [...development.map(([q])=>q), ...held.map(([,q])=>q)]
  assert.equal(new Set(queries.map(q => q.toLowerCase())).size, queries.length)
  for (const [, , ids] of held) {
    for (const id of ids) assert.ok(directory.some(r => r.id === id && r.open))
  }
})

test('audit all stages and independently reconcile paired changes', () => {
  const runs = ['baseline','active','strict','candidate'].map(m => evaluate(m))
  assert.deepEqual(runs.map(r => r.correct), [8,10,9,13])
  const before = runs[0], after = runs[3]
  assert.deepEqual(before.counts,{hit:7,wrong:7,miss:1,abstain:1})
  assert.deepEqual(after.counts,{hit:8,wrong:0,miss:3,abstain:5})
  // Recalculate using returned IDs and the answer key, ignoring the scorer's classifications.
  let gains = 0, losses = 0
  for (const [segment,query,ids] of held) {
    const accepted = ids.length ? ids : [null]
    const delta = Number(accepted.includes(search(query)[0]?.id ?? null)) -
      Number(accepted.includes(search(query,'baseline')[0]?.id ?? null))
    if (delta > 0) gains++
    if (delta < 0) losses++
    assert.equal(delta < 0, segment === 'free text')
  }
  assert.deepEqual([gains,losses], [8,3])
  assert.equal(after.correct - before.correct, gains - losses)
})
