import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')
const packet = read('packet.md')
const key = JSON.parse(read('key.json'))
assert.equal(createHash('sha256').update(packet).digest('hex'), key.sha256)
const cases = packet.trim().split(/^## \d+\. /m).slice(1)
const limits = [55, 110, 79, 64, 70, 74]
assert.equal(cases.length, limits.length)
assert.equal(new Set(key.orderABC.map(order => order.join(','))).size, cases.length)
for (const [i, item] of cases.entries()) {
  const order = key.orderABC[i]
  assert.deepEqual([...order].sort(), ['deep', 'plain', 'previous'])
  const parts = item.trim().split(/^### ([A-C])\n+/m).slice(1)
  assert.equal(parts.length, 6)
  for (const [j, method] of order.entries()) {
    const letter = parts[j*2], draft = parts[j*2+1].trim()
    assert.equal(letter, 'ABC'[j])
    const words = draft.replace(/^(?:\d+\.|-) /gm,'').split(/\s+/).length
    assert.ok(words > 0 && words <= limits[i])
    const required = [ ['Thursday','noon','Wednesday'], ['180'], ['300'],
      ['Save draft','Preview','Edit','Publish'], ['12 credits','Book inspection'], ['“Most tutors”','“Brought more people'] ]
    for (const fragment of required[i]) assert.ok(draft.includes(fragment), fragment)
    console.log(i+1, letter, method, words)
  }
}

const review = read('judged.md')
const totals = {plain: 0, previous: 0, deep: 0}
const seen = new Set()
for (const row of review.split('\n').filter(line => /^\| \d+ \|/.test(line))) {
  const [id, letter, ...values] = row.split('|').slice(1).map(field => field.trim())
  const method = key.orderABC[Number(id)-1]['ABC'.indexOf(letter)]
  assert.ok(Object.hasOwn(totals, method))
  assert.equal(values[4], 'No')
  seen.add(id+letter)
  for (const value of values.slice(0,4)) {
    assert.match(value, /^[012]$/)
    totals[method] += Number(value)
  }
}
assert.equal(seen.size, 18)
assert.deepEqual(totals, {plain: 44, previous: 46, deep: 45})
console.log(totals)
