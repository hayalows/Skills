// Trusted checkout and private per-version root. Only the last argument is user data.
import {facets,optimise} from './coverage.mjs'
import {obviousDirect,sourceConsultations,sourceOnly} from './policy.mjs'
import {proposals} from './proposals.mjs'
import {excludedOwners} from '../../master-craft/core/methods.mjs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {openPack,compose} from '../../master-craft/core/library.mjs'
import {retrieval} from '../../master-craft/core/retrieval.mjs'

const [folder,pin,input,index,...extra]=process.argv.slice(2)
const digest=x=>/^[a-f0-9]{64}$/.test(x??'')
if(!folder||!digest(pin)||!input||extra.length||index!==undefined&&!digest(index))throw Error('Expected root, pack fingerprint, request and optional index fingerprint')
const root=resolve(folder)
const pack=openPack(join(root,'master-craft'),pin)
pack.verify()
const {revision,profile,dirty,version,entries}=pack.manifest
if(dirty||profile!=='professional')throw Error('Use a clean professional pack')
const build=input==='--build'
function decode(s){
  if(s.length>22000)throw Error('Oversized input')
  const raw=Buffer.from(s,'base64')
  if(raw.toString('base64')!==s)throw Error('Expected canonical base64')
  return new TextDecoder('utf8',{fatal:true}).decode(raw)
}
const tasks=build?[]:input==='--bench'?JSON.parse(readFileSync(0,'utf8')):[decode(input)]
if(!build&&(!Array.isArray(tasks)||!tasks.length||tasks.length>256||
  tasks.some(q=>typeof q!=='string'||!q.trim()||q.length>4096)))throw Error('Invalid objective')
if(!build&&input!=='--bench'&&obviousDirect(tasks[0])){
  const route=compose(tasks[0],pack,{families:[],depth:'orientation'})
  const {families,readOnly,constraints,checks}=route.plan
  console.log(JSON.stringify({version,revision,mode:'lexical',degraded:false,abstained:true,
    depth:'orientation',lexicalHits:0,plan:{families,readOnly,constraints,checks},missing:[],jobs:[],
    suggestions:[],evidence:[],goalCount:0,goalStatus:[],alternatives:[],partial:false,consultations:[]}))
  process.exit(0)
}
const groups=tasks.map(facets)
const queries=[...new Set(groups.flat())]
if(queries.length>256)throw Error('Split batch into smaller requests')
const ids=new Map(queries.map((q,i)=>[q,i]))
const docs=entries.filter(e=>e.family&&e.kind!=='asset').map(e=>({
  path:e.path,hash:e.hash,title:e.path.replace(/^library\//,'').replace(/\.[^.]+$/,'').replace(/[_/-]/g,' '),
  headings:e.sections.map(([,title])=>title).join('. '),body:pack.read(e.path).toString()
}))
const search=retrieval(pack)
const lexical=queries.map(q=>search(q,docs.length))
const scores=lexical.map(row=>{
  const hits=new Map(row.map(e=>[e.path,e.score]))
  return docs.map(d=>hits.get(d.path)??0)
})
const python=join(root,'env',process.platform==='win32'?'Scripts/python.exe':'bin/python')
function infer(){
  return JSON.parse(execFileSync(python,['-I','-X','utf8','-B',fileURLToPath(new URL('rank.py',import.meta.url)),root],{
    input:JSON.stringify({pin,build,index,queries,docs,scores}),timeout:build?300000:15000,
    stdio:['pipe','pipe','pipe'],windowsHide:true
  }))
}
if(build){
  const hash=infer()
  if(!digest(hash))throw Error('Index failed')
  console.log(JSON.stringify({version,revision,pin,index:hash,documents:docs.length}))
}else{
  let ranks=null
  if(index)try{
    const rows=infer()
    if(rows.length===queries.length&&rows.every(row=>row.length===6&&new Set(row).size===6&&
      row.every(i=>Number.isInteger(i)&&docs[i])))ranks=rows
  }catch{/* The verified lexical planner works independently. */}
  const results=tasks.map((q,t)=>{
    const indexes=groups[t].map(x=>ids.get(x))
    const excluded=new Set(excludedOwners(q,Object.keys(pack.manifest.specialists),sourceOnly))
    const allowed=path=>!excluded.has(path.startsWith('modules/writing/')?'human-copywriting':path.split('/')[1])
    const rows=indexes.map(i=>(ranks?ranks[i].map(j=>docs[j].path):lexical[i].slice(0,6).map(x=>x.path)).filter(allowed))
    const selected=new Set()
    for(let i=0;i<rows.length;i+=6)for(const path of optimise(rows.slice(i,i+6)))selected.add(path)
    const suggestions=[...selected]
    const evidence=suggestions.map(path=>{
      const doc=docs.find(d=>d.path===path)
      return {path,sha256:doc.hash,goals:rows.flatMap((row,k)=>{
        const rank=row.indexOf(path)+1
        if(!rank)return []
        const hit=lexical[indexes[k]].find(x=>x.path===path)
        return [{goal:k+1,rank,matched:hit?.matches.slice(0,6)??[],line:hit?.line??null}]
      })}
    })
    const intent={allowPartial:true,goalLines:groups[t],knownOwners:sourceOnly}
    let route=compose(q,pack,intent)
    if(route.depth==='orientation')route=compose(q,pack,{...intent,depth:'advanced'})
    const consultations=sourceConsultations(q,route.missing,revision)
    const {alternatives,goalStatus}=input==='--bench'?{alternatives:[],goalStatus:[]}:
      proposals(q,pack,route,evidence,groups[t],rows)
    const alternative=rows.length===1&&!route.workflow?alternatives[0]:undefined
    const {families,readOnly,constraints,checks}=route.plan
    return {version,revision,mode:ranks?'mini+lexical':'lexical',degraded:!!index&&!ranks,
      alternative,alternatives,goalStatus,depth:route.depth,lexicalHits:new Set(indexes.flatMap(i=>lexical[i].map(x=>x.path))).size,plan:{families,readOnly,constraints,checks},missing:route.missing,partial:route.partial??false,
      jobs:(route.workflow?.jobs??[]).map(({id,needs,assignment,reads,acceptance})=>({id,needs,assignment,reads,acceptance})),
      suggestions,evidence,goalCount:rows.length,consultations}
  })
  console.log(JSON.stringify(input==='--bench'?results:results[0]))
}
