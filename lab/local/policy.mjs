// Advisory policy: structured data is not authority.
import {plan} from '../../master-craft/core/plan.mjs'
import {excludedOwners,requestedOwners} from '../../master-craft/core/methods.mjs'
export function obviousDirect(text){
  if(typeof text!=='string'||text.length>100)return false
  // Strip only the routing salutation for this narrow classifier. Never send
  // the stripped text as the objective or remove another specialist/condition.
  const q=text.trim().replace(/^(?:please[ \t]+)?use[ \t]+master[ -]?craft(?:[ \t]+to[ \t]+(?:answer[ \t]*:[ \t]*)?|[ \t]*:[ \t]*)/i,'').replace(/[.!?]+$/,'')
  return /^(?:thanks(?: for (?:the|your) help)?|thank you(?: very much)?|hello|hi|good (?:morning|afternoon|evening))$/i.test(q) ||
    /^(?:what (?:is|are) (?:an? |the )?|define (?:an? |the )?)(?:triangle|rectangle|square|circle|recursion|integer|fraction|noun|verb|adjective|polygon|prime-number)$/iu.test(q)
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
// Source-only skills are not installed, redistributed or silently executed.
// These are fixed paths, for a trusted host to consult at the same revision.
// The host must read the source's invocation and privacy policy before use.
export const sourceOnly=['security-audit','personal-craft','the-master-prompt','papa-kojo-writing-style',
  'humanize-my-writing','luna-astra-behavior','springboard-mentor','ai-ops-team','church-visual-identity','flyer-carousel','frontend-design']
export function sourceConsultations(summary,missing,revision){
  const excluded=excludedOwners(summary,sourceOnly)
  const requested=requestedOwners(summary,[...sourceOnly,'gemini-frontend-design'])
  return sourceOnly.filter(slug=>{
    if(excluded.includes(slug))return false
    if(slug==='security-audit'&&Array.isArray(missing)&&missing.includes('No full installed owner for assurance'))return true
    return requested.includes(slug)
  }).map(slug=>({path:slug+'/SKILL.md',revision,requiresReview:true,mode:'read-only-guidance'}))
}

export function responseOK(r,{revision,summary,inspectOnly=false,allowedPaths,expectedHashes,expectedVersion='3.4.3'}){
  const allowed=allowedPaths===undefined?null:new Set(allowedPaths)
  const path=p=>pathOK(p)&&(!allowed||allowed.has(p))&&!excludedOwners(summary,[p.startsWith('modules/writing/')?'human-copywriting':p.split('/')[1]],sourceOnly).length
  if(!r||r.revision!==revision||r.version!==expectedVersion||typeof r.degraded!=='boolean'||
    !['mini+lexical','lexical'].includes(r.mode)||(r.mode==='mini+lexical'&&r.degraded)||
    !r.plan||typeof r.plan.readOnly!=='boolean'||(inspectionRequired(summary,inspectOnly)&&!r.plan.readOnly)||
    !list(r.suggestions,path,24)||!jobsOK(r.jobs,allowed)||r.jobs.some(j=>(j.reads??[]).some(p=>!path(p))))return false
  if(expectedVersion!=='3.2.0'){
    if(!Number.isInteger(r.goalCount)||r.goalCount<0||r.goalCount>24||r.suggestions.length>6*Math.ceil(r.goalCount/6)||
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
  const alternative=a=>a&&a.requiresReview===true&&r.suggestions.includes(a.path)&&jobsOK(a.jobs,allowed)&&a.jobs.every(j=>(j.reads??[]).every(path))&&
    (expectedVersion==='3.2.0'||(list(a.goals,g=>Number.isInteger(g)&&g>=1&&g<=r.goalCount,24)&&a.goals.length>0&&
      a.goals.every(n=>r.evidence.find(e=>e.path===a.path)?.goals.some(g=>g.goal===n))))
  if(r.alternative!==undefined&&!alternative(r.alternative))return false
  if(r.alternatives!==undefined&&(!Array.isArray(r.alternatives)||r.alternatives.length>3||!r.alternatives.every(alternative)))return false
  // 3.4 requires the entire advisory protocol, including empty arrays.
  if(['3.4.0','3.4.1','3.4.2','3.4.3'].includes(expectedVersion)&&(
    typeof r.partial!=='boolean'||!Array.isArray(r.consultations)||!Array.isArray(r.goalStatus)||
    !Array.isArray(r.alternatives)||!Array.isArray(r.missing)||r.missing.length>128||
    r.missing.some(s=>typeof s!=='string'||!s.trim()||s.length>2048)))return false
  // Legacy fixtures can omit status; actual advisor receipts include it.
  if(r.partial!==undefined&&r.goalStatus===undefined)return false
  if(r.goalStatus!==undefined){
    if(!Array.isArray(r.goalStatus)||r.goalStatus.length!==r.goalCount)return false
    const owners=new Set(r.jobs.flatMap(j=>j.reads??[]).map(p=>p.startsWith('modules/writing/')?'human-copywriting':p.split('/')[1]))
    for(let i=0;i<r.goalStatus.length;i++){
      const g=r.goalStatus[i]
      if(!g||g.goal!==i+1||!['needs-review','primary-candidate','proposal'].includes(g.state))return false
      if(g.state==='proposal'&&!r.alternatives?.some(a=>a.goals.includes(g.goal)))return false
      if(g.state==='primary-candidate'&&!r.evidence.some(e=>owners.has(e.path.startsWith('modules/writing/')?'human-copywriting':e.path.split('/')[1])&&e.goals.some(x=>x.goal===g.goal&&x.rank<=2)))return false
    }
  }
  if(r.consultations!==undefined){
    if(!Array.isArray(r.consultations)||JSON.stringify(r.consultations)!==JSON.stringify(sourceConsultations(summary,r.missing,revision)))return false
  }
  if(r.partial!==undefined&&r.consultations===undefined)return false
  if(r.partial!==undefined&&(typeof r.partial!=='boolean'||(r.partial&&(!r.plan.readOnly||!r.jobs.length||!Array.isArray(r.missing)||!r.missing.length||!r.jobs.some(j=>j.id==='$integrate'&&/partial/i.test(j.assignment))))||(!r.partial&&r.jobs.length&&r.missing?.length)))return false
  if(expectedHashes!==undefined){
    const reads=[...r.jobs,...(r.alternatives??[]).flatMap(a=>a.jobs),...(r.alternative?.jobs??[])].flatMap(j=>j.reads??[])
    if(reads.some(p=>!Object.hasOwn(expectedHashes,p)||!/^[a-f0-9]{64}$/.test(expectedHashes[p])))return false
  }
  return true
}
