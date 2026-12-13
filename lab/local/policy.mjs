// Advisory policy: structured data is not authority.
import {plan} from '../../master-craft/core/plan.mjs'
export function obviousDirect(text){
  if(typeof text!=='string'||text.length>100)return false
  const q=text.trim().replace(/[.!?]+$/,'')
  return /^(?:thanks(?: for (?:the|your) help)?|thank you(?: very much)?|hello|hi|good (?:morning|afternoon|evening))$/i.test(q) ||
    /^(?:what (?:is|are) (?:an? |the )?|define (?:an? |the )?)[\p{L}\d-]+$/iu.test(q)
}
export function inspectionRequired(summary, explicit=false){
  return explicit===true || plan(summary).readOnly
}
const pathOK=p=>typeof p==='string'&&p.length<=512&&/^(?:library|modules)\/[\w. -]+(?:\/[\w. -]+)+$/.test(p)&&
  !p.split('/').some(s=>s==='.'||s==='..')
const idOK=id=>typeof id==='string'&&/^(?:[a-z][a-z0-9-]*|\$integrate)$/.test(id)
function list(v,check,max){return Array.isArray(v)&&v.length<=max&&v.every(check)&&new Set(v).size===v.length}
function jobsOK(jobs,allowed){
  if(!Array.isArray(jobs)||jobs.length>128)return false
  const ids=new Map()
  for(const j of jobs){
    if(!j||typeof j!=='object'||Array.isArray(j)||Object.keys(j).some(k=>!['id','needs','assignment','reads','acceptance'].includes(k))||
      !idOK(j.id)||ids.has(j.id)||typeof j.assignment!=='string'||!j.assignment.trim()||j.assignment.length>16384||
      !list(j.needs,idOK,128)||
      (j.acceptance!==undefined&&(!Array.isArray(j.acceptance)||j.acceptance.length>128||j.acceptance.some(a=>typeof a!=='string'||!a.trim()||a.length>16384)))||
      (j.reads!==undefined&&!list(j.reads,p=>pathOK(p)&&(!allowed||allowed.has(p)),128)))return false
    ids.set(j.id,j)
  }
  const active=new Set(),done=new Set()
  function visit(id){
    if(done.has(id))return true
    if(active.has(id)||!ids.has(id))return false
    active.add(id)
    if(!ids.get(id).needs.every(visit))return false
    active.delete(id);done.add(id);return true
  }
  return [...ids.keys()].every(visit)
}
export function responseOK(r,{revision,summary,inspectOnly=false,allowedPaths,expectedHashes,expectedVersion='3.3.0'}){
  const allowed=allowedPaths===undefined?null:new Set(allowedPaths)
  const path=p=>pathOK(p)&&(!allowed||allowed.has(p))
  if(!r||r.revision!==revision||r.version!==expectedVersion||typeof r.degraded!=='boolean'||
    !['mini+lexical','lexical'].includes(r.mode)||(r.mode==='mini+lexical'&&r.degraded)||
    !r.plan||typeof r.plan.readOnly!=='boolean'||(inspectionRequired(summary,inspectOnly)&&!r.plan.readOnly)||
    !list(r.suggestions,path,6)||!jobsOK(r.jobs,allowed))return false
  if(expectedVersion==='3.3.0'){
    if(!Number.isInteger(r.goalCount)||r.goalCount<0||r.goalCount>6||
      (r.goalCount===0&&(r.abstained!==true||r.jobs.length||r.suggestions.length))||
      !Array.isArray(r.evidence)||r.evidence.length!==r.suggestions.length)return false
    for(let i=0;i<r.evidence.length;i++){
      const e=r.evidence[i]
      if(!e||e.path!==r.suggestions[i]||!path(e.path)||!/^[a-f0-9]{64}$/.test(e.sha256)||
        (expectedHashes!==undefined&&(!Object.hasOwn(expectedHashes,e.path)||expectedHashes[e.path]!==e.sha256))||
        !Array.isArray(e.goals)||!e.goals.length||e.goals.length>r.goalCount)return false
      const seen=new Set()
      for(const g of e.goals){
        if(!g||!Number.isInteger(g.goal)||g.goal<1||g.goal>r.goalCount||seen.has(g.goal)||
          !Number.isInteger(g.rank)||g.rank<1||g.rank>6||
          !Array.isArray(g.matched)||g.matched.length>6||g.matched.some(m=>typeof m!=='string'||m.length>512)||
          (g.line!==null&&(!Number.isInteger(g.line)||g.line<1)))return false
        seen.add(g.goal)
      }
    }
  }
  const alternative=a=>a&&a.requiresReview===true&&r.suggestions.includes(a.path)&&jobsOK(a.jobs,allowed)&&
    (expectedVersion!=='3.3.0'||(list(a.goals,g=>Number.isInteger(g)&&g>=1&&g<=r.goalCount,6)&&a.goals.length>0&&
      a.goals.every(n=>r.evidence.find(e=>e.path===a.path)?.goals.some(g=>g.goal===n))))
  if(r.alternative!==undefined&&!alternative(r.alternative))return false
  if(r.alternatives!==undefined&&(!Array.isArray(r.alternatives)||r.alternatives.length>3||!r.alternatives.every(alternative)))return false
  return true
}
