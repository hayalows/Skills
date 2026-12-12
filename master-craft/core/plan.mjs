import {registry} from './registry.mjs'
import {schedule} from './scheduler.mjs'

const patterns = Object.entries(registry).map(([id, {cues}]) =>
  [id, new RegExp('\\b(?:' + cues.source + ')\\b', 'gi')])
const inspect = /\b(?:audit|inspect\w*|read[ -]only|review only|findings only|no (?:edits?|changes?|writes?)|(?:without|never|do not|don't) (?:edit|modify|chang|writ|fix|touch)\w*)\b/i
const direct = /^(?:what (?:is|are) (?:an? |the )?[\w-]+[?.]?$|what does .+ stand for|define (?:a |an |the )?\w+[?.]?$|thanks\b|how many |convert [\d.]+ )/i
function strings(value = []) {
  if (!Array.isArray(value) || value.some(v => typeof v !== 'string' || !v.trim())) throw Error('expected nonempty strings')
  return [...new Set(value)]
}
function family(id) {
  if (!Object.hasOwn(registry,id)) throw Error('unknown family: '+id)
  return registry[id]
}

// A transparent shortlist for hosts with no classifier. Use the actual
// deliverable to arbitrate ambiguous cues. Never parse policy from this text.
export function retrieve(text) {
  const goal = text.replace(/^in (?:one|a) sentence,?\s+/i,'')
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
  const families = explicit ? strings(intent.families) : candidates.slice(0,3).map(c=>c.id)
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
  if (!tasks.length) throw Error('empty workflow')
  const jobs = tasks.map(job=>{
    const specialist = job.specialist ?? 'lead'
    if (specialist!=='lead' && !p.families.includes(specialist)) throw Error('unselected specialist')
    return {...job,context:{objective:p.objective,constraints:p.constraints,inputs:job.context ?? ''}}
  })
  if (intent.jobs) {
    for (const id of p.families) if (!jobs.some(j=>j.specialist===id)) throw Error('missing job for '+id)
  }
  if (jobs.length>1 || intent.jobs || p.families.length)
    jobs.push({id:'$integrate',assignment:'Reconcile inputs and verify final deliverables',needs:jobs.map(j=>j.id),
      acceptance:p.completion,output:p.deliverables,context:p.constraints})
  // Inventory of host capabilities and task-specific consent are distinct.
  // Natural-language denials can only narrow their intersection.
  const grants = strings(intent.grants)
  const restricted = /\b(?:don't|do not|never|no|without|must not|cannot|can't)\b.{0,36}\b(?:send|publish|deploy|push|ship|post|delete|commit|release|save|share|upload|merge)\w*/i
  const freeze = p.readOnly || restricted.test(text.replaceAll('’', "'"))
  const {agents,tools,budget,overhead} = env
  const scope = {agents,tools,budget,overhead,permissions:freeze ? [] : strings(env.permissions).filter(a=>grants.includes(a))}
  return {...p,revision:intent.revision,jobs,scope,wave:schedule(jobs,scope,records)}
}

// Keep independent observations after a bounded correction. Require stable
// revision, task and authority. A changed write needs human reconciliation.
export function replan(previous, intent, records, changed, revision) {
  if (!revision || revision !== previous.revision) throw Error('revision mismatch')
  const prior=previous.jobs
  schedule(prior,previous.scope,records)
  const next=compile(previous.objective,{...intent,inspect:previous.readOnly,
    constraints:[...previous.constraints,...strings(intent.constraints)],grants:previous.scope.permissions},previous.scope)
  const dirty=new Set(strings(changed))
  const before=new Map(prior.map(job=>[job.id,job]))
  const after=new Map(next.jobs.map(job=>[job.id,job]))
  for(const id of dirty) if (!before.has(id)) throw Error('unknown changed job')
  for(const [id,job] of before)
    if (JSON.stringify(job)!==JSON.stringify(after.get(id))) dirty.add(id)
  for(let size=-1; size!==dirty.size;){
    size=dirty.size
    for(const job of prior)
      if (dirty.has(job.reviewOf)||job.needs?.some(id=>dirty.has(id))) dirty.add(job.id)
  }
  for(const {id} of records)
    if(dirty.has(id) && (before.get(id).actions?.length || before.get(id).writes?.length))
      throw Error('reconcile effects before replanning')
  const retained=records.filter(r=>!dirty.has(r.id))
  return {...next,revision,retained,invalidated:[...dirty],wave:schedule(next.jobs,next.scope,retained)}
}
