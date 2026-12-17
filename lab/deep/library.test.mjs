import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,readFileSync,appendFileSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {compose,openPack,index,freshness} from '../../master-craft/core/library.mjs'
import {methods,expand} from '../../master-craft/core/methods.mjs'
const run=(...args)=>execFileSync(process.execPath,args,{encoding:'utf8',stdio:'pipe'})
const dir=mkdtempSync(join(tmpdir(),'craft-pack-'))
const root=join(dir,'master-craft')
const receipt=JSON.parse(run('lab/install.mjs',dir))
const pack=openPack(root,receipt.fingerprint)
test.after(()=>rmSync(dir,{recursive:true,force:true}))
test('all specialist files verified offline, no stale manifest accepted',()=>{
  assert.equal(freshness(pack).verifiedFiles,receipt.files)
  assert.equal(receipt.specialists,31)
  assert.ok(pack.read('library/gemini-frontend-design/LICENSE').toString().includes('Apache License'))
  assert.throws(()=>openPack(root,'stale'))
  for(const m of Object.values(methods))for(const file of m.files)pack.read('library/'+m.slug+'/'+file)
  for(const entry of pack.manifest.entries.filter(e=>e.path.startsWith('library/')&&e.path.endsWith('.md'))){
    for(const [,link] of pack.read(entry.path).toString().matchAll(/\]\(([^)#]+)/g))
      if(!link.includes(':'))assert.ok(existsSync(join(root,entry.path,'..',link)),entry.path+' '+link)
  }
})
test('subskill retrieval and unseen reference indexing',()=>{
  const find=index(pack.manifest.entries)
  assert.match(find('differential render audit')[0].path,/render_audit.py/)
  assert.ok(find('UX').length && find('UI').length)
  assert.equal(index([{path:'demo.md',family:'visual',sections:[[17,'Gouache granulation']]}])('granulation')[0].line,17)
  assert.throws(()=>expand(['a'],[],{a:{needs:['a']}}))
})
test('goal graph, negative cases, staged reading and independent review',()=>{
  const route=(text,opt)=>compose(text,pack,opt)
  const brand=route('Complete brand identity from scratch')
  assert.ok(brand.workflow.jobs.find(j=>j.id==='directions').needs.includes('name'))
  assert.ok(brand.resources.some(p=>p.endsWith('audit_svg.py')))
  const frontier=route('Improve search engine relevance')
  assert.ok(frontier.workflow.jobs.some(j=>j.id==='challenge'))
  assert.ok(!route('Rewrite "improve research" in my voice').goals.includes('investigation'))
  assert.equal(route('What is Vercel?').depth,'orientation')
  assert.ok(route('Write a research report PDF').goals.includes('report'))
  assert.ok(route('Audit this website').goals.includes('ux-audit'))
  assert.ok(!route('Audit this website').goals.includes('frontend-direction'))
  const visual=route('Redesign a website using Gemini Frontend Design')
  assert.ok(visual.goals.includes('frontend-direction'))
  assert.ok(visual.workflow.jobs.find(j=>j.id==='frontend-direction').needs.includes('experience'))
  assert.ok(visual.resources.includes('library/gemini-frontend-design/SKILL.md'))
  const stageMap='library/product-design-os/references/comprehensive-interface-review.md'
  for(const task of [visual,route('Create a dashboard')]){
    assert.ok(task.resources.includes(stageMap),'routed Product Design OS must include its review map')
    assert.equal(task.workflow.jobs.filter(j=>j.context?.inputs?.owner==='product-design-os').length,1)
  }
  assert.ok(route('Redesign a website').goals.includes('frontend-direction'))
  assert.ok(!route('Security review and fix bugs').workflow)
  assert.ok(route('Independent review of my code').workflow.jobs.some(j=>j.reviewOf))
  assert.throws(()=>route('create',{families:['writing'],goals:['proof']}))
  assert.throws(()=>route('Improve search performance',{supplied:{investigation:'ref'}}))
  const pro=route('Rewrite an essay in my voice')
  assert.ok(pro.resources.includes('modules/writing/authorship.md'))
  const scoped=route('Improve search engine',{supplied:{sources:'log@1'}})
  assert.ok(!scoped.workflow.jobs.some(j=>j.id==='sources'))
  assert.ok(scoped.workflow.jobs.find(j=>j.id==='investigation').context.inputs.priorEvidence.includes('log@1'))
})
test('installed Kiln calls installed Identity Studio and emits verified prototype files',()=>{
  const out=join(dir,'result')
  const response=JSON.parse(run(join(root,'library/creative-studio/scripts/studio.mjs'),'build','creative-studio/examples/relay.json',out))
  assert.equal(response.status,'prototype-built')
  const manifest=JSON.parse(readFileSync(join(out,'build-manifest.json')))
  for(const name of ['board.svg','mark.svg','brand-book.html','lab/audit.json']){
    assert.equal(createHash('sha256').update(readFileSync(join(out,name))).digest('hex'),manifest.files[name])
  }
})
test('lite and tampered installations cannot silently provide deep results',()=>{
  const dest=join(dir,'mini')
  run('lab/install.mjs',dest,'--lite')
  const mini=openPack(join(dest,'master-craft'))
  assert.ok(compose('Create a logo',mini).missing.length)
  assert.throws(()=>pack.read('../secrets'))
  const altered=openPack(root)
  const path='library/deep-intelligence/SKILL.md'
  const bytes=readFileSync(join(root,path))
  try{
    appendFileSync(join(root,path),'changed')
    assert.throws(()=>compose('Improve search engine',altered),/Changed/)
  }finally{writeFileSync(join(root,path),bytes)}
})

import {changes} from './discover.mjs'
test('propose unknown material without installing and order interdisciplinary outputs',()=>{
  const pending=changes(new Map([['new-method/SKILL.md','one'],['new-method/scripts/app.py','two']]),{}, {})
  assert.equal(pending.length,2)
  assert.throws(()=>pack.read(pending[0].path))
  const decision=compose('Compare two leases and report',{...pack},{families:['reasoning','quantitative','reports']})
  assert.ok(decision.workflow.jobs.find(j=>j.id==='compare').needs.includes('apply-quantitative'))
  assert.ok(decision.workflow.jobs.find(j=>j.id==='apply-reports').needs.includes('apply-quantitative'))
  const app=compose('Research a scholarship and draft my application',pack)
  assert.ok(app.workflow.jobs.find(j=>j.id==='apply-writing').needs.includes('apply-research'))
  assert.ok(compose('Concevoir une identité visuelle',pack).goals.includes('proof'))
})
