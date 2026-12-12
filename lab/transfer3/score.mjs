import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {index,openPack} from '../../master-craft/core/library.mjs'
import {retrieval} from '../../master-craft/core/retrieval.mjs'
const queries=JSON.parse(readFileSync(new URL('queries.json',import.meta.url)))
const folder=mkdtempSync(join(tmpdir(),'mc3-'))
try{
  execFileSync(process.execPath,['lab/install.mjs',folder])
  const pack=openPack(join(folder,'master-craft'))
  const previous=index(pack.manifest.entries)
  const start=performance.now(),search=retrieval(pack)
  console.log(process.version,queries.length,'build ms',Math.round(performance.now()-start))
  let control
  for(const mode of ['previous','bm25','fields','expanded']){
    const times=[]
    const ranks=queries.map(({query,paths})=>{
      const t=performance.now()
      const hits=mode==='previous'?previous(query):search(query,6,mode)
      times.push(performance.now()-t)
      return 1+hits.findIndex(h=>paths.includes(h.path.replace(/^library\//,'')))
    })
    control??=ranks
    times.sort((a,b)=>a-b)
    console.log(mode,JSON.stringify({first:ranks.filter(r=>r===1).length,six:ranks.filter(Boolean).length,
      mrr:ranks.reduce((s,r)=>s+(r?1/r:0),0)/ranks.length,
      multilingual:ranks.filter((r,i)=>r&&queries[i].category==='multilingual').length,
      wins:ranks.filter((r,i)=>r&&!control[i]).length,losses:ranks.filter((r,i)=>!r&&control[i]).length,
      medianMs:times[Math.floor(times.length/2)],p95Ms:times[Math.floor(times.length*.95)],ranks}))
  }
}finally{rmSync(folder,{recursive:true,force:true})}
