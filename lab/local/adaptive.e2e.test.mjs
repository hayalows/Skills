// Frozen before implementation: installed CLI and host acceptance scenarios.
// Failure risks: missing owners discard independent work; dependent jobs run
// without prerequisites; exclusion ignored by focus/retrieval; false positive
// direct replies; restrictions become goals; >6 objectives disappear; hashes
// lack a trusted origin; malformed goal status; partial output claims completion.
// Disposable professional pack, no external effects, mocked transport only.
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {advise} from './host.mjs'
const dir=mkdtempSync(join(tmpdir(),'craft-adaptive-'))
test.after(()=>rmSync(dir,{recursive:true,force:true}))
const call=(...args)=>JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}))
const receipt=call('lab/install.mjs',dir)
const manifest=JSON.parse(readFileSync(join(dir,'master-craft','pack.json'),'utf8'))
const hashes=Object.fromEntries(manifest.entries.map(e=>[e.path,e.hash]))
const run=q=>call('lab/local/run.mjs',dir,receipt.fingerprint,Buffer.from(q).toString('base64'))
const uses=(r,slug)=>r.jobs.some(j=>j.reads?.some(p=>p.startsWith('library/'+slug+'/')))
const q="Audit Master Craft's own retrieval and orchestration architecture, including multi-objective evidence selection and method dependencies.\nCompare independent verification, failure recovery, permission boundaries and learning from completed work.\nAssess current professional pack integrity and Gemini Frontend routing. Do not edit any files."
test('failed self-audit retains independent read-only stages and explicit gaps',()=>{
  const r=run(q)
  assert.ok(r.plan.readOnly)
  assert.ok(r.jobs.length>1)
  assert.ok(r.missing.some(x=>x.includes('assurance')))
  assert.equal(r.partial,true)
  assert.match(r.jobs.find(j=>j.id==='$integrate').assignment,/partial/i)
  const ids=new Set(r.jobs.map(j=>j.id))
  assert.ok(r.jobs.every(j=>j.needs.every(n=>ids.has(n))))
  assert.ok(r.jobs.every(j=>!j.actions&&!j.writes))
})
test('visual creation routes correctly and explicit exclusions survive the retrieval and proposal layers',()=>{
  for(const q of ['Create a beautiful landing page for a charity','Build a responsive frontend for a directory','Redesign a website']){
    const r=run(q);assert.ok(uses(r,'gemini-frontend-design'),q)
    assert.ok(r.jobs.find(j=>j.id==='frontend-direction').needs.includes('experience'))
  }
  for(const q of ['Do not use Gemini Frontend Design; audit a website','Redesign a website without Gemini Frontend Design','Redesign a website. No changes to any files.']){
    const r=run(q);assert.ok(!uses(r,'gemini-frontend-design'),q)
    assert.ok(!r.alternatives.some(a=>a.jobs.some(j=>j.reads?.some(p=>p.includes('/gemini-frontend-design/')))),q)
    if(/without Gemini|Do not use Gemini/.test(q))assert.ok(!r.suggestions.some(p=>p.includes('/gemini-frontend-design/')),q)
  }
})
test('an excluded prerequisite blocks its consumers but preserves independent work',()=>{
  const r=run('Audit a website and verify a financial forecast. Do not use Product Design OS.')
  assert.ok(r.plan.readOnly)
  assert.ok(uses(r,'model-assurance'))
  assert.ok(!uses(r,'product-design-os'))
  assert.ok(!r.jobs.some(j=>j.id==='ux-audit'))
  assert.ok(r.partial&&r.missing.length)
})
test('eight independent lines remain individually addressable; multilingual holds are not goals',()=>{
  const q=['Check font glyph coverage','Audit a website','Compare financial forecasts','Verify a release','Research primary sources','Review a logo','Write an essay','Trace failure recovery','Keep the original files unchanged','Ne modifiez aucun fichier'].join('\n')
  const r=run(q)
  assert.equal(r.goalCount,8)
  assert.ok(r.plan.readOnly)
  assert.ok(r.suggestions.length<=12)
  assert.ok(r.goalStatus.length===8)
  for(let n=1;n<=8;n++)assert.ok(r.evidence.some(e=>e.goals.some(g=>g.goal===n&&g.rank===1)),String(n))
})
test('no specialist bypass on live-date or medical questions',()=>{
  assert.equal(run('What is today?').abstained,undefined)
  assert.equal(run('What is diabetes?').abstained,undefined)
  assert.equal(run('What is a triangle?').abstained,true)
})
test('actual advisor receipts require trusted path hashes and valid goal states at the host boundary',async()=>{
  const summary='Audit a website without editing'
  const result=run(summary)
  const opts={revision:receipt.revision,summary,deviceId:'fixture',devices:async()=>[{id:'fixture',online:true}],local:async()=>result}
  const trusted=await advise({...opts,expectedHashes:hashes})
  assert.equal(trusted.source,'desktop')
  assert.equal(trusted.evidenceTrust,'verified-manifest')
  assert.notEqual((await advise(opts)).source,'desktop')
  assert.notEqual((await advise({...opts,expectedHashes:{}})).source,'desktop')
  assert.notEqual((await advise({...opts,expectedHashes:hashes,local:async()=>({...result,goalStatus:[{goal:99,state:'complete'}]})})).source,'desktop')
})

