// Retrieval-guided proposals. They are not part of the primary workflow
// until a trusted host reviews scope, chooses an objective and recompiles.
import {compose} from '../../master-craft/core/library.mjs'
import {obviousDirect} from './policy.mjs'
function actionable(q){
  return !obviousDirect(q)&&q.trim().split(/\s+/).length>=4&&
    /^(?:please\s+)?(?:will|can|could|does|do|how|why|where|which|check|audit|inspect|find|investigate|diagnose|compare|test|verify|evaluate|assess|trace|measure|recompute|calculate|identify|review|build|create|improve|fix|develop|design|analyse|analyze|write|prepare|recover|after)\b/i.test(q.trim())
}
export function proposals(q,pack,route,selected,lexical){
  if(route.workflow||!actionable(q))return []
  const seen=new Set(),results=[]
  const entries=new Map(pack.manifest.entries.map(e=>[e.path,e]))
  const lexRank=new Map(lexical.slice(0,6).map((e,i)=>[e.path,i]))
  for(const doc of selected){
    const path=doc.path,entry=entries.get(path)
    if(!entry||entry.kind==='asset')continue
    const slug=path.startsWith('modules/writing/')?'human-copywriting':path.split('/')[1]
    const owner=pack.manifest.specialists[slug]
    if(!owner||seen.has(slug)||(owner.inspectOnly&&!route.plan.readOnly))continue
    try{
      const proposed=compose(q,pack,{focus:[path],depth:'advanced',inspect:route.plan.readOnly})
      if(!proposed.workflow||proposed.workflow.jobs.some(j=>j.actions?.length||j.writes?.length))continue
      seen.add(slug)
      results.push({path,requiresReview:true,
        retrievalAgreement:lexRank.has(path)?'both':'selected-only',
        jobs:proposed.workflow.jobs.map(({id,needs,assignment,reads})=>({id,needs,assignment,reads}))})
      if(results.length===3)break
    }catch{/* Unavailable or incompatible methods cannot become proposals. */}
  }
  return results
}
