import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
test('local host, absent engine, offline lookup and invalid trust',t=>{
  const dir=mkdtempSync(join(tmpdir(),'craft-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const call=(...args)=>JSON.parse(execFileSync(process.execPath,args,{stdio:['ignore','pipe','pipe']}))
  const pin=call('lab/install.mjs',dir).fingerprint
  const run=(...args)=>call('lab/local/run.mjs',dir,pin,...args)
  const q=Buffer.from('Audit a dashboard without editing $(exit)').toString('base64')
  const r=run(q)
  assert.equal(r.mode,'lexical')
  assert.ok(r.suggestions.length && r.jobs.length)
  assert.ok(r.plan.readOnly)
  assert.equal(run(q,'0'.repeat(64)).degraded,true)
  const deep=run(Buffer.from('Improve our search engine').toString('base64'))
  assert.equal(deep.depth,'frontier')
  assert.ok(deep.jobs.some(j=>j.id==='challenge'))
  const pair=run(Buffer.from('Audit a dashboard without editing\nCheck font glyph coverage').toString('base64'))
  assert.equal(pair.goalCount,2)
  assert.ok(pair.plan.readOnly)
  assert.equal(pair.alternative,undefined)
  assert.equal(new Set(pair.suggestions).size,6)
  for(const goal of [1,2])assert.ok(pair.evidence.some(e=>e.goals.some(g=>g.goal===goal&&g.rank===1)))
  const ambiguous=run(Buffer.from('Baymard').toString('base64'))
  assert.ok(ambiguous.suggestions.length)
  assert.equal(ambiguous.alternative,undefined)
  const font=run(Buffer.from('Check if the font has all the glyphs for Ghanaian names without changing files').toString('base64'))
  assert.ok(font.alternative.requiresReview)
  assert.equal(font.jobs.length,0)
  assert.equal(font.alternative.path,font.suggestions[0])
  assert.throws(()=>run('!'))
  assert.throws(()=>call('lab/local/run.mjs',dir,'0'.repeat(64),q))
  writeFileSync(join(dir,'master-craft','SKILL.md'),'changed')
  assert.throws(()=>run(q))
})

import {advise} from './host.mjs'
test('only a matched device receives user data, GitHub receives static coordinates',async()=>{
  const revision='a'.repeat(40)
  const active={id:'one',online:true}
  let calls=0
  const options={revision,deviceId:'one',summary:'inspect only',devices:async()=>[active],
    local:async(id,rev,q)=>{
      calls++
      assert.equal(Buffer.from(q,'base64').toString(),'inspect only')
      return {mode:'lexical',version:'3.2.0',degraded:true,revision:rev,plan:{readOnly:true},jobs:[],suggestions:[]}
    },github:async(...args)=>{
      assert.deepEqual(args,['hayalows/Skills',revision,'master-craft/core/methods.mjs'])
      return {revision,text:'export const methods={}'}
    }}
  assert.equal((await advise(options)).source,'desktop')
  for(const list of [[],[active,active],[{...active,online:false}],[{...active,id:'two'}]]){
    assert.equal((await advise({...options,devices:async()=>list})).source,'github')
  }
  assert.equal(calls,1)
  assert.equal((await advise({...options,timeout:15,local:()=>new Promise(()=>{})})).source,'github')
  assert.equal((await advise({...options,local:async(...args)=>({...await options.local(...args),version:'3.1.0'})})).source,'github')
  assert.equal((await advise({...options,local:async()=>({revision:'old'})})).source,'github')
  assert.equal((await advise({...options,local:async()=>{throw Error()},github:async()=>null})).source,'host')
})

import {cover,facets} from './coverage.mjs'
test('shared evidence costs one slot, never overwrites a separate goal',()=>{
  assert.deepEqual(cover([['a','b'],['a','c'],['d','e']],4),['a','d','b','c'])
  assert.deepEqual(facets('abc\r\nabc\n\ndef'),['abc','def'])
  assert.equal(facets('1\n2\n3\n4\n5\n6\n7').length,1)
})
