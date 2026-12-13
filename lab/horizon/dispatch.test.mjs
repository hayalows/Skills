import {test} from 'node:test'
import assert from 'node:assert/strict'
import { compile } from '../../master-craft/core/plan.mjs'
import { dispatch } from '../../master-craft/core/dispatch.mjs'

const intent={families:[],revision:'daily-v1',jobs:[
  {id:'left',assignment:'Sum morning payments',cost:3},
  {id:'right',assignment:'Sum afternoon payments',cost:4}
]}
const plan=(scheduler, budget, args={})=>compile('Reconcile daily receipts',intent,
  {agents:2,overhead:1,scheduler,budget,...args})

test('finish a reconciliation including integration under the full-run cap',async()=>{
  const run=async scheduler=>{
    const values=new Map()
    const receipts={left:[2,3,6],right:[3,7,9,10]}
    const result=await dispatch(plan(scheduler,8),{
      actor:job=>'local-'+job.id,
      run(job){
        const data=receipts[job.id]??job.inputs.map(input=>values.get(input.id))
        return data.reduce((a,b)=>a+b,0)
      },
      verify(job,value){
        assert.equal(value,({left:11,right:29,$integrate:40})[job.id])
        values.set(job.id,value)
        return {status:'pass',evidence:[job.id+' reconciled to '+value]}
      }
    })
    return {complete:result.complete,spent:result.spent,total:values.get('$integrate')}
  }
  assert.deepEqual(await run('greedy'),{complete:false,spent:8,total:undefined})
  assert.deepEqual(await run('horizon'),{complete:true,spent:8,total:40})
  assert.equal(plan('horizon',9).wave.ready.length,2)
  assert.equal(plan('horizon',8.5,{overhead:0.5}).wave.ready.length,2)
})

test('missing tools, actor checks, limits and action holds remain outside forecast',async()=>{
  const jobs=[{id:'source',assignment:'Collect observation',tools:['sensor']},
    {id:'effect',assignment:'Publish observation',actions:['send']},
    {id:'review',reviewOf:'source',assignment:'Challenge observation'}]
  const control=compile('Wait for permission before sending',{...intent,jobs,grants:['send']},
    {agents:2,permissions:['send'],scheduler:'horizon'})
  let calls=0
  const result=await dispatch(control,{actor:()=> 'local',run:()=>calls++,verify:()=>{}})
  assert.equal(calls,0)
  assert.equal(result.complete,false)
  assert.equal(control.wave.optimization.reason,'blocked jobs')
  assert.equal(plan('horizon',7).wave.optimization.reason,'insufficient total budget')
  assert.equal(plan('horizon',8,{overhead:0.1}).wave.optimization.reason,'unsupported precision')
})
