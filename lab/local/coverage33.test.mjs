import test from 'node:test'
import assert from 'node:assert/strict'
import {cover,facets,optimise} from './coverage.mjs'

// Test-first isolation of the new bounded combinatorial selector. Risks:
// losing first-choice evidence, starving a goal, duplicate slots, exceeding
// budget, empty rows, shared candidates and unnecessary single-query changes.
test('selector preserves first choices, improves shared evidence and retains baseline for one goal',()=>{
  const rows=[['a','b','x','y'],['c','d','x','y'],['e','f','x','y']]
  const baseline=cover(rows,6),next=optimise(rows,6)
  assert.equal(next.length,6)
  assert.equal(new Set(next).size,6)
  for(const row of rows)assert.ok(next.includes(row[0]))
  const floor=s=>Math.min(...rows.map(r=>r.filter(x=>s.includes(x)).length))
  assert.equal(floor(baseline),2)
  assert.ok(floor(next)>=3)
  assert.deepEqual(optimise([['a','b','c']],2),['a','b'])
  assert.deepEqual(optimise([[],[]],6),[])
  assert.equal(new Set(optimise([['a','b'],['a','c']],3)).size,3)
  assert.throws(()=>optimise(rows,2),/budget/i)
})
test('explicit restrictions are not retrieval goals; preserve the original objective separately',()=>{
  assert.deepEqual(facets('Audit a checkout\nCheck font glyph coverage\nDo not edit any files'),['Audit a checkout','Check font glyph coverage'])
  assert.deepEqual(facets('Audit a checkout\nDo not edit any files'),['Audit a checkout'])
  assert.deepEqual(facets('one\none\n two'),['one','two'])
})
