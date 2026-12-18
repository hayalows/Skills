// Entry-point scenarios: real compile -> dispatch -> optional durable resume.
// The trusted provider / atomic reservation ledger are local fakes. No network or bill.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compile,replan} from '../../master-craft/core/plan.mjs'
import {dispatch,resumeFromCheckpoint} from '../../master-craft/core/dispatch.mjs'

const policy={runId:'e2e-run',model:'example-A',reasoning:'ultra',maxCalls:5,
  tokensPerCall:100,maxTokens:500,costMicrosPerCall:0,maxCostMicros:0}
const jobs=[{id:'build',assignment:'prepare a sample',evidence:'inspect result',retry:'use alternate input'}]
function route(policyInput=policy, overrides={}) {
  return compile('Prepare a sample', {families:[],revision:'fixture-pin',jobs, ...overrides},
    {agents:1,modelPolicy:policyInput})
}
function fixture() {
  const data={legacy:0,calls:0,verified:0,reserved:0, tickets:[],journal:[]}
  const gate={
    // This host guarantees that exhausted or unavailable configurations never launch.
    reserve:({policy:p,requests})=>requests.map(ref=>{
      const ordinal=++data.reserved
      return {...ref,ordinal,id:'ticket-'+ordinal,runId:p.runId,model:p.model,reasoning:p.reasoning,
        noFallback:true,tokensPerCall:p.tokensPerCall,costMicrosPerCall:p.costMicrosPerCall}
    }),
    run:(task,actor,ticket)=>{data.calls++; data.tickets.push(ticket);return 'arbitrary output'},
    receipt:ticket=>({...ticket,status:'completed',tokens:78,costMicros:0})
  }
  const host={actor:t=>'actor:'+t.id,run:()=>{data.legacy++;return 'worker says example-A'},modelGate:gate,
    verify:t=>{data.verified++; return {status:'pass',evidence:t.acceptance.map((a,i)=>a+' observed '+i)}},
    checkpoint:s=>{data.journal.push(s);return true}}
  return {data,gate,host}
}

test('exact config and total caps survive compile, correction, and both pipeline stages',async()=>{
  const input=route(), {host,data}=fixture()
  assert.deepEqual(input.scope.modelPolicy,policy)
  assert.deepEqual(replan(input,{families:[],jobs},[],[],'fixture-pin').scope.modelPolicy,policy)
  const result=await dispatch(input,host)
  assert.equal(result.complete,true); assert.equal(data.calls,2); assert.equal(data.legacy,0)
  assert.deepEqual(result.records.map(r=>r.modelReceipt.model),['example-A','example-A'])
  assert.deepEqual(result.records.map(r=>r.modelReceipt.status),['completed','completed'])
  assert.equal(result.records.at(-1).modelReceipt.costMicros,0)
})

