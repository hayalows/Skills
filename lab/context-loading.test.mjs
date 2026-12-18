import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const run=(...a)=>execFileSync(process.execPath,a,{encoding:'utf8',stdio:'pipe',maxBuffer:8*1024*1024})
function restoreMap(rawMap){
    const {format,shared,route:restored}=JSON.parse(rawMap)
    assert.equal(format,'full-route-map-v1')
    for(const key of shared.workflowFromPlan) restored.workflow[key]=restored.plan[key]
    for(const [id,keys] of Object.entries(shared.contextFromWorkflow)){
      const job=restored.workflow.jobs.find(j=>j.id===id)
      for(const key of keys)job.context[key]=restored.workflow[key]
    }
    for(const id of shared.filesFromReads){
      const job=restored.workflow.jobs.find(j=>j.id===id)
      job.context.inputs.files=job.reads
    }
    return restored
}

test('real installed CLI: one shared context keeps full sources and intent, without repeated text',t=>{
  const dest=mkdtempSync(join(tmpdir(),'craft-ctx-'))
  t.after(()=>rmSync(dest,{recursive:true,force:true}))
  const receipt=JSON.parse(run('lab/install.mjs',dest))
  const folder=join(dest,'master-craft'),cli=join(folder,'core/cli.mjs')
  const selected=[
    ['Inspect the brochure website and assess accessibility. Do not edit or publish.', 'experience,ux-audit'],
    ['Compare a prior engineering fix with the frozen baseline, consider rival explanations, and preserve every source.', 'trace,baseline,investigation'],
    ['Plan a brand identity system. Keep the current brand name. Do not publish.', 'directions,identity,proof']
  ]
  for(const [task,goals] of selected){
    const route=JSON.parse(run(cli,task,'--goals',goals,'--deep'))
    const rawMap=run(cli,task,'--goals',goals,'--deep-map')
    assert.deepEqual(restoreMap(rawMap),route)
    const priorRouteBytes=Buffer.byteLength(JSON.stringify(route))
    assert(Buffer.byteLength(rawMap)<priorRouteBytes)
    const jobs=route.workflow.jobs.filter(j=>j.context?.inputs?.owner)
    const ids=jobs.map(j=>j.id)
    const result=run(cli,task,'--goals',goals,'--stage-context',ids.join(','))
    const nl=result.indexOf('\n'),header=JSON.parse(result.slice(0,nl)),body=Buffer.from(result.slice(nl+1))
    assert.equal(header.revision,receipt.revision)
    assert.equal(header.fingerprint,receipt.fingerprint)
    assert.equal(header.objective,task)
    assert.deepEqual(header.constraints,route.workflow.constraints)
    assert.deepEqual(header.scope,route.workflow.scope)
    assert.deepEqual(header.stages.map(j=>j.id),ids)
    const list=js=>js.flatMap(j=>['SKILL.md','modules/'+j.specialist+'/guide.md','library/'+j.context.inputs.owner+'/SKILL.md',...j.reads].filter((p,i,a)=>a.indexOf(p)===i))
    const before=list(jobs),after=[...new Set(before)]
    assert.deepEqual(header.files.map(f=>f.path),after)
    let offset=0,uniqueFullBytes=0
    for(const f of header.files){
      const label=Buffer.from('\n--- FULL FILE: '+f.path+' ---\n')
      assert.deepEqual(body.subarray(offset,offset+label.length),label)
      offset+=label.length
      const actual=readFileSync(join(folder,f.path))
      uniqueFullBytes+=actual.length
      assert.equal(f.bytes,actual.length)
      assert.deepEqual(body.subarray(offset,offset+f.bytes),actual)
      offset+=f.bytes
    }
    assert.equal(offset,body.length)
    const repeatedFullBytes=before.reduce((n,p)=>n+readFileSync(join(folder,p)).length,0)
    assert(body.length<repeatedFullBytes)
    t.diagnostic(JSON.stringify({goals,stages:jobs.length,priorRouteBytes,routeMapBytes:Buffer.byteLength(rawMap),repeatedFullBytes,uniqueFullBytes,packetBytes:Buffer.byteLength(result)}))
  }
  // No explicit goal override: includes ranked suggestions and independent review stages.
  // Round-trip the complete CLI response: any lost constraint, helper or evidence field fails.
  const reviewArgs=['Audit this checkout interface and independently review the report. Do not edit.','--review']
  assert.deepEqual(restoreMap(run(cli,...reviewArgs,'--deep-map')),JSON.parse(run(cli,...reviewArgs,'--deep')))
  const unknown=spawnSync(process.execPath,[cli,selected[0][0],'--goals','experience','--stage-context','invented'],{encoding:'utf8'})
  assert.notEqual(unknown.status,0)
  assert.equal(unknown.stdout,'')
  const path=join(folder,'library/product-design-os/SKILL.md')
  writeFileSync(path,Buffer.concat([readFileSync(path),Buffer.from('drift')]))
  const bad=spawnSync(process.execPath,[cli,selected[0][0],'--goals','experience','--stage-context','experience'],{encoding:'utf8'})
  assert.notEqual(bad.status,0)
  assert.equal(bad.stdout,'')
  assert.match(bad.stderr,/Changed resource/)
})
