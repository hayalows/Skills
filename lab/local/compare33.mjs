// Compare the two allocators on identical retrieved lists, not different
// encoder runs. The historical labels are exposed; this is diagnostic only.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {cover,optimise,utility} from './coverage.mjs'
const [root,pin,index]=process.argv.slice(2)
const run=fileURLToPath(new URL('run.mjs',import.meta.url))
const stats=(pairs,results,choose)=>{
  const outcomes=pairs.map(([a,b],i)=>{
    const selected=choose([results[i].suggestions,results[i+pairs.length].suggestions])
    return [a,b].map(row=>Number(row.paths.some(path=>selected.includes('library/'+path))))
  })
  return {both:outcomes.filter(r=>r.every(Boolean)).length,goals:outcomes.flat().reduce((a,b)=>a+b,0),outcomes}
}
for(const file of ['transfer3/queries','frontier/held']){
  const data=JSON.parse(readFileSync(new URL('../'+file+'.json',import.meta.url)))
  const n=Math.floor(data.length/2)
  const pairs=data.slice(0,n).map((a,i)=>[a,data[i+n]])
  const input=JSON.stringify([...pairs.map(x=>x[0].query),...pairs.map(x=>x[1].query)])
  const start=performance.now()
  const results=JSON.parse(execFileSync(process.execPath,[run,root,pin,'--bench',...index?[index]:[]],{input,maxBuffer:16e6}))
  if(results.some(r=>r.degraded||r.suggestions.length>6))throw Error('invalid retrieval')
  const a=stats(pairs,results,cover),b=stats(pairs,results,optimise)
  const gained=b.outcomes.filter((r,i)=>r.every(Boolean)&&!a.outcomes[i].every(Boolean)).length
  const lost=a.outcomes.filter((r,i)=>r.every(Boolean)&&!b.outcomes[i].every(Boolean)).length
  console.log(JSON.stringify({file,n,mode:results[0].mode,baseline:{both:a.both,goals:a.goals},candidate:{both:b.both,goals:b.goals},gained,lost,ms:Math.round(performance.now()-start)}))
}
