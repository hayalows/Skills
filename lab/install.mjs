// Install reviewed sources into a fresh directory, without changing the host.
import {mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {methods} from '../master-craft/core/methods.mjs'
import {registry} from '../master-craft/core/registry.mjs'
import {source,git,hash,professional,mapping} from './deep/pack.mjs'
const [target,flag,...rest]=process.argv.slice(2)
if(!target||rest.length||flag && flag!=='--lite')throw Error('Usage: node lab/install.mjs DEST [--lite]')
const out=resolve(target,'master-craft')
const files=['SKILL.md','local.md','references/quality-gates.md','agents/openai.yaml','modules/writing/brief.mjs',
  ...['registry','plan','scheduler','cli','methods','library','dispatch','retrieval','model-policy'].map(id=>'core/'+id+'.mjs'),
  ...Object.keys(registry).map(id=>'modules/'+id+'/guide.md')]
const profile=flag?'lite':'professional'
if(!flag)for(const title of ['authorship','argument','formats','revision'])files.push('modules/writing/'+title+'.md')
const content=files.map(path=>({path,data:source('master-craft/'+path)}))
const version=JSON.parse(source('package.json')).version
content.push({path:'LICENSE',data:Buffer.concat([source('LICENSE'),Buffer.from('\n'),source('lab/deep/NOTICE.txt')])})
if(!flag)content.push(...professional())
const notes=new Map(source('lab/preservation/methods.tsv').toString().trim().split('\n').map(row=>{
  const [key,method,check]=row.split('\t')
  return [key,{method,check}]
}))
// Use the same validated frontmatter/sidecars as the exact-path planner.
// The installed manifest exposes no personal inventory or unselected skills.
const catalog=flag?[]:JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('../master-craft/scripts/inventory.mjs',import.meta.url)),'--local','--json'],{encoding:'utf8'})).skills
const eligibility=new Map(catalog.map(s=>[s.path,s]))
const specialists={}
const entries=content.map(({data,...file})=>{
  const {path}=file
  const [,slug]=path.split('/')
  const record={...file,hash:hash(data),bytes:data.length}
  if(path.startsWith('library/')){
    record.family=mapping[slug]
    if(path.endsWith('/SKILL.md')){
      if(!notes.has(slug)||/disable-model-invocation:\s*true/.test(data.toString())) throw Error('Review '+slug)
      const item=eligibility.get(slug+'/SKILL.md')
      if(!item||item.error||item.requires_explicit_invocation)throw Error('Review acquisition or routing policy for '+slug)
      specialists[slug]={canLead:(item.routing?.roles??['lead']).includes('lead'),family:record.family,...notes.get(slug),inspectOnly:slug==='website-ux-audit'}
    }
  }else if(path.startsWith('modules/writing/'))record.family='writing'
  record.kind=path.endsWith('SKILL.md')?'workflow':/\.(mjs|py)$/.test(path)?'tool':path.endsWith('.md')?'reference':'asset'
  if(record.family){
    record.methods=Object.entries(methods).filter(([,m])=>m.slug===slug&&m.files.includes(path.slice(('library/'+slug+'/').length))).map(([id])=>id)
    if(record.kind==='tool')record.runtime=path.endsWith('.py')?'Python with specialist dependencies':'Node'
  }
  if(record.family&&record.kind!=='asset'){
    record.sections=[]
    data.toString().split('\n').forEach((line,i)=>{
      const match=line.match(/^(?:#{1,4} |(?:export )?(?:async )?(?:def|function|class) )([^({]{2,130})/)
      if(match)record.sections.push([i+1,match[1].trim()])
    })
  }
  return record
})
const revision=git('rev-parse','HEAD')
const dirty=!!git('status','--porcelain','--','master-craft','lab/install.mjs','lab/deep','lab/preservation/methods.tsv','lab/audit/map.json','LICENSE','package.json',...Object.keys(specialists))
const lock=JSON.stringify({schema:1,version,profile,revision,dirty,specialists,methods:flag?{}:methods,entries},null,2)+'\n'
mkdirSync(dirname(out),{recursive:true})
mkdirSync(out)
try{
  for(const {path,data} of [...content,{path:'pack.json',data:lock}]){
    const dest=resolve(out,path)
    mkdirSync(dirname(dest),{recursive:true})
    writeFileSync(dest,data,{flag:'wx'})
  }
}catch(e){rmSync(out,{recursive:true,force:true});throw e}
console.log(JSON.stringify({version,profile,revision,dirty,files:content.length,specialists:Object.keys(specialists).length,fingerprint:hash(lock)}))