test('source-only expertise is offered for consultation, never silently installed or executed',async()=>{
  const summary='Audit Master Craft orchestration and permission boundaries without editing. Use Personal Craft.'
  const r=run(summary)
  assert.ok(r.consultations.some(c=>c.path==='security-audit/SKILL.md'&&c.requiresReview===true))
  assert.ok(r.consultations.some(c=>c.path==='personal-craft/SKILL.md'&&c.requiresReview===true))
  assert.ok(r.consultations.every(c=>c.revision===receipt.revision&&c.mode==='read-only-guidance'))
  assert.ok(!uses(r,'security-audit')&&!uses(r,'personal-craft'))
  const excluded=run(summary+' Do not use Security Audit. Do not use Personal Craft.')
  assert.ok(excluded.consultations.every(c=>!['security-audit/SKILL.md','personal-craft/SKILL.md'].includes(c.path)))
  const opts={revision:receipt.revision,summary,deviceId:'fixture',devices:async()=>[{id:'fixture',online:true}],expectedHashes:hashes}
  assert.equal((await advise({...opts,local:async()=>r})).source,'desktop')
  assert.notEqual((await advise({...opts,local:async()=>({...r,consultations:[{...r.consultations[0],path:'../../private'}]})})).source,'desktop')
})
test('explicit goals feed planning, not only retrieval',()=>{
  const r=run(['Research official sources','Verify a financial forecast','Prepare a presentation','Design a website','Check release rollback readiness','Review permission boundaries','Coordinate independent reviewers'].join('\n'))
  assert.ok(r.plan.families.includes('quantitative'))
  assert.ok(r.plan.families.includes('reports'))
  assert.ok(r.plan.families.includes('release'))
  assert.ok(r.plan.families.includes('assurance'))
  assert.ok(r.jobs.length>1&&r.partial)
  assert.ok(r.plan.readOnly)
  assert.ok(r.missing.some(x=>x.includes('assurance')))
})

test('global exclusions and inspection holds survive per-line planning',()=>{
  const r=run('Redesign a website\nVerify keyboard accessibility\nDo not edit any files')
  assert.ok(r.plan.readOnly)
  assert.ok(!uses(r,'gemini-frontend-design'))
  for(const q of ['Redesign a website. Do not use "Gemini Frontend Design".','Redesign a website without Gemini.']){
    const x=run(q)
    assert.ok(!uses(x,'gemini-frontend-design'),q)
    assert.ok(!x.suggestions.some(p=>p.includes('/gemini-frontend-design/')),q)
  }
  const w=run('Write an essay. Do not use Human Copywriting.')
  assert.ok(!w.suggestions.some(p=>p.startsWith('modules/writing/')||p.includes('/human-copywriting/')))
  assert.ok(!uses(w,'human-copywriting'))
})
test('explicit source-only consultation reads the pinned source through a checked host boundary',async()=>{
  const summary='Use Persistent Craft and Personal Craft to review our interrupted work. Use The Master Prompt.'
  const r=run(summary)
  const item=r.consultations.find(c=>c.path==='personal-craft/SKILL.md')
  assert.ok(item)
  const text=readFileSync('personal-craft/SKILL.md','utf8')
  const {createHash}=await import('node:crypto')
  const digest=createHash('sha256').update(text).digest('hex')
  const {consultSource}=await import('./host.mjs')
  let calls=0
  const opts={summary,missing:r.missing,revision:receipt.revision,proposal:item,approvedPath:item.path,expectedDigest:digest,
    github:async(...args)=>{calls++;assert.deepEqual(args,['hayalows/Skills',receipt.revision,item.path]);return {revision:receipt.revision,text}}}
  const accepted=await consultSource(opts)
  assert.equal(accepted.sha256,digest)
  assert.equal(accepted.text,text)
  await assert.rejects(consultSource({...opts,approvedPath:'unrelated'}))
  await assert.rejects(consultSource({...opts,proposal:{...item,path:'../../private'}}))
  assert.equal(calls,1)
  await assert.rejects(consultSource({...opts,github:async()=>({revision:receipt.revision,text:text+'changed'})}))
  const all=run('Apply Church Visual Identity and Flyer Carousel. Use Frontend Design. Use Papa Kojo Writing Style.')
  for(const slug of ['church-visual-identity','flyer-carousel','frontend-design','papa-kojo-writing-style'])assert.ok(all.consultations.some(c=>c.path===slug+'/SKILL.md'),slug)
})

test('explicit named installed expertise becomes a real reviewed advisory stage',()=>{
  const r=run('Use Persistent Craft and Deep Intelligence to assess a decision.')
  assert.ok(r.jobs.some(j=>j.id==='checkpoints'))
  assert.ok(uses(r,'deep-intelligence'))
  const d=run('Use "Gemini Frontend Design" to inspect the visual direction without editing.')
  assert.ok(d.plan.readOnly&&uses(d,'gemini-frontend-design'))
  assert.ok(d.jobs.find(j=>j.id==='frontend-direction').needs.includes('experience'))
  const e=run('Redesign a website and write an essay. Do not use Gemini Frontend Design or Human Copywriting.')
  assert.ok(!uses(e,'gemini-frontend-design')&&!uses(e,'human-copywriting'))
  assert.ok(!e.suggestions.some(p=>p.includes('/gemini-frontend-design/')||p.includes('/human-copywriting/')||p.startsWith('modules/writing/')))
})
test('3.4 receipts cannot downgrade the host validation protocol',async()=>{
  const summary='Audit a website without editing'
  const r=run(summary)
  const opts={revision:r.revision,summary,deviceId:'fixture',devices:async()=>[{id:'fixture',online:true}],expectedHashes:hashes,expectedVersion:'3.4.1'}
  assert.equal(r.version,'3.4.1')
  assert.equal((await advise({...opts,local:async()=>r})).source,'desktop')
  for(const key of ['partial','consultations','goalStatus','evidence','missing']){
    const forged={...r};delete forged[key]
    assert.notEqual((await advise({...opts,local:async()=>forged})).source,'desktop',key)
  }
  assert.notEqual((await advise({...opts,local:async()=>({...r,version:'3.3.0'})})).source,'desktop')
})
