import {isDeepStrictEqual} from 'node:util'
import {retrieval} from './retrieval.mjs'
import {readFileSync} from 'node:fs'
import {plan} from './plan.mjs'
import {compose,openPack,index,freshness} from './library.mjs'

const pack=openPack(undefined,process.env.CRAFT_FINGERPRINT)
const read = path => pack ? pack.read(path).toString('utf8') : readFileSync(new URL('../'+path,import.meta.url),'utf8')
// A lossless, human-readable index of repeated fields, not a different plan.
// Unrecognised fields remain in place, including any future authority or criteria.
function contextMap(source){
  // The CLI emits JSON trees. A route in memory may share object identity across jobs.
  const route=JSON.parse(JSON.stringify(source))
  const shared={workflowFromPlan:[],contextFromWorkflow:{},filesFromReads:[]}
  const workflow=route.workflow
  if(workflow){
    for(const job of workflow.jobs){
      const ctx=job.context
      if(!ctx||typeof ctx!=='object'||Array.isArray(ctx))continue
      for(const key of ['objective','constraints']){
        if(Object.hasOwn(ctx,key)&&Object.hasOwn(workflow,key)&&isDeepStrictEqual(ctx[key],workflow[key])){
          ;(shared.contextFromWorkflow[job.id]??=[]).push(key)
          delete ctx[key]
        }
      }
      if(Array.isArray(job.reads)&&isDeepStrictEqual(job.reads,ctx.inputs?.files)){
        shared.filesFromReads.push(job.id)
        delete ctx.inputs.files
      }
    }
    for(const key of Object.keys(route.plan)){
      if(Object.hasOwn(workflow,key)&&isDeepStrictEqual(workflow[key],route.plan[key])){
        shared.workflowFromPlan.push(key)
        delete workflow[key]
      }
    }
  }
  return {format:'full-route-map-v1',shared,route}
}

// A context is one worker's input, not a handoff between unrelated workers.
// Do not drop a source because a different worker or an earlier session saw it.
function stageContext(route,ids){
  if(!pack||pack.manifest.profile!=='professional')throw Error('Full stage sources require the professional pack')
  if(!route.workflow)throw Error('No stage workflow: '+(route.missing??[]).join('; '))
  if(!ids.length||ids.some(id=>!id)||new Set(ids).size!==ids.length)throw Error('Select distinct stage IDs')
  const workflow=route.workflow
  const jobs=ids.map(id=>{
    const job=workflow.jobs.find(j=>j.id===id)
    if(!job?.context?.inputs?.owner)throw Error('Unknown or non-specialist stage '+id+'; check --deep')
    return job
  })
  const files=new Set(),stages=[]
  for(const job of jobs){
    const {owner}=job.context.inputs
    // Lead guide, complete specialist entry and full selected methods; no top-k or length cap.
    const paths=[...new Set(['SKILL.md','modules/'+job.specialist+'/guide.md','library/'+owner+'/SKILL.md',...job.reads])]
    for(const path of paths) files.add(path)
    const {context,reads,...details}=job
    // Keep stage-specific context, including future access, provenance and method rules.
    const {inputs:sourceInputs,...stageContext}=context
    if(isDeepStrictEqual(stageContext.objective,workflow.objective))delete stageContext.objective
    if(isDeepStrictEqual(stageContext.constraints,workflow.constraints))delete stageContext.constraints
    const inputs={...sourceInputs}
    if(isDeepStrictEqual(inputs.files,reads))delete inputs.files
    stages.push({...details,context:stageContext,inputs,paths})
  }
  // Finish every verification before returning any partial output.
  const resources=[...files].map(path=>{
    if(!/\.(md|mjs|py|txt|json|tsv|css)$/.test(path))throw Error('Review non-text resource separately: '+path)
    return {path,data:pack.read(path)}
  })
  // This packet is for source reading. It never dispatches or supersedes the full
  // route, the host's original request or restrictions applying to this worker.
  const {objective,constraints,scope,deliverables,risks,authority,readOnly}=workflow
  const header={format:'full-stage-context-v1',revision:pack.manifest.revision,fingerprint:pack.digest,
    objective,constraints,scope,deliverables,risks,authority,readOnly,partial:!!route.partial,missing:route.missing,
    stages,files:resources.map(({path,data})=>({path,bytes:data.length}))}
  return Buffer.concat([Buffer.from(JSON.stringify(header)+'\n'),...resources.flatMap(({path,data})=>
    [Buffer.from('\n--- FULL FILE: '+path+' ---\n'),data])])
}

