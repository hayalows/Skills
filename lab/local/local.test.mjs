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
  assert.throws(()=>run('!'))
  assert.throws(()=>call('lab/local/run.mjs',dir,'0'.repeat(64),q))
  writeFileSync(join(dir,'master-craft','SKILL.md'),'changed')
  assert.throws(()=>run(q))
})
