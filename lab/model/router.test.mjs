import test from 'node:test'
import assert from 'node:assert/strict'
import {registry} from '../../master-craft/core/registry.mjs'
import {development, train, ranker} from './router.mjs'

test('training taxonomy is complete and folds keep every family represented', () => {
  const rows = development()
  assert.equal(rows.length,81)
  assert.equal(new Set(rows.map(r => r.prompt)).size,81)
  for (let fold = 0; fold < 5; fold++) {
    const labels = rows.filter((_,i) => i%5 !== fold).flatMap(r => r.labels)
    assert.deepEqual(new Set(labels),new Set(Object.keys(registry)))
  }
  assert.throws(() => ranker('neural',5), /fold/)
  assert.throws(() => train('other'), /Unknown model/)
})

test('neural training repeats, scores are ranked and the output only contains suggestions', () => {
  const suggest = train()
  const again = train()
  assert.deepEqual(suggest('Debug this script').map(r => r.id),['engineering'])
  for (const {prompt} of development()) {
    const picks = suggest(prompt)
    assert.deepEqual(picks,again(prompt))
    assert.ok(picks.length <= 2)
    assert.equal(new Set(picks.map(r => r.id)).size,picks.length)
    for (const [i,item] of picks.entries()) {
      assert.deepEqual(Object.keys(item),['id','score'])
      assert.ok(Object.hasOwn(registry,item.id))
      assert.ok(item.score >= 0.18 && item.score <= (picks[i-1]?.score ?? 1))
    }
  }
})

test('all models abstain with no features and reject invalid inputs', () => {
  for (const kind of ['cosine','linear','neural']) {
    const suggest = train(kind)
    assert.deepEqual(suggest('🌍'),[])
    for (const input of [null,{},' ','x'.repeat(8193)])
      assert.throws(() => suggest(input), /short prompt/)
  }
})
