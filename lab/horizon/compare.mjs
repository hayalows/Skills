import assert from 'node:assert/strict'
import {schedule} from '../../master-craft/core/scheduler.mjs'

const sum=arr=>arr.reduce((a,b)=>a+b,0)
const base=jobs=>sum(jobs.map(j=>j.cost))
function run({jobs,env},method){
  let ledger=[], elapsed=0, jitter=0, effort=0, forecast
  const start=performance.now()
  while (ledger.length<jobs.length){
    const remaining=env.budget-effort
    const done=new Set(ledger.map(row=>row.id))
    const headroom=remaining-base(jobs.filter(j=>!done.has(j.id)))
    const agents=method==='reserve'&&env.overhead?
      Math.min(env.agents,1+Math.floor(headroom/env.overhead)):env.agents
    const wave=schedule(jobs,{...env,budget:remaining,agents,
      scheduler:method==='reserve'?'greedy':method},ledger)
    if(!wave.ready.length){
      assert.ok(['greedy','optimal'].includes(method))
      return null
    }
    const hs=(wave.ready.length-1)*env.overhead
    assert.ok(wave.ready.length<=env.agents && wave.spent<=remaining)
    assert.equal(wave.spent,base(wave.ready)+hs)
    const writes=wave.ready.flatMap(j=>j.writes)
    assert.equal(writes.length,new Set(writes).size)
    assert.ok(wave.ready.every(j=>j.needs.every(id=>done.has(id))&&j.reads.every(r=>!writes.includes(r))))
    if(method==='horizon'){
      assert.ok(wave.optimization.effort<=remaining)
      forecast??=wave.optimization.elapsed
    }
    elapsed+=hs+Math.max(...wave.ready.map(j=>j.cost))
    jitter+=hs+Math.max(...wave.ready.map(j=>jobs[Number(j.id)].actual))
    effort+=wave.spent
    ledger.push(...wave.ready.map(({id})=>({id,status:'pass',actor:id,evidence:['simulation']})))
  }
  if(method==='horizon')assert.ok(elapsed<=forecast)
  return {elapsed,effort,jitter,ms:performance.now()-start}
}

// Independent exact enumerator. Assign each job to a numbered wave.
function optimum({jobs,env}){
  let best=Infinity
  for(let code=0;code<256;code++){
    const at=jobs.map((_,i)=>(code>>(2*i))&3)
    if(jobs.some((j,i)=>j.needs.some(k=>at[k]>=at[i])))continue
    if(at[0]===at[1]||at[0]===at[2])continue
    const waves=[...new Set(at)].map(k=>jobs.filter((_,i)=>at[i]===k))
    if(waves.some(w=>w.length>env.agents))continue
    const overhead=(4-waves.length)*env.overhead
    if(base(jobs)+overhead>env.budget)continue
    best=Math.min(best,overhead+sum(waves.map(w=>Math.max(...w.map(j=>j.cost)))))
  }
  return best
}
const small={cases:0,optimal:0,gap:0,maxGap:0}
for(let mask=0;mask<64;mask++){
  const jobs=[]
  let edge=0
  for(const [i,cost] of [3,5,4,6].entries())jobs.push({id:String(i),assignment:'item',cost,actual:cost,
    actions:i===0?['write:bank']:[],reads:[1,2].includes(i)?['bank']:[],
    needs:jobs.filter(()=>mask&(1<<edge++)).map(j=>j.id)})
  for(const budget of [18,19,20]){
    const input={jobs,env:{budget,agents:3,overhead:1,permissions:['write:bank']}}
    const gap=run(input,'horizon').elapsed-optimum(input)
    assert.ok(gap>=0)
    small.cases++
    if(!gap)small.optimal++
    small.gap+=gap
    small.maxGap=Math.max(gap,small.maxGap)
  }
}
console.log('numbered waves',small)

const repeat=process.argv.includes('--replicate')
let seed=repeat?577215:791993
const draw=n=>Math.floor(n*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32))
const cases=[]
for(let i=0;i<(repeat?4096:384);i++){
  const family=['independent','sparse','fork','layers'][i%4]
  const n=14+draw(27),jobs=[]
  for(let j=0;j<n;j++){
    const cost=1+draw(24)
    const access=draw(10),key=String(draw(3))
    const parents=family==='independent'?[]:family==='sparse'?jobs.filter(()=>draw(12)===0):
      family==='fork'?(j===0?[]:j===n-1?jobs:[jobs[0]]):
      jobs.filter((_,k)=>Math.floor(j/7)===Math.floor(k/7)+1 && draw(3)===0)
    jobs.push({id:String(j),assignment:'step '+j,cost,actual:Math.max(1,Math.round(cost*(50+draw(101))/100)),
      needs:parents.map(t=>t.id),actions:access<2?['write:'+key]:[],reads:access===3?[key]:[]})
  }
  const overhead=1+draw(3)
  const budget=base(jobs)+overhead*(i%3===0?n:draw(n))
  cases.push({family,jobs,env:{agents:2+draw(4),overhead,budget,permissions:['write:0','write:1','write:2']}})
}
const stats={cases:cases.length,greedyComplete:0,wins:0,losses:0,jitterLosses:0,greedyCommon:0,horizonCommon:0}
const totals={},timings={reserve:[],horizon:[]}
const exact3={completed:0,optimalCommon:0,horizonCommon:0}
for(const item of cases){
  const g=run(item,'greedy'),r=run(item,'reserve'),h=run(item,'horizon')
  if(!repeat){
    // Secondary comparison. Version 3 falls back to greedy until <=12 unfinished jobs.
    const o=run(item,'optimal')
    if(o){
      exact3.completed++
      exact3.optimalCommon+=o.elapsed
      exact3.horizonCommon+=h.elapsed
    }
  }
  if(g){
    stats.greedyComplete++
    stats.greedyCommon+=g.elapsed
    stats.horizonCommon+=h.elapsed
  }
  if(h.elapsed<r.elapsed)stats.wins++
  if(h.elapsed>r.elapsed)stats.losses++
  if(h.jitter>r.jitter)stats.jitterLosses++
  for(const [key,row] of [['reserve',r],['horizon',h]]){
    timings[key].push(row.ms)
    for(const metric of ['elapsed','effort','jitter']){
      const col=key+'_'+metric
      totals[col]=(totals[col]??0)+row[metric]
    }
  }
}
console.log(stats,totals)
if(!repeat) console.log('v3 optional subset DP',exact3)
for(const [method,values] of Object.entries(timings)){
  values.sort((a,b)=>a-b)
  console.log(method,'ms for all waves p50,p95',values[Math.floor(values.length/2)].toFixed(3),values[Math.floor(values.length*.95)].toFixed(3))
}
assert.equal(stats.losses,0)
assert.ok(totals.horizon_elapsed<=.98*totals.reserve_elapsed)
