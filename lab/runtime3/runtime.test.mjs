import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,readFile,rm,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {compile,replan} from '../../master-craft/core/plan.mjs'
import * as runtime from '../../master-craft/core/dispatch.mjs'

const job=(id,extra)=>({id,assignment:'Compute '+id,...extra})
const effect=job('store',{actions:['write:output'],needs:['prepare']})
function plan(text='Store the output',jobs=[job('prepare'),effect],options={}){
  const grants=['write:output']
  return compile(text,{revision:'fixture',families:[],grants,jobs},{permissions:grants,...options})
}
const host={
  actor:t=>'local-'+t.id,
  authorize:t=>t.actions.every(a=>t.id==='store'&&a==='write:output'),
  run:t=>t.id,
  verify:(t,result)=>({status:t.id===result?'pass':'fail',evidence:['observed '+result]})
}
async function fixture(t){
  const root=await mkdtemp(join(tmpdir(),'dispatch-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const local={...host,
    async run(task){
      if(task.id==='store')await writeFile(join(root,'output'),'verified',{flag:'wx'})
      return task.id
    },
    async verify(task,result){
      if(task.id==='store')return {status:'pass',evidence:[await runtime.artifactEvidence(root,'output',b=>String(b)==='verified')]}
      return host.verify(task,result)
    }
  }
  return {root,local}
}
test('approval delays and prohibitions defeat stale grants before execution',async t=>{
  const {root,local}=await fixture(t)
  for(const text of [
    'Keep the site offline until I approve','Wait for approval before sending',
    'Make no updates to the database','Prepare everything but leave production unchanged',
    'Investigate without taking corrective action','Hold off on sending the email',
    'Store only if the owner approves','Publish once tests pass','Ask me first',
    'Leave the database alone','Only after a second review, store output',
    'Do not make any changes','Do not proceed','Hold off for now'
  ]){
    const result=await runtime.dispatch(plan(text),local)
    assert.deepEqual(await readdir(root),[],text)
    assert.equal(result.complete,false,text)
  }
})
test('authorization revoked between waves and malformed decisions stop the batch',async t=>{
  const {root,local}=await fixture(t)
  for(const authorize of [()=>false,()=>({allow:true}),()=>{throw Error('private')}]) {
    const result=await runtime.dispatch(plan(),{...local,authorize:(task)=>task.id==='prepare'||authorize()})
    assert.deepEqual(await readdir(root),[])
    assert.equal(result.complete,false)
    assert.deepEqual(result.records.map(r=>r.id),['prepare'])
    assert.doesNotMatch(JSON.stringify(result),/private/)
  }
})
test('observations bind each downstream result and retry across JSON round trips',async()=>{
  const p=plan('Compute',[job('prepare',{retry:'Recompute'}),job('check',{needs:['prepare']})])
  const calc=async tag=>JSON.parse(JSON.stringify((await runtime.dispatch(p,{...host,
    run:task=>task.id==='prepare'&&task.attempt===1?'wrong':task.id,
    verify:(task,result)=>({...host.verify(task,result),evidence:[task.id==='prepare'?tag:'checked']})
  })).records))
  const a=await calc('source A'), b=await calc('source B')
  assert.equal(a.length,4)
  assert.equal((await runtime.dispatch({...p,records:a},host)).complete,true)
  for(const records of [a.slice(1),[...b.slice(0,2),...a.slice(2)],a.map(r=>({...r,evidence:['changed']}))])
    await assert.rejects(runtime.dispatch({...p,records},host),/unbound/)
})
test('stale artifact blocks reuse across resume even if its receipt is intact',async t=>{
  const {root,local}=await fixture(t)
  const p=plan()
  const {records}=await runtime.dispatch(p,local)
  await writeFile(join(root,'output'),'changed')
  const result=await runtime.dispatch({...p,records},{...local,
    revalidate:async r=>r.id!=='store'||r.evidence[0]===await runtime.artifactEvidence(root,'output')})
  assert.equal(result.complete,false)
  assert.deepEqual(result.stale,['store'])
  assert.equal(result.spent,0)
})
test('persisted interruption blocks ambiguous effects and preserves remaining allowance',async t=>{
  const {root,local}=await fixture(t)
  const p=plan('Store the output',undefined,{budget:2})
  const save=join(root,'journal.json')
  const result=await runtime.dispatch(p,{...local,checkpoint:async snapshot=>{
    if(snapshot.records.length===2)throw Error('disk full')
    await writeFile(save,JSON.stringify(snapshot))
  }})
  assert.equal(result.complete,false)
  assert.match(result.blocker,/checkpoint/)
  const saved=JSON.parse(await readFile(save))
  assert.throws(()=>runtime.resumeFromCheckpoint(p,saved),/reconcile/)
  assert.equal(await readFile(join(root,'output'),'utf8'),'verified')
  const clean=plan('Compute',[job('a'),job('b')],{budget:2})
  await runtime.dispatch(clean,{...host,checkpoint:s=>writeFile(save,JSON.stringify(s))})
  const resumed=runtime.resumeFromCheckpoint(clean,JSON.parse(await readFile(save)))
  const remaining=await runtime.dispatch(resumed,host)
  assert.equal(remaining.spent,0)
  assert.equal(remaining.complete,false)
})
test('lossy contract data fails before a worker can start',async()=>{
  for(const input of [NaN,new Map(),new Set(),[undefined],new Date()]){
    await assert.rejects(runtime.dispatch(plan('Compute',[job('a',{context:input})]),host),/JSON/)
  }
})
test('multiple required evidence items cannot be satisfied by a single observation',async()=>{
  const p=plan('Compute',[job('a',{evidence:['Output observed','Independent calculation']})])
  assert.equal((await runtime.dispatch(p,host)).complete,false)
})
test('replanning cannot silently repurpose a grant through the same ID or changed approved inputs',async t=>{
  const {root,local}=await fixture(t)
  for (const jobs of [
    [job('prepare'),{...effect,assignment:'Write to another target'}],
    [job('prepare',{context:'different source'}),effect],
    [job('prepare'),effect]
  ]){
    const corrected=replan(plan(),{families:[],jobs,grants:['write:output']},[],['prepare'],'fixture')
    const result=await runtime.dispatch(corrected,local)
    assert.deepEqual(await readdir(root),[])
    assert.equal(result.complete,false)
  }
})
test('blocked waves expose no ready actions and no completion, even with a full prior ledger',async()=>{
  const p=plan()
  const refused=await runtime.dispatch(p,{...host,authorize:()=>false})
  assert.deepEqual(refused.wave.ready,[])
  const {records}=await runtime.dispatch(p,host)
  const stale=await runtime.dispatch({...p,records},{...host,revalidate:()=>false})
  assert.equal(stale.wave.complete,false)
})
test('sparse verifier evidence fails in the ledger and prevents downstream execution',async()=>{
  const evidence=new Array(2)
  evidence[1]='one observation'
  const p=plan('Compute',[job('a',{acceptance:['one','two']})])
  const r=await runtime.dispatch(p,{...host,verify:()=>({status:'pass',evidence})})
  assert.equal(r.records.length,1)
  assert.equal(r.records[0].status,'fail')
})
test('failed pre-action checkpoint leaves the output absent',async t=>{
  const {root,local}=await fixture(t)
  const r=await runtime.dispatch(plan(),{...local,checkpoint:s=>!s.pending.length})
  assert.match(r.blocker,/before execution/)
  assert.deepEqual(await readdir(root),[])
})

test('direct effects need live consent even for unfamiliar language or a bare imperative',async t=>{
  const {root,local}=await fixture(t)
  const {authorize,...inert}=local
  for (const text of ['Store the output','Enregistrer la sortie']){
    const result=await runtime.dispatch(plan(text),inert)
    assert.deepEqual(await readdir(root),[])
    assert.match(result.blocker,/authorization/)
    assert.equal(result.complete,false)
  }
})

test('conditional wording and detached refusal defeat an overly broad approving callback',async()=>{
  for (const text of ['Send only with my approval','Send when I sign off','Send is not approved','Send? No.',
    'Send upon confirmation','Send subject to sign-off','Do it only on receipt of confirmation']){
    const calls=[]
    const p=compile(text,{families:[],revision:'trial',grants:['send'],jobs:[job('a',{actions:['send']})]},{permissions:['send']})
    const result=await runtime.dispatch(p,{...host,authorize:()=>true,run:t=>{calls.push(t.id);return t.id}})
    assert.deepEqual(calls,[],text)
    assert.equal(result.complete,false)
  }
})

test('preview, caller and worker mutations cannot edit the dispatched assignment or verifier inputs',async()=>{
  const context={target:'draft'}
  const p=plan('Compute',[job('a',{context})])
  context.target='caller'
  p.wave.ready[0].context.inputs.target='preview'
  const calls=[]
  const result=await runtime.dispatch(p,{...host,
    run:task=>{
      if(task.id==='a'){
        calls.push(task.context.inputs.target)
        task.context.inputs.target='worker'
      }
      return task.id
    },
    verify:(task,value)=>{
      if(task.id==='a')calls.push(task.context.inputs.target)
      return host.verify(task,value)
    }})
  assert.deepEqual(calls,['draft','draft'])
  assert.equal(result.complete,true)
})

test('host report data is captured once before validation',async()=>{
  const p=plan('Compute',[job('a')])
  let n=0
  const evidence=[]
  Object.defineProperty(evidence,0,{enumerable:true,get:()=>++n===1?'observed':'different'})
  const result=await runtime.dispatch(p,{...host,verify:task=>task.id==='a'?
    {status:'pass',evidence}:host.verify(task,task.id)})
  assert.deepEqual(result.records[0].evidence,['observed'])
  assert.equal(n,1)
})
test('ambiguous journal acknowledgement stops action',async t=>{
  const {root,local}=await fixture(t)
  for(const ack of [{ok:false},null,0,'failed']) {
    const result=await runtime.dispatch(plan(),{...local,checkpoint:s=>s.pending.length?ack:true})
    assert.deepEqual(await readdir(root),[])
    assert.match(result.blocker,/before execution/)
  }
})
