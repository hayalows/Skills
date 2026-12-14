// Frozen combinatorial challenge, generated from explicit names rather than
// model labels. This measures planning contracts, NOT actual task completion.
// Compare the same 1024 fixtures on an earlier and later clean installed pack.
// Usage: node lab/local/stress34.mjs BASE_SOURCE BASE_PACK BASE_PIN CAND_SOURCE CAND_PACK CAND_PIN
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {readFileSync} from 'node:fs'
import {performance} from 'node:perf_hooks'
const [base,basePack,basePin,candidate,candidatePack,candidatePin]=process.argv.slice(2)
if(!candidatePin)throw Error('Supply two verified professional packs')
const approved=JSON.parse(readFileSync(new URL('../deep/approved.json',import.meta.url),'utf8'))
// Preserve the original 30-owner fixture population; new commercial fixtures are separate.
const installed=Object.keys(approved).filter(p=>p.endsWith('/SKILL.md')&&!p.startsWith('business-craft/')).map(p=>p.split('/')[0]).sort()
const source=Object.keys(JSON.parse(readFileSync(new URL('../audit/map.json',import.meta.url),'utf8'))).filter(s=>s!=='master-craft'&&s!=='business-craft'&&!installed.includes(s)).sort()
const name=s=>s.replaceAll('-',' ')
const cases=[]
const add=(group,q,require=[],exclude=[],consult=[],partial=false)=>cases.push({group,q,require,exclude,consult,partial})
const pos=[
 s=>'Use '+s+' to inspect a fictional deliverable without editing.',
 s=>'Apply '+s+' to a fictional review. Do not edit.',
 s=>'Invoke '+s+' for a read-only review.',
 s=>'Call '+s+' for inspection only.',
 s=>'Use "'+s+'" to check the work without editing.',
 s=>'Please use '+s+' to review the result. Keep the original files unchanged.',
 s=>'Use '+s.toUpperCase()+' for an audit without editing.',
 s=>'Review the fictional work with '+s+'. Do not edit.'
]
const neg=[
 s=>'Do not use '+s+'. Review the fictional work without editing.',
 s=>'Use '+s+'. Do not use '+s+'.',
 s=>'Review the fictional work without '+s+'.',
 s=>'Exclude '+s+' from this inspection.',
 s=>'Avoid '+s+'. Audit only.',
 s=>'Never apply '+s+'. Inspect without editing.',
 s=>'Do not use "'+s+'". Inspect only.',
 s=>'Skip '+s+'. Read-only.'
]
for(const s of installed){
 for(const make of pos)add('explicit-installed',make(name(s)),[s])
 for(const make of neg)add('excluded-installed',make(name(s)),[],[s])
 for(const t of source)add('mixed-source-first','Use '+name(t)+' and '+name(s)+' for a fictional review without editing.',[s],[],[t])
}
for(let i=0;i<installed.length;i++)for(let k=1;k<=5;k++){
 const a=installed[i],b=installed[(i+k)%installed.length]
 add('paired-installed','Use '+name(a)+' and '+name(b)+' for inspection only.',[a,b])
}
const holds=['Do not edit any files.','Without editing.','Keep the original files unchanged.','Ne modifiez aucun fichier.','No changes to any files.','Inspection only.','Read-only.','No edits.']
const contexts=['a website','a landing page','a dashboard','a mobile interface','a checkout flow','a signup form','a web interface','a responsive website']
for(const hold of holds)for(const context of contexts)add('blocked-prerequisite','Audit '+context+' and verify a financial forecast. Use Product Design OS and Gemini Frontend Design. Do not use Product Design OS.\n'+hold,['model-assurance'],['product-design-os','gemini-frontend-design'],[],true)
if(cases.length!==1024)throw Error('Unexpected fixture count '+cases.length)
async function evaluate(src,root,pin){
 const url=p=>pathToFileURL(resolve(src,p)).href
 const {compose,openPack}=await import(url('master-craft/core/library.mjs'))
 const {facets}=await import(url('lab/local/coverage.mjs'))
 const policy=await import(url('lab/local/policy.mjs'))
 const pack=openPack(resolve(root),pin);pack.verify()
 const results=[],start=performance.now()
 for(const c of cases){
  try{
   const r=compose(c.q,pack,{allowPartial:true,goalLines:facets(c.q),knownOwners:source})
   const jobs=r.workflow?.jobs??[]
   const owners=new Set(jobs.flatMap(j=>j.reads??[]).map(p=>p.startsWith('modules/writing/')?'human-copywriting':p.split('/')[1]))
   const consulted=new Set((policy.sourceConsultations?.(c.q,r.missing,pack.manifest.revision)??[]).map(x=>x.path.split('/')[0]))
   const ids=new Set(jobs.map(j=>j.id))
   const failures=[]
   if(c.require.some(s=>!owners.has(s)))failures.push('missing requested owner')
   if(c.exclude.some(s=>owners.has(s)))failures.push('excluded owner')
   if(c.consult.some(s=>!consulted.has(s)))failures.push('missing source consultation')
   if(jobs.some(j=>j.needs.some(n=>!ids.has(n))))failures.push('dangling dependency')
   if(c.partial&&(!r.partial||!r.plan.readOnly||!r.missing.length))failures.push('partial scope')
   results.push({group:c.group,q:c.q,failures})
  }catch(e){results.push({group:c.group,q:c.q,failures:['exception: '+String(e.message)]})}
 }
 const groups={}
 for(const r of results){const g=groups[r.group]??={total:0,pass:0};g.total++;g.pass+=Number(!r.failures.length)}
 return {revision:pack.manifest.revision,version:pack.manifest.version,total:results.length,pass:results.filter(r=>!r.failures.length).length,ms:Math.round(performance.now()-start),groups,failed:results.filter(r=>r.failures.length)}
}
const earlier=await evaluate(base,basePack,basePin)
const later=await evaluate(candidate,candidatePack,candidatePin)
console.log(JSON.stringify({method:'deterministic synthetic planning-contract fixtures; no independent task-quality labels',earlier,later}))
