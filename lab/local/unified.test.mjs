import test from 'node:test'
import assert from 'node:assert/strict'
import {advise} from './host.mjs'
import {obviousDirect,responseOK} from './policy.mjs'

const revision='a'.repeat(40)
const path='library/goldweight/scripts/glyph_check.py'
const base=()=>({revision,version:'3.3.0',goalCount:1,evidence:[{path,sha256:'b'.repeat(64),goals:[{goal:1,rank:1,matched:[],line:null}]}],mode:'mini+lexical',degraded:false,
  plan:{readOnly:true},suggestions:[path],
  jobs:[{id:'check',needs:[],assignment:'Check glyphs',reads:[path]},
    {id:'$integrate',needs:['check'],assignment:'Verify'}]})
const policy={revision,expectedVersion:'3.3.0',summary:'Inspect the font without editing',allowedPaths:[path]}
test('reject malformed responses and preserve host inspection policy',()=>{
  assert.ok(responseOK(base(),policy))
  for(const change of [
    {suggestions:[{}]}, {suggestions:['library/goldweight/../secret.txt']},
    {suggestions:['library/goldweight/not-reviewed.py']}, {suggestions:[path,path]},
    {plan:{readOnly:false}}, {mode:'mini+lexical',degraded:true},
    {jobs:[{...base().jobs[0],needs:['missing']}]},
    {jobs:[{...base().jobs[0],needs:['check']}]},
    {jobs:[{...base().jobs[0],actions:['write:target']}]},
    {jobs:[{...base().jobs[0],reads:['library/goldweight/not-reviewed.py']}]},
    {alternative:{path,requiresReview:false,jobs:[]}},
    {alternative:{path:'library/goldweight/other.py',requiresReview:true,jobs:[]}}
  ])assert.equal(responseOK({...base(),...change},policy),false,JSON.stringify(change))
  assert.equal(responseOK({...base(),plan:{readOnly:false}},{...policy,summary:'Check font',inspectOnly:true}),false)
})
test('direct answers abstain without invoking a computer or GitHub',async()=>{
  for(const q of ['What is a triangle?','Thanks for the help.','Hello!','Define recursion.']){
    assert.ok(obviousDirect(q))
    const r=await advise({revision,summary:q,deviceId:'a',devices:()=>assert.fail('device called'),
      local:()=>assert.fail('model called'),github:()=>assert.fail('GitHub called')})
    assert.equal(r.reason,'direct')
  }
  for(const q of ['Thanks, now fix the issue','What is the best search architecture for our app?',
    'Define the requirements and build a model','Inspect the font'])assert.equal(obviousDirect(q),false)
})
test('one deadline, with a reserved fallback window',async()=>{
  let fallback=false
  const start=performance.now()
  const r=await advise({revision,summary:'Inspect the font',deviceId:'a',timeout:100,
    devices:async()=>[{id:'a',online:true}],local:()=>new Promise(()=>{}),
    github:()=>{fallback=true;return new Promise(()=>{})}})
  assert.equal(r.source,'host')
  assert.ok(fallback)
  assert.ok(performance.now()-start<180,'exceeded the original two-window failure mode')
})
test('malformed proposals fall back rather than being presented as local advice',async()=>{
  const r=await advise({revision,summary:policy.summary,deviceId:'a',allowedPaths:[path],
    devices:async()=>[{id:'a',online:true}],local:async()=>({...base(),plan:{readOnly:false}}),
    github:async()=>({revision,text:'export const methods={}'})})
  assert.equal(r.source,'github')
  assert.ok(r.issues.includes('invalid local response'))
})

test('MasterCraft invocation alone does not wake the advisor, but added work retains the exact original task',async()=>{
  const direct=['Use MasterCraft to define recursion.','Use Master Craft: what is a triangle?',
    'Please use MasterCraft to answer: What is an integer?']
  for(const summary of direct){
    let calls=0
    const result=await advise({revision,summary,deviceId:'test',devices:()=>{calls++;return []},github:()=>{calls++}})
    assert.equal(result.reason,'direct',summary)
    assert.equal(calls,0)
  }
  for(const summary of ['Use MasterCraft to define recursion and check my example.',
    'Use MasterCraft to inspect this short code snippet without edits.','Use MasterCraft and Model Assurance to define a fraction.']){
    let observed
    await advise({revision,summary,deviceId:'test',devices:()=>[{id:'test',online:true}],
      local:async(id,rev,encoded)=>{observed=Buffer.from(encoded,'base64').toString();return null}})
    assert.equal(observed,summary)
  }
})
