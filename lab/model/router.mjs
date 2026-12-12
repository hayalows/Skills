// Offline experiment. Refit in memory, once per process. No cached weights.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const DEV_SHA = 'c72d83cccda9ff3806e5a81e63f59c63666f224f037b890b8a1ee6435112ccd4'
export function development() {
  const raw = readFileSync(new URL('../bench/dev.tsv', import.meta.url), 'utf8')
  if (createHash('sha256').update(raw).digest('hex') !== DEV_SHA) throw Error('Unexpected development split')
  return raw.trim().split('\n').map(line => {
    const [labels, prompt] = line.split('\t')
    return {prompt, labels: labels === '-' ? [] : labels.split(',')}
  })
}

const stop = new Set('a an and are as at about by for from i in into is it me my of on our the these this to using with without you your'.split(' '))
function vector(text) {
  const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? []
  const terms = new Set(words.filter(w => !stop.has(w)).map(w => w.replace(/(?<=[a-z]{3})(ing|ed|s)$/, '')))
  const grams = new Set()
  for (const term of terms) {
    const padded = '^' + term + '$'
    for (let i = 0; i + 3 <= padded.length; i++) grams.add(padded.slice(i,i+3))
  }
  return {terms, grams, first:words[0]}
}

function cosine(a,b) {
  let overlap = 0
  for (const t of b) if (a.has(t)) overlap++
  return overlap / (Math.sqrt(a.size * b.size) || 1)
}

// Each family is a binary problem with shared parameters. Omit the query
// from its own neighbours when creating training examples.
function index(rows) {
  const docs = rows.map(r => ({...vector(r.prompt), labels:r.labels}))
  const ids = [...new Set(rows.flatMap(r => r.labels))].sort()
  return (text, skip = -1) => {
    const q = vector(text)
    const buckets = new Map(ids.map(id => [id, []]))
    let direct = 0, best = 0
    docs.forEach((doc, i) => {
      if (i === skip) return
      const word = cosine(q.terms, doc.terms)
      const trigram = cosine(q.grams, doc.grams)
      const sim = (word + trigram) / 2
      if (!doc.labels.length) direct = Math.max(direct, sim)
      else best = Math.max(best, sim)
      for (const id of doc.labels)
        buckets.get(id).push({word,trigram,sim,first:Number(q.first === doc.first)})
    })
    return ids.map(id => {
      const [top, second] = buckets.get(id).sort((a,b) => b.sim - a.sim)
      const x = [top.word, top.trigram, second?.sim ?? 0, top.first,
        top.sim / (best || 1), best, direct]
      return {id, sim:top.sim, x}
    })
  }
}

const sigmoid = x => 1 / (1 + Math.exp(-x))
function dot(w,x) {
  let sum = w[x.length] // bias
  for (let i = 0; i < x.length; i++) sum += w[i] * x[i]
  return sum
}
function update(w,x,step) {
  for (let i = 0; i < x.length; i++) w[i] += step * x[i]
  w[x.length] += step
}

// Binary cross entropy, stochastic gradient descent. Width zero is the
// logistic regression control with identical features and training pairs.
function fit(pairs, width) {
  let seed = 731
  const random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2**32
  const weights = n => Array.from({length:n+1}, () => random() - 0.5)
  const inputs = pairs[0].x.length
  const hidden = Array.from({length:width}, () => weights(inputs))
  const out = weights(width || inputs)
  const features = x => width ? hidden.map(w => Math.tanh(dot(w,x))) : x
  for (let epoch = 0; epoch < 50; epoch++) {
    for (let i = pairs.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i+1))
      const tmp = pairs[i]
      pairs[i] = pairs[j]
      pairs[j] = tmp
    }
    for (const {x,y} of pairs) {
      const h = features(x)
      const step = 0.08 / (1 + epoch/20) * (y - sigmoid(dot(out,h)))
      for (let j = 0; j < width; j++) update(hidden[j], x, step * out[j] * (1 - h[j]**2))
      update(out,h,step)
    }
  }
  return x => sigmoid(dot(out,features(x)))
}

// Only the frozen split can feed training, including during calibration.
export function ranker(kind, excludedFold = -1) {
  if (!['cosine','linear','neural'].includes(kind)) throw Error('Unknown model')
  if (!Number.isInteger(excludedFold) || excludedFold < -1 || excludedFold > 4) throw Error('Unknown fold')
  const rows = development().filter((_,i) => i%5 !== excludedFold)
  const lookup = index(rows)
  const pairs = kind === 'cosine' ? [] : rows.flatMap((row,i) => lookup(row.prompt,i)
    .map(({id,x}) => ({x, y:Number(row.labels.includes(id))})))
  const predict = kind === 'cosine' ? null : fit(pairs, kind === 'linear' ? 0 : 6)
  return text => lookup(text).filter(item => item.sim > 0)
    .map(({id,x,sim}) => ({id,score:predict ? predict(x) : sim}))
    .sort((a,b) => b.score - a.score).slice(0,2)
}

export function train(kind = 'neural') {
  const rank = ranker(kind)
  return text => {
    if (typeof text !== 'string' || !text.trim() || text.length > 8192) throw Error('Expected a short prompt')
    return rank(text).filter(item => item.score >= thresholds[kind])
  }
}

const thresholds = {cosine:0.22, linear:0.17, neural:0.18}
