// Trusted checkout and private per-version root. Only the last argument is user data.
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {openPack,compose} from '../../master-craft/core/library.mjs'
import {retrieval} from '../../master-craft/core/retrieval.mjs'
import {obviousDirect} from './policy.mjs'
import {proposals} from './proposals.mjs'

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
const queries=build?[]:input==='--bench'?JSON.parse(readFileSync(0,'utf8')):[decode(input)]
if(!build&&(!Array.isArray(queries)||!queries.length||queries.length>256||
  queries.some(q=>typeof q!=='string'||!q.trim()||q.length>4096)))throw Error('Invalid objective')
if(!build&&input!=='--bench'&&obviousDirect(queries[0])){
  const route=compose(queries[0],pack,{families:[],depth:'orientation'})
  const {families,readOnly,constraints,checks}=route.plan
  console.log(JSON.stringify({version,revision,mode:'lexical',degraded:false,abstained:true,
    depth:'orientation',lexicalHits:0,plan:{families,readOnly,constraints,checks},missing:[],jobs:[],suggestions:[]}))
  process.exit(0)
}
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
  return JSON.parse(execFileSync(python,['-I','-B',fileURLToPath(new URL('rank.py',import.meta.url)),root],{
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
  const results=queries.map((q,i)=>{
    let route=compose(q,pack)
    if(route.depth==='orientation')route=compose(q,pack,{depth:'advanced'})
    const selected=ranks?ranks[i].map(j=>docs[j]):lexical[i].slice(0,6)
    // Keep reviewed alternatives separate from the primary plan.
    const alternatives=input==='--bench'?[]:proposals(q,pack,route,selected,lexical[i])
    const alternative=alternatives[0]
    const {families,readOnly,constraints,checks}=route.plan
    return {version,revision,mode:ranks?'mini+lexical':'lexical',degraded:!!index&&!ranks,
      alternative,alternatives,depth:route.depth,lexicalHits:lexical[i].length,plan:{families,readOnly,constraints,checks},missing:route.missing,
      jobs:(route.workflow?.jobs??[]).map(({id,needs,assignment,reads,acceptance})=>({id,needs,assignment,reads,acceptance})),
      suggestions:selected.map(({path})=>path)}
  })
  console.log(JSON.stringify(input==='--bench'?results:results[0]))
}