const print = result => console.log(JSON.stringify(result,null,2))
function run([text,...args]){
  if(!text)throw Error('Supply a quoted task or --verify, --find, --read')
  if(['--verify','--find','--read','--consult'].includes(text)){
    if(!pack)throw Error('Install a reviewed pack first with node lab/install.mjs DEST')
    if(text==='--verify')return print(freshness(pack,args[0]))
    if(!args[0])throw Error('Provide search text or a manifest path')
    if(text==='--consult')return print(retrieval(pack)(args[0]))
    if(text==='--find')return print(index(pack.manifest.entries)(args[0]))
    if(!/\.(md|mjs|py|txt|json|tsv|css)$/.test(args[0]))throw Error('Use a text resource')
    return process.stdout.write(read(args[0]))
  }
  const options={}
  let bundle=false,deep=false,map=false,stageIds
  while(args.length) {
    const arg=args.shift()
    if(arg==='--bundle') bundle=true
    else if(arg==='--deep')deep=true
    else if(arg==='--deep-map'){map=true;deep=true}
    else if(arg==='--stage-context'&&args.length&&stageIds===undefined){
      stageIds=args.shift().split(',')
      deep=true
    }
    else if(arg==='--review'){
      options.independentReview=true
      deep=true
    }else if(arg==='--link'&&args.length){
      options.links??=[]
      options.links.push(args.shift().split(':'))
      deep=true
    }else if(arg==='--primary'&&args.length){
      const choice=args.shift().match(/^([a-z][a-z-]*):([a-z][a-z0-9-]*)$/)
      if(!choice)throw Error('Use --primary FAMILY:OWNER')
      const [,family,slug]=choice
      options.primaryOwners??=Object.create(null)
      if(Object.hasOwn(options.primaryOwners,family))throw Error('Duplicate primary for '+family)
      options.primaryOwners[family]=slug
      deep=true
    }else if(arg==='--focus'&&args.length){
      ;(options.focus??=[]).push(args.shift())
      deep=true
    }else if(arg==='--only'&&args.length){
      const ids=args.shift()
      options.families=ids==='none'?[]:ids.split(',')
    }else if(arg==='--goals'&&args.length){
      options.goals=args.shift().split(',')
      deep=true
    }else throw Error('Unknown or incomplete option '+arg)
  }
  if(options.goals&&options.families)throw Error('Choose either explicit goals or families')
  if(deep&&bundle)throw Error('Choose one stage from --deep and load its files with --read')
  const guides=p=>['SKILL.md',...p.modules].map(read).join('\n\n')
  if(bundle)return process.stdout.write(guides(plan(text,options)))
  let route=compose(text,pack,options)
  if(deep&&route.depth==='orientation')route=compose(text,pack,{...options,depth:'advanced'})
  if(map&&stageIds)throw Error('Choose the route map or the stage sources')
  if(stageIds)return process.stdout.write(stageContext(route,stageIds))
  if(deep){
    if(pack?.manifest.profile==='professional'&&!options.families&&!options.goals&&!options.focus)
      route.suggestions=retrieval(pack)(text)
    return map?process.stdout.write(JSON.stringify(contextMap(route))+'\n'):print(route)
  }
  const p=route.plan
  print({...p,instructionBytes:Buffer.byteLength(guides(p)),depth:route.depth,resources:route.resources,
    missing:route.missing,stages:route.workflow?.jobs.map(({id,needs})=>({id,needs}))})
}
try {run(process.argv.slice(2))} catch(error){console.error(error.message);process.exitCode=1}
