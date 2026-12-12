import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Worker} from 'node:worker_threads'
import {once} from 'node:events'
import {mkdtemp,rm,symlink,writeFile,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {compile,replan} from '../../master-craft/core/plan.mjs'
import {dispatch,artifactEvidence} from '../../master-craft/core/dispatch.mjs'

const job=(id,extra)=>({id,assignment:'Calculate '+id,...extra})
const intent={families:[],revision:'fixture-v1',jobs:[job('a'),job('b')]}
const pass=(...evidence)=>({status:'pass',evidence})
const host={actor:t=>'worker-'+t.id, run:t=>t.id, verify:(t,id)=>pass('checked '+id)}
async function sandbox(t) {
  const root=await mkdtemp(join(tmpdir(),'craft-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  return root
}

test('two live threads produce distinct artifacts, reviewed and joined after both pass',async t=>{
  const root=await sandbox(t)
  const barrier=new SharedArrayBuffer(4)
  const threads=new Set()
  const jobs=[job('a',{actions:['write:a'],context:[1,3]}),job('b',{actions:['write:b'],context:[2,5]}),
    job('review',{reviewOf:'a',needs:['b']})]
  const grants=['write:a','write:b']
  const p=compile('Calculate the total',{...intent,jobs,grants},{agents:2,permissions:grants,scheduler:'optimal'})
  const result=await dispatch(p,{...host,
    authorize:t=>t.actions.every(a=>['a','b'].includes(t.id)&&a==='write:'+t.id),
    async run(task){
    if (task.id==='review' || task.id==='$integrate') {
      const values=await Promise.all(['a','b'].map(name=>readFile(join(root,name),'utf8')))
      return values.reduce((sum,n)=>sum+Number(n),0)
    }
    const worker=new Worker(new URL('./worker.mjs',import.meta.url),{
      workerData:{barrier,values:task.context.inputs,file:join(root,task.id)}})
    const [id]=await once(worker,'message')
    threads.add(id)
    return task.id
  },async verify(task,result){
    if (task.id==='review'||task.id==='$integrate') {
      assert.equal(result,11)
      return pass('total recomputed as 11')
    }
    return pass(await artifactEvidence(root,task.id,bytes=>bytes.toString()===({a:'4',b:'7'})[task.id]))
  }})
  assert.equal(result.complete,true,JSON.stringify(result.records))
  assert.deepEqual(result.waves.map(w=>w.mode),['parallel','independent-review','serial'])
  assert.equal(threads.size,2)
  assert.match(JSON.parse(result.records[0].evidence[0]).sha256,/^[a-f0-9]{64}$/)
  const resumed=await dispatch({...p,records:result.records},host)
  assert.equal(resumed.spent,0)
  await assert.rejects(dispatch({...p,revision:'v2',records:result.records},host),/unbound/)
})

test('reject empty, escaping, symlinked outside and semantically wrong artifacts',async t=>{
  const root=await sandbox(t), outside=await sandbox(t)
  await writeFile(join(root,'empty'),'')
  await writeFile(join(root,'wrong'),'7')
  await writeFile(join(outside,'other'),'1')
  await symlink(join(outside,'other'),join(root,'outside'))
  await assert.rejects(artifactEvidence(root,'empty'),/empty/)
  await assert.rejects(artifactEvidence(root,'outside'),/outside/)
  await assert.rejects(artifactEvidence(root,'wrong',bytes=>String(bytes)==='9'),/check/)
  await assert.rejects(artifactEvidence(root,join(outside,'other')),/relative/)
})

test('explicit per-job consent, narrow scope and natural-language vetoes',()=>{
  const jobs=[job('a',{actions:['deploy']}),job('b',{actions:['deploy']})]
  const spec={...intent,jobs,grants:['deploy']}
  const env={permissions:['deploy'],jobPermissions:{a:['deploy']}}
  for (const phrase of ['Do NOT ever deploy','No deployment','Don’t\n deploy','Avoid deploying','Draft only',
    'Deployment is prohibited','Preview only','Without first checking with me, do not deploy']) {
    assert.deepEqual(compile(phrase,spec,env).scope.permissions,[],phrase)
  }
  assert.deepEqual(compile('Prepare release',{...spec,constraints:['Never deploy']},env).scope.permissions,[])
  const p=compile('Deploy a',spec,env)
  assert.deepEqual(p.wave.ready.map(t=>t.id),['a'])
  assert.deepEqual(p.wave.blocked.map(t=>t.id),['b'])
  assert.deepEqual(replan(p,{...spec,grants:[]},[],[],'fixture-v1').scope.permissions,[])
})

test('changed source invalidates its readers, review and join while retaining independent observations',async()=>{
  const spec={...intent,inputVersions:{source:'v1'},jobs:[job('a',{reads:['source']}),job('b'),job('review',{reviewOf:'a'})]}
  const first=compile('Compute',spec,{agents:2})
  const {records}=await dispatch(first,host)
  spec.inputVersions.source='v2'
  const next=replan(first,spec,records,[],spec.revision)
  assert.deepEqual(next.retained.map(r=>r.id),['b'])
  assert.deepEqual(new Set(next.invalidated),new Set(['a','review','$integrate']))
  await assert.rejects(dispatch({...next,records},host),/unbound/)
  assert.equal((await dispatch(next,host)).complete,true)
})

test('worker cannot grant credit, insufficient observations fail, sibling survives, total budget enforced',async()=>{
  const p=compile('Compute',{...intent,jobs:[job('a',{acceptance:['x','y']}),job('b')]},{agents:2})
  const result=await dispatch(p,{...host,run:()=>pass('x','y'),verify:t=>pass(t.id,t.id)})
  assert.equal(result.complete,false)
  assert.deepEqual(result.records.map(row=>row.status),['fail','pass'])
  const partial=await dispatch(compile('Compute',intent,{budget:2}),host)
  assert.equal(partial.spent,2)
  assert.equal(partial.complete,false)
  assert.deepEqual(partial.wave.blocked[0].reasons,['over budget'])
})

test('no duplicate side effects on worker failure or reviewer identity failure',async()=>{
  const p=compile('Save the file',{...intent,grants:['write:x'],jobs:[job('x',{actions:['write:x'],retry:'alternate'})]},
    {permissions:['write:x']})
  let count=0
  const failed=await dispatch(p,{...host,authorize:t=>t.id==='x'&&t.actions[0]==='write:x',run:()=>{count++;throw Error('sensitive details')}})
  assert.equal(count,1)
  assert.doesNotMatch(JSON.stringify(failed),/sensitive details/)
  assert.equal(failed.complete,false)
  const review=compile('Compute',{...intent,jobs:[job('x'),job('r',{reviewOf:'x'})]},{agents:1})
  const denied=await dispatch(review,{...host,actor:()=> 'same'})
  assert.match(denied.blocker,/identity/)
  assert.equal(denied.records.length,1)
})

test('an explicit solo constraint disables fan-out and flags host-local work',async()=>{
  const p=compile('Compute. Do not use sub-agents.',intent,{agents:3})
  const result=await dispatch(p,{...host,run:task=>{assert.equal(task.localOnly,true); return task.id}})
  assert.equal(result.complete,true)
  assert.ok(result.waves.every(w=>w.mode==='serial'))
})
