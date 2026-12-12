import {pathToFileURL} from 'node:url'
import {held} from './cases.mjs'
import {search} from './search.mjs'

export function evaluate(mode, cases = held) {
  const rows = cases.map(([segment, query, expected]) => {
    const first = search(query, mode)[0]?.id ?? null
    const outcome = first ? (expected.includes(first) ? 'hit' : 'wrong') : (expected.length ? 'miss' : 'abstain')
    return {segment,query,expected,first,outcome}
  })
  const counts = {hit:0, wrong:0, miss:0, abstain:0}
  for (const row of rows) counts[row.outcome]++
  return {mode, counts, correct:counts.hit + counts.abstain, rows}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = ['baseline','active','strict','candidate'].map(mode => evaluate(mode))
  console.table(runs.map(({mode,counts,correct}) => ({mode,...counts,correct})))
  console.table(held.map(([segment,query,expected],i) => ({
    segment,query,expected:expected.join('/') || 'none',
    ...Object.fromEntries(runs.map(({mode,rows}) => [mode, rows[i].first ?? 'none']))
  })))
}
