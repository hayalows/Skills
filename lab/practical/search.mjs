// Fictional records. Order represents the old import order, including a stale listing.
export const directory = [
  {id:'reed', name:'Reed Centre', area:'North', service:'grief', channel:'phone', open:false},
  {id:'elm', name:'Elm Circle', area:'West', service:'grief', channel:'chat', open:true},
  {id:'bay', name:'Bay House', area:'North', service:'grief', channel:'phone', open:true},
  {id:'oak', name:'Oak Hall', area:'West', service:'housing', channel:'phone', open:true},
  {id:'ash', name:'Ash Club', area:'North', service:'housing', channel:'chat', open:true},
  {id:'pine', name:'Pine Room', area:'East', service:'grief', channel:'chat', open:true},
  {id:'rose', name:'Rose Centre', area:'East', service:'housing', channel:'phone', open:true},
]

function words(text) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

export function search(query, mode = 'candidate', records = directory) {
  if (typeof query !== 'string') throw new TypeError('Expected text')
  if (!['baseline', 'active', 'strict', 'candidate'].includes(mode)) throw new RangeError('Unknown mode')
  const aliases = new Map([['call','phone'],['text','chat'],['bereavement','grief'],['shelter','housing']])
  const terms = [...new Set(words(query).map(t => mode === 'candidate' ? aliases.get(t) ?? t : t))]
  if (!terms.length) return []
  return records
    .filter(row => mode === 'baseline' || row.open === true)
    .map(row => {
      const index = new Set(words([row.name, row.area, row.service, row.channel].join(' ')))
      return {row, hits:terms.filter(t => index.has(t)).length}
    })
    .filter(({hits}) => ['strict','candidate'].includes(mode) ? hits === terms.length : hits > 0)
    .sort((a,b) => b.hits - a.hits)
    .map(({row}) => row)
}
