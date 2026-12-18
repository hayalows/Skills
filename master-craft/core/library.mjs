import {createHash} from 'node:crypto'
import {readFileSync,lstatSync,existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {plan,compile} from './plan.mjs'
import {modelPolicy,needsModelPolicy} from './model-policy.mjs'
import {registry} from './registry.mjs'
import {expand,methods,recommend,connect,excludedOwners,explicitFrontend,requestedOwners} from './methods.mjs'

const sha=data=>createHash('sha256').update(data).digest('hex')
const root=fileURLToPath(new URL('../',import.meta.url))
export function openPack(folder=root, trustedDigest){
  const lock=join(folder,'pack.json')
  if(!existsSync(lock)){
    if(trustedDigest!==undefined)throw Error('Missing manifest')
    return null
  }
  if(!lstatSync(folder).isDirectory())throw Error('Unexpected pack root')
  if(!lstatSync(lock).isFile())throw Error('Invalid manifest')
  const stamp=()=>{
    const info=lstatSync(lock,{bigint:true})
    if(!lstatSync(folder).isDirectory()||!info.isFile())throw Error('Changed manifest')
    return [info.dev,info.ino,info.size,info.mtimeNs,info.ctimeNs].join(':')
  }
  const opened=stamp()
  const raw=readFileSync(lock),digest=sha(raw)
  if(trustedDigest!==undefined && trustedDigest!==digest)throw Error('Unexpected manifest fingerprint')
  // Keep the checked metadata stable during a run. Older schema 1 packs
  // predate the release version field and can still be verified by digest.
  function freeze(value){
    if(value && typeof value==='object'){
      for(const item of Object.values(value))freeze(item)
      Object.freeze(value)
    }
    return value
  }
  const manifest=freeze(JSON.parse(raw))
  if(manifest?.schema!==1||!['professional','lite'].includes(manifest.profile)||
    typeof manifest.dirty!=='boolean'||!/^[a-f0-9]{40}$/.test(manifest.revision)||
    !Array.isArray(manifest.entries)||!manifest.entries.length)throw Error('Invalid manifest')
  const records=new Map()
  for(const e of manifest.entries){
    if(typeof e.path!=='string'||e.path==='pack.json'||!/^[0-9a-f]{64}$/.test(e.hash)||
      !Number.isSafeInteger(e.bytes)||e.bytes<0)throw Error('Invalid manifest record')
    if(records.has(e.path))throw Error('Duplicate resource '+e.path)
    records.set(e.path,e)
  }
  for(const path of ['SKILL.md','LICENSE','core/cli.mjs'])if(!records.has(path))throw Error('Invalid manifest missing '+path)
  function read(path) {
    // Cheap invalidation signal for long-lived hosts. Full verification
    // still checks the digest independently of filesystem timestamps.
    if(stamp()!==opened)throw Error('Changed manifest')
    if(!records.has(path))throw Error('Resource unavailable '+path)
    let p=folder
    for(const segment of path.split('/')){
      if(!/^[\w. -]+$/.test(segment)||segment==='..'||segment==='.')throw Error('Invalid component')
      p=join(p,segment)
      if(lstatSync(p).isSymbolicLink()) throw Error('Unexpected link '+path)
    }
    const file=lstatSync(p)
    if(!file.isFile()||file.size!==records.get(path).bytes)throw Error('Changed resource '+path)
    const data=readFileSync(p)
    if(sha(data)!==records.get(path).hash)throw Error('Changed resource '+path)
    return data
  }
  function verify(){
    if(!lstatSync(folder).isDirectory()||!lstatSync(lock).isFile()||sha(readFileSync(lock))!==digest)
      throw Error('Changed manifest')
    // An unlisted script or nested skill can change behaviour without
    // changing any file listed in the manifest. Reject extras and links.
    function scan(prefix){
      for(const entry of readdirSync(join(folder,prefix),{withFileTypes:true})){
        const path=prefix+entry.name
        if(entry.isDirectory())scan(path+'/')
        else if(!entry.isFile()||(path!=='pack.json'&&!records.has(path)))throw Error('Unexpected resource '+path)
      }
    }
    scan('')
    for(const path of records.keys())read(path)
    return records.size
  }
  return Object.freeze({manifest,digest,read,verify})
}
export function freshness(pack,branch){
  const {revision,dirty,version,profile}=pack.manifest
  const status={version,profile,revision,digest:pack.digest,verifiedFiles:pack.verify(),state:dirty?'working-copy':'pinned',latest:'unchecked'}
  if(!branch)return status
  const release=typeof branch==='string'&&/^v[0-9]+\.[0-9]+\.[0-9]+$/.test(branch)
  if(!release&&!['main','research/master-craft-refoundation','research/master-craft-intelligence-frontier'].includes(branch))
    throw Error('Untrusted ref')
  try{
    const ref=(release?'refs/tags/':'refs/heads/')+branch
    const refs=release?[ref,ref+'^{}']:[ref]
    const output=execFileSync('git',['ls-remote','--exit-code','https://github.com/hayalows/Skills.git',...refs],
      {encoding:'utf8',timeout:20000,stdio:'pipe',env:{...process.env,GIT_TERMINAL_PROMPT:'0'}}).trim()
    const targets=new Map()
    for(const line of output.split(/\r?\n/)){
      const [id,name,...rest]=line.split('\t')
      if(rest.length||!refs.includes(name)||targets.has(name)||!/^[0-9a-f]{40}$/.test(id))throw Error()
      targets.set(name,id)
    }
    if(!targets.has(ref))throw Error()
    const tip=targets.get(ref+'^{}')??targets.get(ref)
    return {...status,...(release?{tag:branch}:{branch}),tip,latest:dirty?'unverified':tip===revision?'matches':'different'}
  }catch{return {...status,...(release?{tag:branch}:{branch}),latest:'unverified'}}
}
const terms=text=>[...new Set(text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'')
  .match(/[\p{L}\d]{2,}/gu)?.filter(t=>!['the','and','for','this','with','from','that','how','what','you'].includes(t)).map(t=>t.replace(/(?:ing|es|s)$/,'')))]