test('absent adapter, unavailable model, fallback selection, unbound reservation, skipped cap and unenforceable cost never call a worker',async()=>{
  for(const mutate of [
    h=>delete h.modelGate,h=>{h.modelGate.reserve=()=>{throw Error('provider unavailable')}},
    h=>change(h,'reserve',r=>({...r,model:'default'})),h=>change(h,'reserve',r=>({...r,noFallback:false})),
    h=>change(h,'reserve',r=>({...r,binding:'someone-else'})),h=>change(h,'reserve',r=>({...r,ordinal:99})),
    h=>change(h,'reserve',r=>({...r,costMicrosPerCall:undefined})), h=>{delete h.modelGate.receipt}
  ]){
    const {host,data}=fixture();mutate(host)
    const result=await dispatch(route(),host)
    assert.equal(result.complete,false);assert.equal(data.calls,0);assert.equal(data.legacy,0)
  }
})
function change(host,key,alter) {
  const fn=host.modelGate[key]
  host.modelGate[key]=(...args)=>{const value=fn(...args);return Array.isArray(value)?value.map(alter):alter(value)}
}
test('host receipt must confirm completion, exact setting, matching ticket and caps; no downstream or automatic retry',async()=>{
  for(const changeReceipt of [ r=>({...r,status:'accepted'}), r=>({...r,reasoning:'low'}),r=>({...r,id:'old'}),
    r=>({...r,tokens:101}),r=>({...r,costMicros:1}),r=>({...r,binding:'other'}),
    ()=>null,r=>({...r,model:undefined}),r=>({...r,tokens:'78'})
  ]){
    const {host,data}=fixture();change(host,'receipt',changeReceipt)
    const result=await dispatch(route(),host)
    assert.equal(result.complete,false);assert.equal(data.calls,1);assert.equal(data.legacy,0);assert.equal(data.verified,0)
    assert.match(result.blocker,/reconcile/i)
    const replay=await dispatch({...route(),records:result.records},host);assert.equal(replay.complete,false);assert.equal(data.calls,1)
  }
})
test('one allowance covers retries, parallel waves, integration and the same run after a restart',async()=>{
  for(const limits of [{maxCalls:1},{maxTokens:199},{maxCostMicros:1,costMicrosPerCall:1}]){
    const {data,host}=fixture(),input=route({...policy,...limits})
    const first=await dispatch(input,host)
    assert.equal(first.complete,false);assert.equal(data.calls,1)
    const restarted=await dispatch(resumeFromCheckpoint(input,data.journal.at(-1)),host)
    assert.equal(restarted.complete,false);assert.equal(data.calls,1)
  }
  const {host,data}=fixture()
  host.verify=()=>({status:'fail',evidence:['wrong output']})
  assert.equal((await dispatch(route({...policy,maxCalls:1}),host)).complete,false)
  assert.equal(data.calls,1)
  const parallel=compile('Prepare samples',{families:[],revision:'pin',jobs:[...jobs,{id:'also',assignment:'prepare another'}]},
    {agents:2,modelPolicy:{...policy,maxCalls:1}})
  const fresh=fixture();assert.equal((await dispatch(parallel,fresh.host)).complete,false);assert.equal(fresh.data.calls,0)
})
test('zero budget, malformed policy, unknown restriction and policy changes are never silently ignored',async()=>{
  for(const p of [{...policy,maxCalls:0}, {...policy,maxTokens:0}]){
    const {host,data}=fixture();assert.equal((await dispatch(route(p),host)).complete,false);assert.equal(data.calls,0)
  }
  for(const p of [null,{}, {...policy, maxCalls:2.5},{...policy,unexpected:true},{...policy,reasoning:''},
    {...policy,maxCostMicros:undefined},{...policy,tokensPerCall:-2}])assert.throws(()=>route(p))
  const {host,data}=fixture(),v=route(),done=await dispatch(v,host)
  assert.throws(()=>resumeFromCheckpoint(route({...policy,model:'different'}),data.journal.at(-1)))
  await assert.rejects(()=>dispatch({...route({...policy,model:'different'}),records:done.records},host))
  assert.throws(()=>replan(v,{families:[],jobs,modelPolicy:{...policy,maxCalls:99}},[],[],'fixture-pin'))
})
test('a restricted brief with no normalized policy, or no delegation authority, cannot use the legacy provider',async()=>{
  for(const [objective,env] of [
    ['Use only GPT-6.2 Astra Ultra for this job',{agents:1}],
    ['Review the UI without using a paid model',{agents:1}],
    ['Check the site. Do not use higher intelligence.',{agents:1}],
    ['Review the two outputs',{agents:1,requireModelPolicy:true}],
    ['Fix the report but do not delegate',{agents:1,modelPolicy:policy}],
    ['Check the report',{agents:0,modelPolicy:policy}]
  ]){
    const input=compile(objective,{families:[],revision:'pin',jobs},env),{data,host}=fixture()
    assert.equal((await dispatch(input,host)).complete,false);assert.equal(data.legacy+data.calls,0)
  }
})
test('provider timeout retains the reservation and unresolved checkpoint, even for a read-only worker',async()=>{
  const {host,data}=fixture()
  host.modelGate.run=()=>{data.calls++;throw Error('outcome unknown')}
  const result=await dispatch(route(),host)
  assert.equal(data.calls,1);assert.equal(result.complete,false);assert.equal(result.records[0].modelReservation.id,'ticket-1')
  assert.deepEqual(data.journal.at(-1).pending,['build'])
  assert.throws(()=>resumeFromCheckpoint(route(),data.journal.at(-1)),/reconcile/)
})
