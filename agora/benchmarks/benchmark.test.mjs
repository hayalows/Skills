import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fixture,runCli,optimalSchedule,compareResult} from './benchmark.mjs';

// Independent input-side cross-check: generator builds expectations from its latent order model;
// this test derives the same result anew from the shuffled public export.
function aggregate(x) {
 const out={};const zero=()=>({paid:0,refunded:0,net:0,issued:0,revoked:0,arrived:0,held:0});
 const records=[...new Map(x.records.map(r=>[r.id,r])).values()];
 for(const inv of x.inventory) {
  const key=inv.event+'/'+inv.mode, group=out[key]??={...zero(),tiers:{}}, tier=zero();
  const scope=records.filter(r=>r.event===inv.event&&r.mode===inv.mode);
  for(const order of scope.filter(r=>r.kind==='order'&&r.tier===inv.tier)){
   const facts=scope.filter(r=>r.order===order.order), kind=k=>facts.filter(r=>r.kind===k);
   const money=k=>kind(k).reduce((n,r)=>n+r.amount,0);
   tier.paid+=money('capture');tier.refunded+=money('refund');
   const issued=new Set(kind('issue').map(r=>r.ticket)),revoked=new Set(kind('revoke').map(r=>r.ticket)),arrived=new Set(kind('entry').map(r=>r.ticket));
   for(const id of issued){tier.issued++;if(revoked.has(id))tier.revoked++;else if(arrived.has(id))tier.arrived++;}
   if(!kind('capture').length&&!kind('failure').length&&order.expiresAt>x.asOf)tier.held+=order.qty;
  }
  tier.net=tier.paid-tier.refunded;for(const k of Object.keys(tier))group[k]+=tier[k];
  tier.available=inv.capacity-tier.issued+tier.revoked-tier.held;group.tiers[inv.tier]=tier;
 }
 return out;
}
// Independent scheduler reference runs a minute-grid simulation on complete permutations,
// not the production oracle's topological DFS and interval-jump scheduling.
function permutations(xs, out=[], used=new Set()){
 if(out.length===xs.length)return [out];
 return xs.flatMap(x=>used.has(x)?[]:permutations(xs,[...out,x],new Set([...used,x])));
}
function naive(x){
 let best=null; const unavailable=new Set(x.freezes.flatMap(([a,b])=>Array.from({length:b-a},(_,i)=>a+i)));
 const jm=Object.fromEntries(x.jobs.map(j=>[j.id,j]));
 for(const perm of permutations(Object.keys(jm).sort())){
  const seen=new Set();if(!perm.every(id=>{const ok=jm[id].after.every(p=>seen.has(p));seen.add(id);return ok;}))continue;
  let t=0,l=0,stream=x.initialStream;const schedule=[];
  for(const id of perm){const j=jm[id],s=stream===j.stream?0:x.changeMinutes,span=s+j.duration;
   t=Math.max(t,j.release);while(Array.from({length:span},(_,k)=>t+k).some(m=>unavailable.has(m)))t++;
   schedule.push({id,blockStart:t,workStart:t+s,finish:t+span});t+=span;stream=j.stream;l+=j.weight*Math.max(0,t-j.due);}
  if(!best||l<best.weightedLateness||l===best.weightedLateness&&t<best.makespan)best={weightedLateness:l,makespan:t,schedule};
 }
 return best;
}
test('generated expected money and attendance matches independent reconstruction across twelve seeds',()=>{
 for(const seed of [0,1,2,3,8,34,75,601,8922,61129,150345,4294967295]){
  const x=fixture('ledger',seed);assert.deepStrictEqual(x.expected,aggregate(x.input));
  assert(x.input.records.length>new Set(x.input.records.map(r=>r.id)).size);
 }
});
test('exact scheduling oracle matches exhaustive alternate permutation/minute simulator across seeds',()=>{
 for(const seed of [0,1,17,39073]){const x=fixture('rollout',seed);assert.deepStrictEqual(x.expected,naive(x.input));}
});
test('known scheduler tie, half-open freeze boundary and initial changeover',()=>{
 const data={initialStream:'a',changeMinutes:2,freezes:[[3,5]],jobs:[
 {id:'z',release:0,due:20,weight:1,duration:1,stream:'b',after:[]},
 {id:'a',release:0,due:20,weight:1,duration:1,stream:'b',after:[]}]};
 assert.deepStrictEqual(optimalSchedule(data),{weightedLateness:0,makespan:6,schedule:[{id:'a',blockStart:0,workStart:2,finish:3},{id:'z',blockStart:5,workStart:5,finish:6}]});
});
test('independent scorer rejects plausible wrong totals, allocations, and time-inconsistent optimal claim',()=>{
 const l=fixture('ledger',61129),s=fixture('rollout',39073);
 for(const mutate of [r=>r['E1/test'].arrived++,r=>r['E2/live'].net--,r=>r['E1/live'].tiers.regular.held++,r=>delete r['E2/test'].tiers.gate]){
  const candidate=structuredClone(l.expected);mutate(candidate);assert.throws(()=>compareResult(candidate,l.expected));
 }
 for(const mutate of [r=>r.schedule.reverse(),r=>r.schedule[0].workStart++,r=>r.weightedLateness++,r=>r.makespan--]){
  const candidate=structuredClone(s.expected);mutate(candidate);assert.throws(()=>compareResult(candidate,s.expected));
 }
});
test('fixture check validates immutable input and result, refuses preexisting jobs, and never runs submitted code',t=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-benchmark-test-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
 runCli(['prepare','ledger','77',d]);assert.throws(()=>runCli(['prepare','ledger','77',d]),/empty/);
 const f=fixture('ledger',77);fs.writeFileSync(path.join(d,'solve.mjs'),'throw Error("must not be executed by the check")');
 fs.writeFileSync(path.join(d,'result.json'),JSON.stringify(f.expected));assert.equal(runCli(['check','ledger','77',d]).resultMatched,true);
 fs.appendFileSync(path.join(d,'input.json'),' ');assert.throws(()=>runCli(['check','ledger','77',d]),/input fixture changed/);
});

