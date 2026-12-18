// Public composition entrypoint, installed professional pack and actual dispatcher.
// No provider calls. The legacy host must never be used to bypass a policy.
import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openPack,compose} from '../../master-craft/core/library.mjs'
import {dispatch} from '../../master-craft/core/dispatch.mjs'
const dir=mkdtempSync(join(tmpdir(),'compose-limits-'))
after(()=>rmSync(dir,{recursive:true,force:true}))
const receipt=JSON.parse(execFileSync(process.execPath,['lab/install.mjs',dir]))
const pack=openPack(join(dir,'master-craft'),receipt.fingerprint)
const policy={runId:'limit',model:'example',reasoning:'high',maxCalls:1}

test('compose preserves exact settings and an explicit hold from either trusted host input',async()=>{
  for (const key of ['modelPolicy','requireModelPolicy']) for(const source of ['options','environment']){
    const config={[key]:key==='modelPolicy'?policy:true}
    const route=compose('Assess a baseline',pack,{goals:['baseline'],...(source==='options'?config:{})},
      {agents:1,...(source==='environment'?config:{})})
    assert.deepEqual(route.workflow.scope[key],config[key]);assert.deepEqual(route.plan[key],config[key])
    let calls=0
    const result=await dispatch(route.workflow,{actor:()=> 'local-fixture',run:()=>{calls++},verify:()=>({status:'fail',evidence:['incomplete']})})
    assert.equal(calls,0);assert.equal(result.complete,false)
  }
})
test('orientation and missing pack validate and retain restrictions without a launch or an executable workflow',()=>{
  for(const opts of [{depth:'orientation'},{depth:'advanced'}]){
    const route=compose('Review',null,{...opts,modelPolicy:policy,requireModelPolicy:true})
    assert.equal(route.workflow,undefined);assert.match(route.plan.authority,/advisory only/i)
    assert.deepEqual(route.plan.modelPolicy,policy);assert.equal(route.plan.requireModelPolicy,true)
    assert.throws(()=>compose('Review',null,{...opts,requireModelPolicy:'yes'}),/requireModelPolicy/)
    assert.throws(()=>compose('Review',null,{...opts,modelPolicy:policy},{modelPolicy:{...policy,maxCalls:15}}),/conflict/)
  }
  assert.throws(()=>compose('Review',pack,{goals:['baseline'],modelPolicy:policy},{modelPolicy:{...policy,model:'other'}}),/conflict/)
})
