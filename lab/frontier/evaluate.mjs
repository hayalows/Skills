import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fit} from './method.mjs'
import {openPack} from '../../master-craft/core/library.mjs'
import {retrieval} from '../../master-craft/core/retrieval.mjs'
import {methods,recommend} from '../../master-craft/core/methods.mjs'
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',import.meta.url)))
const train=read('teach')
const start=performance.now()
const model=fit(train)
console.log('fit ms',performance.now()-start)
const dir=mkdtempSync(join(tmpdir(),'rank-'))
try{
  execFileSync(process.execPath,['lab/install.mjs',dir])
  const pack=openPack(join(dir,'master-craft'))
  const find=retrieval(pack)
  const seen=new Set(train.map(r=>r.query.toLowerCase().trim()))
  const exam=read('exam').filter(r=>!seen.has(r.query.toLowerCase().trim()))
  const t=performance.now()
  const cases=exam.map(({query,goals})=>{
    if(goals.some(id=>!Object.hasOwn(methods,id)))throw Error('unknown goal')
    const scores=model(query,find(query))
    const rankings={rules:recommend(query).slice(0,3)}
    for(const field of ['nearest','ridge','files','hybrid']){
      const order=[...scores].sort((a,b)=>b[field]-a[field])
      rankings[field]=order[0].id==='none'?[]:order.filter(r=>r.id!=='none'&&r[field]>0).slice(0,3).map(r=>r.id)
    }
    return {goals,rankings}
  })
  console.log('train, exam, mean ms all candidates, peak KiB',train.length,cases.length,(performance.now()-t)/cases.length,process.resourceUsage().maxRSS)
  for(const name of Object.keys(cases[0].rankings)){
    let positive=0,first=0,any=0,multi=0,covered=0,direct=0,unnecessary=0
    const ranks=[]
    for(const {goals,rankings} of cases){
      const r=rankings[name]
      if(!goals.length){direct++;unnecessary+=Number(!!r.length);ranks.push(null);continue}
      positive++
      const rank=1+r.findIndex(g=>goals.includes(g))
      ranks.push(rank)
      if(rank===1)first++
      if(rank)any++
      if(goals.length>1){multi++;if(goals.every(g=>r.includes(g)))covered++}
    }
    console.log(name,JSON.stringify({first,any,positive,multi,covered,direct,unnecessary,ranks}))
  }
}finally{rmSync(dir,{recursive:true,force:true})}