// Index headings and tool symbols, not a dump of the whole library into context.
export function index(entries) {
  const docs=[]
  for(const record of entries){
    if(!record.family)continue
    const {path,family,sections=[],kind}=record
    const title=path.replace(/^library\//,'').replace(/([a-z])([A-Z])/g,'$1 $2')
    for(const [line,label] of [[1,''],...sections]){
      const words=terms(title+' '+label)
      docs.push({path,line,label,family,kind,words})
    }
  }
  const df=new Map()
  for(const d of docs)for(const w of d.words)df.set(w,(df.get(w)||0)+1)
  return (query,k=6)=>{
    const tokens=terms(query),best=new Map()
    for(const d of docs){
      const matches=tokens.filter(t=>d.words.includes(t))
      if(!matches.length)continue
      const score=matches.reduce((n,t)=>n+Math.log((docs.length+1)/(1+df.get(t))),0)/(1+d.words.length/24)
      const {words,...info}=d
      if(!best.has(d.path)||best.get(d.path).score<score)best.set(d.path,{...info,score,matches})
    }
    return [...best.values()].sort((a,b)=>b.score-a.score).slice(0,k)
  }
}
const primary={research:'deep-intelligence',engineering:'engineering-workshop',brand:'lunour-brand-strategy',
 visual:'creative-studio',interface:'product-design-os',product:'product-evidence',reports:'consulting-grade-reports-decks',
 quantitative:'model-assurance',writing:'human-copywriting',outreach:'thoughtful-cold-email',coordination:'agent-team-architect',
 release:'vercel-deployment-steward'}
export function compose(text,pack,options={},env={}){
  const p=plan(text,options)
  const pins=options.primaryOwners??{}
  if(typeof pins!=='object'||Array.isArray(pins)||![Object.prototype,null].includes(Object.getPrototypeOf(pins)))throw Error('Invalid primary owner map')
  const pairs=Object.entries(pins)
  if(pairs.length&&(options.depth==='orientation'||pack?.manifest.profile!=='professional'))throw Error('Explicit primary requires the professional library')
  // Preserve and validate trusted restrictions even on advisory exits: a later
  // host may continue from this plan. A carried policy is not a launch receipt.
  const policy=modelPolicy(options,env)
  const required=needsModelPolicy([text,...p.constraints].join('\n'),options,env)
  const restrictions={...(policy && {modelPolicy:policy}),...(required && {requireModelPolicy:true})}
  Object.assign(p,restrictions)
  if(options.goals && options.families)throw Error('Choose either explicit goals or families')
  const named=pack?.manifest.profile==='professional'&&!options.goals&&!options.families?requestedOwners(text,Object.keys(pack.manifest.specialists),options.knownOwners??[]):[]
  const goals=options.goals?[...options.goals]:(options.families||p.confidence==='direct'?[]:[...new Set([...recommend(text),...(options.goalLines??[]).flatMap(recommend)].filter(id=>!excludedOwners(text).includes(methods[id].slug)&&(id!=='frontend-direction'||!p.readOnly||explicitFrontend(text))))])
  // Only the known supporting methods require a particular prerequisite
  // chain. Other explicitly selected owners receive a checked entry stage,
  // not an automatic invocation of every tool in the skill.
  const namedMethods={'business-craft':'commercial','persistent-craft':'checkpoints','gemini-frontend-design':'frontend-direction'}
  for(const slug of named)if(namedMethods[slug]&&!goals.includes(namedMethods[slug]))goals.push(namedMethods[slug])
  if(options.independentReview!==undefined&&typeof options.independentReview!=='boolean')throw Error('Expected independentReview boolean')
  if(options.independentReview){
    if(options.depth==='orientation')throw Error('Independent review requires specialist routing')
    if(!goals.includes('review'))goals.push('review')
  }
  if(goals.some(id=>Object.hasOwn(options.supplied??{},id)))throw Error('Supply evidence only for dependencies')
  if(p.readOnly&&goals.includes('experience')&&/audit|review|inspect/i.test(text))goals.push('ux-audit')
  if(options.focus!==undefined&&(!Array.isArray(options.focus)||!options.focus.length||
    options.families||options.depth==='orientation'))throw Error('Focus requires deep specialist routing')
  if(options.links!==undefined&&(!Array.isArray(options.links)||!options.links.length||
      options.depth==='orientation'))throw Error('Expected links between selected jobs')
  const depth=options.depth??(goals.includes('investigation')?'frontier':goals.length||named.length||pairs.length||options.focus||options.links?'advanced':
    p.tier==='direct'||/\b(simple|brief|quick)\b/i.test(text)?'orientation':'professional')
  if(!['orientation','professional','advanced','frontier'].includes(depth))throw Error('Invalid depth')
  if(depth==='orientation') return {depth,plan:p,resources:p.modules,missing:[]}
  if(!pack||pack.manifest.profile!=='professional')return {depth,plan:p,missing:['Professional library required'],resources:p.modules}
  const records=new Map(pack.manifest.entries.map(e=>[e.path,e]))
  const given=options.supplied??{}
  for(const [id,v] of Object.entries(given))if(!Object.hasOwn(methods,id)||typeof v!=='string'||!v.trim())throw Error('Supply verified evidence IDs')
  const graph={...methods}
  if(goals.includes('name'))graph.directions={...methods.directions,needs:[...methods.directions.needs,'name']}
  if(goals.includes('ux-audit'))graph['ux-audit']={...methods['ux-audit'],needs:['experience']}
  const order=expand(goals,Object.keys(given),graph), jobs=[],resources=new Set(),missing=[]
  const meta=pack.manifest.specialists
  const used=new Set()
  if(options.excludeOwners!==undefined&&(!Array.isArray(options.excludeOwners)||options.excludeOwners.some(s=>typeof s!=='string'||!Object.hasOwn(meta,s))))throw Error('Expected known excluded owners')
  const excluded=new Set([...excludedOwners(text,Object.keys(meta),options.knownOwners??[]),...(options.excludeOwners??[])])
  // A host can pin a user-designated owner per deliverable family. Source
  // suggestions and imperative helper names cannot set these fields.
  for(const [family,slug] of pairs){
    if(!Object.hasOwn(registry,family)||!Object.hasOwn(meta,slug)||typeof slug!=='string'||
      (options.families&&!p.families.includes(family))||
      (meta[slug].family!==family&&primary[family]!==slug&&!(family==='reasoning'&&slug==='deep-intelligence')))
      throw Error('Unknown or mismatched primary '+family+':'+slug)
    if(excluded.has(slug)||(meta[slug].inspectOnly&&!p.readOnly))throw Error('Excluded or mode-incompatible primary '+slug)
    if(meta[slug].canLead!==true)throw Error('Primary has no verified lead role: '+slug)
  }
  const blocked=new Set()
  function unavailable(method){
    if(excluded.has(method.slug))return 'Excluded specialist '+method.slug
    if(!Object.hasOwn(meta,method.slug))return 'Unavailable method owner '+method.slug
    if(meta[method.slug].inspectOnly&&!p.readOnly)return 'Inspection-only specialist '+method.slug
    const absent=method.files.find(file=>!records.has('library/'+method.slug+'/'+file))
    if(absent)return 'Missing dependency library/'+method.slug+'/'+absent
    const dependency=method.needs.find(id=>blocked.has(id))
    if(dependency)return 'Blocked prerequisite '+dependency
    return null
  }
  function add(id,method,family){
    const {slug,files,assignment,needs}=method
    const reason=unavailable(method)
    if(reason){blocked.add(id);missing.push(id+': '+reason);return false}
    const entry=meta[slug]
    const paths=files.map(file=>'library/'+slug+'/'+file)
    for(const path of paths){
      if(!records.has(path))throw Error('Missing dependency '+path)
      resources.add(path)
    }
    const requires=needs.filter(n=>!Object.hasOwn(given,n))
    jobs.push({id,specialist:family,assignment,needs:requires,reads:paths,
      output:id,context:{owner:slug,files:paths,priorEvidence:needs.filter(n=>Object.hasOwn(given,n)).map(n=>given[n])},
      acceptance:[assignment+' '+entry.check],evidence:'Inspect the output and record the specific result and source revision.'})
    used.add(family)
    return true
  }
  for(const id of order){
    const method=graph[id]
    add(id,method,meta[method.slug]?.family)
  }
  for(const slug of named){
    if(namedMethods[slug]||jobs.some(j=>j.context.owner===slug)||order.some(id=>graph[id].slug===slug))continue
    add('consult-'+slug,{slug,files:['SKILL.md'],needs:[],assignment:meta[slug].method},meta[slug].family)
  }
  // A trusted host selects a specific reviewed resource after reading the
  // retrieval evidence. Keep the specialist entry and check with its file.
  for(const path of new Set(options.focus??[])){
    const item=records.get(path)
    const writing=typeof path==='string'&&path.startsWith('modules/writing/')
    if(!item||(!writing&&!path.startsWith('library/'))||item.kind==='asset')throw Error('Expected reviewed specialist resource')
    const slug=writing?'human-copywriting':path.split('/')[1]
    if(!Object.hasOwn(meta,slug))throw Error('Unknown specialist')
    if(excluded.has(slug))throw Error('Excluded specialist '+slug)
    if(meta[slug].inspectOnly&&!p.readOnly)throw Error('Inspection-only specialist')
    if(!jobs.some(j=>j.context.owner===slug)){
      if(order.some(id=>graph[id].slug===slug&&blocked.has(id)))continue
      if(!add('focus-'+slug,{slug,files:['SKILL.md'],needs:[],assignment:meta[slug].method},item.family))continue
    }
    for(const job of jobs){
      if(job.context.owner===slug&&!job.reads.includes(path))job.reads.push(path)
    }
    resources.add(path)
  }
  const primaryOwners=Object.create(null)
  for(const family of new Set([...p.families,...(jobs.some(j=>j.id==='commercial')?['reasoning']:[]),...Object.keys(pins)])){
    const slug=pins[family]??(family==='reasoning'?(jobs.some(j=>j.id==='commercial')?'business-craft':'deep-intelligence'):
      family==='interface'&&p.readOnly&&jobs.some(j=>j.id==='ux-audit')?'website-ux-audit':primary[family])
    if(!slug){missing.push('No full installed owner for '+family);continue}
    // A full method for the right owner may already be in the graph under
    // another family (e.g. Product Design OS). A helper from the same family
    // cannot take its place. Excluded/missing lead means a gap, not promotion.
    if(!jobs.some(j=>j.context.owner===slug)){
      // Do not reintroduce a dependent stage under a new ID without its prerequisites.
      if(order.some(id=>graph[id].slug===slug&&blocked.has(id)))continue
      const ok=family==='reasoning'&&slug==='deep-intelligence'
        ?add('compare',{slug,files:['SKILL.md','references/analysis.md'],
          assignment:'Test rival explanations and identify which observation could change the decision.',needs:[]},family)
        :add('apply-'+family,{slug,files:['SKILL.md'],needs:[],assignment:meta[slug]?.method??'Consult reviewed specialist'},family)
      if(!ok)continue
    }
    primaryOwners[family]=slug
  }
  for(const job of jobs){
    const families=Object.keys(primaryOwners).filter(family=>primaryOwners[family]===job.context.owner)
    if(families.length){
      job.context.primaryFor=families
      // The compact Windows advisor relays assignments, not arbitrary context.
      job.assignment+=' (Domain owner: '+job.context.owner+' for '+families.join(', ')+'.)'
    }
  }
  if(options.links&&!jobs.length)throw Error('Cannot link absent jobs')
  if(!jobs.length||(missing.length&&!p.readOnly&&options.allowPartial!==true))return {plan:p,depth,resources:p.modules,missing:missing.length?missing:['No method selected. Review the objective.']}
  const partial=missing.length>0;
  // Preserve independent advice, never grant partial execution or silently declare completion.
  if(partial){p.readOnly=true;p.constraints.push('Partial advisory workflow only; unresolved: '+missing.join('; '))}
  // Compose shared evidence across families without duplicating its owner.
  const evidence=jobs.filter(j=>['research','quantitative'].includes(j.specialist))
  for(const job of jobs){
    if(['reports','writing','outreach','reasoning'].includes(job.specialist)){
      for(const input of evidence)if(!job.needs.includes(input.id))job.needs.push(input.id)
    }
  }
  connect(jobs,options.links)
  if((options.independentReview||/independent review/i.test(text))&&goals.includes('review')){
    const review=jobs.find(j=>j.id==='review')
    const work=jobs.filter(j=>j!==review)
    if(!review||!work.length)return {plan:p,depth,resources:p.modules,missing:['Identify the work and verified author to review']}
    jobs.splice(jobs.indexOf(review),1)
    for(const target of work) jobs.push({...review,id:'review-'+target.id,reviewOf:target.id,needs:[target.id],
      assignment:'Independently check '+target.output+' against its acceptance criteria',acceptance:target.acceptance})
  }
  if(depth==='frontier') {
    const check='Compare against a frozen baseline, test a counterexample and report negative results.'
    jobs.push({id:'challenge',assignment:check,needs:jobs.map(j=>j.id),acceptance:[check]})
  }
  if(used.has('writing')){
    const docs=['formats']
    if(/voice|personal|like me|author/i.test(text))docs.push('authorship')
    if(/essay|argument|persua|long.form|editorial/i.test(text))docs.push('argument')
    if(/edit|rewrite|diagnos|revise/i.test(text))docs.push('revision')
    const job=jobs.find(j=>j.specialist==='writing')
    for(const doc of docs){
      const path='modules/writing/'+doc+'.md'
      if(!records.has(path))throw Error('Missing method '+path)
      resources.add(path)
      if(!job.reads.includes(path))job.reads.push(path)
    }
  }
  const paths=[...resources]
  for(const path of paths)pack.read(path)
  if(p.readOnly)for(const job of jobs)if(job.id==='investigation'){job.assignment='Inspect the proposed investigation and specify a falsifiable comparison without editing.';job.acceptance=[job.assignment]}
  const workflow=compile(text,{...restrictions,families:[...used],jobs,revision:pack.digest,inspect:p.readOnly,partial,
    constraints:p.constraints,risks:p.risks,deliverables:partial?['Partial advisory findings; unresolved: '+missing.join('; ')]:p.deliverables,acceptance:partial?[]:options.acceptance,
    inputVersions:Object.fromEntries(paths.map(path=>[path,records.get(path).hash]))},env)
  return {depth,plan:p,goals,resources:paths,missing,partial,primaryOwners,workflow}
}
