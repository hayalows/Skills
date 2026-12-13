// Disjoint synthetic pairs. Fixed split pairing before looking at candidate results.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const [root,pin,index]=process.argv.slice(2)
const run=fileURLToPath(new URL('run.mjs',import.meta.url))
for(const file of ['transfer3/queries','frontier/held']){
  const data=JSON.parse(readFileSync(new URL('../'+file+'.json',import.meta.url)))
  const n=Math.floor(data.length/2)
  const pairs=data.slice(0,n).map((a,i)=>[a,data[i+n]])
  const input=JSON.stringify([' ','\n'].flatMap(sep=>pairs.map(pair=>pair.map(r=>r.query).join(sep))))
  const start=performance.now()
  const results=JSON.parse(execFileSync(process.execPath,[run,root,pin,'--bench',...index?[index]:[]],
    {input,maxBuffer:16e6}))
  if(results.some(r=>r.degraded))throw Error('unexpected fallback')
  const scores=results.map((r,i)=>{
    if(r.suggestions.length>6)throw Error('budget')
    return pairs[i%n].map(row=>Number(row.paths.some(path=>r.suggestions.includes('library/'+path))))
  })
  const full=([a,b])=>a*b
  const sum=a=>a.reduce((x,y)=>x+y,0)
  const count=a=>({both:sum(a.map(full)),goals:sum(a.flat())})
  const a=scores.slice(0,n),b=scores.slice(n)
  const changed=sign=>a.flatMap((v,i)=>full(b[i])-full(v)===sign?[i]:[])
  console.log(JSON.stringify({file,n,mode:results[0].mode,baseline:count(a),candidate:count(b),
    gains:changed(1),losses:changed(-1),ms:Math.round(performance.now()-start)}))
}
