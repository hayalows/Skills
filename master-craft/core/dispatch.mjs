// Optional Node host adapter. Keep this module out of the pure planning path.
import {isDeepStrictEqual} from 'node:util'
import {createHash} from 'node:crypto'
import {open,realpath} from 'node:fs/promises'
import {isAbsolute,relative,resolve,sep} from 'node:path'
import {schedule,validateProof} from './scheduler.mjs'
import {modelPolicy,reserveModelWave,confirmedReceipt} from './model-policy.mjs'

const clean = s => typeof s==='string' && s.length>0 && s.trim()===s
const digest = data => createHash('sha256').update(data).digest('hex')

// Use only in a host-owned, quiescent directory. Content identity alone
// cannot prove correctness. Inspect the same bytes in the verifier.
export async function artifactEvidence(root,path,inspect) {
  if (!clean(path) || isAbsolute(path)) throw Error('expected a relative artifact path')
  const base=await realpath(root)
  const file=await realpath(resolve(base,path))
  const key=relative(base,file)
  if (!key || key==='..' || key.startsWith('..'+sep) || isAbsolute(key)) throw Error('artifact outside root')
  const handle=await open(file,'r')
  try {
    if (!(await handle.stat()).isFile()) throw Error('expected a regular artifact')
    const bytes=await handle.readFile()
    if (!bytes.length) throw Error('empty artifact')
    const hash=digest(bytes)
    if (inspect && await inspect(bytes)!==true) throw Error('artifact check failed')
    return JSON.stringify({path:key,bytes:bytes.length,sha256:hash})
  } finally { await handle.close() }
}

function validate(task,report) {
  const {status,evidence,claims}=report ?? {}
  if (!['pass','fail'].includes(status) || !Array.isArray(evidence) ||
      ![...evidence].every(clean) || new Set(evidence).size < (status==='pass' ? Math.max(task.acceptance.length,task.evidence.length) : 1))
    throw Error('missing verified evidence')
  if (claims!==undefined && (!claims || typeof claims!=='object' || Array.isArray(claims) ||
      !Object.entries(claims).every(([key,value])=>clean(key)&&clean(value))))
    throw Error('invalid claim map')
  validateProof(task.proofRequirements,report)
  return {status,evidence:[...evidence],...(status==='pass' && report.proof && {proof:report.proof}),...(status==='pass' && claims ? {claims:{...claims}} : {})}
}

// A failed verifier, exception or dropped worker is a recorded failure.
// Avoid copying arbitrary worker messages (which can contain secrets).
async function attempt(host,task,actor) {
  const base={id:task.id,actor,revision:task.revision,binding:task.binding}
  let phase='execution'
  try {
    const result=await host.run(structuredClone(task),actor)
    phase='verification'
    const report=await host.verify(structuredClone(task),result,actor)
    return {...base,...validate(task,structuredClone(report))}
  } catch {
    return {...base,status:'fail',evidence:[phase+' failed for '+task.id+' on attempt '+task.attempt]}
  }
}

// Prevent silent identity collisions from Date, undefined, NaN, Map etc.
function fingerprint(data) {
  const json=JSON.stringify(data)
  if (!isDeepStrictEqual(JSON.parse(json),data)) throw Error('expected plain JSON contract data')
  return digest(json)
}

function journalKey({revision,jobs,scope={}}) {
  return fingerprint(['master-craft/3',revision,jobs,...(scope.modelPolicy?[scope.modelPolicy]:[])])
}

// Resume only from the host's latest durable checkpoint. Never treat a
// content hash as authentication or replay a possibly completed action.
export function resumeFromCheckpoint(compiled,snapshot) {
  const {seal,...state}=structuredClone(snapshot)
  const {key,records,pending,remaining}=state
  if (seal!==fingerprint(state) || key!==journalKey(compiled) ||
      !Array.isArray(records) || !Array.isArray(pending) ||
      !(remaining===null || (Number.isFinite(remaining)&&remaining>=0))) throw Error('invalid checkpoint')
  if (pending.length) throw Error('reconcile uncertain effects before resume')
  const scope={...compiled.scope,budget:Math.min(compiled.scope.budget??Infinity,remaining??Infinity)}
  return {...compiled,scope,records,wave:schedule(compiled.jobs,scope,records)}
}

