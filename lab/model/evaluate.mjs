import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { plan } from '../../master-craft/core/plan.mjs'
import { development, train } from './router.mjs'

const read = file => readFileSync(new URL('../bench/' + file,import.meta.url),'utf8')
const seen = new Set(development().map(row => row.prompt))
function evaluation(split) {
  const data = read(split+'.tsv')
  const sha = createHash('sha256').update(data).digest('hex')
  assert(read('frozen.sha256').split('\n').includes(sha+'  '+split+'.tsv'))
  return data.trim().split('\n').map((line,i) => {
    const [raw,prompt] = line.split('\t')
    assert(prompt && !seen.has(prompt))
    seen.add(prompt)
    return {id:split+'-'+(i+1), prompt, gold:raw === '-' ? [] : raw.split(',')}
  })
}

const ratio = (a,b) => b ? +(a/b).toFixed(4) : null
function score(rows,route) {
  let tp = 0, fp = 0, fn = 0, direct = 0, directHits = 0, multi = 0, multiHits = 0
  const errors = {}
  for (const {id,prompt,gold} of rows) {
    const picks = route(prompt)
    const hit = gold.filter(l => picks.includes(l)).length
    tp += hit
    fp += picks.length - hit
    fn += gold.length - hit
    const exact = hit === gold.length && hit === picks.length
    if (!gold.length) { direct++; directHits += Number(exact) }
    if (gold.length > 1) { multi++; multiHits += Number(exact) }
    if (!exact) errors[id] = {gold,picks}
  }
  return {n:rows.length, correct:rows.length - Object.keys(errors).length,
    tp,fp,fn, precision:ratio(tp,tp+fp), recall:ratio(tp,tp+fn), f1:ratio(2*tp,2*tp+fp+fn),
    direct,directHits,multi,multiHits, ...(process.argv.includes('--errors') ? {errors} : {})}
}

const routes = {rules:prompt => plan(prompt).families}
for (const kind of ['cosine','linear','neural']) {
  const suggest = train(kind)
  routes[kind] = prompt => suggest(prompt).map(item => item.id)
}
// An additive second opinion. Only make suggestions when rules return no hints.
routes.backup = prompt => {
  const ids = routes.rules(prompt)
  return ids.length ? ids : routes.neural(prompt)
}
const report = {}
for (const split of ['held','transfer']) {
  const rows = evaluation(split)
  report[split] = Object.fromEntries(Object.entries(routes).map(([name,route]) => [name,score(rows,route)]))
}
console.log(JSON.stringify(report,null,2))
