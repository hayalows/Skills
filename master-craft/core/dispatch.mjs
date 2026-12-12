// Optional Node host adapter. Keep this module out of the pure planning path.
import {createHash} from 'node:crypto'
import {open,realpath} from 'node:fs/promises'
import {isAbsolute,relative,resolve,sep} from 'node:path'
import {schedule} from './scheduler.mjs'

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
      !evidence.every(clean) || new Set(evidence).size < (status==='pass' ? task.acceptance.length : 1))
    throw Error('missing verified evidence')
  if (claims!==undefined && (!claims || typeof claims!=='object' || Array.isArray(claims) ||
      !Object.entries(claims).every(([key,value])=>clean(key)&&clean(value))))
    throw Error('invalid claim map')
  return {status,evidence:[...evidence],...(status==='pass' && claims ? {claims:{...claims}} : {})}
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
    return {...base,...validate(task,report)}
  } catch {
    return {...base,status:'fail',evidence:[phase+' failed for '+task.id+' on attempt '+task.attempt]}
  }
}

// The trusted host authenticates actors, enforces capabilities, checks
// observations and persists the returned ledger. Never pass raw worker
// output as records. A dispatch consumes a single total work allowance.
export async function dispatch(compiled,host) {
  if (!['actor','run','verify'].every(key=>typeof host?.[key]==='function')) throw Error('missing host callbacks')
  const {jobs,scope,revision,records=[]}=structuredClone(compiled)
  if (!clean(revision)) throw Error('dispatch requires a pinned revision')
  // Bind a receipt to its contract and every dependency at this revision.
  // Host-owned receipts remain trusted input, these hashes are not signatures.
  const index=new Map(jobs.map(job=>[job.id,job]))
  const bindings=new Map()
  function binding(id) {
    if (!bindings.has(id)) {
      const job=index.get(id)
      const inputs=[...(job.needs ?? []),...(job.reviewOf ? [job.reviewOf] : [])]
      bindings.set(id,digest(JSON.stringify([revision,job,inputs.map(binding)])))
    }
    return bindings.get(id)
  }
  for (const record of records) {
    const job=index.get(record.id)
    if (!job || record.revision!==revision || record.binding!==binding(record.id) || !clean(record.actor)) throw Error('unbound record')
    validate({acceptance:[...new Set([].concat(job.acceptance ?? job.assignment))]},record)
  }
  const waves=[]
  let spent=0
  while (true) {
    const wave=schedule(jobs,{...scope,budget:(scope.budget ?? Infinity)-spent},records)
    if (!wave.ready.length) return {records,waves,spent,wave,complete:wave.complete}
    // Resolve identities before starting work, including reviewer exclusion.
    const tasks=wave.ready.map(task=>({...task,revision,binding:binding(task.id),localOnly:!scope.agents}))
    const identities=await Promise.allSettled(tasks.map(async task=>host.actor(structuredClone(task))))
    const actors=identities.map(result=>result.value)
    if (actors.some((actor,i)=>!clean(actor)||actor===wave.ready[i].excludeActor) || new Set(actors).size!==actors.length)
      return {records,waves,spent,wave,complete:false,blocker:'missing or non-independent worker identity'}
    const batch=await Promise.all(tasks.map((task,i)=>attempt(host,task,actors[i])))
    records.push(...batch)
    spent+=wave.spent
    waves.push({mode:wave.mode,ids:batch.map(row=>row.id),spent:wave.spent})
  }
}
