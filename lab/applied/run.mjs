import assert from 'node:assert/strict'
import {spawnSync,execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {fit} from '../frontier/method.mjs'

const read=path=>JSON.parse(readFileSync(path))
const input=readFileSync(new URL('briefs.json',import.meta.url))
assert.equal(createHash('sha256').update(input).digest('hex'),'2425b8b8f26a093c2275535a7c2db2a0b8b4a6906d64d50d3cee61cc0a1318ab')
const briefs=JSON.parse(input)
const train=read(new URL('../frontier/teach.json',import.meta.url))
assert.ok(briefs.every(b=>!train.some(t=>t.query===b.query)))
const predict=fit(train)
const dir=mkdtempSync(join(tmpdir(),'applied-'))
const home=join(dir,'master-craft')
const load=name=>import(pathToFileURL(join(home,'core',name+'.mjs')))
function fixture(name,data){
  const file=join(dir,name)
  writeFileSync(file,typeof data==='string'?data:JSON.stringify(data))
  return file
}
// Only local synthetic inputs. A route can select an adapter, never a command.
function run(exe,args,code){
  const r=spawnSync(exe,args,{cwd:home,encoding:'utf8',timeout:15000})
  assert.equal(r.status,code,r.stderr||r.stdout)
  return r
}
// Frozen before scoring. The oracle checks that all nine handlers can solve
// their fixtures independently of any selector, including missed cases.
const oracle=['baseline','trace','type','experience','preflight','checkpoints','poster','experiment','sources']
assert.equal(oracle.length,briefs.length)
const handlers={
  baseline({cohort,cancellations,price,fee,claim}){
    if(!cancellations)return
    const value=n=>cancellations.reduce((sum,below)=>{
      n=Math.max(0,n-below)
      return sum+n*(price-fee)
    },0)
    const net=value(cohort)
    return {net,gap:net-claim,empty:value(0)}
  },
  trace({seats,customers}){
    if(!customers)return
    const stock={unsafe:seats,atomic:seats}
    const reads=customers.map(()=>stock.unsafe)
    let unsafe=0,atomic=0
    for(const old of reads)if(old>0){stock.unsafe=old-1;unsafe++}
    for(const _ of customers)if(stock.atomic>0){stock.atomic--;atomic++}
    return {unsafe,atomic,overbooked:unsafe-seats}
  },
  type({text}){
    if(!text)return
    const dest=join(dir,'fonts.json')
    const fonts=['InstrumentSerif-Regular','Inter-Variable'].map(n=>'library/goldweight/assets/fonts/'+n+'.ttf')
    run('python3',['-B','library/goldweight/scripts/glyph_check.py',...fonts,'--text',text,'--json',dest],1)
    return Object.fromEntries(read(dest).map(r=>[r.family,r.text.missing.sort()]))
  },
  async experience({foreground,background}){
    if(!foreground)return
    const {contrastReport}=await import(pathToFileURL(join(home,'library/product-design-os/scripts/ui-lint.mjs')))
    const {ratio,normalText}=contrastReport(foreground,background)
    return {ratio,normalText}
  },
  preflight({visible,duplicate,expired}){
    if(!visible)return
    const now='2026-01-02T12:00:00Z'
    const items=Array.from({length:visible+expired},(_,i)=>({id:'sample-'+i,name:'fixture',
      created:Date.parse(now)-(i<visible?100000:100000000)}))
    const path=fixture('snapshot.json',{complete:true,deployments:[...items,...items.slice(0,duplicate)]})
    const {status,gateAllowed,count}=JSON.parse(run(process.execPath,[
      'library/vercel-deployment-steward/scripts/audit-deployments.mjs','--snapshot',path,'--now',now,'--gate','--json'],2).stdout)
    return {status,allowed:gateAllowed,count}
  },
  checkpoints(data){
    if(!data.criteria)return
    const r=run(process.execPath,['library/persistent-craft/scripts/validate.mjs',fixture('case.json',data)],1)
    return {invalidEvidence:r.stderr.includes('invalid criteria/evidence'),incomplete:r.stderr.includes('completion gate failed')}
  },
  poster({svg}){
    if(!svg)return
    const r=run('python3',['-B','library/human-poster-craft/scripts/check_svg.py',fixture('print.svg',svg)],1)
    return {missingEmbeddedImage:r.stdout.includes('non-embedded href/src')}
  },
  experiment({treatment,control,threshold}){
    if(!control)return
    const deltaPoints=100*(treatment[0]*control[1]-control[0]*treatment[1])/(control[1]*treatment[1])
    return {deltaPoints,meetsThreshold:deltaPoints>=threshold}
  },
  sources({claims}){
    if(!claims)return
    return {distinct:new Set(claims.map(c=>c[0])).size,support:new Set(claims.filter(c=>c[1]==='yes').map(c=>c[0])).size,
      conflict:new Set(claims.map(c=>c[1])).size>1}
  }
}
try{
  const receipt=JSON.parse(execFileSync(process.execPath,['lab/install.mjs',dir]))
  const {openPack}=await load('library')
  const {methods,recommend}=await load('methods')
  const pack=openPack(home,receipt.fingerprint)
  assert.equal(pack.verify(),receipt.files)
  console.log(JSON.stringify({revision:receipt.revision,profile:receipt.profile,files:receipt.files,dirty:receipt.dirty}))
  const totals={rules:0,ridge:0,oracle:0}
  for(const [i,b] of briefs.entries()){
    const choices={rules:recommend(b.query)[0]??'none',ridge:predict(b.query).sort((a,b)=>b.ridge-a.ridge)[0].id,oracle:oracle[i]}
    const outcome={}
    for(const [arm,id] of Object.entries(choices)){
      if(id!=='none'){
        const m=methods[id]
        for(const path of m.files)assert.ok(pack.read('library/'+m.slug+'/'+path).length)
      }
      const result=await handlers[id]?.(structuredClone(b.input))
      if(result===undefined){outcome[arm]=id+' missed';continue}
      assert.deepEqual(result,b.expected)
      outcome[arm]=id+' passed'
      totals[arm]++
    }
    assert.equal(totals.oracle,i+1)
    console.log(i+1,JSON.stringify(outcome))
  }
  assert.equal(pack.verify(),receipt.files)
  console.log(JSON.stringify(totals))
}finally{rmSync(dir,{recursive:true,force:true})}
