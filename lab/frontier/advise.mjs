// Research-only second opinion. Run from a trusted checkout, never from a candidate pack.
import {readFileSync} from 'node:fs'
import {fit} from './method.mjs'
import {openPack} from '../../master-craft/core/library.mjs'
import {methods,expand} from '../../master-craft/core/methods.mjs'

const [folder,pin]=process.argv.slice(2)
if(!folder||!pin||!/^[a-f0-9]{64}$/.test(pin))throw Error('Pass installed directory and trusted fingerprint')
const pack=openPack(folder,pin)
if(pack.manifest.profile!=='professional')throw Error('Professional library required')
pack.verify()
const query=readFileSync(0,'utf8').trim()
if(!query||query.length>4096)throw Error('Expected one short objective on stdin')
const predict=fit(JSON.parse(readFileSync(new URL('teach.json',import.meta.url))))
const rows=predict(query).sort((a,b)=>b.ridge-a.ridge)
const margin=rows[0].ridge-rows.find(r=>r.id==='none').ridge
const entries=new Map(pack.manifest.entries.map(e=>[e.path,e.hash]))
const suggestions=rows[0].ridge<0.18||margin<0.1?[]:rows.filter(r=>r.id!=='none'&&r.ridge>0)
  .slice(0,3).map(({id,ridge})=>{
    const m=methods[id]
    const files=m.files.map(file=>{
      const path='library/'+m.slug+'/'+file
      pack.read(path)
      return {path,hash:entries.get(path)}
    })
    return {id,score:ridge,assignment:m.assignment,prerequisites:expand([id]).slice(0,-1),files}
  })
console.log(JSON.stringify({revision:pack.manifest.revision,authority:'Advisory only. Scores are uncalibrated.',
  margin,suggestions},null,2))
