import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

const root=mkdtempSync(join(tmpdir(),'decision-'))
test.after(()=>rmSync(root,{recursive:true,force:true}))
execFileSync(process.execPath,['lab/install.mjs',root])
const installed=join(root,'master-craft')
const load=name=>import(pathToFileURL(join(installed,'core',name+'.mjs')))
const {openPack,compose}=await load('library')
const {dispatch}=await load('dispatch')
const pack=openPack()
const question='Write the memo using experimental findings from the two trial branches'
const intent={goals:['experiment','argument']}

test('trial compares pooled outcomes before drafting a recommendation',async()=>{
  const {workflow}=compose(question,pack,intent)
  const csv=join(root,'counts.csv')
  const memo=join(root,'decision.txt')
  writeFileSync(csv,'1,2\n9,98')
  const result=await dispatch(workflow,{
    actor:()=> 'serial',
    run:job=>{
      for(const path of job.reads)pack.read(path)
      if(job.id==='baseline')return 'Compare pooled uptake against 15%'
      if(job.id==='experiment'){
        const sums=readFileSync(csv,'utf8').split('\n').map(row=>row.split(',').map(Number))
          .reduce(([a,b],[x,y])=>[a+x,b+y],[0,0])
        return (100*sums[0]/sums[1])+'%'
      }
      if(job.id==='argument'){
        const observation=job.inputs.find(input=>input.id==='experiment')?.evidence[0]
        if(!observation)throw Error('missing observation')
        writeFileSync(memo,(parseFloat(observation)>=15?'Expand':'Hold')+' at '+observation)
        return readFileSync(memo,'utf8')
      }
      if(job.id==='$integrate')return readFileSync(memo,'utf8')
      throw Error('unexpected job')
    },
    verify:(job,value)=>{
      // Independent integer comparison: 10 * 100 < 15 * 100.
      assert.equal(value,({baseline:'Compare pooled uptake against 15%',experiment:'10%',
        argument:'Hold at 10%','$integrate':'Hold at 10%'})[job.id])
      return {status:'pass',evidence:[value,...job.inputs.map(r=>r.id+':'+r.evidence[0])]}
    }
  })
  assert.equal(result.complete,true,JSON.stringify(result.wave.blocked))
  assert.equal(readFileSync(memo,'utf8'),'Hold at 10%')
})
test('host connects complementary methods without introducing new authorities',()=>{
  const options={goals:['type','experience'],links:[['type','experience']]}
  const {workflow}=compose('Check typography on a mobile form',pack,options)
  assert.ok(workflow.jobs.find(j=>j.id==='experience').needs.includes('type'))
  assert.deepEqual(workflow.scope.permissions,[])
  for(const links of [[['type','directions']],[['invented','experience']],[['type','type']],[['type']]]){
    assert.throws(()=>compose('Check typography on a mobile form',pack,{...options,links}))
  }
})
