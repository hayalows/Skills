import {retrieval} from './retrieval.mjs'
import {readFileSync} from 'node:fs'
import {plan} from './plan.mjs'
import {compose,openPack,index,freshness} from './library.mjs'

const pack=openPack(undefined,process.env.CRAFT_FINGERPRINT)
const read = path => pack ? pack.read(path).toString('utf8') : readFileSync(new URL('../'+path,import.meta.url),'utf8')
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
  let bundle=false,deep=false
  while(args.length) {
    const arg=args.shift()
    if(arg==='--bundle') bundle=true
    else if(arg==='--deep')deep=true
    else if(arg==='--review'){
      options.independentReview=true
      deep=true
    }else if(arg==='--link'&&args.length){
      options.links??=[]
      options.links.push(args.shift().split(':'))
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
  const p=plan(text,options)
  const assembled=['SKILL.md',...p.modules].map(read).join('\n\n')
  if(options.goals&&options.families)throw Error('Choose either explicit goals or families')
  if(deep&&bundle)throw Error('Choose one stage from --deep and load its files with --read')
  if(bundle)return process.stdout.write(assembled)
  let route=compose(text,pack,options)
  if(deep&&route.depth==='orientation')route=compose(text,pack,{...options,depth:'advanced'})
  if(deep){
    if(pack?.manifest.profile==='professional'&&!options.families&&!options.goals&&!options.focus)
      route.suggestions=retrieval(pack)(text)
    return print(route)
  }
  print({...p,instructionBytes:Buffer.byteLength(assembled),depth:route.depth,resources:route.resources,
    missing:route.missing,stages:route.workflow?.jobs.map(({id,needs})=>({id,needs}))})
}
try {run(process.argv.slice(2))} catch(error){console.error(error.message);process.exitCode=1}
