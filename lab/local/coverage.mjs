// Explicit host-prepared lines are retrieval facets, not new grants.
// Preserve the full objective for scope and planning.
const restriction=/^(?:do not|don't|never|please do not|without)\s+(?:edit|modify|change|write|delete|deploy|publish|send|install|upload|commit|merge|touch|run|execute|contact)\b|^(?:no (?:edits?|changes?|writes?|deployment|publication|uploads?)|read[ -]only|inspection only|audit only|draft only|review only)(?:[.!]|\s|$)/i
export function facets(text){
  const parts=[...new Set(text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))]
  if(parts.length<2)return [text]
  const hold=/^(?:(?:keep|leave) (?:the )?(?:original )?(?:files?|sources?|documents?) unchanged|ne modifiez aucun fichier|ne pas modifier|no modifique (?:ningún|ningun) archivo|(?:do not|don't|never) (?:use|invoke|call|apply|select|load)\b)/i
  const goals=parts.filter(x=>!restriction.test(x)&&!hold.test(x))
  if(goals.length>24)throw Error('Split more than 24 explicit objectives into separate requests')
  return goals.length?goals:[text]
}
// Astra's original baseline, retained for reproducibility.
export function cover(rows,limit=6){
  const paths=new Set()
  for(let rank=0;rank<limit&&paths.size<limit;rank++){
    for(const row of rows){
      if(row[rank])paths.add(row[rank])
      if(paths.size===limit)break
    }
  }
  return [...paths]
}
// Compare sorted coverage counts lexicographically (max-min fairness),
// then summed reciprocal ranks. This is rank utility, NOT relevance truth.
export function utility(rows,selected){
  const s=new Set(selected)
  const counts=rows.filter(r=>r.length).map(r=>r.reduce((n,p)=>n+Number(s.has(p)),0)).sort((a,b)=>a-b)
  const reciprocal=rows.reduce((n,r)=>n+r.reduce((m,p,i)=>m+(s.has(p)?1/(i+1):0),0),0)
  return [...counts,reciprocal]
}
function better(a,b){
  for(let i=0;i<a.length;i++){if(Math.abs(a[i]-b[i])>1e-10)return a[i]>b[i]}
  return false
}
// Bounded 1-swap improvement seeded by the round-robin solution. Guarantees
// nondecreasing proxy utility and preservation of each nonempty first hit,
// not a global optimum or better real relevance. At most 12 improving swaps.
export function optimise(rows,limit=6){
  if(!Array.isArray(rows)||rows.length>6||!Number.isInteger(limit)||limit<1||limit>6||
     rows.some(r=>!Array.isArray(r)||r.length>6||r.some(p=>typeof p!=='string'||!p)))throw Error('Invalid retrieval budget or ranks')
  rows=rows.map(r=>[...new Set(r)])
  const mandatory=new Set(rows.filter(r=>r.length).map(r=>r[0]))
  if(mandatory.size>limit)throw Error('Insufficient retrieval budget for first hits')
  let result=cover(rows,limit)
  if(rows.length<2||!result.length)return result
  const candidates=[...new Set(rows.flat())]
  let score=utility(rows,result)
  for(let step=0;step<12;step++){
    let best=result,bestScore=score
    for(let i=0;i<result.length;i++){
      if(mandatory.has(result[i]))continue
      for(const p of candidates){
        if(result.includes(p))continue
        const trial=result.map((v,j)=>i===j?p:v)
        const u=utility(rows,trial)
        if(better(u,bestScore)){best=trial;bestScore=u}
      }
    }
    if(best===result)break
    result=best;score=bestScore
  }
  return result
}
