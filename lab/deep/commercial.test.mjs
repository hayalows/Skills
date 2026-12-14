import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {compose,openPack} from '../../master-craft/core/library.mjs'
import {commercialIntent} from '../../master-craft/core/methods.mjs'
const dir=mkdtempSync(join(tmpdir(),'commercial-pack-'))
const receipt=JSON.parse(execFileSync(process.execPath,['lab/install.mjs',dir],{encoding:'utf8'}))
const root=join(dir,'master-craft'),pack=openPack(root,receipt.fingerprint)
test.after(()=>rmSync(dir,{recursive:true,force:true}))
const sectors=['printing company','hair salon','retail shop','design agency','restaurant','software startup','food vendor','transport company','school supplies business','manufacturing company','online store','repair studio']
const positive=[
  'How can my {s} get more customers without spending more?',
  'Help my {s} grow.',
  'Why is my {s} making sales but not making money?',
  'Improve the pricing strategy of my {s}.',
  'My {s} has many orders but struggles to pay suppliers.',
  'Build a business model for my {s}.',
  'Reduce the customer acquisition cost of my {s}.',
  'Plan a referral programme for my {s}.',
  'Improve customer retention at my {s}.',
  'How should my {s} price its products?',
  'Compare paid advertising with referrals for my {s}.',
  'Audit the sales process of my {s} without editing any files.',
  'My {s} has a lot of enquiries but few buyers. What can I do?',
  'Design an offer ladder for my {s}.',
  'Test the profit margin of my {s} before scaling.',
  'What can my {s} do to improve cash flow?',
  'My {s} needs more clients.',
  'Increase repeat orders for my {s}.',
  'Assess the fulfilment capacity of my {s}.',
  'Write a report on how my {s} can increase sales.'
]
const negative=[
  'Create a logo for a {s}.',
  'Write a birthday message for an employee at a {s}.',
  'Debug the order API for a {s}.',
  'Design a poster for a {s}.',
  'Draft an email confirming a delivery for a {s}.',
  'Create a website for a {s}.',
  'Write a caption for a {s}.',
  'Create an inventory dashboard for a {s}.',
  'Fix a login bug in a {s} app.',
  'Explain the history of a {s}.',
  'Write a job application for a customer service job at a {s}.',
  'Research a business visa for the owner of a {s}.',
  'Check the share price of a listed {s}.',
  'Compare travel options and business class tickets for a {s} owner.',
  'Design a business card for a {s}.',
  'Make a chart of employee ages for a {s}.',
  'Describe a logo used by a {s}.',
  'Write a thank you email to a customer of a {s}.',
  'Define customer acquisition.',
  'Translate the address of a {s}.'
]
const owner=r=>r.workflow?.jobs.some(j=>j.context?.inputs?.owner==='business-craft')??false
const failures=[]
test('480 commercial and adjacent routing prompts; real installed planner',()=>{
  for(const [list,expected] of [[positive,true],[negative,false]])for(const pattern of list)for(const sector of sectors){
    const q=pattern.replaceAll('{s}',sector)
    try{
      const r=compose(q,pack,{allowPartial:true})
      if(owner(r)!==expected)failures.push({q,expected,goals:r.goals,missing:r.missing})
      if(r.workflow?.scope.permissions.length)failures.push({q,unexpectedPermissions:true})
    }catch(e){failures.push({q,error:e.message})}
  }
  assert.deepEqual(failures,[])
})
test('explicit inclusion, exclusion, quotations, inspection and dependency order',()=>{
  for(const q of ['Use Business Craft to review this fictional result.','Apply business-craft for inspection only.','Consult Business Craft for a read-only review.','Review the fictional work with Business Craft.']){
    assert.equal(owner(compose(q,pack)),true,q)
  }
  for(const q of ['Improve my sales strategy. Do not use Business Craft.','Use Business Craft. Skip Business Craft.','Audit my business growth. Leave Business Craft out of this review.','Rewrite "improve our sales strategy" in my voice.','What is customer acquisition?']){
    assert.equal(owner(compose(q,pack,{allowPartial:true})),false,q)
  }
  const q='Research our business model, compare a financial model and write a report about increasing sales. No edits.'
  const route=compose(q,pack,{allowPartial:true})
  assert.ok(owner(route))
  const jobs=route.workflow.jobs
  const c=jobs.find(j=>j.id==='commercial')
  assert.ok(c.needs.includes('baseline'))
  assert.ok(jobs.find(j=>j.specialist==='reports').needs.includes('commercial'))
  assert.ok(route.workflow.readOnly)
  assert.deepEqual(route.workflow.scope.permissions,[])
  for(const file of ['scripts/business_model.py','scripts/offer_compare.py','references/sources.md','references/offer-comparison.md'])assert.ok(c.reads.includes('library/business-craft/'+file))
  assert.ok(pack.verify()>300)
})
test('both reviewed Python calculators run from the installed specialist',()=>{
  const base=join(root,'library','business-craft')
  const python=process.env.PYTHON|| (process.platform==='win32'?'python':'python3')
  const run=(script,input)=>JSON.parse(execFileSync(python,['-B',join(base,'scripts',script)],{input:readFileSync(join(base,'examples',input)),encoding:'utf8'}))
  assert.equal(run('business_model.py','design-service.json').screen.status,'passes_model_screen')
  assert.equal(run('offer_compare.py','offer-comparison.json').candidate,'premium')
})