async function approved(check) {
  try { return await check()===true } catch { return false }
}

// The trusted host authenticates actors, enforces capabilities, checks
// observations and persists the returned ledger. Never pass raw worker
// output as records. A dispatch consumes a single total work allowance.
export async function dispatch(compiled,host) {
  const policy=modelPolicy({},compiled.scope)
  if (!(policy?['actor','verify']:['actor','run','verify']).every(key=>typeof host?.[key]==='function')) throw Error('missing host callbacks')
  for (const key of ['authorize','checkpoint','revalidate'])
    if (host[key]!==undefined && typeof host[key]!=='function') throw Error('invalid host callback: '+key)
  const {jobs,scope,revision,records=[]}=structuredClone(compiled)
  if (!clean(revision)) throw Error('dispatch requires a pinned revision')
  const key=journalKey({revision,jobs,scope})
  const index=new Map(jobs.map(job=>[job.id,job]))
  // Commit to the actual verified inputs, including the previous attempt.
  // A dependent result cannot silently migrate across different source runs.
  const receipts=new Map()
  function binding(job) {
    const parents=[...new Set([...(job.needs??[]),...(job.reviewOf?[job.reviewOf]:[])])]
    return fingerprint([revision,job,...(policy?[policy]:[]),receipts.get(job.id)??null,parents.map(id=>receipts.get(id)??null)])
  }
  function recordReceipt({seal,...row}) {
    const job=index.get(row.id)
    if (!job || row.revision!==revision || !clean(row.actor) || row.binding!==binding(job) ||
        seal!==fingerprint(row)) throw Error('unbound record')
    const items=value=>[...new Set([].concat(value??job.assignment))]
    validate({acceptance:items(job.acceptance),evidence:items(job.evidence),proofRequirements:job.proofRequirements},row)
    receipts.set(job.id,seal)
  }
  for (const record of records) recordReceipt(record)
  const waves=[]
  let spent=0
  const remaining=()=>Math.max(0,(scope.budget??Infinity)-spent)
  async function save(pending=[]) {
    if (!host.checkpoint) return true
    const state={key,records:structuredClone(records),pending,remaining:remaining()===Infinity?null:remaining()}
    try {
      const ack=await host.checkpoint({...state,seal:fingerprint(state)})
      return ack===undefined || ack===true
    }
    catch { return false }
  }
  // Recheck receipts at the point of use. A long-running chain can drift
  // after replay. Pure jobs check direct inputs. Effects and integration
  // must check the entire ancestry, even after saving the reservation.
  async function staleInputs(tasks){
    if (!host.revalidate) return []
    const required=new Set()
    function include(id,recursive){
      if (recursive && required.has(id)) return
      required.add(id)
      if (recursive) {
        const job=index.get(id)
        for (const parent of job.needs??[]) include(parent,true)
        if (job.reviewOf) include(job.reviewOf,true)
      }
    }
    if (tasks) {
      const deep=tasks.some(t=>t.actions.length || t.id==='$integrate')
      for (const task of tasks) for (const id of task.needs) include(id,deep)
    }
    const stale=[]
    for (const record of records) {
      if (record.status==='pass' && (!tasks || required.has(record.id)) &&
          !await approved(()=>host.revalidate(structuredClone(record),structuredClone(index.get(record.id)))))
        stale.push(record.id)
    }
    return stale
  }
  const uncertain=rows=>rows.filter(r=>r.status==='fail'&&index.get(r.id).actions?.length).map(r=>r.id)
  // These refer to the exact per-criterion receipts, never a general verdict.
  // Legacy hosts still get workflow completion, but no inferred outcome proof.
  function coverage() {
    const jobs=records.filter(r=>r.status==='pass' && r.proof?.length).map(r=>r.id)
    return {completionScope:'workflow-only',outcomeEvidence:{status:jobs.length?'scoped-observations':'not-assessed',jobs}}
  }
  let replaying=true
  while (true) {
    const wave=schedule(jobs,{...scope,budget:remaining()},records)
    const stop=blocker=>({
      records,waves,spent,complete:false,blocker,...coverage(),
      wave:{...wave,complete:false,ready:[],spent:0,blocked:[
        ...wave.blocked,...wave.ready.map(({id})=>({id,reasons:[blocker]}))
      ]}
    })
    if (scope.requireModelPolicy && !policy)return stop('model restrictions require an explicit host policy')
    if (policy && !scope.agents)return stop('no model worker authorized')
    if (replaying) {
      if (policy && records.some(r=>!r.modelReceipt))return stop('reconcile unconfirmed provider usage before retry')
      const pending=uncertain(records)
      if (pending.length) return {...stop('reconcile uncertain effects'),pending}
    }
    if (replaying || wave.complete) {
      const stale=await staleInputs()
      if (stale.length) return {...stop('stale evidence requires replanning'),stale}
    }
    replaying=false
    if (!wave.ready.length) return {records,waves,spent,wave,complete:wave.complete,...coverage()}
    const tasks=wave.ready.map(task=>({...task,revision,binding:binding(index.get(task.id)),localOnly:!scope.agents}))
    const identities=await Promise.allSettled(tasks.map(async task=>host.actor(structuredClone(task))))
    const actors=identities.map(result=>result.value)
    if (actors.some((actor,i)=>!clean(actor)||wave.ready[i].excludeActors?.includes(actor)) || new Set(actors).size!==actors.length)
      return stop('missing or non-independent worker identity')
    // Action grants limit scope. Fresh approval at dispatch confirms the
    // host still authorizes this exact input, actor and target.
    if (!host.authorize && tasks.some(task=>task.actions.length)) return stop('host authorization required')
    const pending=tasks.filter(t=>policy||t.actions.length).map(t=>t.id)
    if (pending.length && !await save(pending)) return stop('checkpoint failed before execution')
    // Reservation can block on durable storage. Check current grants
    // afterwards, and clear the reservation if no worker was launched.
    const cancel=async blocker=>{
      if (pending.length && !await save())return {...stop('checkpoint failed cancelling reservation'),pending}
      return stop(blocker)
    }
    const stale=await staleInputs(tasks)
    if (stale.length)return {...await cancel('stale evidence requires replanning'),stale}
    if (host.authorize) {
      for (const [i,task] of tasks.entries())
        if (!await approved(()=>host.authorize(structuredClone(task),actors[i]))) return cancel('host authorization required')
    }
    let tickets
    if (policy) {
      try {tickets=await reserveModelWave(host.modelGate,policy,tasks,actors,records)}
      catch {return cancel('model reservation unavailable or outside policy/usage limits')}
    }
    const batch=await Promise.all(tasks.map(async(task,i)=>{
      if (!tickets)return attempt(host,task,actors[i])
      const ticket=tickets[i]
      let modelReceipt
      const boundHost={verify:(...args)=>host.verify(...args),run:async(t,a)=>{
        const output=await host.modelGate.run(t,a,structuredClone(ticket))
        // Fetch from the trusted host, never from worker output or a selected label.
        modelReceipt=confirmedReceipt(ticket,await host.modelGate.receipt(structuredClone(ticket)))
        return output
      }}
      const row=await attempt(boundHost,task,actors[i])
      return modelReceipt?{...row,modelReceipt}:{...row,modelReservation:{id:ticket.id,ordinal:ticket.ordinal}}
    }))
    for (const row of batch) {
      const receipt={...row,seal:fingerprint(row)}
      recordReceipt(receipt)
      records.push(receipt)
    }
    spent+=wave.spent
    waves.push({mode:wave.mode,ids:batch.map(row=>row.id),spent:wave.spent})
    const unresolved=[...new Set([...uncertain(batch),...batch.filter(r=>policy&&!r.modelReceipt).map(r=>r.id)])]
    if (!await save(unresolved)) return {...stop('checkpoint failed after execution'),pending}
    if (policy && batch.some(r=>!r.modelReceipt))return {...stop('reconcile unconfirmed provider usage before retry'),pending:unresolved}
    if (unresolved.length) return {...stop('reconcile uncertain effects'),pending:unresolved}
  }
}
