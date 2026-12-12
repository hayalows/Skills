import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { snapshot } from './legacy.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const mapping = JSON.parse(read('../audit/map.json'))
const families = new Set(Object.values(mapping))
assert.equal(families.size, 14)
const seen = new Set()
function tasks(split) {
  const content = read(split + '.tsv')
  const hash = createHash('sha256').update(content).digest('hex')
  assert(read('frozen.sha256').split('\n').includes(hash + '  ' + split + '.tsv'))
  return content.trim().split('\n').map((row, i) => {
    const [raw, prompt] = row.split('\t')
    const gold = raw === '-' ? [] : raw.split(',').sort()
    assert(prompt && !seen.has(prompt) && gold.every(label => families.has(label)))
    seen.add(prompt)
    return { id:split + '-' + (i + 1), prompt, gold }
  })
}

// A new control over the old descriptions. Main never claimed to parse free text.
const stop = new Set('the for from about this these into and are use with that have our when you without your only how why can not what using'.split(' '))
function terms(text) {
  return (text.toLowerCase().match(/[a-z0-9]{2,}/g) || []).filter(t => !stop.has(t)).map(t => t.replace(/(?<=[a-z]{3})(ing|ed|s)$/, ''))
}
const eligible = s => mapping[s.name] && !s.requires_explicit_invocation &&
  !['master-craft','papa-kojo-writing-style','springboard-mentor','the-master-prompt'].includes(s.name)
function bm25(skills) {
  const df = new Map()
  const docs = skills.filter(eligible)
    .map(s => {
      const words = terms(s.name + ' ' + s.description)
      const tf = new Map()
      for (const word of words) tf.set(word, (tf.get(word) || 0) + 1)
      for (const word of tf.keys()) df.set(word, (df.get(word) || 0) + 1)
      return { label:mapping[s.name], bytes:s.bytes, tf, len:words.length }
    })
  const avg = docs.reduce((n, d) => n + d.len, 0) / docs.length
  return prompt => {
    const query = new Set(terms(prompt))
    const best = new Map()
    for (const d of docs) {
      let score = 0
      for (const t of query) {
        const f = d.tf.get(t)
        if (!f) continue
        score += Math.log((docs.length + 1) / (df.get(t) + 0.5)) * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * d.len / avg))
      }
      if (score > (best.get(d.label)?.score || 0)) best.set(d.label, { score, label:d.label, bytes:d.bytes })
    }
    return [...best.values()].sort((a,b) => b.score - a.score).slice(0,2)
  }
}
const ratio = (n, d) => d ? +(n/d).toFixed(4) : null
const same = (a,b) => a.length === b.length && a.every(v => b.includes(v))
function measure(rows, route) {
  let tp = 0, fp = 0, fn = 0, multi = 0, multiHits = 0, direct = 0, directHits = 0, total = 0
  const errors = {}
  for (const row of rows) {
    const { gold, id } = row
    const { labels, bytes } = route(row)
    assert(labels.every(l => families.has(l)) && new Set(labels).size === labels.length)
    assert(Number.isSafeInteger(bytes) && bytes > 0)
    total += bytes
    const hit = gold.filter(l => labels.includes(l)).length
    tp += hit
    fn += gold.length - hit
    fp += labels.length - hit
    const exact = same(gold, labels)
    if (!gold.length) { direct++; directHits += +exact }
    if (gold.length > 1) { multi++; multiHits += +exact }
    if (!exact) errors[id] = labels
  }
  const n = rows.length
  const correct = n - Object.keys(errors).length
  return { n, correct, exact:ratio(correct,n), tp, fp, fn, precision:ratio(tp,tp+fp), recall:ratio(tp,tp+fn),
    f1:ratio(2*tp,2*tp+fp+fn), direct, directHits, multi, multiHits, meanBytes:Math.round(total/n), errors }
}
const { summary, skills } = await snapshot()
const rank = bm25(skills)
const prepare = split => tasks(split).map(row => ({ ...row, ranking:rank(row.prompt) }))
const dev = prepare('dev')
const retrieve = (threshold, relative) => ({ranking}) => {
  const picks = ranking.filter((s,i) => s.score >= threshold && (!i || s.score >= relative * ranking[0].score))
  return { labels:picks.map(s => s.label), bytes:picks.reduce((n,s) => n + s.bytes, summary.master) }
}
let tune
for (const threshold of [0,0.5,1,1.5,2,2.5,3,3.5,4]) {
  for (const relative of [0.5,0.65,0.8,0.9,1,2]) {
    const { f1, exact } = measure(dev, retrieve(threshold,relative))
    if (!tune || f1 > tune.f1 || (f1 === tune.f1 && exact > tune.exact)) tune = { threshold, relative, f1, exact }
  }
}
const output = { legacy:summary, lexicalDevFit:tune }
const candidate = process.argv.includes('--baseline') ? null : await import('../../master-craft/core/plan.mjs')
const root = '../../master-craft/'
const minimum = Object.fromEntries([...families].map(label => [
  label, Math.min(...skills.filter(s => eligible(s) && mapping[s.name] === label).map(s => s.bytes))
]))
assert(Object.values(minimum).every(Number.isFinite))
const guide = candidate && Object.fromEntries([...families].map(label => [
  label, Buffer.byteLength(read(root + 'modules/' + label + '/guide.md'))
]))
const entry = candidate && Buffer.byteLength(read(root + 'SKILL.md'))
const sum = (initial, prices, labels) => labels.reduce((n,id) => n + prices[id], initial)
function matched(rows) {
  const oldBytes = rows.reduce((n, row) => n + sum(summary.master, minimum, row.gold), 0)
  const newBytes = rows.reduce((n, row) => n + sum(entry, guide, row.gold), 0)
  return { oldMeanMin: Math.round(oldBytes/rows.length), newMean: Math.round(newBytes/rows.length),
    fractionSaved: ratio(oldBytes - newBytes, oldBytes) }
}
for (const rows of [dev, ...(process.argv.includes('--held') ? [prepare('held'),prepare('transfer')] : [])]) {
  const lexical = measure(rows, retrieve(tune.threshold,tune.relative))
  const split = rows[0].id.split('-')[0]
  output[split] = { lexical }
  if (candidate) {
    const current = measure(rows, ({prompt}) => {
      const route = candidate.plan(prompt)
      return { labels:route.families, bytes:sum(entry,guide,route.families) }
    })
    const wins = rows.filter(({id}) => lexical.errors[id] && !current.errors[id]).length
    const losses = rows.filter(({id}) => !lexical.errors[id] && current.errors[id]).length
    Object.assign(output[split], { current, wins, losses, matched:matched(rows) })
  }
}
console.log(JSON.stringify(output,null,2))
