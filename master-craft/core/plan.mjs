import {registry} from './registry.mjs'
import {schedule} from './scheduler.mjs'
import {modelPolicy,needsModelPolicy} from './model-policy.mjs'

const patterns = Object.entries(registry).map(([id, {cues}]) =>
  [id, new RegExp('\\b(?:' + cues.source + ')\\b', 'gi')])
export const inspect = /\b(?:audit|inspect\w*|read[ -]only|review only|findings only|no (?:edits?|changes?|writes?)|(?:without|never|do not|don't) (?:edit|modify|chang|writ|fix|touch)\w*|(?:keep|leave) (?:the )?(?:original )?(?:files?|sources?|documents?) unchanged|ne modifiez aucun fichier|ne pas modifier|no modifique (?:ningún|ningun) archivo)\b/i
const direct = /^(?:what (?:is|are) (?:an? |the )?[\w-]+[?.]?$|what does .+ stand for|define (?:a |an |the )?\w+[?.]?$|thanks\b|how many |convert [\d.]+ )/i
function strings(value = []) {
  if (!Array.isArray(value) || value.some(v => typeof v !== 'string' || !v.trim())) throw Error('expected nonempty strings')
  return [...new Set(value)]
}
function family(id) {
  if (!Object.hasOwn(registry,id)) throw Error('unknown family: '+id)
  return registry[id]
}

// Retrieval only: a protected object is context, not a request to redesign it.
// Never pass this projection to grants, inspection, named holds, or the user.
const surface=String.raw`(?:(?:the|my|our|this|an?)\s+)?(?:(?:existing|current|live|old|public|mobile)\s+)*(?:website(?:\s+dashboard)?|web[ -]site|site|dashboard|interface|app|checkout(?:\s+(?:flow|screen))?)`
const unchanged=String.raw`(?:alone|intact|as[ -]is|as it is|unchanged|untouched|out of scope)`
const frozenSurface=new RegExp(String.raw`\b${surface}(?:(?:\s+(?:and|or)\s+|\s*\/\s*)${surface})?\s+(?:(?:should|must|will|can|shall)\s+)?(?:(?:remain|stay|be|is|are)\s+)?(?:(?:left|kept)\s+)?(?:exactly\s+)?${unchanged}\b`,'gi')
// Only resolve 'it' where the immediately previous clause declares an
// existing surface. Never suppress independent requests to inspect or fix it.
const protectedAside=new RegExp(String.raw`\b(?:(?:there(?:'s| is) already|(?:we|I) already have)\s+)${surface}[.!,;]\s*(?:please\s+)?(?:leave|keep) it ${unchanged}\b`,'gi')
export function routingCues(text){
  const q=text.replace(/[’‘]/g,"'")
  const next=/(?:,\s*|\b(?:and|but|then|instead|while)\s+)(?=(?:please\s+)?(?:also\s+)?(?:research|assess|audit|review|compare|test|verify|calculate|diagnose|plan|design|improve|fix|create|draft|explain|write|check|build|help|set)\b)/i
  return q.replace(protectedAside,' ').replace(frozenSurface,' ').replace(/\b(?:keep(?:ing)?|leav(?:e|ing)|hold(?:ing)?)\s+[^.!?;\n]{1,150}?\s+(?:unchanged|untouched|as[ -]is|as it is|fixed|alone|intact|off.limits)\b/gi,part=>next.test(part)?part:' ')
    .replace(/\b(?:(?:do not|don't|never|must not|should not)\s+(?:redesign|change|modify|edit|alter|touch|rebuild)|without\s+(?:redesigning|changing|modifying|editing|altering|touching|rebuilding)|no\s+(?:changes?|edits?|redesigns?)\s+to)\b[^.!?;\n]*/gi,part=>{
      const i=part.search(next)
      return i<0?' ':' '+part.slice(i)
    })
    .replace(/\b(?:no|without(?:\s+(?:a|an|any))?)\s+(?:website|site|dashboard|interface|app|checkout|pricing)\s+(?:redesigns?|rebuilds?|edits?|changes?)\b/gi,' ')
}

// A transparent shortlist for hosts with no classifier. Use the actual
// deliverable to arbitrate ambiguous cues. Never parse policy from this text.
export function retrieve(text) {
  const goal = routingCues(text).replace(/^in (?:one|a) sentence,?\s+/i,'')
    .replace(/ for (?:a )?(?:beginner|child|novice)[?.]?$/i,'')
    .replace(/\b(?:supplied|provided|existing) research\b/gi,'material')
    .replace(/\brelease notes\b/gi,'notes')
    .replace(/[“"][^”"]*[”"]/g,' ').replace(/\b(?:do not|don't|never|without|no)\s+(?:deploy\w*|publish\w*|ship|releas\w*|edit\w*|fix\w*)\b/gi,' ')
  if (direct.test(goal) && goal.length < 80 && !/\band\b|\b(?:latest|today|current)\b/i.test(goal)) return []
  const found = new Map()
  for (const [id, pattern] of patterns) {
    const hits = strings([...goal.toLowerCase().matchAll(pattern)].map(m=>m[0]))
    if (hits.length) found.set(id,hits)
  }
  // First-contact writing has an outreach job even without the word “cold”.
  const invitation=/\b(?:introduc\w*|introductory)\b/i.test(goal)
  const recipient=/\b(?:to|for)\s+(?:an?|the|my|our|their|your)\b/i.test(goal)||/\b(?:to|for)\s+[A-Z][a-z]+\b/.test(goal)
  const offering=/\b(?:services?|programmes?|programs?|offers?|products?|pilots?|partnerships?)\b/i.test(goal)
  const existingAudience=/\b(?:our (?:team|staff)|(?:existing|current) (?:[\w-]+ ){0,2}(?:customers?|clients?|staff|colleagues?|members?))\b/i.test(goal)
  if(/\b(?:email|message|letter|note)\b/i.test(goal) && (/\bfirst[ -]contact\b/i.test(goal) ||
      (invitation&&(/\b(?:for the first time|(?:never|not) (?:met|spoken|worked together))\b/i.test(goal)||
        (offering&&!existingAudience&&recipient)))))
    found.set('outreach',[...(found.get('outreach')??[]),'first contact'])
  // Separate an output format from its topic. Do not load two writing owners.
  if (found.has('outreach') || (found.has('reports') && !/essay|email|voice|caption|post|rewrite/i.test(goal))) found.delete('writing')
  if (found.has('engineering') && !/research|sources|literature|studies|find evidence/i.test(goal)) found.delete('research')
  if (found.has('writing') && /documentation|about (?:a |the )?bug/i.test(goal) && !/implement|debug|fix/i.test(goal)) found.delete('engineering')
  if (found.has('interface') && !/calculat|forecast|model|risk|estim|math|formula|predict/i.test(goal)) found.delete('quantitative')
  if (found.has('product') && /experiment|prioriti|which features/i.test(goal)) {
    if (!/screen|wireframe|redesign/i.test(goal)) found.delete('interface')
    if (!/deploy|rollback/i.test(goal)) found.delete('release')
    if (!/tradeoff|counterexample/i.test(goal)) found.delete('reasoning')
  }
  return [...found].map(([id,hits])=>({id,hits})).sort((a,b)=>b.hits.length-a.hits.length)
}

export function plan(text, intent = {}) {
  if (typeof text !== 'string' || !text.trim()) throw Error('missing objective')
  const objective = text.trim()
  const candidates = retrieve(objective)
  const explicit = intent.families !== undefined
  if(intent.goalLines!==undefined&&(!Array.isArray(intent.goalLines)||!intent.goalLines.length||intent.goalLines.length>24||intent.goalLines.some(s=>typeof s!=='string'||!s.trim())))throw Error('Invalid advisory objectives')
  // The original objective still controls scope. Explicit host-prepared
  // deliverables add coverage, rather than competing for three global slots.
  const families = explicit ? strings(intent.families) : intent.goalLines?.length>1?
    [...new Set(intent.goalLines.flatMap(q=>retrieve(q).slice(0,3).map(c=>c.id)))] : candidates.slice(0,3).map(c=>c.id)
  families.forEach(family)
  const readOnly = inspect.test(objective.replaceAll('’', "'")) || intent.inspect === true
  const constraints = strings(intent.constraints)
  const deliverables = strings(intent.deliverables ?? [objective])
  if (!deliverables.length) throw Error('missing deliverables')
  const risks = strings(intent.risks)
  if (readOnly && !constraints.includes('Inspection only. Return findings without side effects.')) constraints.push('Inspection only. Return findings without side effects.')
  const unresolved = candidates.filter(c=>!families.includes(c.id))
  const checks = families.map(id=>registry[id].check)
  const confidence = explicit ? 'host-selected' : !families.length ?
    (direct.test(objective) ? 'direct' : 'unclassified') :
    unresolved.length || candidates.length>1 ? 'check-composition' : 'single-cue-family'
  const tier = risks.length || families.length>1 || families.some(i=>['release','assurance','quantitative'].includes(i)) ?
    'full' : families.length ? 'standard' : 'direct'
  return {objective, families, candidates, unresolved, confidence, tier, readOnly, constraints,
    deliverables, risks, checks, modules:families.map(id=>'modules/'+id+'/guide.md'),
    completion:[...deliverables,...checks,...strings(intent.acceptance)],
    authority:'Advisory only. No side effects or agent dispatch.'}
}

// Best-effort vetoes only. The host interprets scope, including quotations,
// language variants and conditions that this English fallback cannot cover.
const negative = /\b(?:not|don't|never|no|without|cannot|can't|mustn't|shouldn't|avoid|refrain from|hold off|skip|forbid\w*|stop|except)\b/i
const effect = /\b(?:send|sent|publish|deploy|push|ship|post|delet|remov|commit|releas|sav|shar|upload|merg|edit|modif|chang|writ|fix|touch|run|execut|install|purchas|pay|submit|contact|email|mutat|updat|correct|proceed|stor|record|amend|adjust|repair|go live|going live|actions?|side effects?)\w*\b/i
const delegation = /\b(?:sub[ -]?agents?|agents?|workers?|delegat\w*|parallel\w*)\b/i
const limited = /\b(?:(?:draft|review|preview|plan|advice|suggestions?|analysis|local|dry[ -]run) only|only (?:draft|review|preview|plan|suggest|inspect)|dry[ -]run)\b/i
// A pending condition is a hold, never an inferred grant. When it clears,
// compile a new, explicitly authorized stage using fresh host permissions.
const pending = /\b(?:if|unless|until|once|before|after|provided that|subject to|conditional on|when|upon|approval|confirmation|sign[ -]?off|only (?:with|on)|wait|hold off|ask (?:me|first)|pending|require\w* (?:my |your )?(?:approval|consent)|(?:leave|keep)\b.*?\b(?:alone|unchanged|intact|untouched|offline|as is|private|local|unsent))\b/i
const withdrawn = /\b(?:(?:cancel|stop|pause|hold) (?:it|that|there|here|everything|for now)|(?:permission|consent|authorization|authorisation|access) (?:is |has been )?(?:revoked|withdrawn)|not yet|changed my mind)\b/i
const prohibited = /\b(?:forbidden|prohibited|off limits|not allowed|not authori[sz]ed|not approved|disabled|not permitted)\b/i
const normalized = s => s.normalize('NFKC').replace(/[’‘]/g,"'").replace(/\s+/g,' ')
function denies(clause,kind) {
  const start = clause.search(negative)
  return (start>=0 && kind.test(clause.slice(start))) || (prohibited.test(clause) && kind.test(clause))
}
function grantMap(map, allowed) {
  if (map===undefined) return undefined
  if (!map || typeof map !== 'object' || Array.isArray(map)) throw Error('invalid job permissions')
  return Object.fromEntries(Object.entries(map).map(([id,list])=>[id,strings(list).filter(a=>allowed.includes(a))]))
}

// Host-provided facts and policy travel separately from retrieval input.
// Automatic tasks are analysis contracts only. Explicit jobs replace them
// for work with dependencies, side effects, tools or an independent reviewer.
export function compile(text, intent = {}, env = {}, records = []) {
  const p = plan(text,intent)
  const ids = p.families.length ? p.families : ['lead']
  const tasks = intent.jobs ?? ids.map((id,i)=>({
    needs:i ? [ids[i-1]] : [],
    id, specialist:id, assignment:id==='lead' ? p.objective : registry[id].summary,
    output:'Advice for the lead', acceptance:id==='lead' ? p.completion : [registry[id].check]
  }))
  if (!Array.isArray(tasks) || !tasks.length) throw Error('empty workflow')
  // Carry the original brief, not just the routing keywords, to the workers and
  // the final integrator. Omit optional fields on the ordinary short path.
  const requestedAcceptance=strings(intent.acceptance)
  const brief={objective:p.objective,constraints:p.constraints,
    ...(p.risks.length?{risks:p.risks}:{}),
    ...(p.deliverables.length===1&&p.deliverables[0]===p.objective?{}:{deliverables:p.deliverables}),
    ...(requestedAcceptance.length?{acceptance:requestedAcceptance}:{})}
  const jobs = structuredClone(tasks).map(job=>{
    const specialist = job.specialist ?? 'lead'
    if (specialist!=='lead' && !p.families.includes(specialist)) throw Error('unselected specialist')
    const context={...brief,inputs:job.context ?? ''}
    // Bind only the resources this task actually consumes.
    const versions = intent.inputVersions ?? {}
    context.inputVersions = Object.fromEntries(strings(job.reads).filter(key=>Object.hasOwn(versions,key))
      .map(key=>[key,strings([versions[key]])[0]]))
    return {...job,context}
  })
  if (intent.jobs) {
    for (const id of p.families) if (!jobs.some(j=>j.specialist===id)) throw Error('missing job for '+id)
  }
  if (intent.partial===true&&!p.readOnly)throw Error('Partial workflow must be inspection-only')
  if (jobs.length>1 || intent.jobs || p.families.length)
    jobs.push({id:'$integrate',assignment:intent.partial?'Integrate partial advisory findings only; report every unresolved capability. Do not claim full completion.':'Reconcile inputs and verify final deliverables',needs:jobs.map(j=>j.id),
      acceptance:p.completion,output:p.deliverables,context:brief})
  const grants = strings(intent.grants)
  const clauses = [text,...p.constraints].flatMap(s=>normalized(s).split(/[.!?;]/))
  const cancelled = clauses.some(s=>/^\s*(?:no|nope|stop|cancel|do not|don't)\s*$/i.test(s)||withdrawn.test(s))
  const freeze = p.readOnly || cancelled || clauses.some(s=>denies(s,effect)||limited.test(s)||inspect.test(s)||pending.test(s))
  const agents = cancelled || clauses.some(s=>denies(s,delegation)||(pending.test(s)&&delegation.test(s))||/\b(?:work alone|solo only)\b/i.test(s)) ? 0 : env.agents
  const {budget,overhead,scheduler} = env
  // A host may understand a restriction the text fallback cannot parse.
  // Each hold names an exact action and survives narrowing on replan.
  const holds = new Set(strings(intent.holds))
  const permissions = freeze ? [] : strings(env.permissions).filter(a=>grants.includes(a)&&!holds.has(a))
  const policy=modelPolicy(intent,env)
  const scope = {agents,tools:strings(env.tools),budget,overhead,scheduler,permissions,...(policy && {modelPolicy:policy}),
    ...(needsModelPolicy([text,...p.constraints].join('\n'),intent,env) && {requireModelPolicy:true}),
    jobPermissions:grantMap(env.jobPermissions,permissions)}
  return {...p,revision:intent.revision,explicitJobs:intent.jobs!==undefined,partial:intent.partial===true,requestedAcceptance,jobs,scope,records:structuredClone(records),wave:schedule(jobs,scope,records)}
}

// A correction can narrow authority but cannot transfer an effect to another
// job. A changed write that already ran needs explicit reconciliation.
export function replan(previous, intent, records, changed, revision) {
  if (!revision || revision !== previous.revision || (intent.revision !== undefined && intent.revision !== revision))
    throw Error('revision mismatch')
  const prior=previous.jobs
  schedule(prior,previous.scope,records)
  // Rewriting the brief cannot settle a provider call whose outcome is unknown.
  if (previous.scope.modelPolicy && records.some(r=>!r.modelReceipt))
    throw Error('reconcile unconfirmed model usage before replanning')
  const jobPermissions=Object.fromEntries(prior.map(job=>[job.id,strings(job.actions).filter(a=>
    !previous.scope.jobPermissions || (Object.hasOwn(previous.scope.jobPermissions,job.id) && previous.scope.jobPermissions[job.id].includes(a)))]))
  // A small correction is a delta, not a replacement brief. Reconstruct only
  // the job-specific options the host actually used (never rewrap a context).
  // Keep the pinned skill files and source versions even on the second replan.
  const originals=prior.filter(j=>j.id!=='$integrate')
  const inputVersions=Object.fromEntries(originals.flatMap(j=>Object.entries(j.context.inputVersions)))
  const originalJobs=previous.explicitJobs?originals.map(({context,...job})=>({...job,context:context.inputs})):undefined
  const keep=(prior,added)=>strings([...prior,...strings(added)])
  // A substitution of the same job may add proof, not remove a criterion or
  // exchange an interaction/field observation for an easier kind. Let compile
  // reject new criteria without a corresponding explicit evidence boundary.
  const frozen=new Map(originals.filter(j=>j.proofRequirements).map(j=>[j.id,j.proofRequirements]))
  const correctedJobs=Array.isArray(intent.jobs)?intent.jobs.map(j=>{
    const required=frozen.get(j.id)
    if(!required)return j
    const more=j.proofRequirements===undefined?{}:j.proofRequirements
    if(!more||typeof more!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(more))||
      Object.keys(required).some(c=>Object.hasOwn(more,c)&&more[c]!==required[c]))
      throw Error('cannot replace a frozen proof requirement during replan')
    return {...j,acceptance:keep(Object.keys(required),[].concat(j.acceptance??[])),proofRequirements:{...required,...more}}
  }):intent.jobs??originalJobs
  const next=compile(previous.objective,{...intent,revision,inspect:previous.readOnly||intent.inspect===true,
    partial:previous.partial||intent.partial===true,families:intent.families??previous.families,
    jobs:correctedJobs,inputVersions:{...inputVersions,...intent.inputVersions},
    constraints:keep(previous.constraints,intent.constraints),deliverables:keep(previous.deliverables,intent.deliverables),
    risks:keep(previous.risks,intent.risks),acceptance:keep(previous.requestedAcceptance??[],intent.acceptance),
    grants:intent.grants ?? previous.scope.permissions},{...previous.scope,jobPermissions})
  const dirty=new Set(strings(changed))
  const before=new Map(prior.map(job=>[job.id,job]))
  const after=new Map(next.jobs.map(job=>[job.id,job]))
  for(const id of dirty) if (!before.has(id)) throw Error('unknown changed job')
  for(const [id,job] of before)
    if (JSON.stringify(job)!==JSON.stringify(after.get(id)) ||
        job.actions?.some(a=>!next.scope.jobPermissions[id].includes(a))) dirty.add(id)
  for(let size=-1; size!==dirty.size;){
    size=dirty.size
    for(const job of prior)
      if (dirty.has(job.reviewOf)||job.needs?.some(id=>dirty.has(id))) dirty.add(job.id)
  }
  for(const {id} of records)
    if(dirty.has(id) && (before.get(id).actions?.length || before.get(id).writes?.length))
      throw Error('reconcile effects before replanning')
  // Invalidation retracts evidence, not authorship. Track the people behind
  // the same work product before discarding receipts. A genuinely separate
  // artifact needs a new job ID; the host declares any imported contributors.
  const reviewed=new Set(),pending=next.jobs.filter(j=>j.reviewOf).flatMap(j=>[j.reviewOf,...(j.needs??[])])
  while(pending.length){
    const id=pending.pop()
    if(reviewed.has(id))continue
    reviewed.add(id)
    const j=after.get(id)
    if(j)pending.push(...(j.needs??[]),...(j.reviewOf?[j.reviewOf]:[]))
  }
  for(const id of dirty){
    const j=after.get(id),priorJob=before.get(id)
    if(!j || !priorJob)continue
    const people=records.filter(r=>r.id===id).map(r=>r.actor)
    if(reviewed.has(id)&&people.some(a=>typeof a!=='string'||!a.trim()||a!==a.trim()))
      throw Error('reconcile missing contributor identity before replanning reviewed work')
    const known=strings([...(priorJob.contributors??[]),...(j.contributors??[]),
      ...people.filter(a=>typeof a==='string'&&a.trim()===a&&a)])
    if(known.length)j.contributors=known
  }
  // Approval applies to the agreed work and its inputs. A changed
  // upstream result can change an outgoing message even when the job ID,
  // recipient and action name all stay the same.
  for (const id of dirty) next.scope.jobPermissions[id]=[]
  const retained=structuredClone(records.filter(r=>!dirty.has(r.id)))
  return {...next,records:retained,retained,invalidated:[...dirty],wave:schedule(next.jobs,next.scope,retained)}
}
