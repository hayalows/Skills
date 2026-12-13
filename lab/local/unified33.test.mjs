import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {advise} from './host.mjs'
test('fresh installed advisor: evidence, partial routes, policy and degraded recovery',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'craft33-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const call=(...args)=>JSON.parse(execFileSync(process.execPath,args,{stdio:['ignore','pipe','pipe']}))
  const receipt=call('lab/install.mjs',dir)
  const run=(q,...extra)=>call('lab/local/run.mjs',dir,receipt.fingerprint,Buffer.from(q).toString('base64'),...extra)
  const manifest=JSON.parse(readFileSync(join(dir,'master-craft','pack.json'),'utf8'))
  const hashes=new Map(manifest.entries.map(e=>[e.path,e.hash]))
  const a='Audit a dashboard without editing',b='Check font glyph coverage'
  const pair=run(a+'\n'+b+'\nDo not edit any files')
  assert.equal(pair.version,manifest.version)
  assert.equal(pair.goalCount,2)
  assert.ok(pair.plan.readOnly)
  assert.equal(new Set(pair.suggestions).size,pair.suggestions.length)
  assert.ok(pair.suggestions.length<=6)
  for(const goal of [1,2])assert.ok(pair.evidence.some(e=>e.goals.some(g=>g.goal===goal&&g.rank===1)))
  for(const e of pair.evidence)assert.equal(e.sha256,hashes.get(e.path))
  assert.ok(pair.alternatives.some(p=>p.requiresReview&&p.goals?.includes(2)))
  assert.equal(pair.alternative,undefined)
  assert.ok(pair.jobs.length)
  const summary='Check font glyph coverage for Ghanaian names'
  const single=run(summary)
  assert.ok(single.alternatives.length>=2,'Fixture must exercise competing owners')
  assert.ok(single.alternatives.every(a=>a.goals.includes(1)),'Every alternative retains its objective')
  const accepted=await advise({revision:single.revision,summary,deviceId:'fixture',
    allowedPaths:[...hashes.keys()],expectedHashes:Object.fromEntries(hashes),
    devices:async()=>[{id:'fixture',online:true}],local:async()=>single,
    github:async()=>assert.fail('Valid installed advice must not fall back')})
  assert.equal(accepted.source,'desktop')
  const q=run('What is a triangle?')
  assert.equal(q.abstained,true)
  assert.deepEqual(q.suggestions,[])
  assert.deepEqual(q.jobs,[])
  const degraded=run(a+'\n'+b,'0'.repeat(64))
  assert.equal(degraded.mode,'lexical')
  assert.equal(degraded.degraded,true)
  assert.equal(degraded.goalCount,2)
  assert.ok(degraded.plan.readOnly)
})
