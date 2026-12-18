// Exercise the shipped CLI in a disposable professional install. Check the
// actual resource bytes and stage contracts, not just ranked suggestions.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
const temp=mkdtempSync(join(tmpdir(),'craft-owner-'))
after(()=>rmSync(temp,{recursive:true,force:true}))
const {fingerprint}=JSON.parse(execFileSync(process.execPath,['lab/install.mjs',temp],{encoding:'utf8'}))
const cli=join(temp,'master-craft/core/cli.mjs')
function call(...args){return spawnSync(process.execPath,[cli,...args],{encoding:'utf8',env:{...process.env,CRAFT_FINGERPRINT:fingerprint}})}
function route(text,...flags){const r=call(text,'--deep',...flags);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout)}
function hasOwner(r,slug){return r.workflow?.jobs.some(j=>!j.reviewOf&&j.reads?.includes('library/'+slug+'/SKILL.md'))}
for(const [objective,family,lead,help] of [
  ['Review mobile navigation with UI UX Craft','interface','product-design-os','ui-ux-craft'],
  ['Prepare a carousel with Form and Signal','visual','creative-studio','form-and-signal'],
  ['Compare the trade-offs using Persistent Craft','reasoning','deep-intelligence','persistent-craft']
])test(objective,()=>{
  const r=route(objective)
  assert.ok(hasOwner(r,help),'missing helper')
  assert.ok(hasOwner(r,lead),'helper displaced the primary')
  assert.equal(r.primaryOwners[family],lead)
  for(const owner of [lead,help]){
    const read=call('--read','library/'+owner+'/SKILL.md')
    assert.equal(read.status,0)
    assert.match(read.stdout,/^---[\s\S]+?\n---\n[\s\S]+?# /)
  }
  assert.deepEqual(r.workflow.scope.permissions,[])
})
test('explicit lead survives helper, focus and a separate deliverable',()=>{
  const r=route('Research accessibility sources and redesign the website with Gemini Frontend Design',
    '--primary','interface:design-taste-frontend','--focus','library/ui-ux-craft/SKILL.md')
  for(const slug of ['design-taste-frontend','ui-ux-craft','deep-intelligence','product-design-os','gemini-frontend-design'])assert.ok(hasOwner(r,slug),slug)
  assert.equal(r.primaryOwners.interface,'design-taste-frontend')
  assert.equal(r.primaryOwners.research,'deep-intelligence')
  assert.ok(r.workflow.jobs.find(j=>j.id==='frontend-direction').needs.includes('experience'))
  assert.ok(r.resources.includes('library/product-design-os/references/comprehensive-interface-review.md'))
  assert.ok(r.workflow.jobs.some(j=>j.context?.inputs?.primaryFor?.includes('interface')&&j.context.inputs.owner==='design-taste-frontend'))
  const final=r.workflow.jobs.find(j=>j.id==='$integrate')
  assert.ok(final.needs.includes(r.workflow.jobs.find(j=>j.context?.inputs?.owner==='design-taste-frontend').id))
})
test('missing or excluded lead is not silently replaced by an available helper',()=>{
  const r=route('Review mobile navigation with UI UX Craft. Do not use Product Design OS.')
  assert.ok(r.missing.some(x=>x.includes('Excluded specialist product-design-os')))
  assert.ok(!r.workflow||r.partial)
  assert.ok(!hasOwner(r,'product-design-os'))
})
test('explicit lead is verified, domain-matched, permitted for mode, and unambiguous',()=>{
  for(const [task,...choices] of [
    ['Review mobile navigation','interface:ui-ux-craft'],
    ['Design a dashboard','interface:website-ux-audit'],
    ['Review a dashboard','interface:missing-skill'],
    ['Review a dashboard','interface:business-craft'],
    ['Review a dashboard','interface:product-design-os','interface:design-taste-frontend'],
    ['Review a dashboard without Design Taste Frontend','interface:design-taste-frontend']
  ]){
    const r=call(task,'--deep',...choices.flatMap(c=>['--primary',c]))
    assert.notEqual(r.status,0,task+' '+choices)
    assert.match(r.stderr,/primary|lead/i)
  }
})
test('explicitly requested review lead can use a full design stage without giving away final ownership',()=>{
  const r=route('Audit the checkout interface using Website UX Audit','--primary','interface:website-ux-audit')
  assert.equal(r.primaryOwners.interface,'website-ux-audit')
  assert.ok(hasOwner(r,'website-ux-audit')&&hasOwner(r,'product-design-os'))
  assert.equal(r.workflow.readOnly,true)
  assert.deepEqual(r.workflow.scope.permissions,[])
})

test('compatibility execution contract cannot sign off as a different selected specialist',()=>{
  const read=(args,input)=>JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8',input:input&&JSON.stringify(input)}))
  const snapshot=read(['master-craft/scripts/inventory.mjs','--local','--json'])
  const lead='product-design-os/SKILL.md', helper='behavioral-interaction-design/SKILL.md'
  const intent={mode:'repair',host:'none',substantial:true,productDesign:true,measureProduct:false,validateModel:false,
    hostedBuild:false,releaseAuthorized:false,freshnessRequired:false,releaseToolAvailable:false,specialists:[helper]}
  const run=(extra,execution)=>read(['master-craft/scripts/plan.mjs'],{snapshot,intent:{...intent,...extra},execution})
  assert.equal(run({}).primarySpecialist,lead)
  assert.equal(run({}, {primary:helper}).execution.issues.includes('primary-specialist-mismatch'),true)
  assert.equal(run({}, {primary:lead}).execution.issues.includes('primary-specialist-mismatch'),false)
  assert.ok(run({primarySpecialist:helper}).blockers.length)
})

test('a protected object is not a second deliverable, and a separately requested check survives',()=>{
  const negatives=[
    'Redesign checkout for mobile. Keep pricing, margins and sales strategy unchanged.',
    'Fix the checkout screen but leave prices and the sales pipeline as is.',
    'Improve the checkout flow without changing the pricing strategy or sales pipeline.',
    'Redesign the checkout screen. No changes to subscription churn, retention or pricing strategy.'
  ]
  for(const q of negatives){
    const r=route(q)
    assert.equal(r.plan.objective,q)
    assert.ok(hasOwner(r,'product-design-os'),q)
    assert.ok(!hasOwner(r,'business-craft')&&!hasOwner(r,'product-evidence'),q)
    assert.deepEqual(r.workflow.scope.permissions,[])
  }
  for(const q of [
    'Redesign the checkout screen. Keep typography unchanged and review our sales strategy.',
    'Improve our sales strategy without changing prices.',
    'Without changing prices, compare our pricing strategy against the competitor.',
    'Review subscription churn but leave the checkout screen unchanged.'
  ])assert.ok(hasOwner(route(q),'business-craft'),q)
})

test('commercial method owns pricing, not the protected app',()=>{
  for(const q of ['Set the pricing strategy for my small agency. Leave the dashboard alone.',
    'Improve my pricing strategy while keeping the mobile app unchanged.',
    'Improve the pricing strategy of my printing shop. Do not redesign the website.',
    'Assess the pricing strategy of our shop; no website redesign.']){
    const r=route(q)
    assert.ok(hasOwner(r,'business-craft'),q)
    assert.equal(r.primaryOwners.reasoning,'business-craft')
    assert.ok(!hasOwner(r,'product-design-os'),q)
  }
})
test('first contact routes to outreach; an ordinary message still routes to writing',()=>{
  for(const q of ['Draft a short first-contact email to a school principal about my tutoring service.',
    'Write an email introducing our new tutoring service to a school principal we have never met.',
    'Write a note to introduce our programme to a school for the first time.',
    'Draft a short introductory email to a school principal about our tutoring service.',
    'Write a note to the principal introducing our tutoring service.']){
    const r=route(q)
    assert.equal(r.primaryOwners.outreach,'thoughtful-cold-email',q)
    assert.ok(hasOwner(r,'thoughtful-cold-email'))
  }
  for(const q of ['Draft a short email to my colleague confirming the time of our meeting.',
    'Write an email introducing our new colleague to the existing team.']){
    const r=route(q)
    assert.equal(r.primaryOwners.writing,'human-copywriting')
    assert.ok(!hasOwner(r,'thoughtful-cold-email'))
  }
})

test('an explicitly protected existing screen does not acquire design ownership',()=>{
  for(const tail of [
    'The existing website dashboard should be left alone.',
    'Our current website and dashboard must remain unchanged.',
    'There is already a website. Leave it alone.',
    'Our existing website/dashboard should stay exactly as it is.'
  ]){
    const q='Review the pricing strategy of my agency. '+tail
    const r=route(q)
    assert.equal(r.primaryOwners.reasoning,'business-craft',q)
    assert.ok(!hasOwner(r,'product-design-os')&&!hasOwner(r,'gemini-frontend-design'),q)
    assert.equal(r.plan.objective,q)
  }
  const q='Review the pricing strategy of my agency. Improve the dashboard, but leave the website alone.'
  const r=route(q)
  assert.ok(hasOwner(r,'product-design-os')&&hasOwner(r,'business-craft'),q)
})
test('first approach does not require a possessive determiner; reader updates remain writing',()=>{
  for(const q of [
    'Draft a short email to a school principal introducing a tutoring service.',
    'Write an introductory letter about the weekend tutoring programme to a school principal.',
    'Draft an email to introduce tutoring services to a school principal.'
  ])assert.equal(route(q).primaryOwners.outreach,'thoughtful-cold-email',q)
  for(const q of [
    'Write an email to our existing tutoring customers introducing a new tutoring service feature.',
    'Write an introductory note for our staff explaining the service rollout.',
    'Write an introductory email explaining how to operate the service.'
  ])assert.ok(!hasOwner(route(q),'thoughtful-cold-email'),q)
})
