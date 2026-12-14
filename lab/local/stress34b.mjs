// Frozen combinatorial challenge, generated from explicit names rather than
// model labels. This measures planning contracts, NOT actual task completion.
// Compare the same 333 fixtures on an earlier and later clean installed pack.
// Usage: node lab/local/stress34b.mjs BASE_SOURCE BASE_PACK BASE_PIN CAND_SOURCE CAND_PACK CAND_PIN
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
const exclusion=[
 s=>'Without using '+s+'.',
 s=>'Leave '+s+' out of this review.',
 s=>'Do not include '+s+'.',
 s=>"Don't involve "+s+'.',
 s=>'Do not select '+s+'.',
 s=>s+' is off limits.',
 s=>'No '+s+' for this review.',
 s=>'Refrain from using '+s+'.'
]
for(const s of installed){
 for(const make of exclusion)add('unseen-exclusions','Use '+name(s)+' to review a fictional result without editing. '+make(name(s)),[],[s])
 for(const make of [s=>'Consult '+s+' for a read-only review.',s=>'Read '+s+' for inspection only.'])add('unseen-positive',make(name(s)),[s])
}
for(const s of source){
 for(const make of [s=>'Consult '+s+' for a read-only review.',s=>'Read "'+s+'" for inspection only.',s=>'Use '+s+' for inspection. Leave '+s+' out of this review.']){
  const q=make(name(s)),negative=q.includes('Leave ')
  add(negative?'unseen-source-exclusion':'unseen-source-positive',q,[],[],negative?[]:[s])
  if(negative)cases.at(-1).excludeConsult=[s]
 }
}
if(cases.length!==333)throw Error('Unexpected fixture count '+cases.length)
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
   if((c.excludeConsult??[]).some(s=>consulted.has(s)))failures.push('excluded source consultation')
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
