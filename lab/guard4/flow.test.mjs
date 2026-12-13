import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync,appendFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {compile,replan} from '../../master-craft/core/plan.mjs'
import {dispatch,resumeFromCheckpoint} from '../../master-craft/core/dispatch.mjs'
import {compose,openPack} from '../../master-craft/core/library.mjs'

const job=(id,needs=[],write=false)=>({id,assignment:id,needs,actions:write?['write:'+id]:[]})
function scenario(t,jobs,options={}){
  const dir=mkdtempSync(join(tmpdir(),'flow-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=id=>join(dir,id)
  const grants=jobs.flatMap(j=>j.actions)
  const intent={families:[],jobs,revision:'v1',grants,...options}
  const plan=compile('Calculer les totaux',intent,{permissions:grants})
  const host={
    actor:job=>job.id,
    authorize:()=>true,
    checkpoint:s=>writeFileSync(path('journal'),JSON.stringify(s)),
    run(task){
      if(task.actions.length)writeFileSync(path(task.id),'done',{flag:'wx'})
      return task.id
    },
    verify:(task,value)=>({status:value===task.id?'pass':'fail',evidence:[task.id]})
  }
  return {path,host,plan,intent,journal:()=>JSON.parse(readFileSync(path('journal')))}
}
test('lost acknowledgement leaves a reservation and stops subsequent effects',async t=>{
  const {plan,host,path,journal}=scenario(t,[job('a',[],true),job('b',[],true)])
  const result=await dispatch(plan,{...host,run:j=>{
    const id=host.run(j)
    if(id==='a')throw Error('ack lost')
    return id
  }})
  assert.ok(existsSync(path('a')))
  assert.equal(existsSync(path('b')),false)
  assert.deepEqual(journal().pending,['a'])
  assert.throws(()=>resumeFromCheckpoint(plan,journal()),/reconcile/)
  assert.match(result.blocker,/reconcile/)
  const replay=await dispatch({...plan,records:result.records},host)
  assert.match(replay.blocker,/reconcile/)
  assert.equal(existsSync(path('b')),false)
})
for(const edge of ['ancestor','reservation','integration','completion'])test('stale observation at '+edge,async t=>{
  const effect=['ancestor','reservation'].includes(edge)
  const {plan,host,path,journal}=scenario(t,[job('read'),job('compute',['read']),...effect?[job('out',['compute'],true)]:[]])
  const source=path('source')
  writeFileSync(source,'21')
  const result=await dispatch(plan,{...host,
    checkpoint:s=>{
      host.checkpoint(s)
      if(edge==='reservation'&&s.pending.length || edge==='ancestor'&&s.records.length===2 ||
        edge==='integration'&&s.records.length===2 || edge==='completion'&&s.records.length===3)
        writeFileSync(source,'22')
    },
    revalidate:r=>r.id!=='read'||readFileSync(source,'utf8')==='21'
  })
  assert.equal(existsSync(path('out')),false)
  assert.equal(result.complete,false)
  assert.deepEqual(result.stale,['read'])
  assert.deepEqual(journal().pending,[])
  if(edge==='integration')assert.equal(result.records.length,2)
})
test('target-specific host hold narrows authority across replanning',async t=>{
  const {plan,host,path,intent}=scenario(t,[job('a',[],true),job('b',[],true)],{holds:['write:b']})
  const revised=replan(plan,{...intent,holds:[]},[],[],'v1')
  const result=await dispatch(revised,host)
  assert.ok(existsSync(path('a')))
  assert.equal(existsSync(path('b')),false)
  assert.equal(result.complete,false)
  assert.throws(()=>compile('Calculer',{...intent,holds:'write:b'}))
})
test('professional host requests an independent check without English triggers',async t=>{
  const {path,host}=scenario(t,[job('a')])
  const receipt=JSON.parse(execFileSync(process.execPath,['lab/install.mjs',path('install')]))
  const root=path('install/master-craft')
  const pack=openPack(root,receipt.fingerprint)
  const route=agents=>compose('Verificar el modelo',pack,{goals:['baseline'],independentReview:true},{agents}).workflow
  assert.equal((await dispatch(route(0),host)).complete,false)
  assert.equal((await dispatch(route(2),{...host,actor:()=> 'same'})).complete,false)
  const passed=await dispatch(route(2),{...host,verify:j=>({status:'pass',evidence:j.acceptance})})
  assert.equal(passed.complete,true)
  assert.ok(passed.records.some(r=>r.id==='review-baseline'))
})
test('open installation rejects manifest drift during an assignment',t=>{
  const {path}=scenario(t,[job('a')])
  const receipt=JSON.parse(execFileSync(process.execPath,['lab/install.mjs',path('install'),'--lite']))
  const pack=openPack(path('install/master-craft'),receipt.fingerprint)
  assert.ok(pack.read('SKILL.md').length)
  appendFileSync(path('install/master-craft/pack.json'),' ')
  assert.throws(()=>pack.read('SKILL.md'),/Changed manifest/)
})

test('external verifier resolves a pinned annotated release and reports missing tags offline',t=>{
  const {path}=scenario(t,[job('a')])
  const root=path('install/master-craft')
  const receipt=JSON.parse(execFileSync(process.execPath,['lab/install.mjs',path('install'),'--lite']))
  const git=(...args)=>execFileSync('git',args,{stdio:'pipe',encoding:'utf8'})
  git('init','--bare',path('remote'))
  git('-C',path('remote'),'fetch',process.cwd(),'HEAD')
  git('-C',path('remote'),'-c','user.name=fixture','-c','user.email=test@example.invalid','tag','-m','fixture','v3.1.2','FETCH_HEAD')
  const env={...process.env,GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'url.'+path('remote')+'.insteadOf',
    GIT_CONFIG_VALUE_0:'https://github.com/hayalows/Skills.git',GIT_ALLOW_PROTOCOL:'file'}
  const check=tag=>JSON.parse(execFileSync(process.execPath,['lab/deep/verify.mjs',root,receipt.fingerprint,tag],{env,stdio:'pipe'}))
  assert.equal(check('v3.1.2').tip,receipt.revision)
  assert.equal(check('v3.1.3').latest,'unverified')
  assert.throws(()=>check('v3.1.*'),/Untrusted/)
})

test('approval withdrawn while recording the reservation prevents the write',async t=>{
  const {plan,host,path,journal}=scenario(t,[job('a',[],true)])
  let permitted=true
  const result=await dispatch(plan,{...host,authorize:()=>permitted,
    checkpoint:s=>{host.checkpoint(s); if(s.pending.length)permitted=false}})
  assert.equal(existsSync(path('a')),false)
  assert.match(result.blocker,/authorization/)
  assert.deepEqual(journal().pending,[])
})

test('a detached withdrawal stops effects under a broad host callback',async t=>{
  const {plan,host,path}=scenario(t,[job('a',[],true)])
  for (const phrase of ['Store the file. Actually, cancel that.', 'Store it. I changed my mind, stop here.',
    'Write the file. Permission revoked.', 'Write to disk. Not yet.', 'Write the file. Please wait.']){
    const next=compile(phrase,{families:[],jobs:[job('a',[],true)],grants:['write:a'],revision:plan.revision},plan.scope)
    assert.equal((await dispatch(next,host)).complete,false,phrase)
    assert.equal(existsSync(path('a')),false)
  }
})

test('withdrawn delegation falls back to serial local computation',async t=>{
  const {intent,host}=scenario(t,[job('a'),job('b')])
  const flags=[]
  const plan=compile('Ask the agents. Cancel that.',intent,{agents:2})
  const result=await dispatch(plan,{...host,run:t=>{flags.push(t.localOnly);return host.run(t)}})
  assert.equal(result.complete,true)
  assert.deepEqual(flags,[true,true,true])
})

test('authority withdrawn while rechecking a source prevents dispatch',async t=>{
  const {plan,host,path,journal}=scenario(t,[job('read'),job('send',['read'],true)])
  let permitted=true
  const result=await dispatch(plan,{...host,authorize:()=>permitted,
    revalidate(){permitted=false;return true}})
  assert.equal(result.blocker,'host authorization required')
  assert.equal(existsSync(path('send')),false)
  assert.deepEqual(journal().pending,[])
})
