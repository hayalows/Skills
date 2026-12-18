// Integrated public API: actual dispatch records, simulated provider and identities.
// No accounts, live models, billing or private inputs.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compile,replan} from '../../master-craft/core/plan.mjs'
import {dispatch} from '../../master-craft/core/dispatch.mjs'

const verify=t=>({status:'pass',evidence:t.acceptance.map(x=>'observed: '+x)})
const pinned={revision:'fixture',families:[]}
const job={id:'plan',assignment:'Write the sample plan'}
test('a model run with unknown completion still needs reconciliation after its read-only plan changes',async()=>{
  let calls=0
  const policy={runId:'same-allocation',model:'fixture-model',reasoning:'fixture-level',maxCalls:4}
  const old=compile('Write the sample plan',{...pinned,jobs:[job]},{agents:1,modelPolicy:policy})
  const host={actor:()=> 'editor',verify,modelGate:{
    reserve:({requests})=>requests.map((r,i)=>({...r,runId:policy.runId,model:policy.model,reasoning:policy.reasoning,noFallback:true,id:'t'+(calls+i+1),ordinal:calls+i+1})),
    run:()=>{calls++;return 'finished maybe'},receipt:()=>null}}
  const first=await dispatch(old,host)
  assert.equal(calls,1)
  assert.deepEqual(first.pending,['plan'])
  assert.throws(()=>replan(old,{acceptance:['Use revised source']},first.records,[],'fixture'),/reconcile.*(?:usage|reservation)/i)
})

test('prior author and imported coauthor cannot review the same revised draft, but a fresh person can',async()=>{
  const setup={...pinned,jobs:[{...job,contributors:['coauthor']},{id:'check',assignment:'Review sample',reviewOf:'plan'}]}
  const old=compile('Prepare the sample',setup,{agents:1})
  const host=(writer,reviewer)=>({actor:t=>t.id==='check'?reviewer:writer,run:()=> 'fixture',verify})
  const before=await dispatch(old,host('author-A','author-A'))
  assert.deepEqual(before.records.map(r=>r.actor),['author-A'])
  // The earlier coauthor is not repeated in the revised job spec.
  const revised=replan(old,{jobs:[{...job,assignment:'Revise the same sample'},setup.jobs[1]]},before.records,[],'fixture')
  const again=replan(revised,{acceptance:['Check final title']},[],[],'fixture')
  for(const worker of ['author-A','coauthor']){
    const attempt=await dispatch(again,host('author-B',worker))
    assert.equal(attempt.complete,false,worker)
    assert.match(attempt.blocker,/non-independent/)
    assert.deepEqual(attempt.records.map(r=>r.id),['plan'])
  }
  assert.equal((await dispatch(again,host('author-B','fresh-reviewer'))).complete,true)
})

test('an edit to a proof-bound job cannot silently replace its frozen outcome check with generic evidence',async()=>{
  const criterion='Drive from cockpit', extra='Keep wet-road controls readable'
  const drive={id:'drive',assignment:'Inspect the synthetic driving view',acceptance:[criterion],
    proofRequirements:{[criterion]:'interaction'}}
  const old=compile('Verify the driving view',{...pinned,jobs:[drive]})
  const labels={actor:t=>t.id,run:()=>true,verify}
  assert.equal((await dispatch(old,labels)).complete,false)
  const changed={id:'drive',assignment:'Inspect the same view after rain',acceptance:[criterion]}
  const next=jobs=>replan(old,{jobs},[],[],'fixture')
  assert.equal((await dispatch(next([changed]),labels)).complete,false)
  assert.throws(()=>next([{...changed,proofRequirements:{[criterion]:'fixture'}}]),/proof/)
  assert.throws(()=>next([{...changed,acceptance:[extra]}]),/proof/)
  const expanded=next([{...changed,acceptance:[extra],proofRequirements:{[extra]:'artifact'}}])
  assert.deepEqual(new Set(expanded.jobs[0].acceptance),new Set([criterion,extra]))
  assert.deepEqual(expanded.jobs[0].proofRequirements,{[criterion]:'interaction',[extra]:'artifact'})
  assert.equal((await dispatch(expanded,{...labels,verify:t=>{
    const report=verify(t)
    if(t.proofRequirements)report.proof=t.acceptance.map((c,i)=>({criterion:c,kind:t.proofRequirements[c],
      evidence:report.evidence[i],environment:'test browser',limitation:'synthetic receipt only'}))
    return report
  }})).complete,true)
})
