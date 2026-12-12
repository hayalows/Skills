import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,appendFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

for(const lite of [false,true])test('Installed consultation '+(lite?'lite':'professional'),t=>{
  const dest=mkdtempSync(join(tmpdir(),'consult-'))
  t.after(()=>rmSync(dest,{recursive:true,force:true}))
  const run=(...args)=>execFileSync(process.execPath,args,{encoding:'utf8',stdio:'pipe'})
  run('lab/install.mjs',dest,...lite?['--lite']:[])
  const root=join(dest,'master-craft')
  const cli=(...args)=>run(join(root,'core/cli.mjs'),...args)
  const query='Check font glyph coverage for a multilingual identity'
  if(lite)return assert.throws(()=>cli('--consult',query),/professional/i)
  const hits=JSON.parse(cli('--consult',query))
  const item=hits.find(r=>r.path.endsWith('glyph_check.py'))
  assert.ok(item)
  assert.match(cli('--read',item.path),/def /)
  const route=JSON.parse(cli(query,'--focus',item.path))
  assert.ok(route.workflow.jobs.some(j=>j.reads.includes(item.path)))
  assert.ok(route.resources.includes('library/goldweight/SKILL.md'))
  assert.throws(()=>cli(query,'--focus','../private'),/reviewed/)
  assert.throws(()=>cli(query,'--focus','library/website-ux-audit/SKILL.md'),/Inspection/)
  const focus=(task,path)=>JSON.parse(cli(task,'--focus',path)).workflow.jobs
  assert.ok(focus('Improve the search engine','library/engineering-workshop/references/field-notes.md').some(j=>j.id==='challenge'))
  const proof='library/creative-studio/scripts/pdf_proof.py'
  assert.ok(focus('Full brand identity with PDF proof',proof).find(j=>j.id==='identity').reads.includes(proof))
  const writing='modules/writing/authorship.md'
  assert.ok(focus('Check authorship',writing).some(j=>j.reads.includes(writing)))
  appendFileSync(join(root,item.path),'# change')
  assert.throws(()=>cli('--consult',query),/changed/i)
})
