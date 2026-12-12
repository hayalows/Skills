// Resolve legacy names for a human. Do not invoke, install or print their contents.
import {readFileSync} from 'node:fs'
import {registry} from '../master-craft/core/registry.mjs'
const read=file=>readFileSync(new URL('./audit/'+file,import.meta.url),'utf8')
const map=JSON.parse(read('map.json'))
const entries=new Map(read('decisions.tsv').trim().split('\n').map(row=>{
  const [id,status,use,needs]=row.split('\t')
  const local=Object.hasOwn(map,id)
  const family=local ? map[id] : status
  if(!Object.hasOwn(registry,family)) throw Error('Unknown capability '+family)
  return [id,{id,family,treatment:local?status:'external',use,needs,
    entry:id==='master-craft' ? 'master-craft/SKILL.md' : 'master-craft/modules/'+family+'/guide.md'}]
}))
const names=process.argv.slice(2)
for(const name of names.length ? names : entries.keys()){
  if(!entries.has(name)) throw Error('Unmapped name '+name)
  console.log(JSON.stringify(entries.get(name)))
}
