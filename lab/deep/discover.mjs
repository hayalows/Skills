// Proposals only. Never import discovered code or include its text in a pack.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
export function changes(entries,approved,known){
  const proposed=[]
  for(const [path,blob] of entries){
    // Check all approved inputs, including fonts, attribution and binary assets.
    if(Object.hasOwn(approved,path)){
      if(approved[path]!==blob)proposed.push({path,blob,status:'changed'})
      continue
    }
    if(!/^[a-z][a-z0-9-]+\//.test(path)||/\/(versions|tests|examples|assets|agents|benchmarks)\//.test(path))continue
    const [id,sub]=path.split('/')
    if(!['SKILL.md','scripts','references','templates','schemas','research-library'].includes(sub))continue
    if(Object.hasOwn(known,id)&&!Object.keys(approved).some(f=>f.startsWith(id+'/')))continue
    if(/voice-profile|pitchnight-incident|__pycache__|assets\/models|\.pyc$/.test(path))continue
    proposed.push({path,blob,status:'unreviewed'})
  }
  for(const path of Object.keys(approved))if(!entries.has(path))proposed.push({path,status:'removed'})
  return proposed
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const root=fileURLToPath(new URL('../../',import.meta.url))
  const files=execFileSync('git',['ls-tree','-r','HEAD'],{cwd:root,encoding:'utf8'}).trim().split('\n')
  const entries=new Map(files.map(row=>{const [meta,path]=row.split('\t');return [path,meta.split(' ')[2]]}))
  const load=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)))
  console.log(JSON.stringify(changes(entries,load('approved.json'),load('../audit/map.json')),null,2))
}
