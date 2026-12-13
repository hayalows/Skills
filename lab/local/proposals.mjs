// Retrieval-guided proposals remain advisory. The original objective is
// always passed to compose; never replace scope with a facet or model output.
import {compose} from '../../master-craft/core/library.mjs'
import {obviousDirect,sourceOnly} from './policy.mjs'
import {excludedOwners} from '../../master-craft/core/methods.mjs'
function actionable(q){
  return !obviousDirect(q)&&q.trim().split(/\s+/).length>=4&&
    /^(?:please\s+)?(?:will|can|could|does|do|how|why|where|which|check|audit|inspect|find|investigate|diagnose|compare|test|verify|evaluate|assess|trace|measure|recompute|calculate|identify|review|build|create|improve|fix|develop|design|analyse|analyze|write|prepare|recover|after)\b/i.test(q.trim())
}
const ownerOf=path=>path.startsWith('modules/writing/')?'human-copywriting':path.startsWith('library/')?path.split('/')[1]:null
export function proposals(q,pack,route,evidence,facets,rows){
  if(obviousDirect(q))return {alternatives:[],goalStatus:[]}
  const entries=new Map(pack.manifest.entries.map(e=>[e.path,e]))
  const current=new Set((route.workflow?.jobs??[]).flatMap(j=>j.reads??[]).map(ownerOf).filter(Boolean))
  const goalStatus=rows.map((row,i)=>({
    goal:i+1,
    state:evidence.some(e=>current.has(ownerOf(e.path))&&e.goals.some(g=>g.goal===i+1&&g.rank<=2))?'primary-candidate':'needs-review'
  }))
  const alternatives=[],seen=new Set(),excluded=new Set(excludedOwners(q,Object.keys(pack.manifest.specialists),sourceOnly))
  // For a multi-objective plan, look for omitted owners, not merely an empty plan.
  for(let i=0;i<facets.length;i++){
    if(goalStatus[i].state==='primary-candidate'||!actionable(facets[i])||(facets.length===1&&route.workflow))continue
    const ranked=evidence.filter(e=>e.goals.some(g=>g.goal===i+1)).sort((a,b)=>
      a.goals.find(g=>g.goal===i+1).rank-b.goals.find(g=>g.goal===i+1).rank)
    for(const e of ranked){
      const path=e.path,entry=entries.get(path),slug=ownerOf(path)
      const owner=slug&&pack.manifest.specialists[slug]
      if(!entry||entry.kind==='asset'||!owner||excluded.has(slug)||current.has(slug)||seen.has(slug)||(owner.inspectOnly&&!route.plan.readOnly))continue
      try{
        const proposed=compose(q,pack,{focus:[path],depth:route.depth==='frontier'?'frontier':'advanced',inspect:route.plan.readOnly,allowPartial:true,goalLines:facets,knownOwners:sourceOnly})
        if(!proposed.workflow||proposed.workflow.jobs.some(j=>j.actions?.length||j.writes?.length))continue
        const goals=e.goals.map(g=>g.goal).filter(n=>goalStatus[n-1]&&goalStatus[n-1].state!=='primary-candidate')
        // A proposal is an alternative, not evidence that a goal has been fulfilled.
        // Subsequent viable alternatives must retain their original goal association.
        if(!goals.length)continue
        seen.add(slug)
        alternatives.push({path,requiresReview:true,goals,
          retrievalAgreement:e.goals.some(g=>g.matched.length)?'both':'selected-only',
          jobs:proposed.workflow.jobs.map(({id,needs,assignment,reads})=>({id,needs,assignment,reads}))})
        for(const n of goals)goalStatus[n-1].state='proposal'
        if(facets.length>1||alternatives.length===3)break
      }catch{/* Missing or incompatible methods cannot become proposals. */}
    }
    if(alternatives.length===3)break
  }
  return {alternatives,goalStatus}
}
