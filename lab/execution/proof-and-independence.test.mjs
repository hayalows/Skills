import test from 'node:test'
import assert from 'node:assert/strict'
import {compile} from '../../master-craft/core/plan.mjs'
import {dispatch} from '../../master-craft/core/dispatch.mjs'
import {schedule} from '../../master-craft/core/scheduler.mjs'

const job=(id,opts={})=>({id,assignment:id,...opts})
const plan=jobs=>compile('Reconcile totals',{families:[],jobs,revision:'fixture-r1'},{agents:2})
const fixture={actor:t=>t.id,run:t=>t.id,verify:t=>({status:'pass',evidence:t.acceptance.map(x=>'checked: '+x)})}
const reviewJobs=[job('input',{contributors:['original-author']}),job('other'),job('sum',{needs:['input']}),job('review',{reviewOf:'sum'})]

for(const candidate of ['input','sum','original-author','other']){
  test('review provenance for '+candidate,async()=>{
    let ran=false
    const result=await dispatch(plan(reviewJobs),{...fixture,actor:t=>t.id==='review'?candidate:t.id,run:t=>{
      if(t.id==='review')ran=true
      return t.id
    }})
    const eligible=candidate==='other'
    assert.equal(ran,eligible)
    assert.equal(result.complete,eligible)
    if(!eligible)assert.match(result.blocker,/identity/)
  })
}
test('cannot review prior failed contribution after another author succeeds; cannot replay self-review',async()=>{
  const jobs=[job('a',{retry:'recompute'}),job('b',{needs:['a']}),job('r',{reviewOf:'b'})]
  const row=(id,actor,status='pass')=>({id,actor,status,evidence:['observed '+id]})
  const rows=[row('a','original','fail'),row('a','replacement'),row('b','integrator')]
  assert.throws(()=>schedule(jobs,{agents:1},[...rows,row('r','original')]),/distinct/)
  assert.deepEqual(new Set(schedule(jobs,{agents:1},rows).ready[0].excludeActors),new Set(['integrator','replacement','original']))
  assert.equal(schedule(jobs,{agents:1},[...rows,row('r','separate')]).complete,true)
  delete rows[0].actor
  assert.equal(schedule(jobs,{agents:1},rows).ready.length,0)
})
const criteria=['observed pass opening','observed retry']
const withProof=()=>plan([job('browser',{acceptance:criteria,proofRequirements:Object.fromEntries(criteria.map(c=>[c,'interaction']))})])
const observations=criteria.map(c=>({criterion:c,kind:'interaction',environment:'disposable browser fixture',evidence:'checked: '+c,limitation:'not production'}))
for(const [label,proof,passes] of [
  ['counts only',undefined,false],['fixture scope',observations.map(p=>({...p,kind:'fixture'})),false],
  ['missing criterion',[observations[0]],false],['duplicates',[observations[0],observations[0]],false],
  ['unbound reference',observations.map(p=>({...p,evidence:'not in report'})),false],
  ['blank limitation',observations.map(p=>({...p,limitation:''})),false],['bounded observations',observations,true]
])test('evidence for '+label,async()=>{
  const p=withProof(),result=await dispatch(p,{...fixture,verify:t=>({...fixture.verify(t),...(t.id==='browser'&&proof?{proof}:{})})})
  assert.equal(result.complete,passes)
  assert.equal(result.records[0].status,passes?'pass':'fail')
  if(passes) {
    assert.deepEqual(result.records[0].proof,observations)
    assert.deepEqual(result.outcomeEvidence,{status:'scoped-observations',jobs:['browser']})
    assert.equal((await dispatch({...p,records:result.records},fixture)).spent,0)
  } else assert.ok(!result.records.some(r=>r.id==='$integrate'))
})
test('proof specification cannot omit a criterion or invent an evidence type; ordinary completion is scoped',async()=>{
  for(const proofRequirements of [{[criteria[0]]:'interaction'},{[criteria[0]]:'fake',[criteria[1]]:'field'}])
    assert.throws(()=>plan([job('a',{acceptance:criteria,proofRequirements})]),/proof/)
  const res=await dispatch(plan([job('plain')]),fixture)
  assert.equal(res.complete,true)
  assert.equal(res.wave.completionScope,'workflow-only')
  assert.equal(res.completionScope,'workflow-only')
  assert.deepEqual(res.outcomeEvidence,{status:'not-assessed',jobs:[]})
})
