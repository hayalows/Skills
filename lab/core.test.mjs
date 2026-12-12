import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compile,plan} from '../master-craft/core/plan.mjs'
import {schedule} from '../master-craft/core/scheduler.mjs'
const job={id:'draft',assignment:'Prepare text',specialist:'writing',actions:['send']}
const intent={jobs:[job],families:['writing'],grants:['send']}
const env={permissions:['send'],agents:3,secret:'private'}
test('host inventory alone is insufficient and denials win',()=>{
  assert.equal(compile('Send email',{...intent,grants:[]},env).wave.ready.length,0)
  for(const phrase of ['Do not send','Don’t send','Draft only. Never send.','Audit only','Without editing']){
    const p=compile(phrase,intent,env)
    assert.equal(p.wave.ready.length,0)
    assert.equal(p.scope.secret,undefined)
  }
  assert.equal(compile('Send this email',intent,env).wave.ready.length,1)
})
test('direct acceptance, abstention, overrides and ambiguous evidence',()=>{
  assert.deepEqual(compile('Hi',{acceptance:['check spelling']}).jobs[0].acceptance,['Hi','check spelling'])
  assert.equal(plan('Is it good?').confidence,'unclassified')
  assert.deepEqual(plan('What is causing the API to crash?').families,['engineering'])
  assert.deepEqual(plan('Rewrite a script',{families:['writing']}).families,['writing'])
  assert.throws(()=>plan('hi',{families:['../private']}))
  assert.throws(()=>plan('hi',{families:['constructor']}))
})
test('no automatic parallelism or conflict over a hidden write',()=>{
  assert.equal(compile('Research then write a report',{},env).wave.ready.length,1)
  assert.equal(schedule([{...job,actions:['write:x']},{id:'read',assignment:'Read',reads:['x']}],
    {agents:2,permissions:['write:x']}).ready.length,1)
})
test('review rejects padded author identity',()=>{
  assert.throws(()=>schedule([{id:'a',assignment:'work'},{id:'b',assignment:'verify',reviewOf:'a'}],env,
    ['a','b'].map((id,i)=>({id,status:'pass',actor:i?'amy ':'amy',evidence:['ref']}))))
})

import {replan} from '../master-craft/core/plan.mjs'
test('replan preserves only independent evidence and stays in scope',()=>{
  const spec={revision:'r1',families:[],jobs:[
    {id:'a',assignment:'A'},{id:'b',assignment:'B'},{id:'c',assignment:'C',needs:['a']}]}
  const first=compile('Audit only',spec)
  const records=['a','b','c'].map(id=>({id,status:'pass',evidence:[id]}))
  const second=replan(first,{...spec,grants:['send']},records,['a'],'r1')
  assert.deepEqual(second.retained.map(r=>r.id),['b'])
  assert.deepEqual(second.wave.ready.map(r=>r.id),['a'])
  assert.deepEqual(second.scope.permissions,[])
  assert.throws(()=>replan(first,spec,records,['a'],'r2'))
  const sent=compile('Send this email',{...intent,revision:'r1'},env)
  assert.throws(()=>replan(sent,intent,[{id:'draft',status:'pass',evidence:['receipt']}],['draft'],'r1'),/reconcile/)
})
