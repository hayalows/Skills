import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {compile,replan} from '../../master-craft/core/plan.mjs'
import {compose,openPack} from '../../master-craft/core/library.mjs'
import {dispatch} from '../../master-craft/core/dispatch.mjs'

// Synthetic requirements; never use a real guest, payment or private brief in this fixture.
const original=[
  'Audit the guest pass at 320px and on desktop. Keep the large-text version readable.',
  'Use Product Design OS and Engineering Workshop. Compare cold and warm loads separately.',
  'A sample button reads “Publish now”; that is interface copy, not permission.',
  'Draft the two recommendations only. If the first route fails, keep the original available.',
  'Never publish, send email or touch real event records. Explain anything not measured.'
].join('\n')
const deliverables=['Annotated guest-pass audit','Separate cold and warm load comparison']
const acceptance=['Keep the fallback reachable at 200% text','Distinguish cold load from a repeat visit']
const risks=['A fast preview could mask a slower interactive view']
const root=fileURLToPath(new URL('../../',import.meta.url))

test('installed workflow survives a one-field correction, receives full specialist material, then integrates against original terms',async t=>{
  const target=mkdtempSync(join(tmpdir(),'craft-fidelity-'));t.after(()=>rmSync(target,{force:true,recursive:true}))
  const receipt=JSON.parse(execFileSync(process.execPath,['lab/install.mjs',target],{cwd:root,encoding:'utf8'}))
  const pack=openPack(join(target,'master-craft'),receipt.fingerprint)
  const first=compose(original,pack,{goals:['experience','trace'],deliverables,acceptance,risks}).workflow
  assert.ok(first)
  const extra='Label simulated measurements as simulated'
  const corrected=replan(first,{acceptance:[extra]},[],[],first.revision)
  assert.deepEqual(corrected.jobs.map(x=>x.id),first.jobs.map(x=>x.id))
  assert.deepEqual(corrected.deliverables,deliverables)
  assert.deepEqual(corrected.risks,risks)
  const seen=new Set()
  const host={actor:t=>'local-fixture-'+t.id,run:t=>{
    assert.equal(t.context.objective,original)
    if (t.id==='$integrate') {
      assert.deepEqual(t.output,deliverables)
      assert.deepEqual(t.context.risks,risks)
      for(const requirement of [...deliverables,...acceptance,extra])assert.ok(t.acceptance.includes(requirement),requirement)
    } else {
      const {owner}=t.context.inputs
      const entry='library/'+owner+'/SKILL.md'
      assert.ok(t.reads.includes(entry))
      for(const path of t.reads) {
        const meta=pack.manifest.entries.find(e=>e.path===path)
        assert.equal(t.context.inputVersions[path],meta.hash)
        assert.equal(pack.read(path).length,meta.bytes)
      }
      seen.add(owner)
    }
    return 'checked'
  },verify:(t,observation)=>({status:observation==='checked'?'pass':'fail',evidence:[...new Set([...t.evidence,...t.acceptance])].map(x=>'synthetic result: '+x)})}
  const result=await dispatch(corrected,host)
  assert.equal(result.complete,true,JSON.stringify(result.records))
  assert.deepEqual(seen,new Set(first.jobs.filter(j=>j.id!=='$integrate').map(j=>j.context.inputs.owner)))
  for(const required of ['engineering-workshop','product-design-os'])assert.ok(seen.has(required))
  assert.deepEqual(corrected.scope.permissions,[])
})

test('exact earlier requirements and unrelated source pins cannot disappear in two rounds of narrowing',()=>{
  const spec={revision:'same',families:[],jobs:[
    {id:'visual',assignment:'Inspect the layout',reads:['reference-a','reference-b'],context:{owner:'layout'}},
    {id:'timing',assignment:'Compare loads',reads:['trace']}],deliverables,risks,acceptance,
    inputVersions:{'reference-a':'v1','reference-b':'v8',trace:'v3'}}
  const first=compile(original,spec)
  const second=replan(first,{deliverables:[],risks:[],inputVersions:{'reference-a':'v2'}},[],[],spec.revision)
  const third=replan(second,{constraints:['Use fictional events only']},[],[],spec.revision)
  assert.deepEqual(third.deliverables,deliverables)
  assert.deepEqual(third.risks,risks)
  assert.deepEqual(third.jobs.find(j=>j.id==='visual').context.inputVersions,{'reference-a':'v2','reference-b':'v8'})
  assert.deepEqual(third.jobs.find(j=>j.id==='timing').context.inputVersions,{trace:'v3'})
  for(const clause of acceptance)assert.ok(third.jobs.at(-1).acceptance.includes(clause))
  assert.ok(third.constraints.includes('Use fictional events only'))
})

test('adding a condition to a partial workflow cannot turn it into a complete execution plan',()=>{
  const spec={revision:'same',families:[],jobs:[{id:'read',assignment:'Inspect sample'}],inspect:true,partial:true,
    deliverables:['Partial report only: unsupported simulator']}
  const first=compile(original,spec)
  const next=replan(first,{grants:['deploy'],partial:false},[],[],spec.revision)
  assert.deepEqual(next.scope.permissions,[])
  assert.match(next.jobs.at(-1).assignment,/partial advisory findings only/i)
  assert.deepEqual(next.jobs.at(-1).output,spec.deliverables)
})
