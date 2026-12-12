import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {held} from '../practical/cases.mjs'
import {search,directory} from '../practical/search.mjs'
import {evaluate} from '../practical/report.mjs'

test('installed methods drive real local computation and stop on changed evidence',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'deep-host-'))
  try{
    execFileSync(process.execPath,['lab/install.mjs',dir])
    const load=file=>import(pathToFileURL(join(dir,'master-craft/core',file+'.mjs')))
    const {openPack,compose}=await load('library')
    const {dispatch}=await load('dispatch')
    const pack=openPack()
    const {workflow}=compose('Improve search engine relevance',pack)
    const handlers={
      trace:()=>search('north grief phone','baseline')[0].id,
      sources:()=>directory.filter(d=>!d.open).map(d=>d.id),
      baseline:()=>evaluate('baseline').correct,
      experiment:()=>held.map(r=>r[0]).filter(g=>g==='free text').length,
      investigation:()=>evaluate('candidate').correct,
      challenge:()=>evaluate('candidate').rows.filter(r=>r.segment==='free text'&&r.outcome==='miss').length,
      $integrate:()=>({gain:evaluate('candidate').correct-evaluate('baseline').correct,
        risk:evaluate('candidate').counts.miss,decision:'hold'})
    }
    // The host owns this oracle independently of the scheduler and workers.
    const expected={trace:'reed',sources:['reed'],baseline:8,experiment:3,investigation:13,challenge:3,
      $integrate:{gain:5,risk:3,decision:'hold'}}
    const host={
      actor:()=> 'local-runner',
      run:job=>{
        for(const file of job.reads)assert.ok(pack.read(file).length)
        return handlers[job.id]()
      },
      verify:(job,result)=>{
        assert.deepEqual(result,expected[job.id])
        const receipt=job.id+':'+JSON.stringify(result)
        const evidence=job.id==='$integrate' ? [receipt,...job.inputs.flatMap(i=>i.evidence)] : [receipt]
        return {status:'pass',evidence}
      }
    }
    const good=await dispatch(workflow,host)
    assert.equal(good.complete,true)
    assert.equal(good.records.length,7)
    const bad=await dispatch(workflow,{...host,run:j=>j.id==='investigation'?99:host.run(j)})
    assert.equal(bad.complete,false)
    assert.ok(!bad.records.some(r=>r.id==='$integrate'))
  }finally{rmSync(dir,{recursive:true,force:true})}
})
