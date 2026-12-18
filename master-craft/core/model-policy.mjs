// Optional strict execution contract. No model catalog, natural-language parser,
// network client or billing service. A trusted host must implement the locks.
const has=(o,k)=>Object.hasOwn(o,k)
const str=s=>typeof s==='string'&&s.trim()===s&&s.length>0
const count=n=>Number.isSafeInteger(n)&&n>=0
const fields=['runId','model','reasoning','maxCalls','tokensPerCall','maxTokens','costMicrosPerCall','maxCostMicros']
const meters=[['tokensPerCall','maxTokens','tokens'],['costMicrosPerCall','maxCostMicros','costMicros']]
function normalize(p){
  if (!p || typeof p!=='object' || Array.isArray(p) || Object.keys(p).some(k=>!fields.includes(k)) ||
      !fields.slice(0,3).every(k=>has(p,k)&&str(p[k])) || !has(p,'maxCalls') || !count(p.maxCalls) ||
      !meters.every(([per,total])=>has(p,per)===has(p,total) && (!has(p,per)||count(p[per])&&count(p[total]))))
    throw Error('invalid model policy: require exact runId, model, reasoning, call cap and paired integer meters')
  return Object.fromEntries(fields.filter(k=>has(p,k)).map(k=>[k,p[k]]))
}
export function modelPolicy(intent,env){
  const values=[env,intent].filter(x=>has(x,'modelPolicy')).map(x=>normalize(x.modelPolicy))
  if(values.length===2 && JSON.stringify(values[0])!==JSON.stringify(values[1]))throw Error('model policy conflict')
  return values[0]
}
// A veto, never an inferred choice or grant. The host must also flag any
// user restriction this deliberately small multilingual-incomplete check misses.
export function needsModelPolicy(text,intent,env){
  for(const o of [env,intent])if(has(o,'requireModelPolicy') && typeof o.requireModelPolicy!=='boolean')
    throw Error('invalid requireModelPolicy')
  const cue=/\b(?:gpt[- ]?\d[.\d]*(?:[- ](?:astra|luna|sol|terra))?|(?:persistent|ultra) reasoning|(?:astra|sol|luna) (?:ultra|persistent)|(?:no|without|do not use|don't use|do not spend|avoid)\s+(?:using |using a |a |any )?(?:paid (?:models?|agents?|APIs?|calls?)|premium models?|higher intelligence)|(?:at most|no more than|up to|limit(?:ed)? to)\s+\d+\s+(?:tokens|model calls))\b/i
  return env.requireModelPolicy===true || intent.requireModelPolicy===true || cue.test(text)
}
function capacity(p){
  return Math.min(p.maxCalls,...meters.filter(([per])=>p[per]>0).map(([per,total])=>Math.floor(p[total]/p[per])))
}
export function confirmedReceipt(ticket,r){
  if(!r || r.status!=='completed' || Object.keys(ticket).some(k=>r[k]!==ticket[k]) ||
     !meters.every(([per,,actual])=>!has(ticket,per)||count(r[actual])&&r[actual]<=ticket[per]))
    throw Error('unconfirmed provider receipt')
  return {...ticket,status:'completed',...Object.fromEntries(meters.filter(([per])=>has(ticket,per)).map(([,,actual])=>[actual,r[actual]]))}
}
// The ordinal is a run-wide, durable reservation (not a provider estimate or
// a counter reset by replan). Every ordinal charges one full, fixed upper bound.
export async function reserveModelWave(gate,p,tasks,actors,records){
  if(!gate || !['reserve','run','receipt'].every(k=>typeof gate[k]==='function'))throw Error('model gate unavailable')
  const cap=capacity(p),prior=records.reduce((n,r)=>Math.max(n,r.modelReceipt?.ordinal??0),0)
  if(tasks.length>cap-prior)throw Error('model usage limit')
  const requests=tasks.map((task,i)=>({binding:task.binding,actor:actors[i],attempt:task.attempt,jobId:task.id}))
  const raw=await gate.reserve({policy:structuredClone(p),requests:structuredClone(requests)})
  if(!Array.isArray(raw)||raw.length!==requests.length)throw Error('invalid model reservation')
  const tickets=[],ids=new Set(records.flatMap(r=>r.modelReceipt?[r.modelReceipt.id]:[]))
  let last=prior
  for(const [i,req] of requests.entries()){
    const r=raw[i],locked={...req,runId:p.runId,model:p.model,reasoning:p.reasoning,noFallback:true,
      ...Object.fromEntries(meters.filter(([per])=>has(p,per)).map(([per])=>[per,p[per]]))}
    if(!r || !str(r.id) || ids.has(r.id) || !count(r.ordinal) || r.ordinal<=last || r.ordinal>cap ||
       Object.keys(locked).some(k=>r[k]!==locked[k]))throw Error('unconfirmed model reservation')
    tickets.push({...locked,id:r.id,ordinal:r.ordinal});ids.add(r.id);last=r.ordinal
  }
  return tickets
}
